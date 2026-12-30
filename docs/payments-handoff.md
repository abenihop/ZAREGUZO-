# Payments hand-off

**For:** the developer integrating live payments into Zareguzo.
**Status:** no payment gateway is integrated. Every payment runs through `ManualPaymentProvider`: the sender pays by bank transfer, telebirr or cash using a reference, and an admin marks the money as received. Escrow, release and refund rules are already enforced by the database, so your work is mainly to move money and to translate webhooks into the existing calls.

Do not change the escrow rules in the database to make an integration work. If something seems to need that, raise it first.

---

## 1. What needs integrating

| Market | Currency | Methods | Stub to implement |
|---|---|---|---|
| Ethiopia | ETB | Chapa checkout (cards, telebirr, CBE Birr and others) **or** telebirr directly | `lib/payments/chapa.ts`, `lib/payments/telebirr.ts` |
| UK | GBP | Card (Stripe or similar), PayPal | `lib/payments/stripe.ts`, `lib/payments/paypal.ts` |
| US | USD | Card, PayPal | same as UK |
| UAE | AED | Card | `lib/payments/stripe.ts` |
| Traveller payouts | any | Bank transfer, telebirr B2C, PayPal Payouts | `release()` in each provider |

The `payment_method` enum in the database is `telebirr`, `chapa`, `paypal`, `card`, `bank_transfer`, `cash`. The payment page currently disables `chapa`, `paypal` and `card` (see `components/match/Panels.tsx`, `PaymentChooser`). Enable each one when its provider is live.

## 2. Where the code lives

```
lib/payments/
  types.ts            PaymentMethod, InitiatePaymentInput/Result, WebhookResult, PaymentNotImplementedError
  provider.ts         the PaymentProvider interface
  manual-provider.ts  working default (admin confirms money received)
  chapa.ts            stub with TODOs
  telebirr.ts         stub with TODOs
  paypal.ts           stub with TODOs
  stripe.ts           stub with TODOs (card)
  index.ts            getPaymentProvider(method, supabase) — route methods to providers here
  webhook.ts          shared webhook handler: raw body, secret check, signature placeholder
app/api/webhooks/
  chapa/route.ts      POST → handlePaymentWebhook("chapa")
  telebirr/route.ts   POST → handlePaymentWebhook("telebirr")
  paypal/route.ts     POST → handlePaymentWebhook("paypal")
  stripe/route.ts     POST → handlePaymentWebhook("stripe")
lib/marketplace/match-actions.ts   choosePaymentMethod (calls initiate), adminMarkPaid
lib/admin/actions.ts               releasePayment, refundPayment (admin escrow controls)
lib/marketplace/notify.ts          notifyBooking(matchId, "paid" | …) — booking emails
```

## 3. The interface

```ts
interface PaymentProvider {
  name; methods;
  initiate(input): Promise<{ kind: "manual_instructions", … } | { kind: "redirect", checkoutUrl, reference }>;
  confirmHeldInEscrow({ paymentId, method, externalReference }): Promise<PaymentRow>; // money received
  release({ paymentId }): Promise<PaymentRow>;                                          // pay the traveller
  refund({ paymentId, reason }): Promise<PaymentRow>;                                   // return to the sender
  handleWebhook?(request): Promise<WebhookResult>;                                      // verify + translate
}
```

`initiate` returning `{ kind: "redirect" }` is already supported by the type. `choosePaymentMethod` currently only shows manual instructions; when you return a redirect, send the browser to `checkoutUrl` (a small change in `PaymentChooser`).

## 4. Environment variables

All are listed in `.env.example`. Set them in Vercel for Production and Preview. Never commit real values.

| Variable | Used for |
|---|---|
| `PAYMENT_PROVIDER` | `manual` today. Use it in `getPaymentProvider` to switch providers on. |
| `PLATFORM_FEE_PERCENT` | Zareguzo's fee, kept from the traveller's payout (default 10). Shown on the Pricing page. |
| `CHAPA_SECRET_KEY`, `CHAPA_WEBHOOK_SECRET` | Chapa API and webhook signature |
| `TELEBIRR_MERCHANT_ID`, `TELEBIRR_APP_ID`, `TELEBIRR_PRIVATE_KEY`, `TELEBIRR_PUBLIC_KEY` | telebirr API, signing, webhook verification |
| `PAYPAL_CLIENT_ID`, `PAYPAL_CLIENT_SECRET`, `PAYPAL_WEBHOOK_ID` | PayPal API and webhook verification |
| `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` | Card payments and webhook signature |

Each webhook answers **503** while its secret is unset, so a provider is off until you configure it.

## 5. Webhook endpoints

| Provider | URL to register |
|---|---|
| Chapa | `https://www.zareguzo.site/api/webhooks/chapa` |
| telebirr | `https://www.zareguzo.site/api/webhooks/telebirr` |
| PayPal | `https://www.zareguzo.site/api/webhooks/paypal` |
| Card (Stripe) | `https://www.zareguzo.site/api/webhooks/stripe` |

Today each endpoint: reads the raw body → returns 503 if the secret is unset → returns 401 because `verifySignature()` is a placeholder that always fails → would return 501. **It never touches the database.** Implement in this order, in `lib/payments/webhook.ts`:

