"use client";
import { ExternalLink } from "lucide-react";

import { BusyText } from "@/components/ui/BusyText";
import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { deleteBlogPost, saveBlogPost } from "@/lib/blog/actions";
import { FormAlert } from "@/components/auth/AuthShell";
import { Markdown } from "@/components/blog/Markdown";
import { createClient } from "@/lib/supabase/client";
import { fileMime, prepareImage } from "@/lib/images/prepare";
import type { BlogPostRow } from "@/types/database";

const slugify = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^\w\s-]/g, "")
    .trim()
    .replace(/[\s_]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 100);

async function uploadImage(file: File): Promise<string | null> {
  const prepared = await prepareImage(file, 2000, 0.85).catch(() => ({ file, mime: fileMime(file) }));
  if (!/^image\/(jpeg|png|webp)$/.test(prepared.mime) || prepared.file.size > 8 * 1024 * 1024) return null;
  const ext = prepared.mime.split("/")[1].replace("jpeg", "jpg");
  const path = `${new Date().toISOString().slice(0, 7)}/${crypto.randomUUID()}.${ext}`;
  const supabase = createClient();
  const { error } = await supabase.storage.from("blog-images").upload(path, prepared.file, { contentType: prepared.mime, upsert: false });
  if (error) return null;
  return supabase.storage.from("blog-images").getPublicUrl(path).data.publicUrl;
}

const HELP = `## A heading
Plain paragraphs are separated by an empty line.

**Bold**, *italic* and [a link](https://www.zareguzo.site/live-journeys).

- A bullet point
- Another one

1. A numbered step
2. The next step

> A highlighted quote`;

function BodyField({ lang, label, value, onChange, required }: { lang: "en" | "am"; label: string; value: string; onChange: (v: string) => void; required?: boolean }) {
  const [tab, setTab] = useState<"write" | "preview">("write");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const area = useRef<HTMLTextAreaElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-2">
        <label htmlFor={`body-${lang}`} className="field-label">{label}</label>
        <div role="tablist" aria-label={`${label} view`} className="flex gap-1">
          {(["write", "preview"] as const).map((v) => (
            <button
              key={v}
              type="button"
              role="tab"
              aria-selected={tab === v}
              onClick={() => setTab(v)}
              className={`min-h-11 rounded-full px-4 text-sm font-semibold ${tab === v ? "bg-info-bg text-brand-600" : "text-ink-muted"}`}
            >
              {v === "write" ? "Write" : "Preview"}
            </button>
          ))}
        </div>
      </div>
      {tab === "write" ? (
        <>
          <textarea
            id={`body-${lang}`}
            ref={area}
            lang={lang}
            required={required}
            rows={16}
            minLength={required ? 20 : undefined}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            placeholder={lang === "en" ? HELP : "ጽሑፉን በአማርኛ እዚህ ይጻፉ…"}
            className="field-input mt-1 min-h-80 font-mono text-base leading-relaxed"
          />
          <div className="mt-2 flex flex-wrap items-center gap-3">
            <input
              ref={fileRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="sr-only"
              id={`img-${lang}`}
              onChange={async (e) => {
                const f = e.target.files?.[0];
                e.target.value = "";
                if (!f) return;
                setBusy(true);
                setErr("");
                const url = await uploadImage(f);
                setBusy(false);
                if (!url) return setErr("Couldn't upload that image. Use a JPEG, PNG or WebP under 8 MB.");
                const el = area.current;
                const at = el?.selectionStart ?? value.length;
                const snippet = `\n\n![Describe the image](${url})\n\n`;
                onChange(value.slice(0, at) + snippet + value.slice(at));
              }}
            />
            <label htmlFor={`img-${lang}`} className="btn-secondary cursor-pointer text-sm">
              <BusyText busy={busy} busyText={"Uploading…"}>{"Insert image"}</BusyText>
            </label>
            <span className="text-xs text-ink-muted">Formatting: ## heading, **bold**, *italic*, - bullet, [link](https://…)</span>
          </div>
          {err && <p className="mt-1 text-sm text-danger">{err}</p>}
        </>
      ) : (
        <div className="mt-1 min-h-80 rounded-card border border-line bg-white p-4" lang={lang}>
          {value.trim() ? <Markdown>{value}</Markdown> : <p className="text-ink-muted">Nothing to preview yet.</p>}
        </div>
      )}
    </div>
  );
}

