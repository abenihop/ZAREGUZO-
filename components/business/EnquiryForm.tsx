"use client";

import { BusyText } from "@/components/ui/BusyText";
import { CheckCircle2 } from "lucide-react";

import { useState, useTransition } from "react";
import { submitEnquiry } from "@/lib/business/actions";
import { useLanguage } from "@/components/i18n/LanguageProvider";
import { SITE } from "@/lib/site";

type Field = { name: string; type?: string; required?: boolean; auto?: string };
const FIELDS: Field[] = [
  { name: "company", required: true, auto: "organization" },
  { name: "contactName", required: true, auto: "name" },
  { name: "email", type: "email", required: true, auto: "email" },
  { name: "phone", type: "tel", auto: "tel" },
  { name: "country", auto: "country-name" },
  { name: "routes" },
  { name: "items" },
];

const COPY = {
  en: {
    labels: { company: "Company name", contactName: "Your name", email: "Work email", phone: "Phone (optional)", country: "Country (optional)", routes: "Routes (optional)", items: "What you send (optional)" } as Record<string, string>,
    hints: { routes: "For example London → Addis Ababa", items: "For example contracts, medical samples, spare parts" } as Record<string, string>,
    frequency: "How often would you send? (optional)",
    choose: "Choose…",
    freq: { one_off: "One-off", monthly: "A few times a month", weekly: "Every week", daily: "Most days" },
    message: "Anything else? (optional)",
    sentTitle: "Thanks, we've received your enquiry",
    sentBody: "Our business team will reply within 1 working day. We've sent you a confirmation email.",
    tooMany: `We've already received several enquiries from you today. We'll be in touch, or email ${SITE.email}.`,
    invalid: "Please check the highlighted fields (company and name need at least 2 letters, and a valid email).",
    sending: "Sending…",
    send: "Send enquiry",
    privacyBefore: "We use these details only to reply to your enquiry. See our",
    privacy: "Privacy Policy",
  },
  am: {
    labels: { company: "የኩባንያ ስም", contactName: "ስምዎ", email: "የሥራ ኢሜይል", phone: "ስልክ (አማራጭ)", country: "ሀገር (አማራጭ)", routes: "መንገዶች (አማራጭ)", items: "የሚልኩት (አማራጭ)" } as Record<string, string>,
    hints: { routes: "ለምሳሌ ለንደን → አዲስ አበባ", items: "ለምሳሌ ውሎች፣ የሕክምና ናሙናዎች፣ መለዋወጫዎች" } as Record<string, string>,
    frequency: "ምን ያህል ጊዜ ይልካሉ? (አማራጭ)",
    choose: "ይምረጡ…",
    freq: { one_off: "አንድ ጊዜ ብቻ", monthly: "በወር ጥቂት ጊዜ", weekly: "በየሳምንቱ", daily: "በአብዛኛው ቀናት" },
    message: "ሌላ የሚሉት አለ? (አማራጭ)",
    sentTitle: "እናመሰግናለን፣ ጥያቄዎ ደርሶናል",
    sentBody: "የንግድ ቡድናችን በ1 የሥራ ቀን ውስጥ ይመልሳል። የማረጋገጫ ኢሜይል ልከንልዎታል።",
    tooMany: `ዛሬ ከእርስዎ ብዙ ጥያቄዎች ደርሰውናል። እናገኝዎታለን፤ ወይም ወደ ${SITE.email} ይጻፉ።`,
    invalid: "እባክዎ የተመለከቱትን መስኮች ያረጋግጡ (የኩባንያና የሰው ስም ቢያንስ 2 ፊደላት፣ እና ትክክለኛ ኢሜይል ያስፈልጋሉ)።",
    sending: "በመላክ ላይ…",
    send: "ጥያቄ ይላኩ",
    privacyBefore: "እነዚህን ዝርዝሮች ለጥያቄዎ ምላሽ ለመስጠት ብቻ እንጠቀምባቸዋለን። ይመልከቱ፦",
    privacy: "የግላዊነት ፖሊሲ",
  },
};

