-- Zareguzo business-rule tests. Runs as superuser and switches role/JWT
-- to simulate each user. Any failed assertion aborts with an error.
\set ON_ERROR_STOP 1
set client_min_messages = warning;

create schema test;
grant usage on schema test to anon, authenticated;

-- Run SQL and require it to fail with a message matching p_pattern.
create function test.expect_error(p_sql text, p_pattern text) returns void language plpgsql as $$
begin
  execute p_sql;
  raise exception 'EXPECTED ERROR matching "%" but statement succeeded: %', p_pattern, p_sql;
exception when others then
  if sqlerrm like 'EXPECTED ERROR%' then raise; end if;
  if sqlerrm !~* p_pattern then
    raise exception 'Wrong error for %: got "%", wanted "%"', p_sql, sqlerrm, p_pattern;
  end if;
end $$;
create function test.ok(p_cond boolean, p_label text) returns void language plpgsql as $$
begin
  if p_cond is not true then raise exception 'ASSERTION FAILED: %', p_label; end if;
end $$;
grant execute on all functions in schema test to anon, authenticated;

-- The traveller accepts a booking request (optionally adjusted), then the sender acts again.
create function test.accept(p_match uuid, p_kg numeric default null, p_price numeric default null) returns void language plpgsql as $$
declare v_prev text := current_setting('request.jwt.claim.sub', true); v_t uuid;
begin
  select traveler_id into v_t from public.matches where id = p_match;
  perform set_config('request.jwt.claim.sub', v_t::text, false);
  perform public.respond_to_booking_request(p_match, true, p_kg, p_price);
  perform set_config('request.jwt.claim.sub', coalesce(v_prev, ''), false);
end $$;

-- Act as a user (null = anon) / as superuser.
create function test.act_as(p_uid uuid, p_aal text default 'aal2') returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claim.sub', coalesce(p_uid::text, ''), false);
  perform set_config('request.jwt.claim.aal', coalesce(p_aal, ''), false);
end $$;

-- ── Fixtures ─────────────────────────────────────────────────────────
insert into auth.users (id, email, raw_user_meta_data, email_confirmed_at) values
  ('00000000-0000-0000-0000-00000000000a', 'admin@test.local',    '{"full_name":"Ada Admin","role":"admin"}', now()),
  ('00000000-0000-0000-0000-0000000000a1', 'traveler@test.local', '{"full_name":"Tewodros Bekele","role":"traveler","phone":"+447700900001"}', now()),
  ('00000000-0000-0000-0000-0000000000b1', 'sender@test.local',   '{"full_name":"Selam Haile","role":"sender","preferred_language":"am"}', now()),
  ('00000000-0000-0000-0000-0000000000c1', 'hub@test.local',      '{"full_name":"Hana Hub","role":"sender"}', now()),
  ('00000000-0000-0000-0000-0000000000d1', 'other@test.local',    '{"full_name":"Other Person","role":"sender","phone":"+447700900001"}', now());

-- Sign-up can never self-assign admin; it falls back to sender.
select test.ok((select role from public.users where id = '00000000-0000-0000-0000-00000000000a') = 'sender', 'signup cannot self-assign admin');
select test.ok((select preferred_language from public.users where email = 'sender@test.local') = 'am', 'language from metadata');
select test.ok((select phone from public.users where email = 'other@test.local') is null, 'duplicate phone dropped, signup not blocked');
-- Superuser (SQL editor) promotes staff.
update public.users set role = 'admin'     where email = 'admin@test.local';
update public.users set role = 'hub_staff' where email = 'hub@test.local';
update public.hubs set staff_user_ids = array['00000000-0000-0000-0000-0000000000c1'::uuid] where city = 'Addis Ababa';
select test.ok((select count(*) from public.hubs) = 7, '7 hubs seeded');

-- Auth sync: login timestamp flows into public.users
update auth.users set last_sign_in_at = now() where email = 'traveler@test.local';
select test.ok((select last_login_at is not null from public.users where email = 'traveler@test.local'), 'last_login_at synced');

\set T '''00000000-0000-0000-0000-0000000000a1'''
\set S '''00000000-0000-0000-0000-0000000000b1'''
\set A '''00000000-0000-0000-0000-00000000000a'''
\set H '''00000000-0000-0000-0000-0000000000c1'''
\set O '''00000000-0000-0000-0000-0000000000d1'''

-- ── Users: self-service limits ───────────────────────────────────────
set role authenticated;
select test.act_as(:T);
select test.expect_error($$update public.users set kyc_status = 'approved' where id = auth.uid()$$, 'Only an administrator');
select test.expect_error($$update public.users set role = 'admin' where id = auth.uid()$$, 'cannot change to this role');
select test.expect_error($$update public.users set account_status = 'active', status_reason = 'x' where id = auth.uid()$$, 'Only an administrator');
select test.ok((select count(*) from public.users) = 1, 'user sees only own row');
select test.expect_error($$select * from public.match_codes$$, 'permission denied');

-- ── Trips: an approved ID, then both confirmations ──────────────────
select test.expect_error($$insert into public.trips (traveler_id, departure_city, flight_date, available_kg, price_per_kg) values (auth.uid(), 'London', current_date + 3, 10, 8)$$, 'Verify your ID|row-level security');
-- Approved only to post the test trip; set back below so the matching gate can be tested.
reset role;
update public.users set kyc_status = 'approved' where id = :T;
set role authenticated;
select test.act_as(:T);
select test.expect_error($$insert into public.trips (traveler_id, departure_city, flight_date, available_kg, price_per_kg) values (auth.uid(), 'London', current_date + 3, 10, 8)$$, 'confirm your visa');
update public.users set visa_status_confirmed = true where id = auth.uid();
select test.expect_error($$insert into public.trips (traveler_id, departure_city, flight_date, available_kg, price_per_kg) values (auth.uid(), 'London', current_date + 3, 10, 8)$$, 'confirm your visa');
update public.users set route_document_valid_confirmed = true where id = auth.uid();
insert into public.trips (id, traveler_id, departure_city, flight_date, airline, available_kg, remaining_kg, price_per_kg, currency)
values ('10000000-0000-0000-0000-000000000001', auth.uid(), 'London', current_date + 3, 'Placeholder Air', 10, 99, 8, 'GBP');
select test.ok((select remaining_kg from public.trips where id = '10000000-0000-0000-0000-000000000001') = 10, 'remaining_kg set from available_kg');
select test.expect_error($$update public.trips set remaining_kg = 50 where id = '10000000-0000-0000-0000-000000000001'$$, 'cannot be edited directly');
reset role;
update public.users set kyc_status = 'not_submitted' where id = :T;
set role authenticated;

-- Members can't post before ID approval; hub staff can't post at all (no posting on behalf of users).
select test.act_as(:S);
select test.expect_error($$insert into public.trips (traveler_id, departure_city, flight_date, available_kg, price_per_kg) values (auth.uid(), 'London', current_date + 3, 10, 8)$$, 'row-level security|Verify your ID');
select test.act_as(:H);
select test.expect_error($$insert into public.trips (traveler_id, departure_city, flight_date, available_kg, price_per_kg) values (auth.uid(), 'London', current_date + 3, 10, 8)$$, 'row-level security|Only members');
select test.expect_error($$insert into public.trips (traveler_id, departure_city, flight_date, available_kg, price_per_kg) values ('00000000-0000-0000-0000-0000000000a1', 'London', current_date + 3, 10, 8)$$, 'row-level security|Only members');
select test.expect_error($$insert into public.items (sender_id, description, weight_kg, prohibited_items_ack) values ('00000000-0000-0000-0000-0000000000b1', 'Coffee', 2, true)$$, 'row-level security|Only members');

-- ── Items ───────────────────────────────────────────────────────────
select test.act_as(:S);
-- Senders need an approved ID check before posting.
select test.expect_error($$insert into public.items (sender_id, description, weight_kg, prohibited_items_ack) values (auth.uid(), 'Gifts for family', 3, true)$$, 'row-level security');
reset role;
update public.users set kyc_status = 'approved' where id = :S;
set role authenticated;
select test.act_as(:S);
select test.expect_error($$insert into public.items (sender_id, description, weight_kg, prohibited_items_ack) values (auth.uid(), 'Gifts for family', 3, false)$$, 'prohibited|check constraint');
insert into public.items (id, sender_id, description, weight_kg, prohibited_items_ack)
values ('20000000-0000-0000-0000-000000000001', auth.uid(), 'Gifts for family', 3, true),
       ('20000000-0000-0000-0000-000000000002', auth.uid(), 'Documents for embassy', 1, true),
       ('20000000-0000-0000-0000-000000000003', auth.uid(), 'Too heavy box', 12, true);

-- ── KYC: ID + selfie, Fayda format ─────────────────────────────────
select test.act_as(:T);
select test.expect_error($$insert into public.kyc_documents (user_id, document_type, document_number, file_url) values (auth.uid(), 'passport', 'P1234567', auth.uid() || '/id.jpg')$$, 'selfie is required');
select test.expect_error($$insert into public.kyc_documents (user_id, document_type, document_number, file_url, selfie_file_url) values (auth.uid(), 'passport', 'P1234567', 'someone-else/id.jpg', auth.uid() || '/me.jpg')$$, 'Upload your ID');
select test.expect_error($$insert into public.kyc_documents (user_id, document_type, document_number, file_url, selfie_file_url) values (auth.uid(), 'fayda', '1234', auth.uid() || '/id.jpg', auth.uid() || '/me.jpg')$$, 'kyc_fayda_format');
insert into public.kyc_documents (user_id, document_type, document_number, file_url, selfie_file_url, expiry_date, name_match_confirmed)
values (auth.uid(), 'fayda', '0123 4567 8901', auth.uid() || '/id.jpg', auth.uid() || '/me.jpg', current_date + 400, true);
select test.ok((select document_number = '012345678901' and expiry_date is null and delete_after = (uploaded_at at time zone 'utc')::date + 30
                       and selfie_delete_after = (selfie_uploaded_at at time zone 'utc')::date + 30 and not name_match_confirmed
                from public.kyc_documents limit 1), 'fayda stored as 12-digit text, blank expiry, 30-day delete dates for ID and selfie, checks reset');
select test.ok((select kyc_status from public.users where id = auth.uid()) = 'pending', 'kyc pending after upload');
select test.expect_error($$select public.kyc_set_check((select id from public.kyc_documents limit 1), 'face_match_confirmed', true)$$, 'Reviewers only');

-- ── Matching blocked until KYC approved ─────────────────────────────
select test.act_as(:S);
select test.expect_error($$select public.create_match('10000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001')$$, 'ID verification');
select test.ok((select count(*) from public.kyc_documents) = 0, 'members cannot see other people''s ID checks');
select test.expect_error($$select public.kyc_review_queue('pending')$$, 'Reviewers only');

-- Hub staff and admins review; approval needs the checks (expiry skipped for Fayda).
select test.act_as(:H);
select test.ok((select count(*) from public.kyc_documents) = 1, 'hub staff can see ID checks to review');
select test.ok(jsonb_array_length(public.kyc_review_queue('pending')) >= 1 and public.kyc_review_queue('pending') -> 0 ->> 'email' is null, 'review queue for hub staff, without email addresses');
select test.expect_error($$select public.admin_review_kyc('00000000-0000-0000-0000-0000000000a1', 'approved')$$, 'Tick all the checks');
select public.kyc_set_check((select id from public.kyc_documents where user_id = :T), 'name_match_confirmed', true);
select test.expect_error($$select public.admin_review_kyc('00000000-0000-0000-0000-0000000000a1', 'approved')$$, 'Tick all the checks');
select public.kyc_set_check((select id from public.kyc_documents where user_id = :T), 'face_match_confirmed', true);
select test.expect_error($$update public.kyc_documents set review_notes = 'x'$$, 'permission denied');
select test.act_as(:A);
select test.ok(public.kyc_review_queue('pending') -> 0 ->> 'email' is not null, 'admins see email addresses in the queue');
select test.expect_error($$select public.admin_review_kyc('00000000-0000-0000-0000-0000000000a1', 'rejected')$$, 'rejection reason');
select public.admin_review_kyc(:T, 'approved');
select test.ok((select count(*) from public.audit_log where action in ('kyc_check_ticked', 'kyc_approved')) >= 3, 'ticks and decision are audited');

