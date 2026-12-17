import type { PaymentProvider } from "./provider";
import { PaymentNotImplementedError, type PaymentMethod, type PaymentRow } from "./types";
import type { ConfirmHeldInput, InitiatePaymentInput, InitiatePaymentResult, WebhookResult } from "./types";

/**
 * Card payments (UK/US). NOT IMPLEMENTED. Stripe is one option; any card processor fits this interface.
 * Env: STRIPE_SECRET_KEY, STRIPE_WEBHOOK_SECRET.
 */
export class CardProvider implements PaymentProvider {
  readonly name = "stripe" as const;
  readonly methods: readonly PaymentMethod[] = ["card"];

  async initiate(_input: InitiatePaymentInput): Promise<InitiatePaymentResult> {
    // TODO(payments): create a Checkout Session / PaymentIntent with metadata.payment_id.
    throw new PaymentNotImplementedError("stripe", "initiate");
  }

  async confirmHeldInEscrow(_input: ConfirmHeldInput): Promise<PaymentRow> {
    // TODO(payments): on the verified "payment succeeded" event, mark held_in_escrow.
    throw new PaymentNotImplementedError("stripe", "confirmHeldInEscrow");
  }

  async release(_input: { paymentId: string }): Promise<PaymentRow> {
    // TODO(payments): transfer/payout to the traveller, then mark released.
    throw new PaymentNotImplementedError("stripe", "release");
  }

  async refund(_input: { paymentId: string; reason: string }): Promise<PaymentRow> {
    // TODO(payments): refund the charge, then mark refunded.
    throw new PaymentNotImplementedError("stripe", "refund");
  }

  async handleWebhook(_request: Request): Promise<WebhookResult> {
    // TODO(payments): verify the signature with STRIPE_WEBHOOK_SECRET on the raw body.
    throw new PaymentNotImplementedError("stripe", "handleWebhook");
  }
}
