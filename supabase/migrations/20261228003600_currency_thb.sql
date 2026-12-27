-- Thailand corridor: add the Thai baht. Only adds an enum value; no table,
-- rule or relationship changes. Safe to re-run.
alter type public.currency_code add value if not exists 'THB';