-- ── Matching rules: request → accept → pay ───────────────────────────
select test.act_as(:S);
select test.expect_error($$insert into public.matches (trip_id, item_id, traveler_id, sender_id, agreed_weight_kg, agreed_price, currency) values ('10000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-0000000000a1', auth.uid(), 1, 1, 'GBP')$$, 'permission denied');
-- A sender may ask for more than is left: the traveller decides. Withdrawing reopens the item.
create temp table m_big as select public.create_match('10000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000003') as id;
select test.ok((select status = 'pending_traveller_approval' and requested_weight_kg = 12 and accepted_at is null from public.matches where id = (select id from m_big)), 'over-space request waits for the traveller');
select test.ok((select remaining_kg from public.trips where id = '10000000-0000-0000-0000-000000000001') = 10, 'a request reserves no space');
update public.matches set status = 'cancelled' where id = (select id from m_big);
select test.ok((select status from public.items where id = '20000000-0000-0000-0000-000000000003') = 'open', 'withdrawn request reopens the item');
select test.ok((select remaining_kg from public.trips where id = '10000000-0000-0000-0000-000000000001') = 10, 'withdrawing gives back no space it never had');
reset role;
select test.ok(exists (select 1 from public.audit_log where entity_id = (select id from m_big) and action = 'request_withdrawn'), 'withdrawal audited');
select test.ok(exists (select 1 from public.notifications where user_id = :T and type = 'request_withdrawn'), 'traveller told about the withdrawal');
set role authenticated;
select test.act_as(:S);
create temp table m1 as select public.create_match('10000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001') as id;
select test.ok((select status from public.items where id = '20000000-0000-0000-0000-000000000001') = 'matched', 'item held while the request waits');
select test.expect_error($$select public.create_match('10000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001')$$, 'no longer open');
-- Nobody pays before the traveller accepts.
select test.expect_error($$update public.payments set method = 'telebirr' where match_id = (select id from m1)$$, 'not accepted');
select test.expect_error($$select public.report_payment_sent((select id from m1), 'early')$$, 'not found');
select test.expect_error($$select public.respond_to_booking_request((select id from m1), true)$$, 'not found');
select test.ok((select count(*) from public.get_match_contacts((select id from m1))) = 0, 'no contacts while requested');
select test.act_as(:A);
select test.expect_error($$select public.admin_mark_payment_held((select id from public.payments where match_id = (select id from m1)), 'telebirr', 'X')$$, 'not accepted');
select test.act_as(:T);
select test.ok((select description from public.items where id = '20000000-0000-0000-0000-000000000001') = 'Gifts for family', 'traveller can read the requested item');
select test.ok((select count(*) from public.get_match_contacts((select id from m1))) = 0, 'traveller sees no contacts before payment');
select test.expect_error($$update public.matches set status = 'pending_payment' where id = (select id from m1)$$, 'not allowed');
select test.expect_error($$update public.matches set agreed_price = 1 where id = (select id from m1)$$, 'cannot be edited');
select test.expect_error($$select public.respond_to_booking_request((select id from m1), true, 0)$$, 'between 0.1');
select public.respond_to_booking_request((select id from m1), true);
select test.ok((select status = 'pending_payment' and agreed_weight_kg = 3 and agreed_price = 24 and accepted_at is not null from public.matches where id = (select id from m1)), 'accepted as requested');
select test.expect_error($$select public.respond_to_booking_request((select id from m1), false)$$, 'already been answered');
select test.act_as(:S);
select test.ok((select remaining_kg from public.trips where id = '10000000-0000-0000-0000-000000000001') = 7, 'remaining_kg reserved on acceptance');
select test.ok((select status from public.items where id = '20000000-0000-0000-0000-000000000001') = 'matched', 'item matched');
select test.ok((select amount = 24 and platform_fee = 2.40 and status = 'pending' from public.payments where match_id = (select id from m1)), 'payment pending, 3kg × £8, 10% fee');
select test.ok((select count(*) from public.get_match_codes((select id from m1))) = 0, 'codes hidden before payment');
reset role;
select test.ok(exists (select 1 from public.audit_log where entity_id = (select id from m1) and action = 'booking_requested'), 'request audited');
select test.ok(exists (select 1 from public.audit_log where entity_id = (select id from m1) and action = 'request_accepted'), 'acceptance audited');
select test.ok(exists (select 1 from public.notifications where user_id = :T and type = 'booking_request'), 'traveller notified of the request');
select test.ok(exists (select 1 from public.notifications where user_id = :S and type = 'request_accepted'), 'sender notified of the acceptance');
select test.ok((select string_agg(system_event, ',' order by sent_at) from public.messages where match_id = (select id from m1)) = 'request_sent,request_accepted', 'chat shows request and acceptance');
set role authenticated;
select test.act_as(:S);

-- Once accepted, the sender can pick a method on the pending payment but nothing else.
update public.payments set method = 'telebirr' where match_id = (select id from m1);
select test.expect_error($$update public.payments set status = 'held_in_escrow' where match_id = (select id from m1)$$, 'cannot be edited directly');
select test.expect_error($$update public.matches set status = 'paid_escrow' where id = (select id from m1)$$, 'not allowed');

-- ── Chat masking before reveal ──────────────────────────────────────
insert into public.messages (match_id, sender_id, body)
values ((select id from m1), auth.uid(), 'Call me on +44 7700 900123 or selam.h@gmail.com, flight is 2026-12-20, price £24');
select test.ok((select body = 'Call me on [phone hidden] or [email hidden], flight is 2026-12-20, price £24' and contains_contact_info
                from public.messages order by sent_at desc limit 1), 'phone and email masked, date kept');
select test.act_as(:O);
select test.expect_error($$insert into public.messages (match_id, sender_id, body) values ((select id from m1), auth.uid(), 'hi')$$, 'row-level security|not part');
select test.ok((select count(*) from public.messages) = 0, 'outsider cannot read chat');

-- ── "I've paid" report ──────────────────────────────────────────────
select test.act_as(:T);
select test.expect_error($$select public.report_payment_sent((select id from m1), 'not mine')$$, 'not found');
select test.act_as(:S);
select test.expect_error($$update public.payments set sender_reported_paid_at = now() where match_id = (select id from m1)$$, 'cannot be edited');
select test.ok(public.report_payment_sent((select id from m1), '  Barclays FP ref 123  ') is not null, 'sender reports payment sent');
select test.ok((select sender_payment_note = 'Barclays FP ref 123' and status = 'pending' from public.payments where match_id = (select id from m1)), 'report keeps payment pending, note trimmed');
select test.expect_error($$select public.report_payment_sent((select id from m1), repeat('x', 201))$$, 'under 200');
reset role;
select test.ok((select count(*) >= 1 from public.audit_log where entity_type = 'payment' and metadata::text like '%sender_reported_paid_at%'), 'report is audited');
set role authenticated;

-- ── Escrow via admin (ManualPaymentProvider path) ───────────────────
select test.act_as(:S);
select test.expect_error($$select public.admin_mark_payment_held((select id from public.payments where match_id = (select id from m1)), 'telebirr', 'TB-1')$$, 'Admins only');
select test.act_as(:A);
select public.admin_mark_payment_held((select id from public.payments where match_id = (select id from m1)), 'telebirr', 'TB-REF-001');
select test.ok((select status from public.matches where id = (select id from m1)) = 'paid_escrow', 'match paid_escrow after payment held');
select test.expect_error($$select public.admin_release_payment((select id from public.payments where match_id = (select id from m1)))$$, 'requires a collection handover');
select test.expect_error($$update public.matches set status = 'delivered' where id = (select id from m1)$$, 'collection handover');

-- ── Phase 1: contacts revealed as soon as payment is in escrow ───────
select test.act_as(:S);
select test.ok((select count(*) from public.get_match_codes((select id from m1))) = 1, 'sender sees codes after payment');
select test.ok((select count(*) from public.get_match_contacts((select id from m1))) = 2, 'contacts visible once paid');
select test.act_as(:O);
select test.ok((select count(*) from public.get_match_contacts((select id from m1))) = 0, 'others cannot see the contacts');
select test.act_as(:T);
select test.ok((select count(*) from public.get_match_codes((select id from m1))) = 0, 'traveller cannot see handover codes');
select test.ok((select contact_revealed_at is not null from public.matches where id = (select id from m1)), 'contact revealed on payment');
select test.ok((select count(*) from public.get_match_contacts((select id from m1))) = 2, 'contacts visible after reveal');
insert into public.messages (match_id, sender_id, body) values ((select id from m1), auth.uid(), 'My number is +44 7700 900123');
select test.ok((select body like '%900123' from public.messages order by sent_at desc limit 1), 'no masking after reveal');

-- ── Handovers with codes ────────────────────────────────────────────
reset role;
create temp table codes as select * from public.match_codes where match_id = (select id from m1);
grant select on codes to authenticated;
set role authenticated;
select test.act_as(:O);
select test.expect_error($$select public.confirm_handover((select id from m1), 'drop_off', '000000')$$, 'Only the traveller or Zareguzo staff');
select test.act_as(:T);
select test.ok((select public.confirm_handover((select id from m1), 'drop_off', 'wrong1') ->> 'error') = 'invalid_code', 'wrong code rejected');
select test.act_as(:H);
select test.expect_error($$select public.confirm_handover((select id from m1), 'collection', (select collection_code from codes), (select id from public.hubs where city = 'Addis Ababa'))$$, 'with the traveller first');
select test.act_as(:T);
select test.ok((select (public.confirm_handover((select id from m1), 'drop_off', (select drop_off_code from codes), null, 'sig', null, 'Met at Heathrow') ->> 'ok')::boolean), 'drop-off confirmed');
select test.ok((select status from public.matches where id = (select id from m1)) = 'handed_to_traveler', 'handed_to_traveler');
update public.matches set status = 'in_transit' where id = (select id from m1);
select test.ok((select status from public.items where id = '20000000-0000-0000-0000-000000000001') = 'in_transit', 'item in_transit');
select test.expect_error($$select public.confirm_handover((select id from m1), 'collection', (select collection_code from codes))$$, 'recorded by Zareguzo hub staff');
-- Collection at the Addis hub by hub staff
select test.act_as(:H);
select test.ok((select (public.confirm_handover((select id from m1), 'collection', (select collection_code from codes),
                (select id from public.hubs where city = 'Addis Ababa')) ->> 'ok')::boolean), 'collection confirmed at hub');
select test.ok((select status from public.matches where id = (select id from m1)) = 'delivered', 'delivered');

-- ── 24-hour window ──────────────────────────────────────────────────
select test.act_as(:A);
select test.expect_error($$select public.admin_release_payment((select id from public.payments where match_id = (select id from m1)))$$, '24-hour');
reset role;
select test.ok((select count(*) from public.release_due_payments()) = 0, 'job does not release within 24h of collection');
update public.handovers set handover_at = now() - interval '25 hours' where match_id = (select id from m1) and handover_type = 'collection';
set role authenticated;
select test.act_as(:S);
select test.expect_error($$select public.open_dispute((select id from m1), 'Item arrived damaged and wet')$$, 'window has closed');
select test.act_as(:A);
reset role;
select test.ok((select count(*) from public.release_due_payments() where payment_match_id = (select id from m1)) = 1, 'job releases a payment 24h after collection');
select test.ok((select count(*) from public.release_due_payments()) = 0, 'job is idempotent');
select test.ok((select count(*) >= 1 from public.audit_log where action = 'auto_released'), 'automatic release is audited');
set role authenticated;
select test.act_as(:A);
select test.expect_error($$select public.release_due_payments()$$, 'permission denied');
select test.ok((select status = 'released' and released_at is not null from public.payments where match_id = (select id from m1)), 'escrow released');

-- Reviews after delivery
select test.act_as(:S);
insert into public.reviews (match_id, reviewer_id, reviewee_id, rating, comment) values ((select id from m1), auth.uid(), auth.uid(), 5, 'Great');
select test.ok((select avg_rating = 5 and kyc_verified from public.public_profiles where id = :T), 'public profile rating + verified');

-- ── Dispute → refund restores capacity ──────────────────────────────
create temp table m2 as select public.create_match('10000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000002') as id;
select test.accept((select id from m2));
select test.ok((select remaining_kg from public.trips where id = '10000000-0000-0000-0000-000000000001') = 6, 'second reservation');
select test.act_as(:A);
select public.admin_mark_payment_held((select id from public.payments where match_id = (select id from m2)), 'bank_transfer', 'BT-002');
select test.act_as(:S);
select public.open_dispute((select id from m2), 'Traveller has not responded for 5 days');
select test.ok((select status from public.matches where id = (select id from m2)) = 'disputed', 'match disputed');
select test.act_as(:A);
select public.resolve_dispute((select id from public.disputes where match_id = (select id from m2)), 'resolved_sender', 'Refund approved');
select test.ok((select status from public.payments where match_id = (select id from m2)) = 'refunded', 'payment refunded');
select test.ok((select status from public.matches where id = (select id from m2)) = 'refunded', 'match refunded');
select test.ok((select remaining_kg from public.trips where id = '10000000-0000-0000-0000-000000000001') = 7, 'capacity restored');
select test.ok((select status from public.items where id = '20000000-0000-0000-0000-000000000002') = 'open', 'item reopened');

