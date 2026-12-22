import type { PaymentProvider } from "./provider";
import { PaymentNotImplementedError, type PaymentMethod, type PaymentRow } from "./types";
import type { ConfirmHeldInput, InitiatePaymentInput, InitiatePaymentResult, WebhookResult } from "./types";

/**
 * telebirr direct merchant integration (Ethio telecom). NOT IMPLEMENTED.
 * Env: TELEBIRR_MERCHANT_ID, TELEBIRR_APP_ID, TELEBIRR_PRIVATE_KEY, TELEBIRR_PUBLIC_KEY. Webhook: /api/webhooks/telebirr.
 * Alternative: take telebirr through Chapa instead (see chapa.ts).
 */
export class TelebirrProvider implements PaymentProvider {
  readonly name = "telebirr" as const;
  readonly methods: readonly PaymentMethod[] = ["telebirr"];

  async initiate(_input: InitiatePaymentInput): Promise<InitiatePaymentResult> {
    // TODO(payments): create a signed telebirr order (merchant order id = our reference),
    //   save it in payments.external_reference and return the checkout/USSD redirect.
    throw new PaymentNotImplementedError("telebirr", "initiate");
  }

  async confirmHeldInEscrow(_input: ConfirmHeldInput): Promise<PaymentRow> {
    // TODO(payments): after the verified notify callback, query order status, then mark held_in_escrow.
    throw new PaymentNotImplementedError("telebirr", "confirmHeldInEscrow");
  }

  async release(_input: { paymentId: string }): Promise<PaymentRow> {
    // TODO(payments): B2C payout to the traveller's telebirr wallet, then mark released.
    throw new PaymentNotImplementedError("telebirr", "release");
  }

  async refund(_input: { paymentId: string; reason: string }): Promise<PaymentRow> {
    // TODO(payments): telebirr refund for the original order, then mark refunded.
    throw new PaymentNotImplementedError("telebirr", "refund");
  }

  async handleWebhook(_request: Request): Promise<WebhookResult> {
    // TODO(payments): verify the callback signature with telebirr's public key before trusting it.
    throw new PaymentNotImplementedError("telebirr", "handleWebhook");
  }
}
