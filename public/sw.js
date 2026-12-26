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
