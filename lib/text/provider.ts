/**
 * Text message providers (SMS and WhatsApp). The app only talks to this
 * interface; the provider is chosen by TEXT_PROVIDER. See
 * docs/text-messages-handoff.md.
 */
export type TextChannel = "sms" | "whatsapp";

export type TextMessage = { to: string; body: string; channel: TextChannel };

export interface TextProvider {
  readonly name: string;
  /** True when credentials for this channel are set. */
  supports(channel: TextChannel): boolean;
  /** Sends one message; resolves with the provider's message id, or throws. */
  send(message: TextMessage): Promise<{ id: string }>;
}
