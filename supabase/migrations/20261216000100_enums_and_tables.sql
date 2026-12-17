-- ════════════════════════════════════════════════════════════════════
-- Zareguzo — 0100 · Enums and tables
-- Passwords live in Supabase Auth (auth.users); public.users mirrors it 1:1.
-- ════════════════════════════════════════════════════════════════════

-- ── Enums ───────────────────────────────────────────────────────────
create type public.user_role          as enum ('traveler', 'sender', 'hub_staff', 'admin');
create type public.kyc_status         as enum ('not_submitted', 'pending', 'approved', 'rejected');
create type public.app_language       as enum ('en', 'am');
create type public.account_status     as enum ('active', 'suspended', 'banned');
create type public.kyc_document_type  as enum ('passport', 'driving_licence', 'arc', 'travel_document', 'fayda', 'national_id');
create type public.currency_code      as enum ('GBP', 'USD', 'AED', 'ETB');
create type public.trip_status        as enum ('open', 'matched', 'completed', 'cancelled');
create type public.item_status        as enum ('open', 'matched', 'in_transit', 'delivered', 'cancelled', 'disputed');
create type public.match_status       as enum ('pending_payment', 'paid_escrow', 'handed_to_traveler', 'in_transit', 'delivered', 'disputed', 'cancelled', 'refunded');
create type public.handover_type      as enum ('drop_off', 'collection');
create type public.payment_method     as enum ('telebirr', 'chapa', 'paypal', 'card', 'bank_transfer', 'cash');
create type public.payment_status     as enum ('pending', 'held_in_escrow', 'released', 'refunded', 'failed');
create type public.dispute_status     as enum ('open', 'under_review', 'resolved_traveler', 'resolved_sender', 'resolved_split', 'closed');
create type public.hub_type           as enum ('partner_shop', 'owned_hub');
create type public.hub_status         as enum ('active', 'inactive');
-- 'kyc_document' and 'hub' are additions to the original list so KYC reviews and hub edits are audited too.
create type public.audit_entity_type  as enum ('user', 'trip', 'item', 'match', 'payment', 'dispute', 'handover', 'kyc_document', 'hub');
create type public.email_status       as enum ('sent', 'failed');

-- ── 1. users ────────────────────────────────────────────────────────
create table public.users (
  id                              uuid primary key references auth.users (id) on delete cascade,
  email                           text not null unique,
  phone                           text unique,
  full_name                       text not null default '',
  role                            public.user_role not null default 'sender',
  country                         text,
  kyc_status                      public.kyc_status not null default 'not_submitted',
  kyc_reviewed_by                 uuid references public.users (id) on delete set null,
  kyc_reviewed_at                 timestamptz,
  kyc_rejection_reason            text,
  preferred_language              public.app_language not null default 'en',
  visa_status_confirmed           boolean not null default false,
  route_document_valid_confirmed  boolean not null default false,
  account_status                  public.account_status not null default 'active',
  status_reason                   text,
  status_changed_by               uuid references public.users (id) on delete set null,
  status_changed_at               timestamptz,
  force_password_reset            boolean not null default false,
  email_verified                  boolean not null default false,
  last_login_at                   timestamptz,
  created_at                      timestamptz not null default now(),
  updated_at                      timestamptz not null default now()
);

-- ── 2. kyc_documents ────────────────────────────────────────────────
create table public.kyc_documents (
  id               uuid primary key default gen_random_uuid(),
  user_id          uuid not null references public.users (id) on delete cascade,
  document_type    public.kyc_document_type not null,
  document_number  text not null,           -- always TEXT (Fayda is a 12-digit string; keep leading zeros)
  file_url         text,                     -- storage path in the private kyc-documents bucket; null once purged
  expiry_date      date,                     -- must be null for Fayda
  uploaded_at      timestamptz not null default now(),
  reviewed_at      timestamptz,
  delete_after     date not null default ((now() at time zone 'utc')::date + 30),
  deleted_at       timestamptz,
  constraint kyc_fayda_format check (
    document_type <> 'fayda' or (document_number ~ '^[0-9]{12}$' and expiry_date is null)
  )
);

