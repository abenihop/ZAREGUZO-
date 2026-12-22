import { handlePaymentWebhook } from "@/lib/payments/webhook";

/** telebirr payment notifications. Stub: verifies nothing and changes nothing yet. See docs/payments-handoff.md. */
export const dynamic = "force-dynamic";

export function POST(request: Request) {
  return handlePaymentWebhook("telebirr", request);
}