-- ── Suspension blocks access and matching ───────────────────────────
select test.expect_error($$select public.admin_set_account_status('00000000-0000-0000-0000-0000000000b1', 'suspended', '')$$, 'reason is required');
select public.admin_set_account_status(:S, 'suspended', 'Chargeback investigation');
select test.ok((select status_changed_by = :A and status_changed_at is not null from public.users where id = :S), 'status_changed_by recorded');
select test.act_as(:S);
select test.ok((select count(*) from public.items) = 0 and (select count(*) from public.users) = 0, 'suspended user sees nothing');
select test.expect_error($$select public.create_match('10000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000002')$$, 'active account');
select test.act_as(:A);
select public.admin_set_account_status(:S, 'active', 'Investigation closed');

-- ── Anonymous visitors ──────────────────────────────────────────────
reset role;
set role anon;
select test.act_as(null);
select test.ok((select count(*) from public.trips) = 1, 'anon sees open trips');
select test.ok((select count(*) from public.hubs) = 1, 'anon sees only active hubs (Addis Ababa)');
select test.expect_error($$select * from public.users$$, 'permission denied');
select test.expect_error($$select * from public.payments$$, 'permission denied');

-- ── Audit trail ─────────────────────────────────────────────────────
reset role;
select test.ok((select count(*) from public.audit_log where entity_type = 'payment' and action = 'status_changed') >= 4, 'payment status changes audited');
select test.ok((select count(*) from public.audit_log where entity_type = 'user' and action = 'account_status_changed' and performed_by = :A) = 2, 'suspension audited with admin');
select test.ok((select count(*) from public.audit_log where action = 'handover_code_failed') = 1, 'failed code audited');
select test.ok((select count(*) from public.audit_log where metadata::text like '%signature_data%') = 0, 'signatures not copied into audit');

-- ── 0600: parcels a traveller could carry ───────────────────────────
reset role;
set role authenticated;
select test.act_as(:T);
insert into public.trips (id, traveler_id, departure_city, destination_city, flight_date, available_kg, price_per_kg)
values ('10000000-0000-0000-0000-0000000000f1', auth.uid(), 'London', 'Addis Ababa', current_date + 5, 4, 6);
select test.act_as(:S);
insert into public.items (id, sender_id, description, weight_kg, destination_city, prohibited_items_ack)
values ('20000000-0000-0000-0000-0000000000f1', auth.uid(), 'Small parcel for Addis', 2, 'addis ababa ', true),
       ('20000000-0000-0000-0000-0000000000f2', auth.uid(), 'Parcel for Dubai', 2, 'Dubai', true),
       ('20000000-0000-0000-0000-0000000000f3', auth.uid(), 'Heavy parcel for Addis', 9, 'Addis Ababa', true);
select test.expect_error($$select * from public.open_items_for_trip('10000000-0000-0000-0000-0000000000f1')$$, 'Trip not found');
select test.act_as(:T);
select test.ok((select array_agg(item_id) from public.open_items_for_trip('10000000-0000-0000-0000-0000000000f1'))
               @> array['20000000-0000-0000-0000-0000000000f1'::uuid], 'traveller sees fitting parcel to same destination');
select test.ok(not exists (select 1 from public.open_items_for_trip('10000000-0000-0000-0000-0000000000f1')
               where item_id in ('20000000-0000-0000-0000-0000000000f2', '20000000-0000-0000-0000-0000000000f3')), 'other destinations and too-heavy parcels hidden');
select test.ok(not exists (select 1 from public.open_items_for_trip('10000000-0000-0000-0000-0000000000f1') where sender_name ~ '@'), 'no sender contact details exposed');
-- Traveller accepts the parcel: same rules as a sender booking.
create temp table m_offer as select public.create_match('10000000-0000-0000-0000-0000000000f1', '20000000-0000-0000-0000-0000000000f1') as id;
select test.ok((select status = 'pending_payment' and agreed_price = 12 from public.matches where id = (select id from m_offer)), 'traveller-initiated match pending payment');
-- Either party can cancel before payment; capacity comes back.
update public.matches set status = 'cancelled' where id = (select id from m_offer);
select test.ok((select remaining_kg from public.trips where id = '10000000-0000-0000-0000-0000000000f1') = 4, 'declined offer returns capacity');
-- ── Payment details: admins edit, members only read active ones ─────
set role authenticated;
select test.act_as(:S);
select test.expect_error($$insert into public.payment_accounts (method, label, details) values ('bank_transfer', 'Fake', 'Sort 00-00-00')$$, 'row-level security');
select test.act_as(:A);
insert into public.payment_accounts (method, currency, label, details, active) values
  ('bank_transfer', 'GBP', 'UK bank', 'Sort code 00-00-00', true),
  ('telebirr', null, 'Old telebirr', '0911 000000', false);
update public.payment_accounts set details = 'Sort code 11-11-11' where label = 'UK bank';
select test.ok((select count(*) from public.audit_log where entity_type = 'payment_account') >= 3, 'payment detail changes are audited');
select test.act_as(:S);
select test.ok((select count(*) from public.payment_accounts where label in ('UK bank', 'Old telebirr')) = 1, 'members see only active payment details');
select test.ok((select count(*) from public.payment_accounts where label like 'Zareguzo%') = 4, 'members see only the 4 active launch accounts');
select test.ok((select count(*) from public.payment_accounts where method = 'cash') = 2, 'UK and Addis cash options active, US hidden');
update public.payment_accounts set details = 'Hacked' where label = 'UK bank';
select test.ok((select details from public.payment_accounts where label = 'UK bank') = 'Sort code 11-11-11', 'members cannot change payment details');
reset role;


-- ── Traveller payout details ────────────────────────────────────────
set role authenticated;
select test.act_as(:T);
insert into public.payout_details (user_id, method, currency, account_name, details)
values (:S, 'bank_transfer', 'GBP', '  Tsehay A. ', 'Sort code 22-22-22, account 12345678');
select test.ok((select user_id = :T and account_name = 'Tsehay A.' from public.payout_details), 'owner always set to the caller, name trimmed');
select test.expect_error($$update public.payout_details set user_id = '00000000-0000-0000-0000-0000000000b1'$$, 'cannot be moved|row-level security');
select test.act_as(:S);
select test.ok((select count(*) from public.payout_details) = 0, 'others cannot read payout details');
update public.payout_details set details = 'Pay me instead';
select test.act_as(:A);
select test.ok((select details from public.payout_details where user_id = :T) = 'Sort code 22-22-22, account 12345678', 'admin reads them; nobody else changed them');
update public.payout_details set details = 'Admin edit';
select test.ok((select details from public.payout_details where user_id = :T) = 'Sort code 22-22-22, account 12345678', 'even admins cannot change them');
reset role;
select test.ok((select count(*) >= 1 from public.audit_log where entity_type = 'payout_details'), 'payout details are audited');

-- ── Analytics ───────────────────────────────────────────────────────
insert into public.analytics_events (kind, name, visitor, device, locale) values
  ('pageview', '/', 'v1', 'mobile', 'en'), ('pageview', '/signup', 'v1', 'mobile', 'en'),
  ('pageview', '/routes/london-to-addis-ababa', 'v2', 'desktop', 'am'), ('event', 'signup_completed', null, null, null);
set role authenticated;
select test.act_as(:S);
select test.ok((select count(*) from public.analytics_events) = 0, 'members cannot read analytics');
select test.expect_error($$select public.analytics_summary(30)$$, 'Admins only');
select test.expect_error($$insert into public.analytics_events (kind, name) values ('pageview', '/x')$$, 'row-level security|permission denied');
select test.act_as(:A);
select test.ok((select (public.analytics_summary(30) ->> 'visitors')::int = 2 and (public.analytics_summary(30) -> 'funnel' ->> 'signups')::int = 1), 'admin summary counts visitors and sign-ups');
reset role;

-- ── Blog ────────────────────────────────────────────────────────────
set role authenticated;
select test.act_as(:S);
select test.expect_error($$insert into public.blog_posts (slug, title_en, excerpt_en, body_en) values ('x-post', 'Title', 'An excerpt here', 'A body that is long enough')$$, 'row-level security');
select test.act_as(:A);
insert into public.blog_posts (slug, title_en, excerpt_en, body_en) values ('draft-post', 'Draft', 'An excerpt here', 'A body that is long enough');
insert into public.blog_posts (slug, title_en, excerpt_en, body_en, status, published_at) values ('live-post', 'Live', 'An excerpt here', 'A body that is long enough', 'published', now() - interval '1 minute');
select test.expect_error($$insert into public.blog_posts (slug, title_en, excerpt_en, body_en) values ('Bad Slug', 'Title', 'An excerpt here', 'A body that is long enough')$$, 'check constraint');
select test.act_as(:S);
select test.ok((select string_agg(slug, ',') from public.blog_posts) = 'live-post', 'members see only published posts');
update public.blog_posts set title_en = 'Hacked';
reset role;
select test.ok(not exists (select 1 from public.blog_posts where title_en = 'Hacked'), 'members cannot edit posts');
set role authenticated;
set role anon;
select test.ok((select count(*) from public.blog_posts) = 1, 'visitors see published posts');
reset role;
select test.ok(exists (select 1 from public.audit_log where entity_type = 'blog_post'), 'blog changes are audited');

-- ── Housekeeping: past trips, unpaid bookings, reminders ────────────
reset role;
insert into public.trips (id, traveler_id, departure_city, destination_city, flight_date, available_kg, remaining_kg, price_per_kg, currency) values
  ('30000000-0000-0000-0000-000000000001', :T, 'London', 'Addis Ababa', current_date + 1, 20, 14, 5, 'GBP'),
  ('30000000-0000-0000-0000-000000000002', :T, 'London', 'Addis Ababa', current_date - 2, 10, 10, 5, 'GBP');
insert into public.items (id, sender_id, description, weight_kg, prohibited_items_ack, status) values
  ('40000000-0000-0000-0000-000000000001', :S, 'Old unpaid', 2, true, 'matched'),
  ('40000000-0000-0000-0000-000000000002', :S, 'Reminder due', 2, true, 'matched'),
  ('40000000-0000-0000-0000-000000000003', :S, 'Paid, flying tomorrow', 2, true, 'matched'),
  ('40000000-0000-0000-0000-000000000004', :S, 'Says paid', 2, true, 'matched');
insert into public.matches (id, trip_id, item_id, traveler_id, sender_id, agreed_weight_kg, agreed_price, currency, status, created_at) values
  ('50000000-0000-0000-0000-000000000001', '30000000-0000-0000-0000-000000000001', '40000000-0000-0000-0000-000000000001', :T, :S, 2, 10, 'GBP', 'pending_payment', now() - interval '25 hours'),
  ('50000000-0000-0000-0000-000000000002', '30000000-0000-0000-0000-000000000001', '40000000-0000-0000-0000-000000000002', :T, :S, 2, 10, 'GBP', 'pending_payment', now() - interval '13 hours'),
  ('50000000-0000-0000-0000-000000000003', '30000000-0000-0000-0000-000000000001', '40000000-0000-0000-0000-000000000003', :T, :S, 2, 10, 'GBP', 'paid_escrow', now() - interval '3 days'),
  ('50000000-0000-0000-0000-000000000004', '30000000-0000-0000-0000-000000000001', '40000000-0000-0000-0000-000000000004', :T, :S, 2, 10, 'GBP', 'pending_payment', now() - interval '60 hours');
insert into public.payments (match_id, payer_id, payee_id, amount, currency, method, sender_reported_paid_at)
values ('50000000-0000-0000-0000-000000000004', :S, :T, 10, 'GBP', 'bank_transfer', now() - interval '50 hours');
create temp table hk as select public.run_housekeeping(24) as r;
select test.ok((select r -> 'cancelled' = '["50000000-0000-0000-0000-000000000001"]'::jsonb from hk), 'unpaid booking cancelled after 24 hours (not the one reported paid)');
select test.ok((select status = 'cancelled' and auto_cancelled_at is not null from public.matches where id = '50000000-0000-0000-0000-000000000001')
           and (select status = 'open' from public.items where id = '40000000-0000-0000-0000-000000000001')
           and (select remaining_kg = 16 from public.trips where id = '30000000-0000-0000-0000-000000000001'), 'cancelling reopens the item and returns the space');
select test.ok((select r -> 'payment_reminders' = '["50000000-0000-0000-0000-000000000002"]'::jsonb from hk), 'payment reminder after 12 hours');
select test.ok((select r -> 'dropoff_reminders' = '["50000000-0000-0000-0000-000000000003"]'::jsonb from hk), 'drop-off reminder the day before the flight');
select test.ok((select status = 'completed' from public.trips where id = '30000000-0000-0000-0000-000000000002'), 'past trip with no bookings is completed');
select test.ok((select status from public.matches where id = '50000000-0000-0000-0000-000000000004') = 'pending_payment', 'booking the sender reported as paid is kept');
select test.ok((select r -> 'payment_reminders' = '[]'::jsonb and r -> 'dropoff_reminders' = '[]'::jsonb and r -> 'cancelled' = '[]'::jsonb from (select public.run_housekeeping(24) as r) x), 'reminders are sent once');
set role authenticated;
select test.act_as(:A);
select test.expect_error($$select public.run_housekeeping()$$, 'permission denied');
reset role;

