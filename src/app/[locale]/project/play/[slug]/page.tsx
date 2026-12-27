import { notFound } from "next/navigation";
import { setRequestLocale } from "next-intl/server";
import { getOpening, getSlugs, getWorkHeader } from "@/lib/mdx";
import { routing } from "@/i18n/routing";
import { PasswordGate } from "@/components/PasswordGate";
import { PlayArticle } from "@/components/PlayArticle";

// Pre-render only the canonical English combos; ko/es render on first request
// (dynamicParams defaults to true) so a freshly-translated locale appears
// without a redeploy. Unknown slugs still 404 via getWorkHeader -> notFound().
export async function generateStaticParams() {
  const slugs = await getSlugs("sandbox");
  return slugs.map((slug) => ({ locale: routing.defaultLocale, slug }));
}

export default async function PlayDetailPage({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}) {
  const { locale, slug } = await params;
  setRequestLocale(locale);

  const header = await getWorkHeader("sandbox", slug, locale);
  if (!header) notFound();
  // This page is cached for everyone, so only a protected article's opening goes in.
  if (header.frontmatter.protected) {
    return (
      <PasswordGate>
        <article>{await getOpening("sandbox", slug, locale)}</article>
      </PasswordGate>
    );
  }
  return <PlayArticle slug={slug} locale={locale} />;
}
