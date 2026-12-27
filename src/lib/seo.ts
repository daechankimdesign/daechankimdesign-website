import type { Metadata } from "next";
import { hasLocale } from "next-intl";
import { getTranslations } from "next-intl/server";
import { getFrontmatter } from "next-mdx-remote-client/utils";
import { routing } from "@/i18n/routing";
import {
  type Frontmatter,
  type WorkType,
  WORK_BASE_PATH,
  getAllFrontmatter,
  readSource,
} from "@/lib/mdx";
import { shareImage } from "@/lib/share-cards";

// Written out, not read from the environment: a missing or wrong value would point
// every canonical link at the wrong site without any error. Change it here when the
// site gets its own domain.
export const SITE_URL =
  "https://daechankimdesign-website--daechankimdesign-2026.us-east4.hosted.app";
export const SITE_NAME = "Daechan Kim";
export const SITE_TITLE = "Daechan Kim, Product Designer";
export const TITLE_TEMPLATE = `%s · ${SITE_NAME}`;

/** The address of a page in one language. English has no prefix. */
export const localePath = (locale: string, path: string) =>
  locale === routing.defaultLocale ? path : `/${locale}${path === "/" ? "" : path}`;

/** The same page in every language, for `hreflang`. */
export const languageUrls = (path: string): Record<string, string> => ({
  ...Object.fromEntries(
    routing.locales.map((locale) => [locale, SITE_URL + localePath(locale, path)]),
  ),
  "x-default": SITE_URL + path,
});

/**
 * Everything a page tells search engines and link previews. Next replaces
 * `openGraph` whole instead of merging it with the layout's, so it is all here.
 */
export function pageMetadata({
  locale,
  path,
  title,
  description,
  slug,
  index = true,
}: {
  locale: string;
  /** Without the locale prefix, e.g. "/about". */
  path: string;
  /** Leave out on home, which carries the site's own title. */
  title?: string;
  description?: string;
  /** The project whose share picture to use. */
  slug?: string;
  index?: boolean;
}): Metadata {
  // A missing file reaches the home page with its name as the language. It is a 404, so it
  // gets no canonical address.
  if (!hasLocale(routing.locales, locale)) return {};
  const url = SITE_URL + localePath(locale, path);
  // The preview card repeats the name: in a chat, "About" alone says nothing.
  const fullTitle = title ? `${title} · ${SITE_NAME}` : SITE_TITLE;
  return {
    title: { absolute: fullTitle },
    description,
    alternates: { canonical: url, languages: languageUrls(path) },
    openGraph: {
      title: fullTitle,
      description,
      url,
      siteName: SITE_NAME,
      type: "website",
      images: [shareImage(slug)],
    },
    ...(index ? {} : { robots: { index: false } }),
  };
}

/**
 * A project page's metadata, in the saved translation when there is one. A project
 * is indexed only once it is on the work board, and protected pages stay out of search.
 */
export async function workMetadata(
  type: WorkType,
  slug: string,
  locale: string,
): Promise<Metadata> {
  const source = await readSource(type, slug, locale);
  if (!source) return {};
  const { frontmatter } = getFrontmatter<Frontmatter>(source.mdx);
  const listed = (await getAllFrontmatter(type)).some((item) => item.slug === slug);
  return pageMetadata({
    locale,
    path: `${WORK_BASE_PATH[type]}/${slug}`,
    title: frontmatter.title,
    description: frontmatter.protected
      ? (await getTranslations({ locale, namespace: "Gate" }))("title")
      : frontmatter.summary,
    slug,
    index: listed && !frontmatter.protected,
  });
}
