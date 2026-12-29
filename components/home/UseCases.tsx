import { IconBox } from "@/components/ui/IconBox";
import { Cog, FileText, Globe2, Plane, ShoppingBag, Stethoscope } from "lucide-react";
import { getTranslations } from "@/lib/i18n/server";
import { Photo } from "@/components/ui/Photo";

const CASES = [
  { key: "diaspora", icon: Globe2, photo: "suitcasePacking" },
  { key: "handCarry", icon: Plane, photo: "couple" },
  { key: "legal", icon: FileText, photo: "documents" },
  { key: "medical", icon: Stethoscope, photo: "medical" },
  { key: "parts", icon: Cog, photo: "parts" },
  { key: "retail", icon: ShoppingBag, photo: "shopPacking" },
] as const;

export async function UseCases() {
  const { t } = await getTranslations();

  return (
    <section className="container-page py-12 lg:py-16" aria-labelledby="usecases-title">
      <h2 id="usecases-title" className="text-2xl font-extrabold sm:text-3xl lg:text-4xl">
        {t("home.useCases.title")}
      </h2>
      <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3" data-reveal-stagger>
        {CASES.map((c) => (
          <li key={c.key} className="card lift overflow-hidden">
            <div className="relative aspect-[16/9] bg-tint-blue">
              <Photo name={c.photo} />
            </div>
            <div className="p-6">
            <div className="flex items-start justify-between gap-3">
              <IconBox icon={c.icon} />
              <span className="badge-info">{t(`home.useCases.items.${c.key}.tag`)}</span>
            </div>
            <h3 className="mt-4 text-lg font-bold">{t(`home.useCases.items.${c.key}.title`)}</h3>
            <p className="mt-1 text-ink-muted">{t(`home.useCases.items.${c.key}.body`)}</p>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
