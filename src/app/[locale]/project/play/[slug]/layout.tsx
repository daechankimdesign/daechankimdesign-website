import type { Metadata } from "next";
import type { ReactNode } from "react";
import { notFound } from "next/navigation";
import { FlaskSolid } from "iconoir-react";
import { setRequestLocale, getTranslations } from "next-intl/server";
import { getWorkHeader, getWorkMeta } from "@/lib/mdx";
import { workMetadata } from "@/lib/seo";
import { Reveal, RevealItem } from "@/components/Reveal";
import { SandboxEmbed } from "@/components/SandboxEmbed";
import { PaperPage } from "@/components/paper/PaperPage";
import { SideDocumentTab } from "@/components/SideDocumentTab";
import { TranslationNotice } from "@/components/TranslationNotice";
import { MoreWork } from "@/components/MoreWork";
import { Colophon } from "@/components/Colophon";

type Params = Promise<{ locale: string; slug: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { locale, slug } = await params;
  return workMetadata("sandbox", slug, locale);
}

/**
 * Everything on a play page around its article. A layout, so it stays in place when
 * a protected article opens (page.tsx → open/page.tsx). It is part of the public,
 * cached page: never read the article here.
 */
export default async function PlayDetailLayout({
  params,
  children,
}: {
  params: Params;
  children: ReactNode;
}) {
  const { locale, slug } = await params;
  setRequestLocale(locale);

  const header = await getWorkHeader("sandbox", slug, locale);
  if (!header) notFound();
  const { frontmatter, translation } = header;

  const nav = await getTranslations("Nav");
  const typeLabel = nav("play");
  const wt = await getTranslations("WorkTags");
  const meta = await getWorkMeta("sandbox", slug);
  return (
    <PaperPage className="pg-case pt-32 pb-16">
      <TranslationNotice
        type="sandbox"
        slug={slug}
        locale={locale}
        state={translation}
      />

      {/* Interactive project embed, hoisted OUT of the 768px reading column so the
          wide 16:10 desktop frame can break out and center in the full page
          container. Pieces without a live demo (`embed`) render no frame. */}
      {frontmatter.embed ? (
        <SandboxEmbed
          src={frontmatter.embed}
          title={frontmatter.title}
          posters={{
            desktop:
              frontmatter.embedPosterDesktop ??
              frontmatter.embedPoster ??
              frontmatter.thumbnail,
            tablet:
              frontmatter.embedPosterTablet ??
              frontmatter.embedPoster ??
              frontmatter.thumbnail,
            mobile:
              frontmatter.embedPosterMobile ??
              frontmatter.embedPoster ??
              frontmatter.thumbnail,
          }}
          height={
            frontmatter.embedHeight
              ? Number(frontmatter.embedHeight)
              : undefined
          }
        />
      ) : null}

      <div className="pg-row flex flex-col lg:flex-row gap-12 lg:gap-16">
        {/* Left Side: Sticky Side Document Tab */}
        <aside aria-label={nav("sideMenu")} className="hidden lg:block lg:w-48 lg:shrink-0">
          <div className="lg:sticky lg:top-24 lg:max-h-[calc(100vh-8rem)] lg:overflow-y-auto pr-2">
            <SideDocumentTab />
          </div>
        </aside>

        {/* Right Side: Main Content */}
        <div className="flex-1 min-w-0 content-column-narrow">
          <header className="mb-8 measure">
            <Reveal>
              <RevealItem as="p" className="mb-4">
                <span className="inline-flex flex-wrap items-center gap-2">
                  <span className="text-caption inline-flex items-center gap-1.5 border border-hairline px-2.5 py-1 text-fg">
                    <FlaskSolid aria-hidden width={14} height={14} strokeWidth={1.5} />
                    {typeLabel}
                  </span>
                </span>
              </RevealItem>
              <RevealItem as="h1" className="text-display">
                {frontmatter.title}
              </RevealItem>
              {/* `summary` is intentionally NOT rendered here: it's kept in the
                  MDX frontmatter (still used for the board tiles / metadata) but
                  hidden from the detail page header. Disciplines (tags) live in
                  the board filter, not here — the header shows status + tools +
                  year, in that order. */}
              {(() => {
                const metaLine = [
                  meta.status ? wt(meta.status) : null,
                  ...meta.tools,
                  meta.year,
                ].filter(Boolean);
                return metaLine.length > 0 ? (
                  <RevealItem as="p" className="text-caption mt-3 text-fg-muted uppercase">
                    {metaLine.join("  ·  ")}
                  </RevealItem>
                ) : null;
              })()}
            </Reveal>
          </header>

          {children}

          {/* Closes the story out — updated date + @org over the rule. Renders
              the rule even when MoreWork below has nothing to show. */}
          <Colophon
            updated={frontmatter.updated}
            date={frontmatter.date}
            org={frontmatter.org}
            locale={locale}
          />

          {/* Sibling of <article>, inside the content column: inherits the
              article's edge + 768px cap, and stays out of SideDocumentTab's
              `article :is(h1,h2,h3)` scroll-spy. See MoreWork. */}
          <MoreWork
            currentType="sandbox"
            currentSlug={slug}
            locale={locale}
          />
        </div>
      </div>
    </PaperPage>
  );
}
