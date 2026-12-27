import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { getWorkBoardItems } from "@/lib/mdx";
import { pageMetadata } from "@/lib/seo";
import { HeroHeadline, type HeroMedia } from "@/components/HeroHeadline";
import { WorkBoard } from "@/components/WorkBoard";
import { HeroDots } from "@/components/paper/HeroDots";
import { PaperSurfaces } from "@/components/paper/PaperSurfaces";
import "@/components/paper/paper.css";

// Hero media. Every file lives on Firebase Storage (media/home/hero/, uploaded
// first, see docs/MEDIA-PIPELINE.md) and is served through /api/hero-media,
// which relays it from our own origin with a one-year cache (Storage sends
// max-age=0 and no CORS header, and the ID card's WebGL texture needs a readable
// image). sq160 / sq320 = the square crops the polaroids show (1x / 2x); `full`
// = the lightbox image. Originals live in media-src/home/hero/.
const m = (file: string) => `/api/hero-media/${file}`;
// The words come from the `Hero.photos` messages.
const heroMedia = (t: Awaited<ReturnType<typeof getTranslations<"Hero">>>): HeroMedia => ({
  photos: [
    {
      // The interview photo (landscape).
      sq160: m("research-sq160.jpg"),
      sq320: m("research-sq320.jpg"),
      src: m("research-sq320.jpg"),
      full: m("research.avif"),
      w: 1024,
      h: 777,
      label: t("photos.research.label"),
      headline: t("photos.research.headline"),
      caption: t("photos.research.caption"),
    },
    {
      // With Josh Owen (President, Josh Owen LLC) at the show, the app on the screens (square).
      sq160: m("stack-5-sq160.jpg"),
      sq320: m("stack-5-sq320.jpg"),
      src: m("stack-5-sq320.jpg"),
      full: m("stack-5.jpg"),
      w: 850,
      h: 850,
      label: t("photos.presenting.label"),
      headline: t("photos.presenting.headline"),
      caption: t("photos.presenting.caption"),
    },
    {
      // The critique photo (landscape): sticky notes on the printed boards.
      sq160: m("critique-sq160.jpg"),
      sq320: m("critique-sq320.jpg"),
      src: m("critique-sq320.jpg"),
      full: m("critique.jpg"),
      w: 1089,
      h: 809,
      label: t("photos.critique.label"),
      headline: t("photos.critique.headline"),
      caption: t("photos.critique.caption"),
    },
  ],
  // The ID card's photo (square): a parking lot in Providence, RI, summer 2026.
  // Also the lightbox's last slide, so its photo credit stays on the page.
  portrait: {
    sq320: m("impact-sq320.jpg"),
    sq480: m("impact-sq480.jpg"),
    src: m("impact-sq480.jpg"),
    full: m("impact-1400.avif"),
    w: 1400,
    h: 1400,
    headline: t("photos.portrait.headline"),
    caption: t("photos.portrait.caption"),
  },
});

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "Meta" });
  return pageMetadata({
    locale,
    path: "/",
    description: t("description"),
  });
}

export default async function Home({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("Hero");
  const boardItems = await getWorkBoardItems(locale);

  return (
    // The page is a sheet of paper; the home footer is the mat under it.
    <main className="pp-sheet">
      <PaperSurfaces />
      <HeroDots until="hero-sentinel" />
      {/* Hero — header lines reveal step by step, then the sub text and CTAs,
          while the wall builds beside them and the ID card drops in (see
          HeroHeadline). `relative`: the card's canvas spans this section. */}
      <section className="container-page relative flex min-h-[70vh] flex-col items-start pt-16 pb-24 text-left lg:pt-40">
        <HeroHeadline media={heroMedia(t)} />
      </section>
      {/* Marks the hero's bottom edge — GlobalNav reveals once this scrolls past
          the top of the viewport. */}
      <div id="hero-sentinel" aria-hidden />

      {/* Work — the merged project + experiment grid (the same board as /project),
          shown WITHOUT its own "Work" heading since this is the home index.
          `scroll-mt-20` (5rem) keeps the "View all" /#work anchor jump cleared past
          the fixed nav now that scroll-snap is off. */}
      <section id="work" className="container-page scroll-mt-20 pb-16">
        <WorkBoard items={boardItems} showHeading={false} paper />
      </section>
    </main>
  );
}
