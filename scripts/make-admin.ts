/**
 * Promote an existing account to admin.
 *   npm run make-admin -- you@example.com
 * The person must have signed up first.
 */
import { scriptClient } from "./_client";

async function main() {
  const email = process.argv[2]?.trim().toLowerCase();
  if (!email) {
    console.error("Usage: npm run make-admin -- you@example.com");
    process.exit(1);
  }
  const supabase = scriptClient();
  const { data, error } = await supabase
    .from("users")
    .update({ role: "admin" })
    .eq("email", email)
    .select("id, email, role")
    .maybeSingle();
  if (error) throw error;
  if (!data) {
    console.error(`No account found for ${email}. Sign up first, then run this again.`);
    process.exit(1);
  }
  await supabase.rpc("log_admin_action", {
    p_actor_id: data.id,
    p_entity: "user",
    p_entity_id: data.id,
    p_action: "promoted_to_admin_by_script",
    p_metadata: {},
  });
  console.log(`✓ ${data.email} is now an admin.`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
