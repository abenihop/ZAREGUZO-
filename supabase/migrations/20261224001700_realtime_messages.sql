-- Instant chat: publish new chat messages through Supabase Realtime. Row
-- level security still applies to every subscriber, so people only receive
-- messages from their own bookings, already masked by messages_guard.
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (select 1 from pg_publication_tables
                      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'messages') then
    alter publication supabase_realtime add table public.messages;
  end if;
end $$;
