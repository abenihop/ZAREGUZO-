-- The website's server (service role) must be able to use the one-time
-- tokens and the release function; then refresh the API's schema cache.
grant select, insert, delete on public.cron_tokens to service_role;
grant execute on function public.release_due_payments(int) to service_role;
notify pgrst, 'reload schema';