export function EnquiryForm() {
  const { locale } = useLanguage();
  const c = COPY[locale === "am" ? "am" : "en"];
  const [startedAt] = useState(() => Date.now());
  const [state, setState] = useState<"idle" | "sent" | "error" | "too_many">("idle");
  const [bad, setBad] = useState<string[]>([]);
  const [pending, start] = useTransition();

  if (state === "sent") {
    return (
      <div role="status" className="rounded-card border border-success/30 bg-success-bg p-6">
        <p className="flex items-center gap-2 text-xl font-extrabold text-success"><CheckCircle2 aria-hidden className="h-6 w-6" strokeWidth={2} />{c.sentTitle}</p>
        <p className="mt-2">{c.sentBody}</p>
      </div>
    );
  }
  const submit = (fd: FormData) =>
    start(async () => {
      const input: Record<string, string> = { startedAt: String(startedAt), locale };
      fd.forEach((v, k) => (input[k] = String(v)));
      const r = await submitEnquiry(input);
      if (r.ok) setState("sent");
      else {
        setBad(r.fields ?? []);
        setState(r.error === "too_many" ? "too_many" : "error");
      }
    });

  return (
    <form action={submit} className="grid gap-4 lg:gap-6 rounded-card border border-line bg-white p-5 sm:grid-cols-2 sm:p-6" noValidate={false}>
      {FIELDS.map((f) => (
        <div key={f.name} className={f.name === "routes" || f.name === "items" ? "sm:col-span-2" : ""}>
          <label htmlFor={`enq-${f.name}`} className="field-label">{c.labels[f.name]}</label>
          <input
            id={`enq-${f.name}`}
            name={f.name}
            type={f.type ?? "text"}
            required={f.required}
            minLength={f.required ? 2 : undefined}
            maxLength={f.name === "routes" || f.name === "items" ? 300 : 120}
            autoComplete={f.auto ?? "off"}
            aria-invalid={bad.includes(f.name) || undefined}
            className={`field-input ${bad.includes(f.name) ? "border-danger" : ""}`}
          />
          {c.hints[f.name] && <p className="mt-1 text-sm text-ink-muted">{c.hints[f.name]}</p>}
        </div>
      ))}
      <div className="sm:col-span-2">
        <label htmlFor="enq-frequency" className="field-label">{c.frequency}</label>
        <select id="enq-frequency" name="frequency" defaultValue="" className="field-input">
          <option value="">{c.choose}</option>
          <option value="one_off">{c.freq.one_off}</option>
          <option value="monthly">{c.freq.monthly}</option>
          <option value="weekly">{c.freq.weekly}</option>
          <option value="daily">{c.freq.daily}</option>
        </select>
      </div>
      <div className="sm:col-span-2">
        <label htmlFor="enq-message" className="field-label">{c.message}</label>
        <textarea id="enq-message" name="message" rows={4} maxLength={3000} className="field-input min-h-28 py-3" />
      </div>
      {/* Honeypot for bots: hidden from people and screen readers. */}
      <div aria-hidden className="absolute -left-[9999px] h-px w-px overflow-hidden">
        <label htmlFor="enq-website">Website</label>
        <input id="enq-website" name="website" tabIndex={-1} autoComplete="off" />
      </div>
      {state !== "idle" && (
        <p role="alert" className="font-medium text-danger sm:col-span-2">
          {state === "too_many" ? c.tooMany : c.invalid}
        </p>
      )}
      <div className="sm:col-span-2">
        <button type="submit" disabled={pending} className="btn-primary w-full sm:w-auto"><BusyText busy={pending} busyText={c.sending}>{c.send}</BusyText></button>
        <p className="mt-3 text-sm text-ink-muted">
          {c.privacyBefore} <a href="/privacy" className="font-semibold text-brand-600">{c.privacy}</a>.
        </p>
      </div>
    </form>
  );
}
