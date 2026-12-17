# Payments hand-off

**For:** the developer integrating live payments.
**Status:** no gateway is integrated. All payments run through `ManualPaymentProvider`. (This doc will be expanded in Step 6 with webhook routes and the full testing checklist.)

## Methods

The `payment_method` enum is `telebirr`, `chapa`, `paypal`, `card`, `bank_transfer`, `cash`.

| Market | Methods to integrate | Stub |
|---|---|---|
| Ethiopia (ETB) | Chapa (cards, telebirr and others via Chapa checkout) **or** telebirr directly | `lib/payments/chapa.ts`, `lib/payments/telebirr.ts` |
| UK / US (GBP, USD) | PayPal, card | `lib/payments/paypal.ts`, `lib/payments/stripe.ts` |
| Traveller payouts | Bank transfer, telebirr B2C, PayPal Payouts | `release()` in each provider |

## Where the code lives

- `lib/payments/provider.ts`: the `PaymentProvider` interface (`initiate`, `confirmHeldInEscrow`, `release`, `refund`, `handleWebhook`).
- `lib/payments/manual-provider.ts`: the working default. An admin confirms money has arrived and marks it held in escrow.
- `lib/payments/index.ts`: `getPaymentProvider(method, supabase)`. Route each method to its provider here.
- `/app/api/webhooks/{chapa,telebirr,paypal}/route.ts`: added in Step 6.

## Environment variables

`PAYMENT_PROVIDER`, `CHAPA_SECRET_KEY`, `CHAPA_WEBHOOK_SECRET`, `TELEBIRR_MERCHANT_ID`, `TELEBIRR_APP_ID`, `TELEBIRR_PRIVATE_KEY`, `PAYPAL_CLIENT_ID`, `PAYPAL_CLIENT_SECRET`, `PAYPAL_WEBHOOK_ID`, `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `PLATFORM_FEE_PERCENT`. All are listed in `.env.example`.

## Escrow flow (enforced by the database)

1. `create_match()` creates a `payments` row: `pending`, `amount = agreed_price`, and `platform_fee` from `app.platform_fee_percent` (default 10).
2. Payer pays, then `confirmHeldInEscrow()` sets the payment to `held_in_escrow` and the match moves to `paid_escrow`.
3. Drop-off and collection handovers are confirmed with one-time codes.
4. 72 hours after collection, with no open dispute, `release()` sets the payment to `released`. The trigger `payments_guard` refuses an early release from **any** client, the service role included.
5. If the dispute goes the sender's way, or an admin refunds, `refund()` sets the payment to `refunded` and the match to `refunded`. The traveller's capacity is returned.

Rules for gateway code:

- Webhooks must verify the signature on the **raw body** before parsing it.
- Store the gateway transaction id in `payments.external_reference`. It is unique, which protects against replayed webhooks.
- Use the service-role client in webhooks only. Admin actions use the admin's own session, so the audit log records who acted.
- Never mark `released` from a webhook. Release stays a platform decision.
