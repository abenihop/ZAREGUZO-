"use client";

import * as Sentry from "@sentry/nextjs";
import { useEffect } from "react";

/**
 * Last-resort page when the whole layout fails. It cannot use the site's
 * styles or language settings, so it is self-contained and bilingual.
 */
export default function GlobalError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    Sentry.captureException(error);
  }, [error]);

  const button = { minHeight: 48, padding: "0 24px", borderRadius: 999, border: 0, fontWeight: 700, fontSize: 16, cursor: "pointer" } as const;
  return (
    <html lang="en">
      <body style={{ margin: 0, fontFamily: "Inter, 'Noto Sans Ethiopic', system-ui, sans-serif", background: "#fff", color: "#000" }}>
        <title>Zareguzo</title>
        <main style={{ maxWidth: 560, margin: "0 auto", padding: "80px 20px", textAlign: "center", lineHeight: 1.6 }}>
          <h1 style={{ fontSize: 28, margin: 0 }}>Something went wrong on our side</h1>
          <p style={{ color: "#4B5563" }}>Sorry, the page didn&apos;t load. Our team has been alerted. Please try again.</p>
          <h2 style={{ fontSize: 22, margin: "32px 0 0", lineHeight: 1.7 }}>በእኛ በኩል ችግር ተፈጥሯል</h2>
          <p style={{ color: "#4B5563", lineHeight: 1.7 }}>ይቅርታ፣ ገጹ አልተጫነም። ቡድናችን እንዲያውቅ ተደርጓል። እባክዎ እንደገና ይሞክሩ።</p>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 12, justifyContent: "center", marginTop: 32 }}>
            <button type="button" onClick={() => retry()} style={{ ...button, background: "linear-gradient(to right, #2563EB, #3B82F6)", color: "#fff" }}>
              Try again · እንደገና ይሞክሩ
            </button>
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- the router may be broken here */}
            <a href="/" style={{ ...button, display: "inline-flex", alignItems: "center", background: "#F8FAFC", color: "#000", border: "1px solid #E2E8F0", textDecoration: "none" }}>
              Home · መነሻ
            </a>
          </div>
          <p style={{ marginTop: 32, fontSize: 14, color: "#4B5563" }}>info@zareguzo.site</p>
        </main>
      </body>
    </html>
  );
}
