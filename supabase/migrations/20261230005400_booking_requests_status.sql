-- A sender's booking now starts as a request the traveller accepts or
-- declines. Added on its own so the next migration can use the value.
alter type public.match_status add value if not exists 'pending_traveller_approval' before 'pending_payment';
