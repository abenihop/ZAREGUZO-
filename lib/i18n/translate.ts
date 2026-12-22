import type { Messages } from "./dictionaries";

/** Dot-paths to string values, e.g. "nav.login" or "postForm.sizes.small". */
type StringPaths<T, P extends string = ""> = {
  [K in keyof T & string]: T[K] extends string
    ? `${P}${K}`
    : T[K] extends readonly unknown[]
      ? never
      : StringPaths<T[K], `${P}${K}.`>;
}[keyof T & string];

/** Dot-paths to arrays of objects, e.g. "pages.how.faq". */
type ItemPaths<T, P extends string = ""> = {
  [K in keyof T & string]: T[K] extends readonly string[]
    ? never
    : T[K] extends readonly object[]
      ? `${P}${K}`
      : T[K] extends string
        ? never
        : ItemPaths<T[K], `${P}${K}.`>;
}[keyof T & string];

/** Dot-paths to string arrays, e.g. "prohibited.items". */
type ListPaths<T, P extends string = ""> = {
  [K in keyof T & string]: T[K] extends readonly string[]
    ? `${P}${K}`
    : T[K] extends string | readonly unknown[]
      ? never
      : ListPaths<T[K], `${P}${K}.`>;
}[keyof T & string];

export type MessageKey = StringPaths<Messages>;
export type MessageListKey = ListPaths<Messages>;
export type MessageItemsKey = ItemPaths<Messages>;

function lookup(messages: Messages, key: string): unknown {
  return key.split(".").reduce<unknown>((node, part) => {
    if (node && typeof node === "object") return (node as Record<string, unknown>)[part];
    return undefined;
  }, messages);
}

export type Translator = {
  (key: MessageKey, vars?: Record<string, string | number>): string;
  list: (key: MessageListKey) => string[];
  /** Arrays of objects such as FAQ entries; every entry has the same shape in both languages. */
  items: <T = Record<string, string>>(key: MessageItemsKey) => T[];
};

export function createTranslator(messages: Messages): Translator {
  const t = ((key: MessageKey, vars?: Record<string, string | number>) => {
    const value = lookup(messages, key);
    if (typeof value !== "string") return key;
    if (!vars) return value;
    return value.replace(/\{(\w+)\}/g, (_, name: string) => String(vars[name] ?? `{${name}}`));
  }) as Translator;
  t.list = (key) => {
    const value = lookup(messages, key);
    return Array.isArray(value) ? (value as string[]) : [];
  };
  t.items = (<T,>(key: string) => {
    const value = lookup(messages, key);
    return Array.isArray(value) ? (value as T[]) : [];
  }) as Translator["items"];
  return t;
}
