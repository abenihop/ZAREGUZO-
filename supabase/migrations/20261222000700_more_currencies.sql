-- Extend the currency list for the wider diaspora network.
-- Only adds enum values: no table, rule or relationship changes.
-- (ADD VALUE IF NOT EXISTS makes this safe to re-run.)
alter type public.currency_code add value if not exists 'EUR';
alter type public.currency_code add value if not exists 'CAD';
alter type public.currency_code add value if not exists 'SAR';
alter type public.currency_code add value if not exists 'ZAR';
alter type public.currency_code add value if not exists 'SEK';
alter type public.currency_code add value if not exists 'PLN';
