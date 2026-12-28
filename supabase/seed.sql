-- Zareguzo — development seed: hubs only (idempotent).
-- Addresses and phone numbers are PLACEHOLDERS — replace before launch.
-- Test users and trips are created by `npm run seed` (scripts/seed.ts),
-- because users must be created through Supabase Auth.
-- Phase 1: UK/US partner drop-off points are paused (inactive); only the Addis Ababa collection hub is active.
insert into public.hubs (name, type, city, country, address, contact_phone, opening_hours, status) values
  ('Zareguzo Hub — London',      'owned_hub',    'London',          'United Kingdom', 'Address to be confirmed, London',          '+44 20 0000 0000', 'Mon–Sat 09:00–19:00', 'inactive'),
  ('Zareguzo Partner — Manchester','partner_shop','Manchester',      'United Kingdom', 'Address to be confirmed, Manchester',      '+44 161 000 0000', 'Mon–Sat 10:00–18:00', 'inactive'),
  ('Zareguzo Partner — Birmingham','partner_shop','Birmingham',      'United Kingdom', 'Address to be confirmed, Birmingham',      '+44 121 000 0000', 'Mon–Sat 10:00–18:00', 'inactive'),
  ('Zareguzo Partner — Leeds',   'partner_shop', 'Leeds',           'United Kingdom', 'Address to be confirmed, Leeds',           '+44 113 000 0000', 'Mon–Sat 10:00–18:00', 'inactive'),
  ('Zareguzo Partner — Glasgow', 'partner_shop', 'Glasgow',         'United Kingdom', 'Address to be confirmed, Glasgow',         '+44 141 000 0000', 'Mon–Sat 10:00–18:00', 'inactive'),
  ('Zareguzo Partner — DMV',     'partner_shop', 'Washington DC',   'United States',  'Address to be confirmed, Washington DC metro area', '+1 202 000 0000', 'Mon–Sat 10:00–18:00', 'inactive'),
  ('Zareguzo Hub — Addis Ababa', 'owned_hub',    'Addis Ababa',     'Ethiopia',       'Address to be confirmed, Bole, Addis Ababa', '+251 11 000 0000', 'Mon–Sat 08:30–18:30', 'active')
on conflict (name) do nothing;
