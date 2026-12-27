import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { getCompiledPage } from "@/lib/mdx";
import { pageMetadata } from "@/lib/seo";
import { ProfileStack } from "@/components/ProfileStack";
import { TranslationNotice } from "@/components/TranslationNotice";
import { RevealBlock } from "@/components/mdx/RevealBlock";
import { PaperPage } from "@/components/paper/PaperPage";
import { SideDocumentTab } from "@/components/SideDocumentTab";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "Meta" });
  return pageMetadata({
    locale,
    path: "/about",
    title: (await getTranslations({ locale, namespace: "Nav" }))("about"),
    description: t("description"),
  });
}

export default async function AboutPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("Nav");

  const result = await getCompiledPage("about", locale);

  if (!result || result.error) {
    return (
      <main className="container-page pt-16 pb-24 lg:pt-40">
        <h1 className="text-h1">About</h1>
        <p className="text-body text-fg-muted mt-4">
          About content is unavailable.
        </p>
      </main>
    );
  }

  const { content, frontmatter, translation } = result;
  const portrait =
    typeof frontmatter.portrait === "string" ? frontmatter.portrait : null;
  // Fly-in gallery cards come from the frontmatter `gallery:` (Firebase URLs;
  // originals in media-src/about/stack/). A local public/ scan would 404 on the
  // App Hosting deploy, so it's intentionally gone.
  const stackImages = Array.isArray(frontmatter.gallery)
    ? (frontmatter.gallery.filter((s) => typeof s === "string") as string[])
    : [];

  return (
    <PaperPage className="pg-about pt-16 pb-24 lg:pt-40">
      <TranslationNotice
        type="pages"
        slug="about"
        locale={locale}
        state={translation}
      />
      <div className="pg-row flex flex-col gap-10 lg:flex-row lg:gap-12">
        {/* Far left: scroll-spy side tab (desktop only) */}
        <aside aria-label={t("sideMenu")} className="hidden lg:block lg:order-first lg:w-48 lg:shrink-0">
          <div className="lg:sticky lg:top-24 lg:max-h-[calc(100vh-7rem)] lg:overflow-y-auto lg:pr-2">
            <SideDocumentTab maxLevel={2} />
          </div>
        </aside>

        {/* Middle: profile image (sticky on desktop), between tab and content */}
        <div className="pg-portrait lg:w-56 lg:shrink-0">
          {portrait ? (
            <div className="pg-photo mr-auto w-40 lg:mx-0 lg:w-auto lg:max-w-none lg:sticky lg:top-24">
              {/* Fades in with the card beside it (under it, on a phone). */}
              <RevealBlock as="div">
                <ProfileStack
                  portrait={portrait}
                  alt={frontmatter.title}
                  images={stackImages}
                />
              </RevealBlock>
            </div>
          ) : null}
        </div>

        {/* Right: page content */}
        <div className="pg-main min-w-0 flex-1 content-column">
          {/* The name, role, bio and contact links open the document (BioCard). */}
          <article className="about-doc measure">{content}</article>
        </div>
      </div>
    </PaperPage>
  );
}
