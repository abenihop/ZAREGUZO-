-- Price suggestions on the trip form: what travellers charge per kg on a
-- route (same currency, trips from the last 180 days). Shown only with at
-- least 3 trips, so no single traveller's price can be picked out; otherwise
-- falls back to all routes in that currency.
create or replace function public.route_price_stats(p_from text, p_to text, p_currency public.currency_code)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  r jsonb;
begin
  if auth.uid() is null or not public.is_active_user() then return null; end if;
  select jsonb_build_object(
           'scope', 'route', 'count', count(*),
           'low', round(percentile_cont(0.25) within group (order by price_per_kg)::numeric * 2) / 2,
           'median', round(percentile_cont(0.5) within group (order by price_per_kg)::numeric * 2) / 2,
           'high', round(percentile_cont(0.75) within group (order by price_per_kg)::numeric * 2) / 2)
    into r
    from public.trips
   where currency = p_currency and status <> 'cancelled' and price_per_kg > 0
     and created_at > now() - interval '180 days'
     and lower(btrim(departure_city)) = lower(btrim(p_from))
     and lower(btrim(destination_city)) = lower(btrim(p_to))
  having count(*) >= 3;
  if r is not null then return r; end if;

  select jsonb_build_object(
           'scope', 'all', 'count', count(*),
           'low', round(percentile_cont(0.25) within group (order by price_per_kg)::numeric * 2) / 2,
           'median', round(percentile_cont(0.5) within group (order by price_per_kg)::numeric * 2) / 2,
           'high', round(percentile_cont(0.75) within group (order by price_per_kg)::numeric * 2) / 2)
    into r
    from public.trips
   where currency = p_currency and status <> 'cancelled' and price_per_kg > 0
     and created_at > now() - interval '180 days'
  having count(*) >= 3;
  return r;
end;
$$;
revoke all on function public.route_price_stats(text, text, public.currency_code) from public, anon;
grant execute on function public.route_price_stats(text, text, public.currency_code) to authenticated;

notify pgrst, 'reload schema';
