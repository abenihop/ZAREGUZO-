import { ImageResponse } from "next/og";

/** 512×512 PNG logo for Google's Organization logo and other directories. */
export const dynamic = "force-static";

export function GET() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: "#FFFFFF" }}>
        <svg width="440" height="440" viewBox="0 0 32 32">
          <rect width="32" height="32" rx="9" fill="#2563EB" />
          <path d="M7 23c4-1 6-4 9-8s6-6 9-7" fill="none" stroke="#BFDBFE" strokeWidth="2" strokeDasharray="2 3" strokeLinecap="round" />
          <path d="M24.6 6.4a1.3 1.3 0 0 1 1.8 1.8l-3.3 3.3 1.3 7.2-1.6 1.6-3-5.6-3 3 .3 2.2-1.2 1.2-1.4-2.7-2.7-1.4 1.2-1.2 2.2.3 3-3-5.6-3 1.6-1.6 7.2 1.3z" fill="#fff" />
        </svg>
      </div>
    ),
    { width: 512, height: 512 },
  );
}
