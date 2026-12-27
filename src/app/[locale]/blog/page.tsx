import type { Metadata } from "next";
import { setRequestLocale } from "next-intl/server";

// Empty until the first post, so search engines are told to skip it.
export const metadata: Metadata = {
  title: "Blog",
  robots: { index: false },
};

export default async function BlogIndexPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);

  return (
    <main className="container-page py-24">
      <h1 className="text-h1">Blog</h1>
      <p className="text-body text-fg-muted mt-4">
        Posts arrive in a later phase.
      </p>
    </main>
  );
}