1. `verifySignature()` for your provider, on the raw body, with `safeEqual()` (constant time). Helpers `hmacSha256Hex()` and `safeEqual()` are provided.
2. `provider.handleWebhook()` to translate the event into a `WebhookResult`.
3. Find the payment by `payments.external_reference`. The column is unique, so replayed webhooks cannot double-process.
4. Check amount and currency against the row. Ignore anything that doesn't match.
5. `payment.succeeded` → `confirmHeldInEscrow()` using the **service-role** client, then `notifyBooking(matchId, "paid")`.
6. Answer 200 quickly; providers retry on errors.

## 6. End-to-end escrow flow

| Step | Who | Payment status | Match status | Enforced by |
|---|---|---|---|---|
| Sender requests a traveller | `create_match()` | `pending` (amount = requested price, platform_fee calculated) | `pending_traveller_approval` | database function; the payment can't be marked or its method changed yet |
| Traveller accepts | `respond_to_booking_request()` | `pending` (amount = agreed price, fee recalculated) | `pending_payment` | database function |
| Sender chooses a method | `initiate()` | `pending` (method saved) | `pending_payment` | |
| Money arrives | `confirmHeldInEscrow()` (admin today, webhook later) | `held_in_escrow` | `paid_escrow` | `payments_guard` trigger |
| Drop-off with the sender's code | traveller or hub staff | | `handed_to_traveler` | `confirm_handover()` |
| Traveller departs | traveller | | `in_transit` | |
| Collection with the recipient's code | traveller or hub staff | | `delivered` | `confirm_handover()` |
| 24 hours after collection, no open dispute | `release()` (admin today) | `released` | | `payments_guard` refuses earlier, **service role included** |
| Dispute decided for the sender, or admin refund | `refund()` | `refunded` | `refunded` (space returned to the trip) | `payments_guard` |
| Cancellation request approved (full or partial) | `admin_decide_cancellation()` sets `payments.refund_amount` | `refunded` | `refunded` (space returned to the trip) | `payments_guard` |

Rules:

- **Never mark `released` from a webhook.** Release is a platform decision after the 24-hour window. A scheduled job may call `release()` later, but it must go through the same database rule.
- Store the gateway's transaction id in `payments.external_reference`.
- Use the service-role client only in webhooks and jobs. Admin actions use the admin's own session so the audit log names them.
- Every status change is written to `audit_log` by database triggers; you do not need to add logging.
- Payouts: `release()` should first pay the traveller (amount − platform_fee) and only then set `released`. If the payout fails, leave the status unchanged and report it.

## 7. How the manual flow works today

1. The sender opens the booking, picks bank transfer, telebirr or cash and sees a reference like `ZG-1A2B3C4D`.
2. The booking page shows the matching active details from **Admin → Payment details** (`payment_accounts` table, same currency or "any currency"), and the sender gets a "How to pay" email with the amount, reference and details. If none are set up for that method, the page says the team will email them within 1 working hour.
3. After paying, the sender taps **I've paid** (optional transaction ID). Admins get a "Payment to check" email, and the booking shows a **Payment to check** badge in Admin → Bookings and on the dashboard. Reporting never changes the payment status.
4. An admin opens the booking, clicks **Mark as paid**, chooses the method and enters the bank or telebirr transaction id.
4. After collection plus 24 hours with no open dispute, the **Release escrow** job (hourly GitHub workflow → `/api/cron/release-escrow` → `release_due_payments()`) releases the payment automatically, emails the traveller (`payment_released`) and emails admins a list of payouts to send (`payouts_due`). Staff then pay the traveller outside the system. Admins can still click **Release to traveller** by hand. With a gateway, trigger the payout in `lib/payments/auto-release.ts` (TODO). A refund works the same way, with a required reason.

Keep the manual provider working after integration: it is the fallback for bank transfers and cash.

## 8. Testing checklist

Use each provider's sandbox. Tick every line for every provider.

- [ ] A booking creates a `pending` payment with the right amount, currency and fee.
- [ ] `initiate()` returns a checkout URL; cancelling the checkout leaves the payment `pending`.
- [ ] A successful sandbox payment fires the webhook; the payment becomes `held_in_escrow` and the match `paid_escrow`; both people get the "payment in escrow" email.
- [ ] Sending the same webhook twice changes nothing the second time.
- [ ] A webhook with a wrong or missing signature returns 401 and changes nothing.
- [ ] A webhook for a different amount or currency is ignored.
- [ ] A failed payment sets `failed` (or stays `pending`) and the sender can try again.
- [ ] Release before collection, or within 24 hours of collection, is refused.
- [ ] Release while a dispute is open is refused.
- [ ] Release after the window pays the traveller the amount minus the fee and sets `released`.
- [ ] A refund returns the money and sets the payment and match to `refunded`.
- [ ] An approved cancellation refunds `payments.refund_amount` (may be less than the amount paid). TODO in `lib/cancellations/actions.ts` (`decideCancellation`): call the gateway refund for that amount; the rest is paid to the traveller through Admin → Payouts.
- [ ] The admin screens (`/admin/matches`, booking page) show the right status throughout.
- [ ] `audit_log` has an entry for every status change.

## 9. Hand-over checklist (before going live)

- [ ] Live keys set in Vercel (Production) and the matching webhook URLs registered with each provider.
- [ ] `PAYMENT_PROVIDER` and `getPaymentProvider()` route each method to its provider; the manual provider still handles bank transfer and cash.
- [ ] The method options for live providers are enabled in `PaymentChooser`.
- [ ] One small real payment, release and refund done end to end per provider.
- [ ] Payout process agreed for each traveller country (bank, telebirr, PayPal).
- [ ] Terms of Service and Privacy Policy updated to name the payment providers.
- [ ] This document updated with anything that changed.
