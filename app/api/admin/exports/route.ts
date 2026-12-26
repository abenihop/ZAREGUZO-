import { NextResponse, type NextRequest } from "next/server";
import { getActiveUserWithRole } from "@/lib/auth/session";
import { createAdminClient } from "@/lib/supabase/admin";
import { toCsv } from "@/lib/admin/csv";
import { buildExport, EXPORT_KINDS, type ExportKind } from "@/lib/admin/exports";

export const dynamic = "force-dynamic";
const DAY = /^\d{4}-\d{2}-\d{2}$/;

/** Admin-only CSV download: ?kind=bookings|payments|payouts|summary&from=YYYY-MM-DD&to=YYYY-MM-DD */
export async function GET(request: NextRequest) {
  const user = await getActiveUserWithRole("admin");
  if (!user) return NextResponse.json({ error: "Admins only" }, { status: 403 });
  const sp = request.nextUrl.searchParams;
  const kind = sp.get("kind") as ExportKind;
  const from = sp.get("from") ?? "";
  const to = sp.get("to") ?? "";
  if (!EXPORT_KINDS.includes(kind) || !DAY.test(from) || !DAY.test(to) || Number.isNaN(Date.parse(from)) || Number.isNaN(Date.parse(to)) || from > to) {
    return NextResponse.json({ error: "Choose an export and a valid date range (the start must not be after the end)." }, { status: 400 });
  }
  try {
    const { header, rows } = await buildExport(kind, { from, to });
    await createAdminClient().from("audit_log").insert({
      entity_type: "user",
      entity_id: user.profile.id,
      action: "export_downloaded",
      performed_by: user.profile.id,
      metadata: { kind, from, to, rows: rows.length },
    });
    return new NextResponse(toCsv(header, rows), {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="zareguzo-${kind}-${from}-to-${to}.csv"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "Export failed" }, { status: 500 });
  }
}
