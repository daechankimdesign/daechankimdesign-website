import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { setRequestLocale } from "next-intl/server";
import { PlayArticle } from "@/components/PlayArticle";
import { UnlockedArticle } from "@/components/UnlockedArticle";
import { getWorkHeader } from "@/lib/mdx";
import { ACCESS_COOKIE, hasAccess } from "@/lib/protected";
import { localePath } from "@/lib/seo";

/**
 * A protected project once its password was given. Rendered for each request and
 * never cached (unknownPageRule in next.config.ts). Anyone else goes back to the
 * page with the password block.
 */
export default async function OpenPlayPage({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}) {
  const access = (await cookies()).get(ACCESS_COOKIE)?.value;
  const { locale, slug } = await params;
  setRequestLocale(locale);

  const header = await getWorkHeader("sandbox", slug, locale);
  if (!header) notFound();
  if (!header.frontmatter.protected || !hasAccess(access)) {
    redirect(localePath(locale, `/project/play/${slug}`));
  }
  return (
    <UnlockedArticle>
      <PlayArticle slug={slug} locale={locale} />
    </UnlockedArticle>
  );
}
