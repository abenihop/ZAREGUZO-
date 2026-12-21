import { getTranslations } from "@/lib/i18n/server";

const CASES = [
  { key: "diaspora", icon: "🌍" },
  { key: "handCarry", icon: "🛫" },
  { key: "legal", icon: "📄" },
  { key: "medical", icon: "🧬" },
  { key: "parts", icon: "⚙️" },
  { key: "retail", icon: "🛍️" },
] as const;

export async function UseCases() {
  const { t } = await getTranslations();

  return (
    <section className="container-page py-12 lg:py-16" aria-labelledby="usecases-title">
      <h2 id="usecases-title" className="text-2xl font-extrabold sm:text-3xl lg:text-4xl">
        {t("home.useCases.title")}
      </h2>
      <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {CASES.map((c) => (
          <li key={c.key} className="card p-6">
            <div className="flex items-start justify-between gap-3">
              <span aria-hidden className="text-3xl">
                {c.icon}
              </span>
              <span className="badge-info">{t(`home.useCases.items.${c.key}.tag`)}</span>
            </div>
            <h3 className="mt-4 text-lg font-bold">{t(`home.useCases.items.${c.key}.title`)}</h3>
            <p className="mt-1 text-ink-muted">{t(`home.useCases.items.${c.key}.body`)}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}
