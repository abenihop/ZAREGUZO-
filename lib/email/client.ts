import "server-only";
import { Resend } from "resend";
import { serverEnv } from "@/lib/env";

let resend: Resend | null = null;

/** Single Resend client per server instance. Reads RESEND_API_KEY. */
export function getResend(): Resend {
  resend ??= new Resend(serverEnv.resendApiKey());
  return resend;
}
