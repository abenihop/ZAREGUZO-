"use client";

import { BusyText } from "@/components/ui/BusyText";
import { toast } from "@/lib/toast";
import { useState, useTransition } from "react";
import { MessageCircle, Smartphone, BellOff } from "lucide-react";
import { useT } from "@/components/i18n/LanguageProvider";
import { saveTextSettings } from "@/lib/text/settings-actions";

type Channel = "off" | "sms" | "whatsapp";

export function TextSettingsForm({ initial, live }: { initial: { channel: Channel; phone: string }; live: boolean }) {
  const t = useT();
  const [channel, setChannel] = useState<Channel>(initial.channel);
  const [phone, setPhone] = useState(initial.phone);
  const [msg, setMsg] = useState<"saved" | "phone" | "phoneTaken" | "generic">();
  const [pending, start] = useTransition();
  const options = [
    ["off", BellOff, "textSettings.off"],
    ["sms", Smartphone, "textSettings.sms"],
    ["whatsapp", MessageCircle, "textSettings.whatsapp"],
  ] as const;

  return (
    <div className="space-y-4">
      <fieldset>
        <legend className="field-label">{t("textSettings.how")}</legend>
        <div className="grid gap-2 sm:grid-cols-3">
          {options.map(([value, Icon, label]) => (
            <label
              key={value}
              className={`flex min-h-12 cursor-pointer items-center gap-3 rounded-card border p-3 ${channel === value ? "border-brand-500 bg-tint-blue" : "border-line bg-white"}`}
            >
              <input type="radio" name="text-channel" value={value} checked={channel === value} onChange={() => { setChannel(value); setMsg(undefined); }} className="h-5 w-5 accent-brand-600" />
              <Icon aria-hidden className="h-5 w-5 text-brand-600" strokeWidth={1.75} />
              <span className="font-semibold">{t(label)}</span>
            </label>
          ))}
        </div>
      </fieldset>

      {channel !== "off" && (
        <div>
          <label htmlFor="text-phone" className="field-label">{t("textSettings.phone")}</label>
          <input
            id="text-phone"
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            value={phone}
            onChange={(e) => { setPhone(e.target.value); setMsg(undefined); }}
            placeholder="+44 7700 900123"
            className="field-input"
            aria-describedby="text-phone-hint"
          />
          <span id="text-phone-hint" className="field-hint">{t("textSettings.phoneHint")}</span>
          <p className="mt-3 rounded-lg border border-line bg-surface p-3 text-sm text-ink-muted">{t("textSettings.consent")}</p>
        </div>
      )}

      {!live && channel !== "off" && <p className="rounded-lg border border-info/30 bg-info-bg px-3 py-2 text-sm text-info">{t("textSettings.comingSoon")}</p>}

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          disabled={pending}
          onClick={() =>
            start(async () => {
              const r = await saveTextSettings({ channel, phone });
              setMsg(r.ok ? "saved" : r.error ?? "generic");
              if (r.ok) toast("toast.saved");
            })
          }
          className="btn-primary w-full sm:w-auto sm:px-8"
        >
          <BusyText busy={pending} busyText={t("textSettings.saving")}>{t("textSettings.save")}</BusyText>
        </button>
        {msg && (
          <p role="status" className={msg === "saved" ? "font-semibold text-success" : "font-semibold text-danger"}>
            {t(msg === "saved" ? "textSettings.saved" : msg === "phone" ? "textSettings.errorPhone" : msg === "phoneTaken" ? "textSettings.errorTaken" : "textSettings.errorGeneric")}
          </p>
        )}
      </div>
    </div>
  );
}
