import { Photo, type PhotoKey } from "@/components/ui/Photo";
import { ServerText } from "@/components/i18n/ServerText";

/** Card used by the log-in, sign-up and password pages. With a photo, it
 * becomes a split layout on large screens (photo left, form right). */
export function AuthShell({ title, subtitle, photo, photoPosition, quote, children }: { title: string; subtitle?: string; photo?: PhotoKey; photoPosition?: string; quote?: string; children: React.ReactNode }) {
  const card = (
    <div className="w-full max-w-md rounded-[20px] border border-line bg-white p-5 shadow-card-hover sm:p-8">
      <h1 className="h2-section">{title}</h1>
      {subtitle && <p className="mt-2 text-ink-muted">{subtitle}</p>}
      <div className="mt-6">{children}</div>
    </div>
  );
  if (!photo) return <section className="container-page flex justify-center py-12 lg:py-16">{card}</section>;
  return (
    <section className="container-page py-12 lg:py-16">
      <div className="mx-auto grid max-w-5xl items-stretch gap-8 lg:grid-cols-2">
        <div className="relative hidden min-h-[520px] overflow-hidden rounded-[20px] bg-tint-blue lg:block">
          <Photo name={photo} priority sizes="(min-width: 1024px) 480px, 1px" position={photoPosition} />
          <div aria-hidden className="absolute inset-0 bg-gradient-to-b from-transparent from-45% to-black/65" />
          {quote && <p className="absolute bottom-8 left-8 right-8 text-2xl font-extrabold leading-snug text-white">{quote}</p>}
        </div>
        <div className="flex justify-center lg:items-center">{card}</div>
      </div>
    </section>
  );
}

export function FormAlert({ tone, children }: { tone: "error" | "success" | "info"; children: React.ReactNode }) {
  const styles = {
    error: "border-danger/30 bg-danger-bg text-danger",
    success: "border-success/30 bg-success-bg text-success",
    info: "border-info/30 bg-info-bg text-info",
  }[tone];
  return (
    <p role={tone === "error" ? "alert" : "status"} className={`rounded-lg border px-4 py-3 text-sm font-medium ${styles}`}>
      {typeof children === "string" ? <ServerText text={children} /> : children}
    </p>
  );
}
