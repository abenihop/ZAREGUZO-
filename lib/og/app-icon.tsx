import { ImageResponse } from "next/og";

/** Square app icon (blue background, white plane). `inset` leaves a safe zone for Android's maskable crop. */
export function appIcon(size: number, inset = 0) {
  const inner = Math.round(size * (1 - inset * 2));
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: "#2563EB" }}>
        <svg width={inner} height={inner} viewBox="0 0 32 32">
          <path d="M7 23c4-1 6-4 9-8s6-6 9-7" fill="none" stroke="#BFDBFE" strokeWidth="2" strokeDasharray="2 3" strokeLinecap="round" />
          <path d="M24.6 6.4a1.3 1.3 0 0 1 1.8 1.8l-3.3 3.3 1.3 7.2-1.6 1.6-3-5.6-3 3 .3 2.2-1.2 1.2-1.4-2.7-2.7-1.4 1.2-1.2 2.2.3 3-3-5.6-3 1.6-1.6 7.2 1.3z" fill="#fff" />
        </svg>
      </div>
    ),
    { width: size, height: size },
  );
}
