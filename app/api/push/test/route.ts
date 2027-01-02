import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { createTranslator } from "@/lib/i18n/translate";
import { getMessages } from "@/lib/i18n/dictionaries";
import { sendToUser } from "@/lib/push/server";

export const dynamic = "force-dynamic";

/** "Send a test": a notification to the member's own phones. */
export async function POST() {
  const user = await getCurrentUser();
  if (!user?.profile || user.profile.account_status !== "active") return NextResponse.json({ error: "signed_out" }, { status: 401 });
  const t = createTranslator(getMessages(user.profile.preferred_language === "am" ? "am" : "en"));
  const r = await sendToUser(user.id, { title: t("push.testTitle"), body: t("push.testBody"), url: "/dashboard/notifications", tag: "test" });
  return NextResponse.json(r);
}