-- ── Referrals ───────────────────────────────────────────────────────
set role authenticated;
select test.act_as(:T);
create temp table rc as select public.my_referral_code() as code;
grant select on rc to authenticated;
select test.ok((select code ~ '^[A-HJ-NP-Z2-9]{8}$' from rc), 'member gets an 8-character code');
select test.ok((select public.my_referral_code() = code from rc), 'the code stays the same');
select test.expect_error($$insert into public.referral_codes (user_id, code) values (auth.uid(), 'AAAAAAAA')$$, 'permission denied');
select test.expect_error($$select public.apply_referral('00000000-0000-0000-0000-0000000000b1', 'X')$$, 'permission denied');
reset role;
select test.ok((select public.referral_inviter(lower(code)) is not null from rc), 'invite page finds the inviter (code not case-sensitive)');
select test.ok(public.referral_inviter('ZZZZZZZZ') is null, 'unknown code shows no inviter');
select test.ok((select public.apply_referral(:T, code) = false from rc), 'nobody can refer themselves');
select test.ok((select public.apply_referral(:S, code) from rc), 'sign-up from an invite link is recorded');
select test.ok((select public.apply_referral(:S, code) = false from rc), 'a member is only referred once');
select test.ok((select referrer_id = :T from public.referrals where referred_id = :S), 'referral points at the inviter');
select test.ok(exists (select 1 from public.audit_log where entity_id = :S and action = 'referred_by'), 'referral is audited');
set role authenticated;
select test.act_as(:T);
select test.ok((public.my_referral_stats() ->> 'joined')::int = 1, 'inviter sees 1 person joined');
select test.act_as(:H);
select test.ok((select count(*) from public.referrals) = 0 and (select count(*) from public.referral_codes) = 0, 'other members see no referrals or codes');
select test.act_as(:A);
select test.ok((select count(*) from public.referrals) = 1, 'admins see referrals');
reset role;

-- ── Traveller profiles and review moderation ────────────────────────
reset role;
update public.users set kyc_status = 'approved', role = 'traveler' where id = :T;
create temp table tp_match as
  select m.id from public.matches m where m.traveler_id = :T and m.sender_id = :S and m.status = 'delivered' limit 1;
grant select on tp_match to authenticated, anon;
select test.ok((select count(*) from tp_match) = 1, 'a delivered booking exists for the profile test');
insert into public.reviews (match_id, reviewer_id, reviewee_id, rating, comment)
select id, :S, :T, 4, 'Friendly and on time' from tp_match
on conflict (match_id, reviewer_id) do update set rating = 4, comment = 'Friendly and on time', hidden_at = null;
set role anon;
select test.ok((public.traveller_profile(:T) ->> 'deliveries_completed')::int >= 1, 'anyone can see a verified traveller''s deliveries');
select test.ok((public.traveller_profile(:T) -> 'reviews') @> '[{"comment": "Friendly and on time"}]'::jsonb, 'profile shows review comments');
select test.ok(public.traveller_profile(:S) is null, 'senders have no public traveller profile');
reset role;
set role authenticated;
select test.act_as(:S);
select test.expect_error($$select public.admin_set_review_hidden((select r.id from public.reviews r join tp_match t on t.id = r.match_id where r.reviewer_id = '00000000-0000-0000-0000-0000000000b1'), true, 'x')$$, 'Only admins');
select test.act_as(:A);
select test.expect_error($$select public.admin_set_review_hidden((select r.id from public.reviews r join tp_match t on t.id = r.match_id where r.reviewer_id = '00000000-0000-0000-0000-0000000000b1'), true, ' ')$$, 'Give a reason');
select public.admin_set_review_hidden((select r.id from public.reviews r join tp_match t on t.id = r.match_id where r.reviewer_id = :S), true, 'Contains a phone number');
reset role;
select test.act_as(null);
set role anon;
select test.ok(not ((public.traveller_profile(:T) -> 'reviews') @> '[{"comment": "Friendly and on time"}]'::jsonb), 'hidden review leaves the profile');
select test.ok(not exists (select 1 from public.reviews r join tp_match t on t.id = r.match_id where r.reviewer_id = :S), 'the public can''t read a hidden review');
reset role;
select test.ok(exists (select 1 from public.audit_log where entity_id = :T and action = 'review_hidden'), 'hiding a review is audited');
-- A member who switched to sender after posting a trip keeps a profile.
reset role;
select test.act_as(null);
update public.users set role = 'sender' where id = :T;
select test.ok(public.traveller_profile(:T) is not null, 'member who posted trips keeps a profile after switching to sender');
update public.users set role = 'traveler' where id = :T;

-- ── Route alerts ────────────────────────────────────────────────────
reset role;
select test.act_as(null);
update public.users set kyc_status = 'approved', visa_status_confirmed = true, route_document_valid_confirmed = true where id = :T;
select test.act_as(:S);
set role authenticated;
insert into public.route_alerts (id, user_id, departure_city, date_from, date_to, min_kg)
values ('70000000-0000-0000-0000-000000000001', auth.uid(), 'london', current_date, current_date + 30, 3);
select test.expect_error($$insert into public.route_alerts (user_id, departure_city) values ('00000000-0000-0000-0000-0000000000a1', 'London')$$, 'row-level security');
select test.expect_error($$insert into public.route_alerts (user_id, departure_city, date_from, date_to) values (auth.uid(), 'London', current_date - 9, current_date - 2)$$, 'already passed');
update public.route_alerts set notified_count = 99 where id = '70000000-0000-0000-0000-000000000001';
select test.ok((select notified_count from public.route_alerts where id = '70000000-0000-0000-0000-000000000001') = 0, 'members cannot change alert counters');
select test.expect_error($$select public.claim_route_alert_hits(null)$$, 'permission denied');
reset role;
select test.act_as(:T);
set role authenticated;
select test.ok((select count(*) from public.route_alerts) = 0, 'other members cannot see someone''s alerts');
reset role;
select test.act_as(null);
insert into public.trips (id, traveler_id, departure_city, flight_date, available_kg, price_per_kg, currency)
values ('70000000-0000-0000-0000-0000000000f1', :T, 'London', current_date + 5, 10, 8, 'GBP'),
       ('70000000-0000-0000-0000-0000000000f2', :T, 'London', current_date + 60, 10, 8, 'GBP'),
       ('70000000-0000-0000-0000-0000000000f3', :T, 'Manchester', current_date + 5, 10, 8, 'GBP'),
       ('70000000-0000-0000-0000-0000000000f4', :T, 'London', current_date + 5, 2, 8, 'GBP');
select test.ok((select count(*) from jsonb_array_elements(public.claim_route_alert_hits('70000000-0000-0000-0000-0000000000f1')) e
                 where e->>'user_id' = '00000000-0000-0000-0000-0000000000b1' and e->>'trip_id' = '70000000-0000-0000-0000-0000000000f1') = 1,
               'a matching new trip is found for the alert');
select test.ok(jsonb_array_length(public.claim_route_alert_hits(null)) = 0, 'each trip is sent once; wrong city, date or weight do not match');
select test.ok((select notified_count from public.route_alerts where id = '70000000-0000-0000-0000-000000000001') = 1, 'alert counter updated');
update public.route_alerts set active = false where id = '70000000-0000-0000-0000-000000000001';
insert into public.trips (id, traveler_id, departure_city, flight_date, available_kg, price_per_kg, currency)
values ('70000000-0000-0000-0000-0000000000f5', :T, 'London', current_date + 6, 10, 8, 'GBP');
select test.ok(jsonb_array_length(public.claim_route_alert_hits(null)) = 0, 'paused alerts are not notified');

-- ── Unread chat emails ──────────────────────────────────────────────
reset role;
select test.act_as(null);
insert into public.messages (id, match_id, sender_id, body, sent_at) values
  ('80000000-0000-0000-0000-000000000001', '50000000-0000-0000-0000-000000000003', :T, 'Where shall we meet?', now() - interval '20 minutes'),
  ('80000000-0000-0000-0000-000000000002', '50000000-0000-0000-0000-000000000003', :T, 'I am at the hub', now() - interval '18 minutes'),
  ('80000000-0000-0000-0000-000000000003', '50000000-0000-0000-0000-000000000003', :S, 'Just sent', now() - interval '2 minutes');
select test.ok((select count(*) from jsonb_array_elements(public.claim_unread_chat_emails()) e
                 where e->>'recipient_id' = '00000000-0000-0000-0000-0000000000b1' and (e->>'count')::int = 2
                   and e->>'match_id' = '50000000-0000-0000-0000-000000000003') = 1,
               'one email for 2 messages unread over 15 minutes');
select test.ok(not exists (select 1 from jsonb_array_elements(public.claim_unread_chat_emails()) e where e->>'match_id' = '50000000-0000-0000-0000-000000000003'),
               'no repeat email for the same messages, and messages under 15 minutes wait');
insert into public.messages (match_id, sender_id, body, sent_at) values
  ('50000000-0000-0000-0000-000000000003', :T, 'Hello again', now() - interval '16 minutes');
select test.ok(not exists (select 1 from jsonb_array_elements(public.claim_unread_chat_emails()) e where e->>'match_id' = '50000000-0000-0000-0000-000000000003' and e->>'recipient_id' = '00000000-0000-0000-0000-0000000000b1'),
               'at most one email per conversation per hour');
update public.messages set read_at = now() where id = '80000000-0000-0000-0000-000000000003';
set role authenticated;
select test.expect_error($$select public.claim_unread_chat_emails()$$, 'permission denied');
reset role;

-- ── Account deletion ────────────────────────────────────────────────
reset role;
select test.act_as(null);
select test.ok((public.account_deletion_blockers(:S) ->> 'active_bookings')::int > 0, 'a sender with bookings in progress is blocked');
select test.expect_error($$select public.delete_account('00000000-0000-0000-0000-0000000000b1')$$, 'Finish your bookings');
select test.expect_error($$select public.delete_account('00000000-0000-0000-0000-00000000000a')$$, 'Staff accounts');
-- A fresh member with an open item, an alert and payout details can delete.
insert into auth.users (id, email) values ('90000000-0000-0000-0000-000000000001', 'leaving@example.com');
update public.users set full_name = 'Leaving Person', phone = '+447700900999', role = 'traveler' where id = '90000000-0000-0000-0000-000000000001';
insert into public.items (id, sender_id, description, weight_kg, prohibited_items_ack, photo_urls)
values ('90000000-0000-0000-0000-0000000000a1', '90000000-0000-0000-0000-000000000001', 'Spare shoes', 2, true, '{items/x.jpg}');
insert into public.route_alerts (user_id, departure_city) values ('90000000-0000-0000-0000-000000000001', 'London');
insert into public.payout_details (user_id, method, currency, account_name, details) values ('90000000-0000-0000-0000-000000000001', 'bank_transfer', 'GBP', 'L Person', 'Sort 00-00-00 Acc 12345678');
set role authenticated;
select test.act_as('90000000-0000-0000-0000-000000000001');
select test.ok((public.my_account_deletion_blockers() ->> 'active_bookings')::int = 0, 'members can check their own blockers');
select test.expect_error($$select public.delete_account(auth.uid())$$, 'permission denied');
reset role;
select test.act_as(null);
select test.ok((public.delete_account('90000000-0000-0000-0000-000000000001') -> 'items') = '["items/x.jpg"]'::jsonb, 'files to remove are returned');
select test.ok((select full_name = 'Deleted member' and phone is null and email like 'deleted+%' and account_status = 'suspended' and deleted_at is not null
                  from public.users where id = '90000000-0000-0000-0000-000000000001'), 'member anonymised and blocked');
select test.ok(not exists (select 1 from public.route_alerts where user_id = '90000000-0000-0000-0000-000000000001')
               and not exists (select 1 from public.payout_details where user_id = '90000000-0000-0000-0000-000000000001')
               and (select status = 'cancelled' and photo_urls = '{}' from public.items where id = '90000000-0000-0000-0000-0000000000a1'),
               'alerts and payout details removed, open item cancelled');
select test.ok(exists (select 1 from public.audit_log where entity_id = '90000000-0000-0000-0000-000000000001' and action = 'account_deleted'), 'deletion is audited');
select test.expect_error($$select public.delete_account('90000000-0000-0000-0000-000000000001')$$, 'already deleted');

