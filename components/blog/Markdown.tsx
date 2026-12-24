import ReactMarkdown, { type Components } from "react-markdown";

/**
 * Renders an article written in Markdown. Raw HTML in the text is not
 * rendered (it shows as plain text), so pasted code can't run on the site.
 */
const components: Components = {
  h1: ({ children }) => <h2 className="mt-10 text-2xl font-extrabold">{children}</h2>,
  h2: ({ children }) => <h2 className="mt-10 text-2xl font-extrabold">{children}</h2>,
  h3: ({ children }) => <h3 className="mt-8 text-xl font-bold">{children}</h3>,
  h4: ({ children }) => <h4 className="mt-6 text-lg font-bold">{children}</h4>,
  p: ({ children }) => <p className="mt-4">{children}</p>,
  ul: ({ children }) => <ul className="mt-4 list-disc space-y-1 pl-6">{children}</ul>,
  ol: ({ children }) => <ol className="mt-4 list-decimal space-y-1 pl-6">{children}</ol>,
  blockquote: ({ children }) => <blockquote className="mt-4 border-l-4 border-brand-500 bg-surface px-4 py-2 text-ink-muted">{children}</blockquote>,
  hr: () => <hr className="my-8 border-line" />,
  a: ({ href = "", children }) => {
    const external = /^https?:\/\//.test(href) && !/zareguzo\.site/.test(href);
    return (
      <a href={href} className="font-semibold text-brand-600 underline underline-offset-2" {...(external ? { target: "_blank", rel: "noopener noreferrer nofollow" } : {})}>
        {children}
      </a>
    );
  },
  img: ({ src, alt }) =>
    typeof src === "string" && /^https:\/\//.test(src) ? (
      // eslint-disable-next-line @next/next/no-img-element -- article images can come from any https host
      <img src={src} alt={alt ?? ""} loading="lazy" decoding="async" className="mt-6 h-auto w-full rounded-card border border-line" />
    ) : null,
  code: ({ children }) => <code className="rounded bg-surface px-1 py-0.5 text-[0.9em]">{children}</code>,
  pre: ({ children }) => <pre className="mt-4 overflow-x-auto rounded-card bg-surface p-4 text-sm">{children}</pre>,
  table: ({ children }) => (
    <div className="mt-4 overflow-x-auto">
      <table className="w-full text-sm">{children}</table>
    </div>
  ),
};

export function Markdown({ children }: { children: string }) {
  return (
    <div className="text-lg leading-relaxed [overflow-wrap:anywhere]">
      <ReactMarkdown components={components} skipHtml>
        {children}
      </ReactMarkdown>
    </div>
  );
}
