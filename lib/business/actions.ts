"use server";

import { after } from "next/server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { getActiveUserWithRole } from "@/lib/auth/session";
import { sendEmail } from "@/lib/email";
import { publicEnv } from "@/lib/env";
import { SITE } from "@/lib/site";

const FREQ = ["one_off", "monthly", "weekly", "daily"] as const;
const FREQ_LABEL: Record<(typeof FREQ)[number], string> = { one_off: "One-off", monthly: "A few times a month", weekly: "Every week", daily: "Most days" };
const opt = (max: number) => z.string().trim().max(max).optional().transform((v) => (v ? v : null));

const schema = z.object({
  company: z.string().trim().min(2).max(120),
  contactName: z.string().trim().min(2).max(100),
  email: z.string().trim().toLowerCase().email().max(200),
  phone: opt(30),
  country: opt(60),
  routes: opt(300),
  frequency: z.enum(FREQ).optional().or(z.literal("").transform(() => undefined)),
  items: opt(300),
  message: opt(3000),
  website: z.string().max(0).optional(), // honeypot: people never fill it
  startedAt: z.coerce.number(),
});

export type EnquiryResult = { ok: true } | { ok: false; error: "invalid" | "too_many" | "generic"; fields?: string[] };

export async function submitEnquiry(input: Record<string, string>): Promise<EnquiryResult> {
  const p = schema.safeParse(input);
  if (!p.success) {
    // A filled honeypot or an instant submit looks like a bot: pretend it worked.
    if (input.website) return { ok: true };
    return { ok: false, error: "invalid", fields: p.error.issues.map((i) => String(i.path[0])) };
  }
  const d = p.data;
  if (Date.now() - d.startedAt < 3000) return { ok: true };

  const admin = createAdminClient();
  const since = new Date(Date.now() - 24 * 3600e3).toISOString();
  const [{ count: mine }, { count: all }] = await Promise.all([
    admin.from("business_enquiries").select("id", { count: "exact", head: true }).eq("email", d.email).gte("created_at", since),
    admin.from("business_enquiries").select("id", { count: "exact", head: true }).gte("created_at", new Date(Date.now() - 3600e3).toISOString()),
  ]);
  if ((mine ?? 0) >= 3 || (all ?? 0) >= 50) return { ok: false, error: "too_many" };

  const { data: row, error } = await admin
    .from("business_enquiries")
    .insert({ company: d.company, contact_name: d.contactName, email: d.email, phone: d.phone, country: d.country, routes: d.routes, frequency: d.frequency ?? null, items: d.items, message: d.message })
    .select("id")
    .single();
  if (error || !row) {
    console.error("[enquiry] insert failed", error?.message);
    return { ok: false, error: "generic" };
  }
  after(async () => {
    const dash = (v: string | null | undefined) => v || "—";
    await Promise.all([
      sendEmail({
        template: "business_enquiry",
        to: SITE.email,
        locale: "en",
        data: {
          company: d.company,
          contactName: d.contactName,
          email: d.email,
          phone: dash(d.phone),
          country: dash(d.country),
          routes: dash(d.routes),
          frequency: d.frequency ? FREQ_LABEL[d.frequency] : "—",
          items: dash(d.items),
          message: dash(d.message),
          adminUrl: `${publicEnv.appUrl()}/admin/enquiries#${row.id}`,
        },
      }),
      sendEmail({ template: "enquiry_received", to: d.email, locale: input.locale === "am" ? "am" : "en", data: { name: d.contactName.split(" ")[0], company: d.company, liveUrl: `${publicEnv.appUrl()}/live-journeys` } }),
    ]).catch((e) => console.error("[enquiry] email failed", e));
  });
  return { ok: true };
}

export async function updateEnquiry(id: string, status: string, notes: string): Promise<{ ok: boolean }> {
  const user = await getActiveUserWithRole("admin");
  if (!user || !["new", "contacted", "closed"].includes(status) || notes.length > 3000) return { ok: false };
  const supabase = await createClient();
  const { error } = await supabase.from("business_enquiries").update({ status: status as "new" | "contacted" | "closed", admin_notes: notes.trim() || null }).eq("id", id);
  revalidatePath("/admin/enquiries");
  return { ok: !error };
}
