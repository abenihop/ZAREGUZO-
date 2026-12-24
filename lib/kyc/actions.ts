"use server";

import { trackEvent } from "@/lib/analytics/track";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/auth/session";
import { sendEmail } from "@/lib/email";
import { todayIso } from "@/lib/format";
import { expiryRequired, kycTypesFor } from "./types";

export type KycResult = { ok: true } | { ok: false; error: string; fieldErrors?: Record<string, string[] | undefined> };

const schema = z
  .object({
    documentType: z.enum(["passport", "driving_licence", "arc", "travel_document", "fayda", "national_id"]),
    documentNumber: z.string().trim().min(4, "Enter the document number").max(40),
    expiryDate: z.iso.date().optional().or(z.literal("")),
    filePath: z.string().min(10).max(300),
    selfiePath: z.string().min(10).max(300),
  })
  .superRefine((d, ctx) => {
    if (d.documentType === "fayda" && !/^\d{12}$/.test(d.documentNumber.replace(/[\s-]/g, ""))) {
      ctx.addIssue({ code: "custom", path: ["documentNumber"], message: "A Fayda number has exactly 12 digits" });
    }
    if (d.documentType !== "fayda" && expiryRequired(d.documentType) && !d.expiryDate) {
      ctx.addIssue({ code: "custom", path: ["expiryDate"], message: "Enter the expiry date" });
    }
    if (d.documentType !== "fayda" && d.expiryDate && d.expiryDate < todayIso()) {
      ctx.addIssue({ code: "custom", path: ["expiryDate"], message: "This document has expired" });
    }
  });

/**
 * Saves an ID document the user has already uploaded to their own folder of
 * the kyc-documents bucket, plus their selfie in kyc-selfies. The database
 * sets user_id, the upload and retention dates, and moves kyc_status to pending.
 */
export async function submitKycDocument(input: z.input<typeof schema>): Promise<KycResult> {
  const user = await getCurrentUser();
  if (!user?.profile || user.profile.account_status !== "active") return { ok: false, error: "signed_out" };
  const parsed = schema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "invalid", fieldErrors: z.flattenError(parsed.error).fieldErrors };
  const d = parsed.data;

  if (!kycTypesFor(user.profile.country).includes(d.documentType)) {
    return { ok: false, error: "invalid", fieldErrors: { documentType: ["Choose a document from the list"] } };
  }
  if (!d.filePath.startsWith(`${user.id}/`) || d.filePath.includes("..")) {
    return { ok: false, error: "invalid", fieldErrors: { file: ["Upload the document again"] } };
  }
  if (!d.selfiePath.startsWith(`${user.id}/`) || d.selfiePath.includes("..")) {
    return { ok: false, error: "invalid", fieldErrors: { selfie: ["Take your selfie again"] } };
  }
  if (user.profile.kyc_status === "approved") return { ok: false, error: "Your ID is already verified." };

  const supabase = await createClient();
  const { error } = await supabase.from("kyc_documents").insert({
    user_id: user.id,
    document_type: d.documentType,
    document_number: d.documentNumber,
    expiry_date: d.documentType === "fayda" || !d.expiryDate ? null : d.expiryDate,
    file_url: d.filePath,
    selfie_file_url: d.selfiePath,
  });
  if (error) return { ok: false, error: error.message };

  await trackEvent("kyc_submitted");
  await sendEmail({
    template: "kyc_submitted",
    to: user.profile.email,
    userId: user.id,
    data: { name: user.profile.full_name || user.profile.email },
  });
  revalidatePath("/dashboard");
  revalidatePath("/dashboard/kyc");
  return { ok: true };
}

/** The two separate traveller confirmations. Each is its own tick. */
export async function updateTravelConfirmations(input: { visa: boolean; routeDocument: boolean }): Promise<KycResult> {
  const user = await getCurrentUser();
  if (!user?.profile || user.profile.account_status !== "active") return { ok: false, error: "signed_out" };
  const supabase = await createClient();
  const { error } = await supabase
    .from("users")
    .update({ visa_status_confirmed: Boolean(input.visa), route_document_valid_confirmed: Boolean(input.routeDocument) })
    .eq("id", user.id);
  if (error) return { ok: false, error: error.message };
  revalidatePath("/dashboard/kyc");
  return { ok: true };
}
