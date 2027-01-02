import { ImageResponse } from "next/og";

export const dynamic = "force-static";

/** Small notification badge for Android's status bar: a white plane on transparent (Android shows only its shape). */
export function GET() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center" }}>
        <svg width={84} height={84} viewBox="0 0 32 32">
          <path d="M24.6 6.4a1.3 1.3 0 0 1 1.8 1.8l-3.3 3.3 1.3 7.2-1.6 1.6-3-5.6-3 3 .3 2.2-1.2 1.2-1.4-2.7-2.7-1.4 1.2-1.2 2.2.3 3-3-5.6-3 1.6-1.6 7.2 1.3z" fill="#fff" />
        </svg>
      </div>
    ),
    { width: 96, height: 96 },
  );
}