-- ── Recipient details ───────────────────────────────────────────────
reset role;
select test.act_as(null);
update public.matches set contact_revealed_at = null where id = '50000000-0000-0000-0000-000000000003';
set role authenticated;
select test.act_as(:S);
select test.ok((public.set_match_recipient('50000000-0000-0000-0000-000000000003', 'Selam Bekele', '+251 911 000 111', 'Selam@Example.com') ->> 'email') = 'selam@example.com', 'sender names the recipient');
select test.expect_error($$select public.set_match_recipient('50000000-0000-0000-0000-000000000003', 'X', '+251 911 000 111')$$, 'check');
select test.ok(length(public.get_match_recipient('50000000-0000-0000-0000-000000000003') ->> 'track_token') = 64, 'sender sees the tracking token');
select test.expect_error($$select * from public.match_recipients$$, 'permission denied');
reset role;
select test.act_as(:T);
set role authenticated;
select test.ok((select r ->> 'full_name' = 'Selam Bekele' and r ->> 'phone' is null and r ->> 'track_token' is null
                  from (select public.get_match_recipient('50000000-0000-0000-0000-000000000003') r) x), 'traveller sees the name but not yet the phone');
select test.expect_error($$select public.set_match_recipient('50000000-0000-0000-0000-000000000003', 'Someone Else', '+251 911 000 222')$$, 'Only the sender');
reset role;
select test.act_as(:O);
set role authenticated;
select test.ok(public.get_match_recipient('50000000-0000-0000-0000-000000000003') is null, 'other members see nothing');
reset role;
select test.act_as(null);
set role anon;
select test.ok(has_function_privilege('anon', 'public.recipient_tracking(text)', 'execute'), 'anyone with the link can open tracking');
reset role;
select test.ok((with tok as (select track_token from public.match_recipients where match_id = '50000000-0000-0000-0000-000000000003')
                select (public.recipient_tracking((select track_token from tok)) ->> 'recipient') = 'Selam'), 'tracking returns the booking for the token');
set role anon;
select test.ok(public.recipient_tracking(repeat('0', 64)) is null, 'a wrong token shows nothing');
reset role;

-- ── Email settings ──────────────────────────────────────────────────
reset role;
select test.act_as(:S);
set role authenticated;
update public.users set email_route_alerts = false, email_news = true where id = auth.uid();
reset role;
select test.ok((select not email_route_alerts and email_news and email_news_consent_at is not null from public.users where id = :S), 'members change their own email settings; news consent time recorded');
select test.act_as(:S);
set role authenticated;
update public.users set email_news = false where id = auth.uid();
update public.users set email_chat_reminders = false where id = :O;
reset role;
select test.ok((select email_news_consent_at is null from public.users where id = :S), 'withdrawing news consent clears the time');
select test.ok((select email_chat_reminders from public.users where id = :O), 'members cannot change other members'' settings');

-- ── Business enquiries ──────────────────────────────────────────────
reset role;
select test.act_as(null);
insert into public.business_enquiries (id, company, contact_name, email, frequency)
values ('91000000-0000-0000-0000-000000000001', 'Acme Pharma', 'Liya T', 'liya@acme.example', 'weekly');
set role anon;
select test.expect_error($$select * from public.business_enquiries$$, 'permission denied');
reset role;
select test.act_as(:S);
set role authenticated;
select test.ok((select count(*) from public.business_enquiries) = 0, 'members cannot see enquiries');
select test.expect_error($$insert into public.business_enquiries (company, contact_name, email) values ('Spam Ltd', 'Spam', 'x@y.zz')$$, 'permission denied');
reset role;
select test.act_as(:A);
set role authenticated;
select test.ok((select count(*) from public.business_enquiries) = 1, 'admins see enquiries');
update public.business_enquiries set status = 'contacted', admin_notes = 'Called Liya' where id = '91000000-0000-0000-0000-000000000001';
select test.expect_error($$update public.business_enquiries set email = 'other@acme.example' where id = '91000000-0000-0000-0000-000000000001'$$, 'cannot be edited');
reset role;
select test.ok((select status = 'contacted' and handled_by = :A and handled_at is not null from public.business_enquiries where id = '91000000-0000-0000-0000-000000000001'), 'handling is stamped with who and when');
select test.ok(exists (select 1 from public.audit_log where entity_id = '91000000-0000-0000-0000-000000000001' and action = 'enquiry_updated'), 'enquiry changes are audited');

-- ── Sender ratings ──────────────────────────────────────────────────
reset role;
select test.act_as(null);
delete from public.reviews r using tp_match t where r.match_id = t.id and r.reviewer_id = :T;
set role authenticated;
select test.act_as(:T);
insert into public.reviews (match_id, reviewer_id, reviewee_id, rating, comment, tags)
select id, auth.uid(), auth.uid(), 5, 'Packed perfectly', '{packed_well,on_time}' from tp_match;
select test.expect_error($$insert into public.reviews (match_id, reviewer_id, reviewee_id, rating, tags) select id, auth.uid(), auth.uid(), 4, '{rude}' from tp_match$$, 'reviews_tags_allowed');
select test.ok((select sender_avg_rating = 5 and sender_review_count >= 1 from public.public_profiles where id = :S), 'sender rating comes from bookings they sent');
select test.ok((public.sender_profile(:S) -> 'tag_counts' ->> 'packed_well')::int >= 1, 'sender profile counts quick tags');
select test.ok((public.sender_profile(:S) -> 'reviews') @> '[{"comment": "Packed perfectly"}]'::jsonb, 'sender profile shows comments');
select test.ok(not ((public.traveller_profile(:T) -> 'reviews') @> '[{"comment": "Packed perfectly"}]'::jsonb), 'a sender review is not counted on the traveller profile');
reset role;
select test.act_as(null);
set role anon;
select test.expect_error($$select public.sender_profile('00000000-0000-0000-0000-0000000000b1')$$, 'permission denied');
reset role;

-- ── Admin daily summary setting ─────────────────────────────────────
reset role;
select test.ok((select email_admin_summary from public.users where id = :A), 'admins get the daily summary by default');

-- ── Price suggestions ───────────────────────────────────────────────
reset role;
select test.act_as(null);
insert into public.trips (traveler_id, departure_city, destination_city, flight_date, available_kg, remaining_kg, price_per_kg, currency)
select :T, 'Testville', 'Addis Ababa', current_date + 10, 10, 10, p, 'SEK' from unnest(array[100, 120, 140, 160]) p;
set role authenticated;
select test.act_as(:S);
select test.ok((select r ->> 'scope' = 'route' and (r ->> 'count')::int = 4 and (r ->> 'median')::numeric = 130 from (select public.route_price_stats('testville', 'Addis Ababa', 'SEK') r) x), 'route price range from 3+ trips');
select test.ok(public.route_price_stats('Testville', 'Addis Ababa', 'ZAR') is null, 'no suggestion without enough trips');
reset role;
select test.act_as(null);
set role anon;
select test.expect_error($$select public.route_price_stats('Testville', 'Addis Ababa', 'SEK')$$, 'permission denied');
reset role;

-- ── Saved recipients and favourite travellers ───────────────────────
reset role;
select test.ok((select count(*) from public.saved_recipients where user_id = :S and full_name = 'Selam Bekele') = 1, 'naming a recipient saves them for next time');
set role authenticated;
select test.act_as(:S);
select test.ok((select count(*) from public.saved_recipients) >= 1, 'senders see their saved recipients');
insert into public.traveller_follows (follower_id, traveller_id) values (auth.uid(), :T);
select test.expect_error($$insert into public.traveller_follows (follower_id, traveller_id) values ('00000000-0000-0000-0000-0000000000d1', '00000000-0000-0000-0000-0000000000a1')$$, 'row-level security');
select test.expect_error($$insert into public.saved_recipients (user_id, full_name, phone) values (auth.uid(), 'Someone', '+251911000000')$$, 'permission denied');
reset role;
select test.act_as(:O);
set role authenticated;
select test.ok((select count(*) from public.saved_recipients) = 0 and (select count(*) from public.traveller_follows) = 0, 'members see only their own saved recipients and follows');
reset role;
select test.ok((select count(*) from public.traveller_follows where follower_id = :S and traveller_id = :T) = 1, 'follow saved');

-- ── China corridor currency ─────────────────────────────────────────
reset role;
select test.ok('CNY' = any(enum_range(null::public.currency_code)::text[]), 'CNY is a supported currency');
select test.ok('THB' = any(enum_range(null::public.currency_code)::text[]), 'THB is a supported currency');

-- ── Post notes ──────────────────────────────────────────────────────
reset role;
select test.ok(public.post_note_clean('   ') is null, 'blank note is stored as NULL');
select test.ok(public.post_note_clean(null) is null, 'missing note is NULL');
select test.ok(public.post_note_clean('Fragile, keep upright') = 'Fragile, keep upright', 'plain note kept as written');
select test.ok(public.post_note_clean('Call me on +44 7700 900123') not like '%7700%', 'phone masked in note');
select test.ok(public.post_note_clean('mail abebe@example.com please') not like '%@%', 'email masked in note');
select test.ok(public.post_note_clean('Before 3pm on 12/01') = 'Before 3pm on 12/01', 'times and dates are not masked');
select test.expect_error($$update public.items set sender_note = repeat('x', 301) where id = (select id from public.items limit 1)$$, 'items_sender_note_length');

-- ── Editing posts ───────────────────────────────────────────────────
reset role;
insert into public.items (id, sender_id, description, weight_kg, destination_city, prohibited_items_ack, status)
  values ('e1000000-0000-0000-0000-000000000001', :S, 'Edit test item', 2, 'Addis Ababa', true, 'open');
insert into public.trips (id, traveler_id, departure_city, destination_city, flight_date, available_kg, remaining_kg, price_per_kg, currency, status)
  values ('e2000000-0000-0000-0000-000000000001', :T, 'London', 'Addis Ababa', current_date + 30, 10, 10, 15, 'GBP', 'open');
set role authenticated;
select test.act_as(:S);
update public.items set description = 'Edited item', weight_kg = 3, sender_note = 'Keep upright' where id = 'e1000000-0000-0000-0000-000000000001';
select test.ok((select description from public.items where id = 'e1000000-0000-0000-0000-000000000001') = 'Edited item', 'sender edits an open item');
select test.expect_error($$update public.items set prohibited_items_ack = false where id = 'e1000000-0000-0000-0000-000000000001'$$, 'prohibited');
select test.act_as(:T);
update public.trips set flight_date = current_date + 31, price_per_kg = 14, traveller_note = 'Documents only' where id = 'e2000000-0000-0000-0000-000000000001';
select test.ok((select price_per_kg from public.trips where id = 'e2000000-0000-0000-0000-000000000001') = 14, 'traveller edits a trip with no bookings');
select test.expect_error($$update public.trips set flight_date = current_date - 1 where id = 'e2000000-0000-0000-0000-000000000001'$$, 'past');
reset role;
insert into public.matches (id, trip_id, item_id, traveler_id, sender_id, agreed_weight_kg, agreed_price, currency, status)
  values ('e3000000-0000-0000-0000-000000000001', 'e2000000-0000-0000-0000-000000000001', 'e1000000-0000-0000-0000-000000000001', :T, :S, 3, 42, 'GBP', 'pending_payment');
update public.items set status = 'matched' where id = 'e1000000-0000-0000-0000-000000000001';
set role authenticated;
select test.act_as(:T);
select test.expect_error($$update public.trips set price_per_kg = 20 where id = 'e2000000-0000-0000-0000-000000000001'$$, 'only the spare space');
update public.trips set available_kg = 12 where id = 'e2000000-0000-0000-0000-000000000001';
select test.ok((select available_kg from public.trips where id = 'e2000000-0000-0000-0000-000000000001') = 12, 'spare space can still change with bookings');
select test.expect_error($$update public.trips set status = 'cancelled' where id = 'e2000000-0000-0000-0000-000000000001'$$, 'has bookings');
select test.act_as(:S);
select test.expect_error($$update public.items set description = 'Sneaky' where id = 'e1000000-0000-0000-0000-000000000001'$$, 'can no longer be edited');
select test.act_as(:O);
update public.items set description = 'Not mine' where id = 'e1000000-0000-0000-0000-000000000001';
reset role;
select test.ok((select description from public.items where id = 'e1000000-0000-0000-0000-000000000001') = 'Edited item', 'others cannot edit');
reset role;
select test.ok(exists (select 1 from public.audit_log where entity_id = 'e2000000-0000-0000-0000-000000000001' and entity_type = 'trip'), 'trip edits are audited');
delete from public.matches where id = 'e3000000-0000-0000-0000-000000000001';