-- ── 3. trips ────────────────────────────────────────────────────────
create table public.trips (
  id                uuid primary key default gen_random_uuid(),
  traveler_id       uuid not null references public.users (id) on delete cascade,
  departure_city    text not null,
  destination_city  text not null default 'Addis Ababa',
  flight_date       date not null,
  airline           text,
  available_kg      numeric(6,2) not null check (available_kg > 0 and available_kg <= 100),
  remaining_kg      numeric(6,2) not null check (remaining_kg >= 0),
  price_per_kg      numeric(10,2) not null check (price_per_kg >= 0),
  currency          public.currency_code not null default 'GBP',
  status            public.trip_status not null default 'open',
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  constraint trips_remaining_lte_available check (remaining_kg <= available_kg)
);

-- ── 4. items ────────────────────────────────────────────────────────
create table public.items (
  id                    uuid primary key default gen_random_uuid(),
  sender_id             uuid not null references public.users (id) on delete cascade,
  description           text not null check (char_length(description) between 3 and 2000),
  weight_kg             numeric(6,2) not null check (weight_kg > 0 and weight_kg <= 50),
  photo_urls            text[] not null default '{}',
  destination_city      text not null default 'Addis Ababa',
  preferred_date        date,
  declared_value        numeric(12,2) check (declared_value >= 0),
  prohibited_items_ack  boolean not null default false check (prohibited_items_ack = true),
  status                public.item_status not null default 'open',
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now()
);

-- ── 5. matches ──────────────────────────────────────────────────────
create table public.matches (
  id                           uuid primary key default gen_random_uuid(),
  trip_id                      uuid not null references public.trips (id) on delete restrict,
  item_id                      uuid not null references public.items (id) on delete restrict,
  traveler_id                  uuid not null references public.users (id) on delete restrict,
  sender_id                    uuid not null references public.users (id) on delete restrict,
  agreed_weight_kg             numeric(6,2) not null check (agreed_weight_kg > 0),
  agreed_price                 numeric(12,2) not null check (agreed_price >= 0),
  currency                     public.currency_code not null,
  status                       public.match_status not null default 'pending_payment',
  -- Contact details are revealed only after escrow AND both parties consent.
  sender_contact_consent_at    timestamptz,
  traveler_contact_consent_at  timestamptz,
  contact_revealed_at          timestamptz,
  created_at                   timestamptz not null default now(),
  updated_at                   timestamptz not null default now(),
  constraint matches_distinct_parties check (traveler_id <> sender_id)
);

-- Secret handover codes, held by the sender only (the traveller must not see them).
create table public.match_codes (
  match_id         uuid primary key references public.matches (id) on delete cascade,
  drop_off_code    text not null,
  collection_code  text not null,
  created_at       timestamptz not null default now()
);

-- ── 9. hubs (before handovers, which reference it) ─────────────────
create table public.hubs (
  id              uuid primary key default gen_random_uuid(),
  name            text not null unique,
  type            public.hub_type not null default 'partner_shop',
  city            text not null,
  country         text not null,
  address         text,
  contact_phone   text,
  opening_hours   text,
  staff_user_ids  uuid[] not null default '{}',
  status          public.hub_status not null default 'active',
  created_at      timestamptz not null default now()
);

-- ── 6. handovers ────────────────────────────────────────────────────
create table public.handovers (
  id                    uuid primary key default gen_random_uuid(),
  match_id              uuid not null references public.matches (id) on delete cascade,
  handover_type         public.handover_type not null,
  hub_id                uuid references public.hubs (id) on delete set null,
  confirmed_by_user_id  uuid not null references public.users (id),
  counterparty_user_id  uuid references public.users (id),
  signature_data        text,
  photo_url             text,
  notes                 text,
  handover_at           timestamptz not null default now(),
  created_at            timestamptz not null default now(),
  constraint handovers_one_per_type unique (match_id, handover_type)
);

-- ── 7. payments ─────────────────────────────────────────────────────
create table public.payments (
  id                  uuid primary key default gen_random_uuid(),
  match_id            uuid not null references public.matches (id) on delete restrict,
  payer_id            uuid not null references public.users (id),
  payee_id            uuid not null references public.users (id),
  amount              numeric(12,2) not null check (amount >= 0),
  currency            public.currency_code not null,
  method              public.payment_method not null default 'bank_transfer',
  status              public.payment_status not null default 'pending',
  platform_fee        numeric(12,2) not null default 0 check (platform_fee >= 0),
  external_reference  text,
  held_at             timestamptz,
  released_at         timestamptz,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);

