import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";

/** 1200×630 share card (WhatsApp, Facebook, LinkedIn, X, iMessage). Kept small: no photo. */
export const OG_SIZE = { width: 1200, height: 630 };

let fonts: Promise<{ name: string; data: Buffer; weight: 500 | 800; style: "normal" }[]> | undefined;
function loadFonts() {
  fonts ??= Promise.all([
    readFile(join(process.cwd(), "assets/fonts/inter-latin-500-normal.woff")),
    readFile(join(process.cwd(), "assets/fonts/inter-latin-800-normal.woff")),
  ]).then(([regular, bold]) => [
    { name: "Inter", data: regular, weight: 500 as const, style: "normal" as const },
    { name: "Inter", data: bold, weight: 800 as const, style: "normal" as const },
  ]);
  return fonts;
}

function Mark({ size }: { size: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32">
      <rect width="32" height="32" rx="9" fill="#2563EB" />
      <path d="M7 23c4-1 6-4 9-8s6-6 9-7" fill="none" stroke="#BFDBFE" strokeWidth="2" strokeDasharray="2 3" strokeLinecap="round" />
      <path
        d="M24.6 6.4a1.3 1.3 0 0 1 1.8 1.8l-3.3 3.3 1.3 7.2-1.6 1.6-3-5.6-3 3 .3 2.2-1.2 1.2-1.4-2.7-2.7-1.4 1.2-1.2 2.2.3 3-3-5.6-3 1.6-1.6 7.2 1.3z"
        fill="#fff"
      />
    </svg>
  );
}

export async function ogCard({
  eyebrow,
  title,
  subtitle,
  accent = "blue",
}: {
  eyebrow: string;
  title: string;
  subtitle: string;
  accent?: "blue" | "amber";
}) {
  const pill = accent === "amber" ? { bg: "#FFF7ED", fg: "#B45309" } : { bg: "#EFF6FF", fg: "#1D4ED8" };
  const long = title.length > 48;
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", background: "#FFFFFF", fontFamily: "Inter", position: "relative" }}>
        {/* Route line decoration */}
        <svg width="380" height="200" viewBox="0 0 380 200" style={{ position: "absolute", right: 0, top: 24 }}>
          <path d="M20 170 C 120 160, 190 110, 240 80 S 330 30, 360 26" fill="none" stroke="#BFDBFE" strokeWidth="6" strokeDasharray="4 14" strokeLinecap="round" />
          <circle cx="20" cy="170" r="11" fill="#F59E0B" />
          <circle cx="360" cy="26" r="11" fill="#2563EB" />
        </svg>

        <div style={{ display: "flex", flexDirection: "column", flex: 1, padding: "64px 72px 0" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
            <Mark size={56} />
            <span style={{ fontSize: 40, fontWeight: 800, color: "#000000", letterSpacing: -1 }}>Zareguzo</span>
          </div>
          <div style={{ display: "flex", marginTop: 48 }}>
            <span style={{ fontSize: 24, fontWeight: 800, color: pill.fg, background: pill.bg, padding: "10px 22px", borderRadius: 999, letterSpacing: 1 }}>
              {eyebrow.toUpperCase()}
            </span>
          </div>
          <div style={{ display: "flex", marginTop: 28, fontSize: long ? 56 : 72, fontWeight: 800, color: "#000000", lineHeight: 1.08, letterSpacing: -2, maxWidth: 1000 }}>
            {title}
          </div>
          <div style={{ display: "flex", marginTop: 24, fontSize: 30, fontWeight: 500, color: "#4B5563", lineHeight: 1.35, maxWidth: 960 }}>{subtitle}</div>
        </div>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            padding: "26px 72px",
            background: "linear-gradient(to right, #2563EB, #3B82F6)",
            color: "#FFFFFF",
            fontSize: 26,
            fontWeight: 500,
          }}
        >
          <span style={{ display: "flex" }}>ID-verified travellers · Payment held in escrow</span>
          <span style={{ display: "flex", fontWeight: 800 }}>zareguzo.site</span>
        </div>
      </div>
    ),
    { ...OG_SIZE, fonts: await loadFonts() },
  );
}