-- ── Text reminders ──────────────────────────────────────────────────
set role authenticated;
select test.act_as(:T);
update public.users set text_reminders = 'sms' where id = :T;
reset role;
select test.ok((select text_consent_at is not null from public.users where id = :T), 'consent time recorded');
set role authenticated;
select test.act_as(:T);
select test.expect_error($$update public.users set text_reminders = 'pigeon' where id = '00000000-0000-0000-0000-0000000000a1'$$, 'users_text_reminders_check');
select test.ok((select count(*) from public.text_logs) = 0, 'members cannot read text logs');
select test.expect_error($$select public.text_reminders_stop('+447700900000')$$, 'permission denied');
reset role;
update public.users set phone = '+44 7700 900123' where id = :T;
select test.ok(public.text_reminders_stop('447700900123') = 1, 'STOP turns reminders off');
select test.ok((select text_reminders = 'off' and text_consent_at is null from public.users where id = :T), 'off clears consent');

-- ── Collection photos ───────────────────────────────────────────────
reset role;
create temp table ptok as select track_token as t from public.match_recipients where match_id = '50000000-0000-0000-0000-000000000003';
grant select on ptok to public;
select test.ok((public.recipient_photo_check((select t from ptok)) ->> 'error') = 'not_collected', 'no photo before collection');
insert into public.handovers (match_id, handover_type, confirmed_by_user_id, handover_at)
  values ('50000000-0000-0000-0000-000000000003', 'collection', :T, now() - interval '1 hour');
select test.ok((public.recipient_photo_add((select t from ptok), '50000000-0000-0000-0000-000000000003/recipient-a.jpg') ->> 'ok')::boolean, 'recipient adds a photo after collection');
select test.expect_error($$insert into public.delivery_photos (match_id, path) values ('50000000-0000-0000-0000-000000000003', 'other/recipient-x.jpg')$$, 'check');
select public.recipient_photo_add((select t from ptok), '50000000-0000-0000-0000-000000000003/recipient-b.jpg');
select public.recipient_photo_add((select t from ptok), '50000000-0000-0000-0000-000000000003/recipient-c.jpg');
select test.ok((public.recipient_photo_add((select t from ptok), '50000000-0000-0000-0000-000000000003/recipient-d.jpg') ->> 'error') = 'limit', 'at most 3 photos');
select test.ok(jsonb_array_length(public.recipient_tracking((select t from ptok)) -> 'photo_paths') = 3, 'tracking lists the photos');
select test.ok((public.recipient_photo_check(repeat('0', 64)) ->> 'error') = 'not_found', 'wrong link cannot add photos');
set role authenticated;
select test.act_as(:S);
select test.ok((select count(*) from public.delivery_photos where match_id = '50000000-0000-0000-0000-000000000003') = 3, 'sender sees the photos');
select test.expect_error($$select public.recipient_photo_add(repeat('0', 64), 'x/recipient-y.jpg')$$, 'permission denied');
select test.expect_error($$insert into public.delivery_photos (match_id, path) values ('50000000-0000-0000-0000-000000000003', '50000000-0000-0000-0000-000000000003/recipient-z.jpg')$$, 'permission denied');
select test.act_as(:O);
select test.ok((select count(*) from public.delivery_photos) = 0, 'other members see no photos');
reset role;
update public.handovers set handover_at = now() - interval '8 days' where match_id = '50000000-0000-0000-0000-000000000003' and handover_type = 'collection';
delete from public.delivery_photos where path like '%/recipient-c.jpg';
select test.ok((public.recipient_photo_check((select t from ptok)) ->> 'error') = 'too_late', 'no photos after 7 days');

-- ── Payout tracking ─────────────────────────────────────────────────
reset role;
create temp table pay1 as select id from public.payments where match_id = (select id from m1);
grant select on pay1 to public;
set role authenticated;
select test.act_as(:T);
select test.expect_error($$select public.record_payout((select id from pay1), current_date, 'bank_transfer', 'BACS-123')$$, 'Only admins');
select test.act_as(:A);
select test.expect_error($$select public.record_payout((select id from pay1), current_date + 1, 'bank_transfer', 'BACS-123')$$, 'between the release date and today');
select test.expect_error($$select public.record_payout((select id from pay1), current_date, 'pigeon', 'BACS-123')$$, 'check');
select test.expect_error($$select public.record_payout((select id from pay1), current_date, 'bank_transfer', 'BACS-123', 99999)$$, 'not valid');
select test.ok((public.record_payout((select id from pay1), current_date, 'bank_transfer', 'BACS-123') ->> 'corrected') = 'false', 'admin records the payout');
select test.ok((select amount = (select amount - platform_fee from public.payments where id = (select id from pay1)) from public.payouts where payment_id = (select id from pay1)), 'amount defaults to the traveller''s share');
select test.ok((public.record_payout((select id from pay1), current_date, 'telebirr', 'TB-999') ->> 'corrected') = 'true', 'admin can correct it');
select test.ok((select count(*) = 1 and bool_and(reference = 'TB-999') from public.payouts where payment_id = (select id from pay1)), 'one payout per payment');
select test.ok(exists (select 1 from public.audit_log where entity_id = (select id from pay1) and action = 'payout_corrected'), 'corrections are audited');
select test.expect_error($$insert into public.payouts (payment_id, match_id, traveller_id, amount, currency, method, reference, paid_on) values ((select id from pay1), (select id from m1), auth.uid(), 1, 'GBP', 'other', 'xx', current_date)$$, 'permission denied');
select test.act_as(:T);
select test.ok((select count(*) from public.payouts) = 1, 'traveller sees their payout');
select test.act_as(:S);
select test.ok((select count(*) from public.payouts) = 0, 'sender does not see the traveller''s payout');
reset role;

-- ── Two-step login for admins ───────────────────────────────────────
set role authenticated;
select test.act_as(:A, 'aal1');
select test.ok(not public.is_admin(), 'admin with only a password is not an admin');
select test.ok((select count(*) from public.users) = 1, 'password-only admin sees only their own profile');
select test.ok((select count(*) from public.payout_details) = 0, 'password-only admin cannot read bank details');
select test.ok((select count(*) from public.kyc_documents) = 0, 'password-only admin cannot read ID documents');
select test.expect_error($$select public.record_payout((select id from pay1), current_date, 'bank_transfer', 'BACS-1')$$, 'Only admins');
select test.act_as(:A, 'aal2');
select test.ok(public.is_admin(), 'admin after the second step is an admin');
select test.ok((select count(*) from public.users) > 1, 'two-step admin sees members');
select test.act_as(:T, 'aal1');
select test.ok((select count(*) from public.trips where traveler_id = :T) >= 1, 'members are unaffected by the second step');
reset role;

-- ── Support tickets ─────────────────────────────────────────────────
reset role;
create temp table st_m as select id from public.matches where sender_id = :S limit 1;
create temp table st_other as select id from public.matches where sender_id <> :S and traveler_id <> :S limit 1;
grant select on st_m, st_other to authenticated;
set role authenticated;
select test.act_as(:S);
select test.ok((public.support_ticket_create('payment', 'Paid but not showing', 'I paid by bank transfer yesterday.', (select id from st_m))).status = 'open', 'a member opens a request about their booking');
select test.expect_error($$select public.support_ticket_create('payment', 'Not my booking', 'Help please', gen_random_uuid())$$, 'not yours');
select test.ok((select count(*) from public.support_messages) = 1, 'member sees their own message');
create temp table st_t as select id from public.support_tickets where user_id = :S limit 1;
select test.act_as(:T);
select test.ok((select count(*) from public.support_tickets) = 0, 'other members cannot see the request');
select test.expect_error($$select public.support_reply((select id from st_t), 'sneaky reply')$$, 'not found');
select test.expect_error($$select public.support_set_status((select id from st_t), 'closed')$$, 'not found');
select test.act_as(:A, 'aal1');
select test.expect_error($$select public.support_reply((select id from st_t), 'password-only admin')$$, 'not found');
select test.act_as(:A);
select test.ok((public.support_reply((select id from st_t), 'Thanks, we have found your payment.')).status = 'answered', 'admin reply marks it answered');
select test.ok((select from_team from public.support_messages where body like 'Thanks, we have found%') = true, 'admin reply is from the team');
select test.act_as(:S);
select test.expect_error($$select public.support_set_status((select id from st_t), 'answered')$$, 'not found');
select test.ok((public.support_reply((select id from st_t), 'Great, thank you!')).status = 'open', 'member reply reopens it');
select test.ok((public.support_set_status((select id from st_t), 'closed')).status = 'closed', 'member can close their own request');
select test.ok((public.support_reply((select id from st_t), 'One more thing')).status = 'open', 'replying to a recently closed request reopens it');
reset role;
update public.support_tickets set status = 'closed', closed_at = now() - interval '31 days' where id = (select id from st_t);
set role authenticated;
select test.act_as(:S);
select test.expect_error($$select public.support_reply((select id from st_t), 'Late reply')$$, 'closed');
select test.ok((select count(*) from (select public.support_ticket_create('other', 'Question ' || g, 'Hello there', null) from generate_series(1, 4) g) x) = 4, 'up to 5 requests a day');
select test.expect_error($$select public.support_ticket_create('other', 'One too many', 'Hello there', null)$$, 'a lot of requests');
reset role;

-- ── Cancellation requests ───────────────────────────────────────────
reset role;
insert into public.trips (id, traveler_id, departure_city, destination_city, flight_date, available_kg, remaining_kg, price_per_kg, currency)
  values ('ca000000-0000-0000-0000-000000000001', :T, 'London', 'Addis Ababa', current_date + 20, 10, 6, 10, 'GBP');
insert into public.items (id, sender_id, description, weight_kg, prohibited_items_ack, status)
  values ('ca000000-0000-0000-0000-000000000002', :S, 'Coffee gift', 4, true, 'matched');
insert into public.matches (id, trip_id, item_id, traveler_id, sender_id, agreed_weight_kg, agreed_price, currency, status)
  values ('ca000000-0000-0000-0000-000000000003', 'ca000000-0000-0000-0000-000000000001', 'ca000000-0000-0000-0000-000000000002', :T, :S, 4, 40, 'GBP', 'paid_escrow');
insert into public.payments (id, match_id, payer_id, payee_id, amount, currency, method, platform_fee)
  values ('ca000000-0000-0000-0000-000000000004', 'ca000000-0000-0000-0000-000000000003', :S, :T, 40, 'GBP', 'bank_transfer', 4);
update public.payments set status = 'held_in_escrow' where id = 'ca000000-0000-0000-0000-000000000004';
update public.matches set status = 'paid_escrow' where id = 'ca000000-0000-0000-0000-000000000003';
set role authenticated;
select test.act_as(:O);
select test.expect_error($$select public.request_cancellation('ca000000-0000-0000-0000-000000000003', 'plans_changed')$$, 'not found');
select test.act_as(:S);
select test.expect_error($$select public.request_cancellation('ca000000-0000-0000-0000-000000000003', 'other', '')$$, 'details_required');
create temp table cr1 as select public.request_cancellation('ca000000-0000-0000-0000-000000000003', 'plans_changed', 'Family trip moved') as id;
select test.ok((select status from public.cancellation_requests where id = (select id from cr1)) = 'pending', 'sender asks to cancel a paid booking');
select test.act_as(:T);
select test.ok((select count(*) from public.cancellation_requests where match_id = 'ca000000-0000-0000-0000-000000000003') = 1, 'the traveller sees the request');
select test.expect_error($$select public.request_cancellation('ca000000-0000-0000-0000-000000000003', 'plans_changed')$$, 'already_requested');
select test.expect_error($$select public.withdraw_cancellation((select id from cr1))$$, 'not found');
select test.expect_error($$select public.admin_decide_cancellation((select id from cr1), true)$$, 'Admins only');
select test.act_as(:O);
select test.ok((select count(*) from public.cancellation_requests where match_id = 'ca000000-0000-0000-0000-000000000003') = 0, 'others cannot see it');
select test.act_as(:A, 'aal1');
select test.expect_error($$select public.admin_decide_cancellation((select id from cr1), true)$$, 'Admins only');
select test.act_as(:A);
select test.expect_error($$select public.admin_decide_cancellation((select id from cr1), false, null, '')$$, 'reason');
select test.ok((public.admin_decide_cancellation((select id from cr1), false, null, 'The flight is tomorrow; please hand over as agreed.'))->>'approved' = 'false', 'admin refuses with a reason');
select test.act_as(:S);
create temp table cr2 as select public.request_cancellation('ca000000-0000-0000-0000-000000000003', 'item_not_ready') as id;
select public.withdraw_cancellation((select id from cr2));
select test.ok((select status from public.cancellation_requests where id = (select id from cr2)) = 'withdrawn', 'the asker can withdraw');
create temp table cr3 as select public.request_cancellation('ca000000-0000-0000-0000-000000000003', 'item_not_ready') as id;
select test.expect_error($$select public.request_cancellation('ca000000-0000-0000-0000-000000000003', 'item_not_ready')$$, 'already_requested');
select test.act_as(:A);
select test.expect_error($$select public.admin_decide_cancellation((select id from cr3), true, 41)$$, 'at most');
select test.ok((public.admin_decide_cancellation((select id from cr3), true, 30, 'Late cancellation'))->>'kept' = '10.00', 'admin approves a partial refund');
reset role;
select test.ok((select status from public.matches where id = 'ca000000-0000-0000-0000-000000000003') = 'refunded', 'booking is refunded');
select test.ok((select refund_amount from public.payments where id = 'ca000000-0000-0000-0000-000000000004') = 30, 'refund amount recorded');
select test.ok((select remaining_kg from public.trips where id = 'ca000000-0000-0000-0000-000000000001') = 10, 'the space goes back on the trip');
select test.ok((select status from public.items where id = 'ca000000-0000-0000-0000-000000000002') = 'open', 'the item opens again');
select test.ok(exists (select 1 from public.audit_log where entity_id = 'ca000000-0000-0000-0000-000000000004' and action = 'cancellation_refund'), 'refund is audited');
set role authenticated;
select test.act_as(:A);
select test.ok((public.record_payout('ca000000-0000-0000-0000-000000000004', current_date, 'bank_transfer', 'TR-123'))->>'ok' = 'true', 'the rest can be paid to the traveller');
reset role;
select test.ok((select amount from public.payouts where payment_id = 'ca000000-0000-0000-0000-000000000004') = 10, 'payout defaults to the amount kept');
set role authenticated;
select test.act_as(:S);
select test.expect_error($$select public.request_cancellation('ca000000-0000-0000-0000-000000000003', 'plans_changed')$$, 'not_cancellable');
reset role;

