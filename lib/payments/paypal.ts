import type { PaymentProvider } from "./provider";
import { PaymentNotImplementedError, type PaymentMethod, type PaymentRow } from "./types";
import type { ConfirmHeldInput, InitiatePaymentInput, InitiatePaymentResult, WebhookResult } from "./types";

/**
 * PayPal (UK/US senders). NOT IMPLEMENTED.
 * Env: PAYPAL_CLIENT_ID, PAYPAL_CLIENT_SECRET, PAYPAL_WEBHOOK_ID. Webhook: /api/webhooks/paypal.
 */
export class PayPalProvider implements PaymentProvider {
  readonly name = "paypal" as const;
  readonly methods: readonly PaymentMethod[] = ["paypal"];

  async initiate(_input: InitiatePaymentInput): Promise<InitiatePaymentResult> {
    // TODO(payments): create an Orders v2 order (intent CAPTURE, custom_id = paymentId),
    //   store the order id in payments.external_reference, return the approval link.
    throw new PaymentNotImplementedError("paypal", "initiate");
  }

  async confirmHeldInEscrow(_input: ConfirmHeldInput): Promise<PaymentRow> {
    // TODO(payments): capture the order on return / PAYMENT.CAPTURE.COMPLETED, then mark held_in_escrow.
    throw new PaymentNotImplementedError("paypal", "confirmHeldInEscrow");
  }

  async release(_input: { paymentId: string }): Promise<PaymentRow> {
    // TODO(payments): Payouts API to the traveller (or manual bank payout), then mark released.
    throw new PaymentNotImplementedError("paypal", "release");
  }

  async refund(_input: { paymentId: string; reason: string }): Promise<PaymentRow> {
    // TODO(payments): refund the capture, then mark refunded.
    throw new PaymentNotImplementedError("paypal", "refund");
  }

  async handleWebhook(_request: Request): Promise<WebhookResult> {
    // TODO(payments): verify with PayPal's verify-webhook-signature API using PAYPAL_WEBHOOK_ID.
    throw new PaymentNotImplementedError("paypal", "handleWebhook");
  }
}
