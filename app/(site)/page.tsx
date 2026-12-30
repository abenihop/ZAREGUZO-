import { localizedMetadata } from "@/lib/i18n/metadata";
import type { Metadata } from "next";
import { withShare } from "@/lib/share-meta";
import { Hero } from "@/components/home/Hero";
import { TrustBar } from "@/components/home/TrustBar";
import { Comparison } from "@/components/home/Comparison";
import { Story } from "@/components/home/Story";
import { QuickPost } from "@/components/home/QuickPost";
import { HowItWorks } from "@/components/home/HowItWorks";
import { RailCorridors } from "@/components/home/RailCorridors";
import { ActiveCorridors } from "@/components/home/ActiveCorridors";
import { UseCases } from "@/components/home/UseCases";
import { Testimonials } from "@/components/home/Testimonials";
import { BottomCta } from "@/components/home/BottomCta";

export const generateMetadata = localizedMetadata({ ...withShare("/", {}), title: { absolute: "Zareguzo — Send it with today's journey." } }, "meta.titles.home");

export default async function HomePage({ searchParams }: PageProps<"/">) {
  const tab = (await searchParams).tab === "travel" ? "travel" : "send";
  return (
    <>
      <Hero />
      {/* Post straight after the headline, then the compact steps strip. */}
      <QuickPost key={tab} initialMode={tab} />
      <TrustBar />
      <ActiveCorridors />
      <Comparison />
      <Story />
      <HowItWorks />
      <RailCorridors />
      <UseCases />
      <Testimonials />
      <BottomCta />
    </>
  );
}
