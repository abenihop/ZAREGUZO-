import type { TextMessage, TextProvider } from "./provider";

/** Local testing only: prints the message instead of sending it. */
export const ConsoleTextProvider: TextProvider = {
  name: "console",
  supports: () => true,
  async send(m: TextMessage) {
    console.info(`[text:${m.channel}] to ${m.to}: ${m.body}`);
    return { id: `console-${crypto.randomUUID()}` };
  },
};
