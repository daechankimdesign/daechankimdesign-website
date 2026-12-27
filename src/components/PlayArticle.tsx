import { getCompiled } from "@/lib/mdx";

/** The article of a play page. For a protected one, check access before rendering this. */
export async function PlayArticle({ slug, locale }: { slug: string; locale: string }) {
  const compiled = await getCompiled("sandbox", slug, locale);
  if (!compiled || compiled.error) {
    return <p className="text-body text-fg-muted">This entry could not be rendered.</p>;
  }
  return <article>{compiled.content}</article>;
}
