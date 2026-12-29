import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

/** The bell: unread count, plus the latest notifications when ?limit= is given. */
export async function GET(req: NextRequest) {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  const headers = { "Cache-Control": "private, no-store" };
  if (!auth.user) return NextResponse.json({ unread: 0, items: [] }, { headers });
  const limit = Math.min(Math.max(Number(req.nextUrl.searchParams.get("limit")) || 0, 0), 10);
  const [count, list] = await Promise.all([
    supabase.from("notifications").select("id", { count: "exact", head: true }).eq("user_id", auth.user.id).eq("is_read", false),
    limit
      ? supabase.from("notifications").select("id, type, title, body, link, is_read, created_at, metadata").eq("user_id", auth.user.id).order("created_at", { ascending: false }).limit(limit)
      : Promise.resolve({ data: [] }),
  ]);
  return NextResponse.json({ unread: count.count ?? 0, items: list.data ?? [] }, { headers });
}
