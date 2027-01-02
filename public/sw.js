/* Zareguzo service worker: makes the site installable and shows a friendly
   page when there's no connection. It does NOT cache pages or data: every
   request goes to the network, so nobody sees stale bookings or someone
   else's details. */
const OFFLINE_HTML = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Offline · Zareguzo</title>
<style>body{margin:0;font-family:Inter,'Noto Sans Ethiopic',system-ui,sans-serif;background:#fff;color:#000;display:flex;min-height:100vh;align-items:center;justify-content:center;text-align:center;padding:24px}
.c{max-width:420px}.i{width:64px;height:64px;border-radius:18px;background:#2563EB;margin:0 auto 20px;display:flex;align-items:center;justify-content:center;font-size:32px}
h1{font-size:24px;margin:0 0 8px}p{color:#4B5563;line-height:1.6;margin:0 0 6px}button{margin-top:20px;min-height:48px;padding:0 28px;border:0;border-radius:999px;color:#fff;font-weight:700;font-size:16px;background:linear-gradient(to right,#2563EB,#3B82F6)}</style></head>
<body><div class="c"><div class="i">✈️</div><h1>You're offline</h1><p>Check your internet connection, then try again.</p><p lang="am">ከበይነመረብ ጋር አልተገናኙም። ግንኙነትዎን አረጋግጠው እንደገና ይሞክሩ።</p><button onclick="location.reload()">Try again · እንደገና ይሞክሩ</button></div></body></html>`;

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

self.addEventListener("fetch", (event) => {
  if (event.request.mode !== "navigate") return; // let the browser handle everything else
  event.respondWith(
    fetch(event.request).catch(
      () => new Response(OFFLINE_HTML, { status: 503, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" } }),
    ),
  );
});

/* Phone notifications. The website sends { title, body, url, tag }. */
self.addEventListener("push", (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = { body: event.data ? event.data.text() : "" };
  }
  const title = data.title || "Zareguzo";
  event.waitUntil(
    self.registration.showNotification(title, {
      body: data.body || "",
      icon: "/brand/icon-192.png",
      badge: "/brand/badge-96.png",
      tag: data.tag || undefined,
      renotify: Boolean(data.tag),
      data: { url: data.url || "/dashboard/notifications" },
    }),
  );
});

// Tapping a notification opens the right page, reusing an open Zareguzo tab if there is one.
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const path = (event.notification.data && event.notification.data.url) || "/dashboard/notifications";
  const url = new URL(path.startsWith("/") ? path : "/dashboard/notifications", self.location.origin).href;
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((list) => {
      for (const c of list) {
        if (new URL(c.url).origin === self.location.origin && "focus" in c) {
          return c.focus().then((w) => (w && "navigate" in w ? w.navigate(url) : undefined));
        }
      }
      return self.clients.openWindow(url);
    }),
  );
});

// The browser replaced this phone's subscription (rare): save the new one.
self.addEventListener("pushsubscriptionchange", (event) => {
  event.waitUntil(
    (async () => {
      const old = event.oldSubscription;
      if (old) await fetch("/api/push/unsubscribe", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ endpoint: old.endpoint }) });
      const key = await fetch("/api/push/key").then((r) => r.json());
      const sub = await self.registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key.publicKey });
      await fetch("/api/push/subscribe", { method: "POST", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify(sub.toJSON()) });
    })().catch(() => undefined),
  );
});
