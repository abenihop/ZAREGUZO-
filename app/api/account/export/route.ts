import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { buildAccountExport } from "@/lib/account/export";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

/** Downloads the signed-in member's data as a JSON file. */
export async function GET() {
  const user = await getCurrentUser();
  if (!user?.profile) return NextResponse.json({ error: "Please log in" }, { status: 401 });
  const data = await buildAccountExport(user.id);
  await createAdminClient()
    .from("audit_log")
    .insert({ entity_type: "user", entity_id: user.id, action: "data_exported", performed_by: user.id, metadata: {} })
    .then(() => undefined, () => undefined);
  return new NextResponse(JSON.stringify(data, null, 2), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="zareguzo-my-data-${new Date().toISOString().slice(0, 10)}.json"`,
      "Cache-Control": "no-store",
    },
  });
}
