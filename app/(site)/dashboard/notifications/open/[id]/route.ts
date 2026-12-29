import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { safeLink } from "@/lib/notifications/text";

export const dynamic = "force-dynamic";

/** Opening a notification: mark it read, then go where it points. Works without JavaScript. */
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  let link = "/dashboard/notifications";
  if (/^[0-9a-f-]{36}$/i.test(id)) {
    const { data } = await supabase.from("notifications").update({ is_read: true }).eq("id", id).select("link").maybeSingle();
    if (data) link = safeLink(data.link);
  }
  return NextResponse.redirect(new URL(link, req.nextUrl.origin), 303);
}