-- ── Phase 1: traveller refuses the parcel ───────────────────────────
reset role;
update public.payments set status = 'refunded' where match_id = 'ca000000-0000-0000-0000-000000000003' and status <> 'refunded';
delete from public.payouts where match_id = 'ca000000-0000-0000-0000-000000000003';
delete from public.cancellation_requests where match_id = 'ca000000-0000-0000-0000-000000000003';
set session_replication_role = replica;
update public.matches set status = 'paid_escrow' where id = 'ca000000-0000-0000-0000-000000000003';
update public.payments set status = 'held_in_escrow', refund_amount = null, refunded_at = null where id = 'ca000000-0000-0000-0000-000000000004';
set session_replication_role = origin;
set role authenticated;
select test.act_as(:S);
select test.expect_error($$select public.request_cancellation('ca000000-0000-0000-0000-000000000003', 'parcel_refused', 'Not what was described')$$, 'Only the traveller');
select test.act_as(:T);
select test.expect_error($$select public.request_cancellation('ca000000-0000-0000-0000-000000000003', 'parcel_refused', '')$$, 'details_required');
select test.ok(public.request_cancellation('ca000000-0000-0000-0000-000000000003', 'parcel_refused', 'Contains a lithium power bank') is not null, 'traveller refuses the parcel with a reason');
reset role;
select test.ok(exists (select 1 from public.audit_log where entity_id = 'ca000000-0000-0000-0000-000000000003' and action = 'cancellation_requested' and metadata->>'reason' = 'parcel_refused'), 'refusal is audited');

-- ── Both directions: outbound from Addis Ababa ──────────────────────
reset role;
set role authenticated;
select test.act_as(:T);
insert into public.trips (id, traveler_id, departure_city, destination_city, flight_date, available_kg, price_per_kg, currency)
values ('10000000-0000-0000-0000-0000000000e1', auth.uid(), 'Addis Ababa', 'London', current_date + 6, 8, 900, 'ETB');
select test.act_as(:S);
insert into public.items (id, sender_id, description, weight_kg, departure_city, destination_city, prohibited_items_ack)
values ('20000000-0000-0000-0000-0000000000e1', auth.uid(), 'Coffee and spices for London', 2, 'Addis Ababa', 'London', true),
       ('20000000-0000-0000-0000-0000000000e2', auth.uid(), 'Parcel from Dubai to London', 2, 'Dubai', 'London', true);
select test.act_as(:T);
select test.ok((select array_agg(item_id) from public.open_items_for_trip('10000000-0000-0000-0000-0000000000e1'))
               @> array['20000000-0000-0000-0000-0000000000e1'::uuid], 'outbound trip sees outbound parcel');
select test.ok(not exists (select 1 from public.open_items_for_trip('10000000-0000-0000-0000-0000000000e1')
               where item_id = '20000000-0000-0000-0000-0000000000e2'), 'parcel leaving another city is hidden');
select test.act_as(:S);
create temp table mo as select public.create_match('10000000-0000-0000-0000-0000000000e1', '20000000-0000-0000-0000-0000000000e1') as id;
select test.accept((select id from mo));
select test.ok((select status from public.matches where id = (select id from mo)) = 'pending_payment', 'outbound booking created');
select test.ok((select currency from public.payments where match_id = (select id from mo)) = 'ETB', 'outbound booking priced in ETB');
select test.expect_error($$update public.items set departure_city = 'Dubai' where id = '20000000-0000-0000-0000-0000000000e1'$$, 'can no longer be edited');
reset role;

-- ── Send again: recipient named on the item is copied onto the booking ──
reset role;
set role authenticated;
select test.act_as(:T);
insert into public.trips (id, traveler_id, departure_city, destination_city, flight_date, available_kg, price_per_kg, currency)
values ('10000000-0000-0000-0000-00000000a9a1', auth.uid(), 'London', 'Addis Ababa', current_date + 7, 8, 15, 'GBP');
select test.expect_error($$select public.set_item_recipient('20000000-0000-0000-0000-0000000000e2', 'Someone Else', '+251911000000')$$, 'Only the sender');
select test.act_as(:S);
insert into public.items (id, sender_id, description, weight_kg, departure_city, destination_city, prohibited_items_ack)
values ('20000000-0000-0000-0000-00000000a9a1', auth.uid(), 'Clothes for mum', 3, 'London', 'Addis Ababa', true);
select public.set_item_recipient('20000000-0000-0000-0000-00000000a9a1', 'Almaz Bekele', '+251 911 222 333', 'almaz@example.com', true);
select test.ok(exists (select 1 from public.saved_recipients where user_id = auth.uid() and full_name = 'Almaz Bekele'), 'Save this recipient saves it');
create temp table ma as select public.create_match('10000000-0000-0000-0000-00000000a9a1', '20000000-0000-0000-0000-00000000a9a1') as id;
select test.accept((select id from ma));
reset role;
select test.ok((select full_name from public.match_recipients where match_id = (select id from ma)) = 'Almaz Bekele', 'booking starts with the recipient named on the item');
select test.ok(not exists (select 1 from public.item_recipients where item_id = '20000000-0000-0000-0000-0000000000e2'), 'other members cannot name a recipient on your item');
set role authenticated;
select test.act_as(:S);
select test.expect_error($$select * from public.item_recipients$$, 'permission denied');
reset role;

-- ── Chat system messages ────────────────────────────────────────────
reset role;
select test.ok(exists (select 1 from public.messages where match_id = (select id from ma) and system_event = 'request_sent' and sender_id is null), 'request line in chat');
set role authenticated;
select test.act_as(:S);
select test.ok(exists (select 1 from public.messages where match_id = (select id from ma) and system_event = 'request_sent'), 'sender sees the system line');
select test.expect_error(format($$insert into public.messages (match_id, sender_id, body, system_event) values (%L, null, 'Payment received into escrow.', 'payment_received')$$, (select id from ma)), 'not part of this conversation');
select test.expect_error(format($$update public.messages set body = 'edited' where match_id = %L and system_event = 'request_sent'$$, (select id from ma)), 'cannot be edited');
select test.ok((select count(*) from public.messages where match_id = (select id from ma) and system_event is not null) = 2, 'member cannot add a system line');
reset role;
set session_replication_role = origin;
update public.matches set status = 'paid_escrow' where id = (select id from ma);
update public.matches set status = 'paid_escrow' where id = (select id from ma);
select test.ok((select count(*) from public.messages where match_id = (select id from ma) and system_event = 'payment_received') = 1, 'payment line once, even if the change repeats');
select test.ok(not exists (select 1 from public.messages where match_id = (select id from ma) and system_event is not null and (body ~ '[0-9]{6,}' or body ~ '@')), 'no phone or email in system lines');
select test.ok((public.claim_unread_chat_emails(0, 0)::jsonb) = '[]'::jsonb or not exists (
  select 1 from jsonb_array_elements(public.claim_unread_chat_emails(0, 0)) e where e->>'match_id' = (select id from ma)::text), 'system lines never trigger chat emails');

-- ── Notifications ───────────────────────────────────────────────────
reset role;
select test.ok((select count(*) from public.notifications where type = 'booking_request' and metadata->>'match_id' = (select id from ma)::text) = 1, 'a request notifies the traveller');
select test.ok((select count(*) from public.notifications where type = 'request_accepted' and metadata->>'match_id' = (select id from ma)::text) = 1, 'acceptance notifies the sender');
select test.ok((select count(*) from public.notifications where type = 'payment_held' and metadata->>'match_id' = (select id from ma)::text) = 2, 'payment held: both told, once (status was set twice)');
set role authenticated;
select test.act_as(:S);
select test.ok(not exists (select 1 from public.notifications where user_id <> auth.uid()), 'members only see their own notifications');
insert into public.messages (match_id, body) values ((select id from ma), 'First message'), ((select id from ma), 'Second message');
reset role;
select test.ok((select count(*) from public.notifications where user_id = :T and type = 'new_message' and metadata->>'match_id' = (select id from ma)::text) = 1
  and (select (metadata->>'count')::int from public.notifications where user_id = :T and type = 'new_message' and metadata->>'match_id' = (select id from ma)::text) = 2, 'two messages, one notification (count 2)');
select test.ok(not exists (select 1 from public.notifications where user_id = :S and type = 'new_message' and metadata->>'match_id' = (select id from ma)::text), 'no notification for your own message');
set role authenticated;
select test.act_as(:T);
select test.expect_error($$update public.notifications set title = 'hacked' where user_id = auth.uid()$$, 'permission denied');
update public.notifications set is_read = true where user_id = auth.uid() and type = 'new_message';
select test.ok(not exists (select 1 from public.notifications where user_id = auth.uid() and type = 'new_message' and not is_read), 'member can mark their own as read');
select test.expect_error($$insert into public.notifications (user_id, type, title) values (auth.uid(), 'fake', 'Fake')$$, 'permission denied');
select test.expect_error($$select public.notify(auth.uid(), 'fake', 'Fake', '', '/x')$$, 'permission denied');
reset role;

-- ── Profile photos ──────────────────────────────────────────────────────────
set role authenticated;
select test.act_as(:T);
select test.expect_error($$update public.users set avatar_url = 'https://evil.example/x.png' where id = auth.uid()$$, 'own folder');
select test.expect_error($$update public.users set avatar_url = 'https://x.supabase.co/storage/v1/object/public/avatars/00000000-0000-0000-0000-0000000000b1/a.jpg' where id = auth.uid()$$, 'own folder');
update public.users set avatar_url = 'https://x.supabase.co/storage/v1/object/public/avatars/' || auth.uid() || '/a.jpg' where id = auth.uid();
select test.ok((select avatar_url like '%/avatars/' || auth.uid() || '/a.jpg' from public.users where id = auth.uid()), 'own photo saves');
select test.ok((select avatar_url is not null from public.public_profiles where id = auth.uid()), 'photo on public profile');
select test.expect_error($$update public.users set role = 'admin' where id = auth.uid()$$, 'role');
update public.users set avatar_url = null where id = auth.uid();
reset role;

-- ── Nearby suggestions: route counts ─────────────────────────────────────────
insert into public.trips (id, traveler_id, departure_city, destination_city, flight_date, available_kg, remaining_kg, price_per_kg, currency, status)
values ('10000000-0000-0000-0000-00000000c0a1', :S, 'Leeds', 'Addis Ababa', current_date + 5, 10, 10, 12, 'GBP', 'open');
select test.ok(exists (select 1 from public.open_route_counts() where departure_city = 'Leeds'), 'verified traveller counted');
create temp table kyc_was as select kyc_status from public.users where id = :S;
update public.users set kyc_status = 'pending' where id = :S;
select test.ok(not exists (select 1 from public.open_route_counts() where departure_city = 'Leeds'), 'unverified traveller not counted');
update public.users set kyc_status = (select kyc_status from kyc_was) where id = :S;
set role anon;
select test.ok((select count(*) from public.open_route_counts()) >= 0, 'visitors can read route counts');
reset role;
delete from public.trips where id = '10000000-0000-0000-0000-00000000c0a1';