-- ── 8. disputes ─────────────────────────────────────────────────────
create table public.disputes (
  id                 uuid primary key default gen_random_uuid(),
  match_id           uuid not null references public.matches (id) on delete restrict,
  raised_by_user_id  uuid not null references public.users (id),
  reason             text not null check (char_length(reason) between 10 and 4000),
  evidence_urls      text[] not null default '{}',
  status             public.dispute_status not null default 'open',
  resolved_by        uuid references public.users (id),
  resolution_notes   text,
  opened_at          timestamptz not null default now(),
  resolved_at        timestamptz
);

-- ── 10. messages ────────────────────────────────────────────────────
create table public.messages (
  id                     uuid primary key default gen_random_uuid(),
  match_id               uuid not null references public.matches (id) on delete cascade,
  sender_id              uuid not null references public.users (id),
  body                   text not null check (char_length(body) between 1 and 4000),
  contains_contact_info  boolean not null default false,
  sent_at                timestamptz not null default now(),
  read_at                timestamptz
);

-- ── 11. audit_log ───────────────────────────────────────────────────
create table public.audit_log (
  id            uuid primary key default gen_random_uuid(),
  entity_type   public.audit_entity_type not null,
  entity_id     uuid not null,
  action        text not null,
  performed_by  uuid references public.users (id) on delete set null,
  metadata      jsonb not null default '{}'::jsonb,
  created_at    timestamptz not null default now()
);

-- ── 12. email_logs ──────────────────────────────────────────────────
create table public.email_logs (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid references public.users (id) on delete set null,
  to_email    text not null,
  template    text not null,
  resend_id   text,
  status      public.email_status not null,
  error       text,
  created_at  timestamptz not null default now()
);

-- ── 13. reviews ─────────────────────────────────────────────────────
create table public.reviews (
  id           uuid primary key default gen_random_uuid(),
  match_id     uuid not null references public.matches (id) on delete cascade,
  reviewer_id  uuid not null references public.users (id) on delete cascade,
  reviewee_id  uuid not null references public.users (id) on delete cascade,
  rating       smallint not null check (rating between 1 and 5),
  comment      text check (char_length(comment) <= 1000),
  created_at   timestamptz not null default now(),
  constraint reviews_one_per_party unique (match_id, reviewer_id),
  constraint reviews_not_self check (reviewer_id <> reviewee_id)
);

-- ── Indexes ─────────────────────────────────────────────────────────
create index users_role_idx              on public.users (role);
create index users_kyc_status_idx        on public.users (kyc_status) where kyc_status = 'pending';
create index users_account_status_idx    on public.users (account_status);
create index users_email_lower_idx       on public.users (lower(email));

create index kyc_docs_user_idx           on public.kyc_documents (user_id);
create index kyc_docs_purge_idx          on public.kyc_documents (delete_after) where deleted_at is null;

create index trips_route_date_idx        on public.trips (departure_city, destination_city, flight_date);
create index trips_open_idx              on public.trips (flight_date) where status = 'open';
create index trips_traveler_idx          on public.trips (traveler_id);

create index items_sender_idx            on public.items (sender_id);
create index items_destination_date_idx  on public.items (destination_city, preferred_date);
create index items_open_idx              on public.items (created_at) where status = 'open';

create index matches_status_idx          on public.matches (status);
create index matches_trip_idx            on public.matches (trip_id);
create index matches_item_idx            on public.matches (item_id);
create index matches_traveler_idx        on public.matches (traveler_id);
create index matches_sender_idx          on public.matches (sender_id);
-- An item can only have one live match at a time.
create unique index matches_one_live_per_item on public.matches (item_id)
  where status not in ('cancelled', 'refunded');

create index handovers_match_idx         on public.handovers (match_id);
create index handovers_hub_idx           on public.handovers (hub_id);

create index payments_match_idx          on public.payments (match_id);
create index payments_status_idx         on public.payments (status);
create unique index payments_external_ref_idx on public.payments (external_reference)
  where external_reference is not null;

create index disputes_match_idx          on public.disputes (match_id);
create index disputes_status_idx         on public.disputes (status);
create index hubs_city_idx               on public.hubs (city);
create index messages_match_sent_idx     on public.messages (match_id, sent_at);
create index audit_entity_idx            on public.audit_log (entity_type, entity_id, created_at desc);
create index audit_created_idx           on public.audit_log (created_at desc);
create index email_logs_user_idx         on public.email_logs (user_id, created_at desc);
create index reviews_reviewee_idx        on public.reviews (reviewee_id);
