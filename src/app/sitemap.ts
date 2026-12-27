import type { MetadataRoute } from "next";
import { routing } from "@/i18n/routing";
import { getWorkBoardItems } from "@/lib/mdx";
import { SITE_URL, languageUrls, localePath } from "@/lib/seo";

/** Every page open to search: what the work board shows, minus protected projects. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const items = await getWorkBoardItems();
  const paths = [
    "/",
    "/about",
    "/project",
    ...items
      .filter((item) => !item.frontmatter.protected)
      .map((item) => `${item.basePath}/${item.slug}`),
  ];
  return paths.flatMap((path) =>
    routing.locales.map((locale) => ({
      url: SITE_URL + localePath(locale, path),
      alternates: { languages: languageUrls(path) },
    })),
  );
}
