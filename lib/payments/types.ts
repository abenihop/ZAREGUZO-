import type { CurrencyCode, PaymentMethod, PaymentRow } from "@/types/database";

export type { PaymentMethod, PaymentRow };

export type PaymentProviderName = "manual" | "chapa" | "telebirr" | "paypal" | "stripe";

export const PAYMENT_METHODS: readonly PaymentMethod[] = [
  "telebirr",
  "chapa",
  "paypal",
  "card",
  "bank_transfer",
  "cash",
];

export type InitiatePaymentInput = {
  paymentId: string;
  matchId: string;
  amount: number;
  currency: CurrencyCode;
  method: PaymentMethod;
  payer: { id: string; email: string; fullName: string; phone?: string | null };
  /** Where a hosted checkout should send the payer back to. */
  returnUrl: string;
};

export type InitiatePaymentResult =
  /** Manual: show the payer how to pay and which reference to quote. */
  | { kind: "manual_instructions"; reference: string; method: PaymentMethod; instructions: string[] }
  /** Gateway: send the payer to a hosted checkout page. */
  | { kind: "redirect"; reference: string; checkoutUrl: string };

export type ConfirmHeldInput = {
  paymentId: string;
  method: PaymentMethod;
  /** Bank / telebirr / gateway transaction reference. Must be unique. */
  externalReference?: string | null;
};

export type WebhookResult =
  | { type: "payment.succeeded"; externalReference: string; paymentId?: string }
  | { type: "payment.failed"; externalReference: string; reason?: string }
  | { type: "refund.succeeded"; externalReference: string }
  | { type: "ignored" };

export class PaymentNotImplementedError extends Error {
  constructor(provider: PaymentProviderName, operation: string) {
    super(`${provider}.${operation} is not implemented yet. See docs/payments-handoff.md.`);
    this.name = "PaymentNotImplementedError";
  }
}
