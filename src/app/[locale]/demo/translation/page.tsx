import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { setRequestLocale } from "next-intl/server";
import { evaluate } from "next-mdx-remote-client/rsc";
import { workMdxComponents } from "@/components/mdx";
import { TranslationDemo } from "@/components/TranslationDemo";
import { MDX_OPTIONS, readDiskSource, type Frontmatter } from "@/lib/mdx";
import { applyTranslations } from "@/lib/translate-segments";
import demoTexts from "@/content/translation-demo.json";

// Unlisted: nothing links here, and search engines are told to skip it.
export const metadata: Metadata = {
  title: "Translation demo",
  robots: { index: false, follow: false },
};

async function render(source: string, texts: [string, string][]) {
  const { content, frontmatter } = await evaluate<Frontmatter>({
    source: applyTranslations(source, new Map(texts)).mdx,
    options: MDX_OPTIONS,
    components: workMdxComponents,
  });
  return (
    <div className="content-column-narrow mx-auto">
      <h1 className="text-display mb-8">{frontmatter.title}</h1>
      <article>{content}</article>
    </div>
  );
}

/** A repeatable demo of the translation notice, on a copy of the trip calendar page. */
export default async function TranslationDemoPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);

  const source = await readDiskSource("sandbox", "group-trip-calendar");
  if (!source) notFound();

  const saved = (demoTexts as Record<string, Record<string, string>>)[locale];
  const texts = saved ? Object.entries(saved) : null;

  return (
    <main className="container-page pt-32 pb-16">
      <TranslationDemo
        key={locale}
        english={await render(source, [])}
        // The opening paragraph counts as edited, so it alone is in English.
        outdated={texts && (await render(source, texts.filter((_, i) => i !== 1)))}
        translated={texts && (await render(source, texts))}
        textCount={texts?.length ?? 0}
      />
    </main>
  );
}