-- ── One account for sending and travelling ───────────────────────────────────
-- The sender (signed up to send) posts a trip; the traveller (signed up to
-- travel) posts an item. Both stay ID-verified; the role is only a preference.
reset role;
select test.ok((select role from public.users where id = :S) = 'sender' and (select role from public.users where id = :T) = 'traveler', 'sign-up choices kept');
update public.users set visa_status_confirmed = false, route_document_valid_confirmed = false where id = :S;
set role authenticated;
select test.act_as(:S);
select test.expect_error($$insert into public.trips (traveler_id, departure_city, flight_date, available_kg, price_per_kg) values (auth.uid(), 'Leeds', current_date + 6, 5, 9)$$, 'confirm your visa');
update public.users set visa_status_confirmed = true, route_document_valid_confirmed = true where id = auth.uid();
insert into public.trips (id, traveler_id, departure_city, flight_date, available_kg, remaining_kg, price_per_kg, currency)
values ('10000000-0000-0000-0000-00000000ab01', auth.uid(), 'Leeds', current_date + 6, 5, 5, 9, 'GBP');
select test.ok(exists (select 1 from public.trips where id = '10000000-0000-0000-0000-00000000ab01' and traveler_id = auth.uid()), 'a member who signed up to send can post a trip');
insert into public.items (id, sender_id, description, weight_kg, prohibited_items_ack, destination_city)
values ('20000000-0000-0000-0000-00000000ab01', auth.uid(), 'Own parcel', 1, true, 'Addis Ababa');
select test.expect_error($$select public.create_match('10000000-0000-0000-0000-00000000ab01', '20000000-0000-0000-0000-00000000ab01')$$, 'cannot match with yourself');
select test.ok(not exists (select 1 from public.open_items_for_trip('10000000-0000-0000-0000-00000000ab01') where item_id = '20000000-0000-0000-0000-00000000ab01'), 'own parcel not offered for own trip');
select test.act_as(:T);
insert into public.items (id, sender_id, description, weight_kg, prohibited_items_ack, destination_city)
values ('20000000-0000-0000-0000-00000000ab02', auth.uid(), 'Books', 1, true, 'Addis Ababa');
select test.ok(exists (select 1 from public.items where id = '20000000-0000-0000-0000-00000000ab02'), 'a member who signed up to travel can post an item');
select test.ok(exists (select 1 from public.items where id = '20000000-0000-0000-0000-00000000ab01'), 'verified members can browse open parcels');
create temp table ab_match as select public.create_match('10000000-0000-0000-0000-00000000ab01', '20000000-0000-0000-0000-00000000ab02') as id;
select test.accept((select id from ab_match));
select test.ok((select traveler_id = '00000000-0000-0000-0000-0000000000b1' and sender_id = '00000000-0000-0000-0000-0000000000a1' from public.matches where id = (select id from ab_match)), 'roles swap per booking');
reset role;
delete from public.payments where match_id = (select id from ab_match);
delete from public.match_codes where match_id = (select id from ab_match);
delete from public.messages where match_id = (select id from ab_match);
delete from public.notifications where (metadata ->> 'match_id') = (select id::text from ab_match);
delete from public.matches where id = (select id from ab_match);
delete from public.items where id in ('20000000-0000-0000-0000-00000000ab01', '20000000-0000-0000-0000-00000000ab02');
delete from public.trips where id = '10000000-0000-0000-0000-00000000ab01';

-- ── Request my city ──────────────────────────────────────────────────────────
-- Written by the server only; admins read them; members and visitors can't.
reset role;
insert into public.city_requests (id, from_city, email) values ('30000000-0000-0000-0000-00000000cc01', 'Leeds', 'visitor@example.com');
select test.expect_error($$insert into public.city_requests (from_city, email) values ('Leeds', 'visitor@example.com')$$, 'duplicate key');
select test.expect_error($$insert into public.city_requests (from_city, email) values ('L', 'not-an-email')$$, 'check constraint');
set role anon;
select test.expect_error($$select * from public.city_requests$$, 'permission denied');
select test.expect_error($$insert into public.city_requests (from_city, email) values ('Oslo', 'a@b.co')$$, 'permission denied');
set role authenticated;
select test.act_as(:S);
select test.ok(not exists (select 1 from public.city_requests), 'members cannot read city requests');
select test.expect_error($$insert into public.city_requests (from_city, email) values ('Oslo', 'a@b.co')$$, 'permission denied');
select test.act_as(:H);
select test.ok(not exists (select 1 from public.city_requests), 'hub staff cannot read city requests');
select test.act_as(:A);
select test.ok(exists (select 1 from public.city_requests where id = '30000000-0000-0000-0000-00000000cc01'), 'admins can read city requests');
select test.expect_error($$delete from public.city_requests$$, 'permission denied');
reset role;
update public.city_requests set notified_at = now() - interval '91 days' where id = '30000000-0000-0000-0000-00000000cc01';
insert into public.city_requests (from_city, email) values ('Leeds', 'visitor@example.com');
select test.ok((select count(*) from public.city_requests where lower(email) = 'visitor@example.com') = 2, 'a new request is allowed once the route email was sent');
select test.ok(public.purge_old_city_requests() >= 1, 'purge removes something');
select test.ok(not exists (select 1 from public.city_requests where id = '30000000-0000-0000-0000-00000000cc01'), 'old notified requests are purged');
select test.ok(exists (select 1 from public.city_requests where lower(email) = 'visitor@example.com'), 'waiting requests are kept');
delete from public.city_requests where lower(email) = 'visitor@example.com';

-- ── Booking requests: several senders, adjust, over-space, decline, expiry ──
reset role;
insert into public.trips (id, traveler_id, departure_city, destination_city, flight_date, available_kg, remaining_kg, price_per_kg, currency)
values ('10000000-0000-0000-0000-0000000bb001', :T, 'London', 'Addis Ababa', current_date + 5, 5, 5, 10, 'GBP');
insert into public.items (id, sender_id, description, weight_kg, prohibited_items_ack) values
  ('20000000-0000-0000-0000-0000000bb001', :S, 'Coffee gift box', 4, true),
  ('20000000-0000-0000-0000-0000000bb002', :S, 'Winter coats', 3, true),
  ('20000000-0000-0000-0000-0000000bb003', :S, 'Books', 2, true),
  ('20000000-0000-0000-0000-0000000bb004', :S, 'Shoes', 2, true);
set role authenticated;
select test.act_as(:S);
create temp table rq1 as select public.create_match('10000000-0000-0000-0000-0000000bb001', '20000000-0000-0000-0000-0000000bb001') as id;
create temp table rq2 as select public.create_match('10000000-0000-0000-0000-0000000bb001', '20000000-0000-0000-0000-0000000bb002') as id;
create temp table rq3 as select public.create_match('10000000-0000-0000-0000-0000000bb001', '20000000-0000-0000-0000-0000000bb003') as id;
create temp table rq4 as select public.create_match('10000000-0000-0000-0000-0000000bb001', '20000000-0000-0000-0000-0000000bb004') as id;
select test.ok((select count(*) from public.matches where trip_id = '10000000-0000-0000-0000-0000000bb001' and status = 'pending_traveller_approval') = 4, 'four requests on one 5 kg trip (9 kg asked)');
select test.act_as(:T);
-- The traveller can't change the price or cancel the trip while requests wait.
select test.expect_error($$update public.trips set price_per_kg = 20 where id = '10000000-0000-0000-0000-0000000bb001'$$, 'only the spare space');
select test.expect_error($$update public.trips set status = 'cancelled' where id = '10000000-0000-0000-0000-0000000bb001'$$, 'Decline the requests');
-- Accept the first with a lower weight and a custom price.
select public.respond_to_booking_request((select id from rq1), true, 3.5, 30);
select test.ok((select agreed_weight_kg = 3.5 and agreed_price = 30 and requested_weight_kg = 4 and requested_price = 40 from public.matches where id = (select id from rq1)), 'accepted with a different weight and price');
select test.ok((select amount = 30 and platform_fee = 3 from public.payments where match_id = (select id from rq1)), 'payment follows the agreed price');
select test.ok((select remaining_kg = 1.5 and status = 'open' from public.trips where id = '10000000-0000-0000-0000-0000000bb001'), 'space left stays open for others');
-- Weight only: price follows the trip's rate.
select public.respond_to_booking_request((select id from rq3), true, 1.5);
select test.ok((select agreed_price from public.matches where id = (select id from rq3)) = 15, 'weight changed: price is kg × rate');
select test.ok((select remaining_kg = 0 and status = 'matched' from public.trips where id = '10000000-0000-0000-0000-0000000bb001'), 'full trip is closed to new requests');
-- More than is left: the trip grows to fit.
select public.respond_to_booking_request((select id from rq2), true);
select test.ok((select available_kg = 8 and remaining_kg = 0 from public.trips where id = '10000000-0000-0000-0000-0000000bb001'), 'accepting over the space left grows the trip');
-- Decline with a reason; contact details in it are hidden.
select test.expect_error($$select public.respond_to_booking_request((select id from rq4), false, null, null, repeat('x', 301))$$, 'under 300');
select public.respond_to_booking_request((select id from rq4), false, null, null, 'No room for shoes, text me on 07700 900123');
select test.ok((select status = 'cancelled' and declined_at is not null and decline_reason = 'No room for shoes, text me on [phone hidden]' from public.matches where id = (select id from rq4)), 'declined, reason masked');
select test.ok((select available_kg = 8 and remaining_kg = 0 from public.trips where id = '10000000-0000-0000-0000-0000000bb001'), 'a declined request gives back no space');
-- Cancelling an accepted, unpaid booking gives its space back.
update public.matches set status = 'cancelled' where id = (select id from rq3);
select test.ok((select remaining_kg = 1.5 and status = 'open' from public.trips where id = '10000000-0000-0000-0000-0000000bb001'), 'cancelled booking returns its space');
select test.act_as(:S);
select test.ok((select status from public.items where id = '20000000-0000-0000-0000-0000000bb004') = 'open', 'declined item can be booked again');
select test.ok((select decline_reason is not null from public.matches where id = (select id from rq4)), 'sender sees the reason');
reset role;
select test.ok(exists (select 1 from public.audit_log where entity_id = (select id from rq1) and action = 'request_accepted_adjusted'
               and (metadata->>'agreed_kg')::numeric = 3.5), 'adjusted acceptance audited with both amounts');
select test.ok(exists (select 1 from public.audit_log where entity_id = (select id from rq4) and action = 'request_declined'), 'decline audited');
select test.ok(exists (select 1 from public.notifications where user_id = :S and type = 'request_declined' and metadata->>'match_id' = (select id from rq4)::text), 'sender told about the decline');
select test.ok((select system_event from public.messages where match_id = (select id from rq4) order by sent_at desc limit 1) = 'request_declined', 'decline line in chat');
select test.ok(not exists (select 1 from public.messages where match_id = (select id from rq4) and body like '%07700%'), 'reason never reaches the chat');

-- Housekeeping: unanswered requests expire after 48 h; the payment clock starts at acceptance.
update public.matches set created_at = now() - interval '50 hours' where id = (select id from rq4);
insert into public.items (id, sender_id, description, weight_kg, prohibited_items_ack) values
  ('20000000-0000-0000-0000-0000000bb005', :S, 'Old request', 1, true);
set role authenticated;
select test.act_as(:S);
create temp table rq5 as select public.create_match('10000000-0000-0000-0000-0000000bb001', '20000000-0000-0000-0000-0000000bb005') as id;
reset role;
update public.matches set created_at = now() - interval '49 hours' where id = (select id from rq5);
-- rq1 was asked 30 h ago but only accepted now: not due for cancellation.
update public.matches set created_at = now() - interval '30 hours' where id = (select id from rq1);
create temp table hk2 as select public.run_housekeeping(24) as r;
select test.ok((select r->'expired_requests' from hk2) ? (select id from rq5)::text, 'unanswered request expires');
select test.ok((select status = 'cancelled' and auto_cancelled_at is not null and declined_at is null from public.matches where id = (select id from rq5)), 'expired, not declined');
select test.ok((select status from public.items where id = '20000000-0000-0000-0000-0000000bb005') = 'open', 'expired request reopens the item');
select test.ok(not ((select r->'cancelled' from hk2) ? (select id from rq1)::text), 'payment window counts from acceptance');
select test.ok((select status from public.matches where id = (select id from rq1)) = 'pending_payment', 'recently accepted booking kept');
select test.ok(exists (select 1 from public.notifications where user_id = :S and type = 'request_expired'), 'sender told the request expired');
select test.ok(exists (select 1 from public.audit_log where entity_id = (select id from rq5) and action = 'request_expired'), 'expiry audited');
-- Contact reveal is audited when payment is held.
set role authenticated;
select test.act_as(:A);
select public.admin_mark_payment_held((select id from public.payments where match_id = (select id from rq1)), 'bank_transfer', 'BT-RQ1');
reset role;
select test.ok((select contact_revealed_at is not null from public.matches where id = (select id from rq1)), 'contacts revealed once paid');
select test.ok((select count(*) from public.audit_log where entity_id = (select id from rq1) and action in ('payment_held', 'contact_revealed')) = 2, 'payment held and contact reveal audited');
