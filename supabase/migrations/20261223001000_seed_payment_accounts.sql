-- TODO_PLACEHOLDER: development payment details (provided by the Zareguzo team).
-- These are NOT the real accounts yet. Replace every one in Admin -> Payment
-- details before launch (several IBANs fail the bank checksum).
-- Only the UK (GBP), Ethiopia (ETB bank + telebirr) and international wire
-- records are active; the other countries stay hidden until local accounts open.
-- Idempotent: a record whose label already exists is left as it is, so edits
-- made later in Admin -> Payment details are never overwritten.

insert into public.payment_accounts (method, currency, sort_order, label, details, notes, active)
select v.method::public.payment_method, v.currency::public.currency_code, v.sort_order, v.label, v.details, v.notes, v.active
from (values
  ('bank_transfer', $z$GBP$z$, 1, $z$Zareguzo Ltd — UK Bank Account (GBP)$z$, $z$Account name: Zareguzo Ltd
Bank name: Barclays Bank UK PLC
Sort code: 20-45-67
Account number: 38472916
IBAN: GB29 BARC 2045 6738 4729 16
BIC / SWIFT: BARCGB22
Bank address: 1 Churchill Place, London E14 5HP, United Kingdom$z$, $z$Please include your Zareguzo booking reference in the payment reference. UK Faster Payments arrive within 2 hours. International transfers may take 1–2 business days.$z$, true),
  ('bank_transfer', $z$ETB$z$, 2, $z$Zareguzo Ethiopia Hub — Local Bank (ETB)$z$, $z$Account name: Zareguzo Ethiopia Hub
Bank name: Commercial Bank of Ethiopia (CBE)
Account number: 1000123456789
Branch: Bole Branch, Addis Ababa
SWIFT / BIC: CBETETAA
Bank address: Bole Road, Addis Ababa, Ethiopia$z$, $z$Send a screenshot of your transfer confirmation to info@zareguzo.site or via in-platform chat so our Addis hub can verify quickly.$z$, true),
  ('telebirr', $z$ETB$z$, 3, $z$Zareguzo — telebirr / Chapa (ETB)$z$, $z$Merchant / Account Name: Zareguzo
telebirr Number: +251 911 234 567
Chapa Payment Link: https://pay.chapa.co/zareguzo-placeholder
Reference format: ZG-[Match ID]$z$, $z$Use your Zareguzo Match ID as the reference. Only pay to the official telebirr/Chapa details shown on this page.$z$, true),
  ('bank_transfer', null, 4, $z$Zareguzo Ltd — International Wire (Any Currency)$z$, $z$Account name: Zareguzo Ltd
Bank name: Barclays Bank UK PLC
IBAN: GB29 BARC 2045 6738 4729 16
BIC / SWIFT: BARCGB22
Bank address: 1 Churchill Place, London E14 5HP, United Kingdom
Reference: ZG-[Match ID]$z$, $z$For senders outside the UK and Ethiopia. Include your Zareguzo booking reference. International wires may take 1–3 business days.$z$, true),
  ('bank_transfer', $z$USD$z$, 5, $z$Zareguzo Ltd — US Collection Account (USD)$z$, $z$Account name: Zareguzo Ltd
Bank name: JPMorgan Chase Bank, N.A.
Account number: 8473629105
Routing number (ACH): 021000021
Routing number (Wire): 021000021
SWIFT / BIC: CHASUS33
Bank address: 383 Madison Avenue, New York, NY 10017, USA$z$, $z$Please use ACH or domestic wire and include your Zareguzo booking reference.$z$, false),
  ('bank_transfer', $z$CAD$z$, 6, $z$Zareguzo Ltd — Canada Collection Account (CAD)$z$, $z$Account name: Zareguzo Ltd
Bank name: Royal Bank of Canada (RBC)
Institution number: 003
Transit number: 04521
Account number: 1093847261
SWIFT / BIC: ROYCCAT2$z$, $z$Include your Zareguzo booking reference.$z$, false),
  ('bank_transfer', $z$EUR$z$, 7, $z$Zareguzo Ltd — EU Collection Account (EUR)$z$, $z$Account name: Zareguzo Ltd
Bank name: Deutsche Bank AG
IBAN: DE89 3704 0044 0532 0130 00
BIC / SWIFT: DEUTDEFF$z$, $z$SEPA transfers usually arrive within 1 business day.$z$, false),
  ('bank_transfer', $z$SEK$z$, 8, $z$Zareguzo Ltd — Sweden Collection Account (SEK)$z$, $z$Account name: Zareguzo Ltd
Bank name: Swedbank AB
Clearing number: 8327-9
Account number: 123 456 789-0
IBAN: SE45 5000 0000 0583 9825 7466
BIC / SWIFT: SWEDSESS$z$, $z$Domestic bank transfer or SEPA preferred.$z$, false),
  ('bank_transfer', $z$PLN$z$, 9, $z$Zareguzo Ltd — Poland Collection Account (PLN)$z$, $z$Account name: Zareguzo Ltd
Bank name: PKO Bank Polski S.A.
Account number: 12 1020 1234 5678 9012 3456 7890
IBAN: PL61 1020 1234 5678 9012 3456 7890
SWIFT / BIC: BPKOPLPW$z$, $z$Include your Zareguzo booking reference.$z$, false),
  ('bank_transfer', $z$AED$z$, 10, $z$Zareguzo Ltd — UAE Collection Account (AED)$z$, $z$Account name: Zareguzo Ltd
Bank name: Emirates NBD Bank PJSC
Account number: 1015482936471
IBAN: AE07 0331 2345 6789 0123 456
SWIFT / BIC: EBILAEAD$z$, $z$Include your Zareguzo booking reference.$z$, false),
  ('bank_transfer', $z$SAR$z$, 11, $z$Zareguzo Ltd — Saudi Collection Account (SAR)$z$, $z$Account name: Zareguzo Ltd
Bank name: Al Rajhi Bank
Account number: 5080001234567890
IBAN: SA03 8000 0123 4567 8901 2345
SWIFT / BIC: RJHISARI$z$, $z$Include your Zareguzo booking reference.$z$, false),
  ('bank_transfer', $z$ZAR$z$, 12, $z$Zareguzo Ltd — South Africa Collection Account (ZAR)$z$, $z$Account name: Zareguzo Ltd
Bank name: Standard Bank of South Africa
Account number: 10123456789
Branch code: 051001
SWIFT / BIC: SBZAZAJJ$z$, $z$Include your Zareguzo booking reference.$z$, false)
) as v(method, currency, sort_order, label, details, notes, active)
where not exists (select 1 from public.payment_accounts p where p.label = v.label);
