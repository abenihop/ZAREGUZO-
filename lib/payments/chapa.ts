import type { PaymentProvider } from "./provider";
import { PaymentNotImplementedError, type PaymentMethod, type PaymentRow } from "./types";
import type { ConfirmHeldInput, InitiatePaymentInput, InitiatePaymentResult, WebhookResult } from "./types";

/**
 * Chapa (Ethiopia — cards, telebirr, CBE Birr, M-Pesa via Chapa checkout). NOT IMPLEMENTED.
 * Env: CHAPA_SECRET_KEY, CHAPA_WEBHOOK_SECRET. Webhook: /api/webhooks/chapa.
 * Confirm every endpoint and signature scheme against Chapa's current documentation.
 */
export class ChapaProvider implements PaymentProvider {
  readonly name = "chapa" as const;
  readonly methods: readonly PaymentMethod[] = ["chapa", "telebirr"];

  async initiate(_input: InitiatePaymentInput): Promise<InitiatePaymentResult> {
    // TODO(payments): initialise a Chapa transaction (amount, ETB currency, tx_ref = our reference,
    //   callback_url = /api/webhooks/chapa, return_url = input.returnUrl), store tx_ref in
    //   payments.external_reference, and return { kind: "redirect", checkoutUrl }.
    throw new PaymentNotImplementedError("chapa", "initiate");
  }

  async confirmHeldInEscrow(_input: ConfirmHeldInput): Promise<PaymentRow> {
    // TODO(payments): called from the verified webhook — re-verify the transaction with Chapa's
    //   verify endpoint, then set status held_in_escrow using the service-role client.
    throw new PaymentNotImplementedError("chapa", "confirmHeldInEscrow");
  }

  async release(_input: { paymentId: string }): Promise<PaymentRow> {
    // TODO(payments): payout to the traveller (Chapa transfers or bank payout), then mark released.
    throw new PaymentNotImplementedError("chapa", "release");
  }

  async refund(_input: { paymentId: string; reason: string }): Promise<PaymentRow> {
    // TODO(payments): call Chapa refund for the original transaction, then mark refunded.
    throw new PaymentNotImplementedError("chapa", "refund");
  }

  async handleWebhook(_request: Request): Promise<WebhookResult> {
    // TODO(payments): verify the signature header with HMAC-SHA256(CHAPA_WEBHOOK_SECRET, raw body)
    //   using a constant-time compare BEFORE parsing; reject on mismatch.
    throw new PaymentNotImplementedError("chapa", "handleWebhook");
  }
}
