/**
 * Central access to environment variables, with clear errors when one is
 * missing. Public values are inlined by Next.js at build time.
 */
function required(name: string, value: string | undefined): string {
  if (!value) {
    throw new Error(`Missing environment variable ${name}. See .env.example.`);
  }
  return value;
}

export const publicEnv = {
  supabaseUrl: () => required("NEXT_PUBLIC_SUPABASE_URL", process.env.NEXT_PUBLIC_SUPABASE_URL),
  supabaseAnonKey: () => required("NEXT_PUBLIC_SUPABASE_ANON_KEY", process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY),
  appUrl: () => (process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000").replace(/\/$/, ""),
};

export const serverEnv = {
  serviceRoleKey: () => required("SUPABASE_SERVICE_ROLE_KEY", process.env.SUPABASE_SERVICE_ROLE_KEY),
  resendApiKey: () => required("RESEND_API_KEY", process.env.RESEND_API_KEY),
  emailFrom: () => process.env.EMAIL_FROM ?? "Zareguzo <noreply@zareguzo.site>",
  emailReplyTo: () => process.env.EMAIL_REPLY_TO ?? "info@zareguzo.site",
  cronSecret: () => process.env.CRON_SECRET,
  platformFeePercent: () => Number(process.env.PLATFORM_FEE_PERCENT ?? 10),
};
