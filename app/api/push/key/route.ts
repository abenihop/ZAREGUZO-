import { NextResponse } from "next/server";
import { vapidKeys } from "@/lib/push/server";

/** The public half of the signing key, which browsers need to subscribe. */
export const dynamic = "force-dynamic";

export async function GET() {
  const { publicKey } = await vapidKeys();
  return NextResponse.json({ publicKey }, { headers: { "Cache-Control": "public, max-age=3600" } });
}
