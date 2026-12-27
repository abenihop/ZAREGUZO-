"use client";

import { useState, useTransition } from "react";
import { submitEnquiry } from "@/lib/business/actions";

const FIELDS: { name: string; label: string; type?: string; required?: boolean; auto?: string; hint?: string; textarea?: boolean }[] = [
  { name: "company", label: "Company name", required: true, auto: "organization" },
  { name: "contactName", label: "Your name", required: true, auto: "name" },
  { name: "email", label: "Work email", type: "email", required: true, auto: "email" },
  { name: "phone", label: "Phone (optional)", type: "tel", auto: "tel" },
  { name: "country", label: "Country (optional)", auto: "country-name" },
  { name: "routes", label: "Routes (optional)", hint: "For example London → Addis Ababa" },
  { name: "items", label: "What you send (optional)", hint: "For example contracts, medical samples, spare parts" },
];

export function EnquiryForm() {
  const [startedAt] = useState(() => Date.now());
  const [state, setState] = useState<"idle" | "sent" | "error" | "too_many">("idle");
  const [bad, setBad] = useState<string[]>([]);
  const [pending, start] = useTransition();

  if (state === "sent") {
    return (
      <div role="status" className="rounded-card border border-success/30 bg-success-bg p-6">
        <p className="text-xl font-extrabold text-success">✅ Thanks, we&apos;ve received your enquiry</p>
        <p className="mt-2">Our business team will reply within 1 working day. We&apos;ve sent you a confirmation email.</p>
      </div>
    );
  }
  const submit = (fd: FormData) =>
    start(async () => {
      const input: Record<string, string> = { startedAt: String(startedAt) };
      fd.forEach((v, k) => (input[k] = String(v)));
      const r = await submitEnquiry(input);
      if (r.ok) setState("sent");
      else {
        setBad(r.fields ?? []);
        setState(r.error === "too_many" ? "too_many" : "error");
      }
    });

  return (
    <form action={submit} className="grid gap-4 rounded-card border border-line bg-white p-5 sm:grid-cols-2 sm:p-6" noValidate={false}>
      {FIELDS.map((f) => (
        <div key={f.name} className={f.name === "routes" || f.name === "items" ? "sm:col-span-2" : ""}>
          <label htmlFor={`enq-${f.name}`} className="field-label">{f.label}</label>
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
          {f.hint && <p className="mt-1 text-sm text-ink-muted">{f.hint}</p>}
        </div>
      ))}
      <div className="sm:col-span-2">
        <label htmlFor="enq-frequency" className="field-label">How often would you send? (optional)</label>
        <select id="enq-frequency" name="frequency" defaultValue="" className="field-input">
          <option value="">Choose…</option>
          <option value="one_off">One-off</option>
          <option value="monthly">A few times a month</option>
          <option value="weekly">Every week</option>
          <option value="daily">Most days</option>
        </select>
      </div>
      <div className="sm:col-span-2">
        <label htmlFor="enq-message" className="field-label">Anything else? (optional)</label>
        <textarea id="enq-message" name="message" rows={4} maxLength={3000} className="field-input min-h-28 py-3" />
      </div>
      {/* Honeypot for bots: hidden from people and screen readers. */}
      <div aria-hidden className="absolute -left-[9999px] h-px w-px overflow-hidden">
        <label htmlFor="enq-website">Website</label>
        <input id="enq-website" name="website" tabIndex={-1} autoComplete="off" />
      </div>
      {state !== "idle" && (
        <p role="alert" className="font-medium text-danger sm:col-span-2">
          {state === "too_many"
            ? "We've already received several enquiries from you today. We'll be in touch, or email info@zareguzo.site."
            : "Please check the highlighted fields (company and name need at least 2 letters, and a valid email)."}
        </p>
      )}
      <div className="sm:col-span-2">
        <button type="submit" disabled={pending} className="btn-primary w-full sm:w-auto">{pending ? "Sending…" : "Send enquiry"}</button>
        <p className="mt-3 text-sm text-ink-muted">
          We use these details only to reply to your enquiry. See our <a href="/privacy" className="font-semibold text-brand-600">Privacy Policy</a>.
        </p>
      </div>
    </form>
  );
}
