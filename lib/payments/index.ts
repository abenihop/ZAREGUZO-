import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";
import { ManualPaymentProvider } from "./manual-provider";
import type { PaymentProvider } from "./provider";
import type { PaymentMethod } from "./types";

export * from "./types";
export type { PaymentProvider } from "./provider";
export { ManualPaymentProvider } from "./manual-provider";

/**
 * Picks the provider for a payment method. Until a gateway is integrated,
 * everything goes through ManualPaymentProvider.
 *
 * TODO(payments): when a gateway is ready, route its methods here, e.g.
 *   if (process.env.PAYMENT_PROVIDER === "chapa" && (method === "chapa" || method === "telebirr")) return new ChapaProvider();
 *   if (method === "paypal") return new PayPalProvider();
 *   if (method === "card") return new CardProvider();
 */
export function getPaymentProvider(_method: PaymentMethod, supabase: SupabaseClient<Database>): PaymentProvider {
  return new ManualPaymentProvider(supabase);
}
