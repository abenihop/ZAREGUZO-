import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import sharp from "sharp";

/** 1200×630 share card (WhatsApp, Telegram, Facebook, LinkedIn, X, iMessage). */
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

let plane: Promise<string> | undefined;
/** The airplane-and-luggage sunset photo, 1200×630, as a data URL. */
function loadPlane() {
  plane ??= readFile(join(process.cwd(), "assets/og/plane-luggage.jpg")).then((b) => `data:image/jpeg;base64,${b.toString("base64")}`);
  return plane;
}

/**
 * A remote photo (e.g. a blog cover) as a 1200×630 JPEG data URL, or
 * undefined if it can't be fetched within 4 seconds or read, so the card
 * falls back to the airplane photo instead of failing.
 */
export async function photoDataUrl(url: string | null | undefined): Promise<string | undefined> {
  if (!url || !/^https?:\/\//.test(url)) return undefined;
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(4000) });
    if (!res.ok || !(res.headers.get("content-type") ?? "").startsWith("image/")) return undefined;
    const jpeg = await sharp(Buffer.from(await res.arrayBuffer())).resize(1200, 630, { fit: "cover" }).jpeg({ quality: 82 }).toBuffer();
    return `data:image/jpeg;base64,${jpeg.toString("base64")}`;
  } catch {
    return undefined;
  }
}

/**
 * Share card: the airplane photo (or a given photo, e.g. a blog cover) under
 * a dark navy fade, with the logo, a pill, a bold white headline and a strip.
 */
export async function ogCard({
  eyebrow,
  title,
  subtitle,
  photo,
}: {
  eyebrow: string;
  title: string;
  subtitle: string;
  /** Background photo as a data URL (see photoDataUrl); the airplane photo when left out. */
  photo?: string;
}) {
  const bg = photo ?? (await loadPlane());
  const size = title.length > 60 ? 54 : title.length > 40 ? 62 : 74;
  const png = new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", fontFamily: "Inter", position: "relative", background: "#0B1220" }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={bg} alt="" width={1200} height={630} style={{ position: "absolute", left: 0, top: 0, width: 1200, height: 630, objectFit: "cover" }} />
        <div
          style={{
            position: "absolute",
            left: 0,
            top: 0,
            width: 1200,
            height: 630,
            display: "flex",
            background: "linear-gradient(90deg, rgba(10,18,35,0.92) 0%, rgba(10,18,35,0.74) 42%, rgba(10,18,35,0.18) 74%, rgba(10,18,35,0.05) 100%)",
          }}
        />
        <div style={{ position: "absolute", left: 0, bottom: 0, width: 1200, height: 260, display: "flex", background: "linear-gradient(to bottom, rgba(10,18,35,0) 0%, rgba(10,18,35,0.75) 100%)" }} />

        <div style={{ display: "flex", flexDirection: "column", flex: 1, padding: "54px 72px 0", position: "relative" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
            <Mark size={56} />
            <span style={{ fontSize: 40, fontWeight: 800, color: "#FFFFFF", letterSpacing: -1 }}>Zareguzo</span>
          </div>
          <div style={{ display: "flex", marginTop: 40 }}>
            <span style={{ fontSize: 22, fontWeight: 800, color: "#0B1220", background: "#F59E0B", padding: "10px 22px", borderRadius: 999, letterSpacing: 1.5 }}>
              {eyebrow.toUpperCase()}
            </span>
          </div>
          <div style={{ display: "flex", marginTop: 26, fontSize: size, fontWeight: 800, color: "#FFFFFF", lineHeight: 1.06, letterSpacing: -2, maxWidth: 820 }}>{title}</div>
          <div style={{ display: "flex", marginTop: 20, fontSize: 28, fontWeight: 500, color: "#E2E8F0", lineHeight: 1.35, maxWidth: 820 }}>{subtitle}</div>
        </div>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            padding: "24px 72px",
            background: "linear-gradient(to right, #2563EB, #3B82F6)",
            color: "#FFFFFF",
            fontSize: 26,
            fontWeight: 500,
            position: "relative",
          }}
        >
          <span style={{ display: "flex" }}>ID-verified travellers · Payment held in escrow</span>
          <span style={{ display: "flex", fontWeight: 800 }}>zareguzo.site</span>
        </div>
      </div>
    ),
    { ...OG_SIZE, fonts: await loadFonts() },
  );
  // A photo card is ~650 KB as PNG; as JPEG it's ~100 KB, so WhatsApp shows it quickly.
  const jpeg = await sharp(Buffer.from(await png.arrayBuffer())).jpeg({ quality: 84, progressive: true, mozjpeg: true }).toBuffer();
  return new Response(new Uint8Array(jpeg), { headers: { "Content-Type": "image/jpeg", "Cache-Control": "public, max-age=86400, s-maxage=604800" } });
}
