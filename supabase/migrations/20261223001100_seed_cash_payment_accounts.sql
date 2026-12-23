-- TODO_PLACEHOLDER: "Cash at a Zareguzo hub" payment details, built from the
-- seeded hubs (addresses still to be confirmed). Replace in Admin -> Payment
-- details when the hub addresses are final. Like the bank accounts, only the
-- UK (GBP) and Ethiopia (ETB) entries are active; the US one stays hidden.
-- Cash must be paid before the parcel is dropped off: an admin marks the
-- payment as received, then the drop-off code appears.
-- Idempotent: an existing record with the same name is left untouched.

insert into public.payment_accounts (method, currency, sort_order, label, details, notes, active)
select v.method::public.payment_method, v.currency::public.currency_code, v.sort_order, v.label, v.details, v.notes, v.active
from (values
  ('cash', 'GBP', 13, $z$Cash at a Zareguzo hub — UK (GBP)$z$, $z$Zareguzo Hub — London: Mon–Sat 09:00–19:00
Zareguzo Partner — Manchester: Mon–Sat 10:00–18:00
Zareguzo Partner — Birmingham: Mon–Sat 10:00–18:00
Zareguzo Partner — Leeds: Mon–Sat 10:00–18:00
Zareguzo Partner — Glasgow: Mon–Sat 10:00–18:00
Exact addresses are sent in your booking chat.$z$,
   $z$Bring the exact amount in cash and your booking reference. You'll get a receipt, and we confirm your payment (usually within 1 hour) before you drop off your parcel.$z$, true),
  ('cash', 'ETB', 14, $z$Cash at the Zareguzo Hub — Addis Ababa (ETB)$z$, $z$Zareguzo Hub — Addis Ababa
Bole, Addis Ababa
Mon–Sat 08:30–18:30$z$,
   $z$Bring the exact amount in cash and your booking reference. You'll get a receipt, and we confirm your payment (usually within 1 hour) before you drop off your parcel.$z$, true),
  ('cash', 'USD', 15, $z$Cash at the Zareguzo Partner — DMV (USD)$z$, $z$Zareguzo Partner — DMV
Washington DC metro area
Mon–Sat 10:00–18:00$z$,
   $z$Bring the exact amount in cash and your booking reference. You'll get a receipt, and we confirm your payment before you drop off your parcel.$z$, false)
) as v(method, currency, sort_order, label, details, notes, active)
where not exists (select 1 from public.payment_accounts p where p.label = v.label);
