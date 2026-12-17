import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";
import type { PaymentProvider } from "./provider";
import type { ConfirmHeldInput, InitiatePaymentInput, InitiatePaymentResult, PaymentMethod, PaymentRow } from "./types";
import { PAYMENT_METHODS } from "./types";

/**
 * Default provider while no gateway is integrated.
 *
 * The sender pays outside the platform (bank transfer, telebirr, cash at a hub…)
 * quoting a reference. An admin checks the money has arrived and marks it
 * "held in escrow" from the admin panel; release and refund are also admin
 * actions. All state changes go through database RPCs that re-check the
 * caller is an admin and enforce the escrow rules.
 *
 * Construct it with the ADMIN'S OWN Supabase session (lib/supabase/server),
 * not the service-role client, so the audit log records who did it.
 */
export class ManualPaymentProvider implements PaymentProvider {
  readonly name = "manual" as const;
  readonly methods: readonly PaymentMethod[] = PAYMENT_METHODS;

  constructor(private readonly supabase: SupabaseClient<Database>) {}

  async initiate(input: InitiatePaymentInput): Promise<InitiatePaymentResult> {
    const reference = ManualPaymentProvider.referenceFor(input.matchId);
    return {
      kind: "manual_instructions",
      reference,
      method: input.method,
      instructions: ManualPaymentProvider.instructionsFor(input.method, reference),
    };
  }

  async confirmHeldInEscrow({ paymentId, method, externalReference }: ConfirmHeldInput): Promise<PaymentRow> {
    const { data, error } = await this.supabase.rpc("admin_mark_payment_held", {
      p_payment_id: paymentId,
      p_method: method,
      p_external_reference: externalReference ?? null,
    });
    if (error) throw new Error(error.message);
    return data;
  }

  async release({ paymentId }: { paymentId: string }): Promise<PaymentRow> {
    const { data, error } = await this.supabase.rpc("admin_release_payment", { p_payment_id: paymentId });
    if (error) throw new Error(error.message);
    // TODO(payments): with a gateway, trigger the actual payout to the traveller here.
    return data;
  }

  async refund({ paymentId, reason }: { paymentId: string; reason: string }): Promise<PaymentRow> {
    const { data, error } = await this.supabase.rpc("admin_refund_payment", { p_payment_id: paymentId, p_reason: reason });
    if (error) throw new Error(error.message);
    // TODO(payments): with a gateway, trigger the actual refund here.
    return data;
  }

  /** Short, human-friendly reference the sender quotes, e.g. ZG-3F2A9C1B. */
  static referenceFor(matchId: string) {
    return `ZG-${matchId.replace(/-/g, "").slice(0, 8).toUpperCase()}`;
  }

  /** PLACEHOLDER payment instructions — replace account details before launch. */
  static instructionsFor(method: PaymentMethod, reference: string): string[] {
    const quote = `Quote reference ${reference} so we can match your payment.`;
    switch (method) {
      case "bank_transfer":
        return [
          "Pay by bank transfer to Zareguzo Ltd (account details shown in your dashboard once confirmed).",
          quote,
          "We confirm receipt within 1 working day and move your payment into escrow.",
        ];
      case "telebirr":
        return ["Send the amount by telebirr to the Zareguzo merchant number shown in your dashboard.", quote];
      case "cash":
        return ["Pay in cash at a Zareguzo hub and keep your receipt.", quote];
      case "chapa":
      case "paypal":
      case "card":
        return [
          "Online payment is coming soon. For now, please choose bank transfer, telebirr or cash at a hub.",
          quote,
        ];
    }
  }
}
