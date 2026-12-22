import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import type { PaymentProviderName } from "./types";

/**
 * Shared entry point for payment webhooks (/api/webhooks/<provider>).
 *
 * NOTHING IS PROCESSED YET. Until a provider is integrated, every webhook is
 * answered without touching the database, so a forged request can never mark
 * a payment as paid. See docs/payments-handoff.md.
 */
type GatewayName = Exclude<PaymentProviderName, "manual">;

/** The env var holding each provider's webhook secret or key. */
const SECRET_ENV: Record<GatewayName, string> = {
  chapa: "CHAPA_WEBHOOK_SECRET",
  telebirr: "TELEBIRR_PUBLIC_KEY",
  paypal: "PAYPAL_WEBHOOK_ID",
  stripe: "STRIPE_WEBHOOK_SECRET",
};

/** HMAC-SHA256 of the raw body, as lowercase hex. Helper for providers that sign this way. */
export function hmacSha256Hex(secret: string, rawBody: string) {
  return createHmac("sha256", secret).update(rawBody, "utf8").digest("hex");
}

/** Constant-time comparison of two signatures. Never compare signatures with ===. */
export function safeEqual(a: string, b: string) {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

/**
 * TODO(payments): verify the provider's signature on the RAW body, before any parsing.
 *   chapa:    compare the signature header with hmacSha256Hex(CHAPA_WEBHOOK_SECRET, rawBody) using safeEqual.
 *   telebirr: verify the RSA signature in the payload with telebirr's public key, then decrypt if required.
 *   paypal:   call PayPal's verify-webhook-signature API with the transmission headers and PAYPAL_WEBHOOK_ID.
 *   stripe:   stripe.webhooks.constructEvent(rawBody, header "stripe-signature", STRIPE_WEBHOOK_SECRET).
 * Confirm the exact header names and algorithms against each provider's current documentation.
 */
function verifySignature(_provider: GatewayName, _rawBody: string, _headers: Headers): boolean {
  return false;
}

export async function handlePaymentWebhook(provider: GatewayName, request: Request): Promise<Response> {
  const rawBody = await request.text(); // keep the exact bytes: signatures are computed over them

  if (!process.env[SECRET_ENV[provider]]) {
    console.warn(`[webhook:${provider}] received but ${SECRET_ENV[provider]} is not set — ignored`);
    return Response.json({ error: `${provider} payments are not enabled` }, { status: 503 });
  }

  if (!verifySignature(provider, rawBody, request.headers)) {
    console.warn(`[webhook:${provider}] signature not verified — ignored`);
    return Response.json({ error: "Invalid signature" }, { status: 401 });
  }

  // TODO(payments): once verifySignature is implemented:
  //   1. const event = await provider.handleWebhook(…)   (translate to WebhookResult)
  //   2. find the payment by payments.external_reference (unique, so replays are harmless)
  //   3. re-check the amount and currency against the payments row
  //   4. payment.succeeded → provider.confirmHeldInEscrow() with the service-role client,
  //      then notifyBooking(matchId, "paid")
  //   5. payment.failed → set status 'failed'; refund.succeeded → confirm the refund
  //   6. NEVER release escrow from a webhook — release stays a platform decision
  //   7. answer 200 quickly; the provider retries on errors
  return Response.json({ error: `${provider} webhook handling is not implemented yet` }, { status: 501 });
}
