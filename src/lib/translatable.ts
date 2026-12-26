import { getSlugs, type ContentType } from "@/lib/mdx";
import { routing, type Locale } from "@/i18n/routing";

// `blog` has no content on disk yet.
const TRANSLATABLE_TYPES: ContentType[] = ["projects", "sandbox", "pages"];
// Defense-in-depth: slugs are filesystem/doc-id segments, never free text.
const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** Whether a request names real content in a language it can be translated into. */
export async function isTranslatable(
  type: unknown,
  slug: unknown,
  locale: unknown,
): Promise<boolean> {
  return (
    routing.locales.includes(locale as Locale) &&
    locale !== routing.defaultLocale &&
    TRANSLATABLE_TYPES.includes(type as ContentType) &&
    typeof slug === "string" &&
    SLUG_RE.test(slug) &&
    (await getSlugs(type as ContentType)).includes(slug)
  );
}
