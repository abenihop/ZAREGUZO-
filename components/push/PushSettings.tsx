"use client";

import { useEffect, useState } from "react";
import { BellOff, BellRing, Smartphone } from "lucide-react";
import { IosInstallSteps } from "@/components/app/IosInstallSteps";
import { useT } from "@/components/i18n/LanguageProvider";
import { BusyText } from "@/components/ui/BusyText";
import { toast, toastError } from "@/lib/toast";

type State = "loading" | "unsupported" | "ios-install" | "denied" | "off" | "on";

const isIos = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
const isStandalone = () =>
  window.matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
const supported = () => "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;

function keyBytes(base64: string) {
  const pad = "=".repeat((4 - (base64.length % 4)) % 4);
  const raw = atob((base64 + pad).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

function deviceName() {
  const ua = navigator.userAgent;
  const os = /iphone/i.test(ua) ? "iPhone" : /ipad/i.test(ua) ? "iPad" : /android/i.test(ua) ? "Android" : /mac/i.test(ua) ? "Mac" : /windows/i.test(ua) ? "Windows" : "Device";
  const br = /edg\//i.test(ua) ? "Edge" : /samsungbrowser/i.test(ua) ? "Samsung Internet" : /firefox|fxios/i.test(ua) ? "Firefox" : /crios|chrome/i.test(ua) ? "Chrome" : /safari/i.test(ua) ? "Safari" : "";
  return `${os}${br ? ` · ${br}` : ""}`.slice(0, 120);
}

async function registration() {
  return (await navigator.serviceWorker.getRegistration("/")) ?? (await navigator.serviceWorker.register("/sw.js", { scope: "/" }));
}

/**
 * Turns phone notifications on or off for this phone or browser. On iPhone
 * they only work once Zareguzo is added to the Home Screen (Apple's rule),
 * so we explain that instead of showing a button that can't work.
 */
export function PushSettings({ compact = false }: { compact?: boolean }) {
  const t = useT();
  const [state, setState] = useState<State>("loading");
  const [busy, setBusy] = useState<"on" | "off" | "test" | null>(null);

  useEffect(() => {
    let live = true;
    (async () => {
      if (!supported()) return setState(isIos() && !isStandalone() ? "ios-install" : "unsupported");
      if (Notification.permission === "denied") return setState("denied");
      const reg = await navigator.serviceWorker.getRegistration("/");
      const sub = await reg?.pushManager.getSubscription();
      if (!live) return;
      if (sub) {
        // Make sure the website still knows this phone (e.g. after signing in as someone else).
        fetch("/api/push/subscribe", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...sub.toJSON(), device: deviceName() }) }).catch(() => undefined);
      }
      setState(sub ? "on" : "off");
    })().catch(() => live && setState("unsupported"));
    return () => {
      live = false;
    };
  }, []);

  async function turnOn() {
    setBusy("on");
    try {
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        setState(permission === "denied" ? "denied" : "off");
        return;
      }
      const reg = await registration();
      await navigator.serviceWorker.ready;
      const { publicKey } = await fetch("/api/push/key").then((r) => r.json());
      let sub = await reg.pushManager.getSubscription();
      if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(publicKey) });
      const r = await fetch("/api/push/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...sub.toJSON(), device: deviceName() }),
      });
      if (!r.ok) throw new Error(String(r.status));
      setState("on");
      toast("push.turnedOn");
    } catch {
      toastError();
    } finally {
      setBusy(null);
    }
  }

  async function turnOff() {
    setBusy("off");
    try {
      const reg = await navigator.serviceWorker.getRegistration("/");
      const sub = await reg?.pushManager.getSubscription();
      if (sub) {
        await fetch("/api/push/unsubscribe", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ endpoint: sub.endpoint }) });
        await sub.unsubscribe();
      }
      setState("off");
      toast("push.turnedOff");
    } catch {
      toastError();
    } finally {
      setBusy(null);
    }
  }

  async function test() {
    setBusy("test");
    try {
      const r = await fetch("/api/push/test", { method: "POST" }).then((x) => x.json());
      if (r.sent > 0) toast("push.testSent", "info");
      else toastError();
    } catch {
      toastError();
    } finally {
      setBusy(null);
    }
  }

  if (state === "loading") return <div className={`card ${compact ? "h-24" : "h-32"} animate-pulse bg-surface`} aria-hidden />;

  const on = state === "on";
  return (
    <section id="push" className="card scroll-mt-24 bg-white p-4 sm:p-6" data-testid="push-settings" data-state={state}>
      <div className="flex items-start gap-3">
        <span aria-hidden className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] ${on ? "bg-success-bg text-success" : "bg-tint-blue text-brand-600"}`}>
          {on ? <BellRing className="h-5 w-5" strokeWidth={1.75} /> : <Smartphone className="h-5 w-5" strokeWidth={1.75} />}
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="h3-card">{t("push.title")}</h2>
          <p className="mt-1 text-ink-muted">{on ? t("push.onBody") : t("push.body")}</p>
        </div>
      </div>

      {state === "off" && (
        <button type="button" onClick={turnOn} disabled={busy !== null} className="btn-primary mt-4 w-full sm:w-auto" data-testid="push-on">
          <BellRing aria-hidden className="h-4 w-4" />
          <BusyText busy={busy === "on"} busyText={t("push.turningOn")}>{t("push.turnOn")}</BusyText>
        </button>
      )}

      {on && (
        <div className="mt-4 flex flex-col gap-3 sm:flex-row">
          <button type="button" onClick={test} disabled={busy !== null} className="btn-secondary" data-testid="push-test">
            <BusyText busy={busy === "test"} busyText={t("push.sending")}>{t("push.test")}</BusyText>
          </button>
          <button type="button" onClick={turnOff} disabled={busy !== null} className="btn-ghost" data-testid="push-off">
            <BellOff aria-hidden className="h-4 w-4" />
            <BusyText busy={busy === "off"} busyText={t("push.turningOff")}>{t("push.turnOff")}</BusyText>
          </button>
        </div>
      )}

      {state === "ios-install" && (
        <div className="mt-4 rounded-card border border-line bg-surface p-4" data-testid="push-ios">
          <p className="mb-3 text-sm font-semibold text-ink">{t("iosSteps.intro")}</p>
          <IosInstallSteps />
        </div>
      )}

      {state === "denied" && (
        <p className="mt-4 rounded-card border border-warning/20 bg-warning-bg p-4 text-sm text-ink" data-testid="push-denied">
          {t("push.denied")}
        </p>
      )}

      {state === "unsupported" && <p className="mt-4 text-sm text-ink-muted">{t("push.unsupported")}</p>}

      {!compact && (state === "off" || on) && <p className="mt-4 text-sm text-ink-muted">{t("push.whatYouGet")}</p>}
    </section>
  );
}