export function BlogForm({ post }: { post?: BlogPostRow }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<{ tone: "success" | "error"; text: string }>();
  const [titleEn, setTitleEn] = useState(post?.title_en ?? "");
  const [slug, setSlug] = useState(post?.slug ?? "");
  const [slugTouched, setSlugTouched] = useState(!!post);
  const [bodyEn, setBodyEn] = useState(post?.body_en ?? "");
  const [bodyAm, setBodyAm] = useState(post?.body_am ?? "");
  const [cover, setCover] = useState(post?.cover_url ?? "");
  const [coverBusy, setCoverBusy] = useState(false);
  const published = post?.status === "published";

  function submit(form: HTMLFormElement, publish: boolean) {
    if (!bodyEn.trim()) {
      setMsg({ tone: "error", text: "Write the English article first (switch to the Write tab)." });
      return;
    }
    if (!form.reportValidity()) {
      setMsg({ tone: "error", text: "Some fields need attention: check the highlighted field above." });
      return;
    }
    const f = new FormData(form);
    const v = (k: string) => String(f.get(k) ?? "");
    if (published && !publish && !window.confirm("Unpublish this article? It will disappear from the blog until you publish it again.")) return;
    setMsg(undefined);
    start(async () => {
      const r = await saveBlogPost({
        id: post?.id,
        slug,
        titleEn,
        titleAm: v("titleAm"),
        excerptEn: v("excerptEn"),
        excerptAm: v("excerptAm"),
        bodyEn,
        bodyAm,
        coverUrl: cover,
        coverAlt: v("coverAlt"),
        publish,
      });
      if (!r.ok) return setMsg({ tone: "error", text: `Not saved: ${r.error}` });
      setMsg({ tone: "success", text: publish ? "Published. It's live on the blog now." : "Saved as a draft. Only admins can see it." });
      if (!post) router.replace(`/admin/blog/${r.id}`);
      else router.refresh();
    });
  }

  return (
    <form className="mt-6 space-y-8" onSubmit={(e) => e.preventDefault()}>

      <fieldset className="card space-y-4 p-4 sm:p-6">
        <legend className="px-1 text-lg font-bold">English (required)</legend>
        <div>
          <label htmlFor="titleEn" className="field-label">Title</label>
          <input
            id="titleEn"
            required
            minLength={3}
            maxLength={140}
            value={titleEn}
            onChange={(e) => {
              setTitleEn(e.target.value);
              if (!slugTouched) setSlug(slugify(e.target.value));
            }}
            className="field-input mt-1"
          />
        </div>
        <div>
          <label htmlFor="slug" className="field-label">Web address</label>
          <div className="mt-1 flex items-center rounded-[10px] border border-line bg-white focus-within:ring-2 focus-within:ring-brand-500">
            <span className="hidden shrink-0 pl-3 text-ink-muted sm:inline">zareguzo.site/blog/</span>
            <input
              id="slug"
              required
              pattern="[a-z0-9]+(-[a-z0-9]+)*"
              maxLength={100}
              value={slug}
              onChange={(e) => {
                setSlugTouched(true);
                setSlug(e.target.value.toLowerCase());
              }}
              className="min-h-11 w-full min-w-0 rounded-[10px] bg-transparent px-3 text-base outline-none sm:pl-1"
            />
          </div>
          {published && <p className="mt-1 text-xs text-warning">Changing the address of a published article breaks links already shared.</p>}
        </div>
        <div>
          <label htmlFor="excerptEn" className="field-label">Summary (shown on the blog list and on Google)</label>
          <textarea id="excerptEn" name="excerptEn" required minLength={10} maxLength={300} rows={2} defaultValue={post?.excerpt_en ?? ""} className="field-input mt-1" />
        </div>
        <BodyField lang="en" label="Article" value={bodyEn} onChange={setBodyEn} required />
      </fieldset>

      <fieldset className="card space-y-4 p-4 sm:p-6" lang="am">
        <legend className="px-1 text-lg font-bold">አማርኛ / Amharic (optional)</legend>
        <p className="text-sm text-ink-muted" lang="en">
          Readers who chose Amharic see this version. Leave it empty and they see the English article with a short note.
        </p>
        <div>
          <label htmlFor="titleAm" className="field-label">ርዕስ / Title</label>
          <input id="titleAm" name="titleAm" maxLength={140} defaultValue={post?.title_am ?? ""} className="field-input mt-1" />
        </div>
        <div>
          <label htmlFor="excerptAm" className="field-label">ማጠቃለያ / Summary</label>
          <textarea id="excerptAm" name="excerptAm" maxLength={300} rows={2} defaultValue={post?.excerpt_am ?? ""} className="field-input mt-1" />
        </div>
        <BodyField lang="am" label="ጽሑፍ / Article" value={bodyAm} onChange={setBodyAm} />
      </fieldset>

      <fieldset className="card space-y-4 p-4 sm:p-6">
        <legend className="px-1 text-lg font-bold">Cover image (optional)</legend>
        {cover && (
          // eslint-disable-next-line @next/next/no-img-element -- local preview
          <img src={cover} alt="" className="aspect-[16/9] w-full max-w-md rounded-card border border-line object-cover" />
        )}
        <div className="flex flex-wrap gap-3">
          <input
            id="coverFile"
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="sr-only"
            onChange={async (e) => {
              const f = e.target.files?.[0];
              e.target.value = "";
              if (!f) return;
              setCoverBusy(true);
              const url = await uploadImage(f);
              setCoverBusy(false);
              if (url) setCover(url);
              else setMsg({ tone: "error", text: "Couldn't upload the cover. Use a JPEG, PNG or WebP under 8 MB." });
            }}
          />
          <label htmlFor="coverFile" className="btn-secondary cursor-pointer">
            <BusyText busy={coverBusy} busyText={"Uploading…"}>{cover ? "Replace cover" : "Upload cover"}</BusyText>
          </label>
          {cover && (
            <button type="button" className="btn-secondary" onClick={() => setCover("")}>
              Remove cover
            </button>
          )}
        </div>
        <div>
          <label htmlFor="coverAlt" className="field-label">Describe the image (for screen readers)</label>
          <input id="coverAlt" name="coverAlt" maxLength={200} defaultValue={post?.cover_alt ?? ""} className="field-input mt-1" />
        </div>
      </fieldset>

      <div aria-live="polite">{msg && <FormAlert tone={msg.tone}>{msg.text}</FormAlert>}</div>
      <div className="-mx-4 flex flex-col sm:sticky sm:bottom-0 gap-3 border-t border-line bg-white/95 px-4 py-3 backdrop-blur sm:mx-0 sm:flex-row sm:flex-wrap sm:items-center sm:rounded-card sm:border">
        <button type="button" disabled={pending} className="btn-primary w-full sm:w-auto" onClick={(e) => submit(e.currentTarget.form!, true)}>
          <BusyText busy={pending} busyText={"Saving…"}>{published ? "Update published article" : "Publish"}</BusyText>
        </button>
        <button type="button" disabled={pending} className="btn-secondary w-full sm:w-auto" onClick={(e) => submit(e.currentTarget.form!, false)}>
          {published ? "Unpublish (back to draft)" : "Save draft"}
        </button>
        {published && post && (
          <a href={`/blog/${post.slug}`} target="_blank" rel="noopener" className="btn-ghost justify-center">
            View on the blog <ExternalLink aria-hidden className="h-4 w-4" />
          </a>
        )}
        {post && (
          <button
            type="button"
            disabled={pending}
            className="inline-flex min-h-11 items-center justify-center font-semibold text-danger sm:ml-auto"
            onClick={() => {
              if (!window.confirm("Delete this article permanently?")) return;
              start(async () => {
                const r = await deleteBlogPost(post.id);
                if (!r.ok) return setMsg({ tone: "error", text: r.error ?? "Couldn't delete." });
                router.replace("/admin/blog");
              });
            }}
          >
            Delete
          </button>
        )}
      </div>
    </form>
  );
}
