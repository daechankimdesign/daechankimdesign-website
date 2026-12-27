import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { getWorkBoardItems } from "@/lib/mdx";
import { pageMetadata } from "@/lib/seo";
import { WorkBoard } from "@/components/WorkBoard";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "Meta" });
  return pageMetadata({
    locale,
    path: "/project",
    title: (await getTranslations({ locale, namespace: "Nav" }))("work"),
    description: t("work"),
  });
}

// Unified Work board. Case Study (`projects`) and Play (`sandbox`) merge into one
// editorial grid — reverse-chronological, hand-curated tile sizes, with a
// category-filter side tab. The merge is presentation-only: each item keeps its
// on-disk type and routes to its own detail sub-tree. Layout + intro animation
// mirror the About page (side tab + main content column, heading placement).
export default async function WorkIndexPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const items = await getWorkBoardItems(locale);

  return (
    <main className="container-page pt-16 pb-24 lg:pt-40">
      <WorkBoard items={items} />
    </main>
  );
}
