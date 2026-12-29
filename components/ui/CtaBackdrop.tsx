import { CtaSlide } from "./CtaSlide";

/**
 * Slow crossfade photo background for the dark call-to-action blocks.
 * Pure CSS (keyframes in globals.css): no JavaScript runs. Slide 1 is a static
 * base; each later slide fades in over the one before it, and the last fades
 * out to reveal slide 1 again. With reduced motion only slide 1 shows.
 * If a photo fails to load, the navy #0B1220 behind it shows instead (alt="").
 */
export const CTA_SLIDES = [
  { key: "plane", src: "/images/cta-plane-sunset.jpg" },
  { key: "addis-ababa", src: "/images/cta-addis-ababa.jpg" },
  { key: "london", src: "/images/cta-london.jpg" },
  { key: "dubai", src: "/images/cta-dubai.jpg" },
  { key: "new-york", src: "/images/cta-new-york.jpg" },
  { key: "toronto", src: "/images/cta-toronto.jpg" },
] as const;

const SECONDS = 7; // per slide; keep in step with --cta-cycle in globals.css

export function CtaBackdrop({ first }: { first?: string }) {
  // Optionally start with a given city (e.g. "london" on the London route page).
  const start = Math.max(0, CTA_SLIDES.findIndex((s) => s.key === first));
  const slides = [...CTA_SLIDES.slice(start), ...CTA_SLIDES.slice(0, start)];
  const last = slides.length - 1;
  return (
    <div aria-hidden className="absolute inset-0 -z-10 bg-[#0B1220]" data-testid="cta-backdrop">
      {slides.map((s, i) => (
        <CtaSlide
          key={s.key}
          src={s.src}
          fill
          sizes="(min-width: 1280px) 1216px, 100vw"
          loading={i === 0 ? undefined : "lazy"}
          className={`object-cover ${i === 0 ? "" : `cta-slide motion-reduce:hidden ${i === last ? "cta-slide-last" : ""}`}`}
          style={i === 0 ? undefined : { animationDelay: `${i * SECONDS}s` }}
        />
      ))}
      <div className="absolute inset-0 bg-[linear-gradient(to_bottom,rgba(10,18,35,0.72),rgba(10,18,35,0.82))]" />
    </div>
  );
}
