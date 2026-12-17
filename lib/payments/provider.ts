import type {
  ConfirmHeldInput,
  InitiatePaymentInput,
  InitiatePaymentResult,
  PaymentMethod,
  PaymentProviderName,
  PaymentRow,
  WebhookResult,
} from "./types";

/**
 * Contract every payment integration implements.
 *
 * Escrow model: money is collected from the sender into Zareguzo's account
 * ("held_in_escrow") and paid out to the traveller only on release.
 * The database enforces the rules whatever the provider does:
 *   • held_in_escrow only from pending (match → paid_escrow);
 *   • released only after a 'collection' handover + 72 hours + no open dispute;
 *   • refunded from pending or held_in_escrow (match → refunded).
 */
export interface PaymentProvider {
  readonly name: PaymentProviderName;
  readonly methods: readonly PaymentMethod[];

  /** Start paying for a pending payment row. */
  initiate(input: InitiatePaymentInput): Promise<InitiatePaymentResult>;

  /** Funds received → held_in_escrow. Manual: an admin confirms. Gateways: called from the verified webhook. */
  confirmHeldInEscrow(input: ConfirmHeldInput): Promise<PaymentRow>;

  /** Pay the traveller (payout). */
  release(input: { paymentId: string }): Promise<PaymentRow>;

  /** Return the money to the sender. */
  refund(input: { paymentId: string; reason: string }): Promise<PaymentRow>;

  /** Verify a webhook signature and translate the event. Not used by the manual provider. */
  handleWebhook?(request: Request): Promise<WebhookResult>;
}
