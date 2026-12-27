import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { notFound } from "next/navigation";
import { NextIntlClientProvider, hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { nanumPen, notoSans } from "../fonts";
import { LOCALE_SCRIPT } from "@/i18n/detect";
import { routing } from "@/i18n/routing";
import { lastUpdated } from "@/lib/last-updated";
import { SITE_TITLE, SITE_URL, TITLE_TEMPLATE } from "@/lib/seo";
import { STATIC_CSS, STATIC_FALLBACK_SCRIPT } from "@/lib/static-css";
import { THEME_INIT_SCRIPT } from "@/lib/theme";
import { InlineScript } from "@/components/InlineScript";
import { ThemeProvider } from "@/components/ThemeProvider";
import { GlobalNav } from "@/components/GlobalNav";
import { UniversalNav } from "@/components/UniversalNav";
import { PageTransition } from "@/components/PageTransition";
import { PageFadeProvider } from "@/components/PageFade";
import { LoveLetterProvider } from "@/components/LoveLetter";
import { ResumeProvider } from "@/components/ResumeModal";
import { Footer } from "@/components/Footer";
import { FocusInView } from "@/components/FocusInView";
import { FooterReveal } from "@/components/FooterReveal";
import { FooterSwitch } from "@/components/FooterSwitch";
import { MatFooter } from "@/components/paper/MatFooter";
import "../globals.css";

type LocaleParams = { params: Promise<{ locale: string }> };

// Only what every page shares. The canonical address and the link preview are set
// page by page (pageMetadata), or a 404 would claim to be the page it inherits from.
export async function generateMetadata({ params }: LocaleParams): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "Meta" });
  return {
    metadataBase: new URL(SITE_URL),
    title: { default: SITE_TITLE, template: TITLE_TEMPLATE },
    description: t("description"),
  };
}

// Browser chrome (address bar / status bar) colour per scheme. Keys off the
// DEVICE preference — the closest the metadata API gets to the toggle's choice,
// and correct for the device-default majority.
export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f8fafc" },
    { media: "(prefers-color-scheme: dark)", color: "#161b22" },
  ],
};

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export default async function LocaleLayout({
  children,
  params,
}: LocaleParams & { children: ReactNode }) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();

  // Enable static rendering for this locale.
  setRequestLocale(locale);
  const t = await getTranslations("Nav");

  return (
    <html
      lang={locale}
      className={`${notoSans.variable} ${nanumPen.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <head>
        {/* Goes first: it may leave for /ko or /es before anything paints. */}
        <InlineScript html={LOCALE_SCRIPT} />
        {/* Blocking theme init (Next 16 preventing-flash recipe): resolves the
            stored/device theme and stamps <html data-theme> BEFORE first paint,
            so arriving in dark never flashes white. suppressHydrationWarning on
            <html> covers the attribute this adds pre-hydration. */}
        <InlineScript html={THEME_INIT_SCRIPT} />
        {/* Without scripts nothing would bring the content in, so it starts shown.
            The script below reuses these styles when a script fails to load. */}
        <noscript id="static-css">
          <style>{STATIC_CSS}</style>
        </noscript>
        <InlineScript html={STATIC_FALLBACK_SCRIPT} />
      </head>
      <body className="flex min-h-full flex-col font-sans" suppressHydrationWarning>
        <ThemeProvider>
        <NextIntlClientProvider>
          {/* PageFadeProvider hosts the transition curtain (z-20) and wraps
              everything that navigates, so the transition-aware Link/useRouter
              can drive the fade-out → navigate → fade-in on every route change. */}
          <PageFadeProvider>
            {/* LoveLetterProvider hosts the letter modal (portal, z-50) and the
                open()/close() bridge for the footer button + envelope. */}
            <LoveLetterProvider>
            {/* ResumeProvider hosts the resume PDF modal (portal, z-50) for the
                nav pill + hero CTA. */}
            <ResumeProvider>
            {/* The first Tab stop, visible only while it has focus. */}
            <a
              href="#content"
              className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[70] focus:bg-canvas focus:px-3 focus:py-2"
            >
              {t("skip")}
            </a>
            <GlobalNav />
            <UniversalNav />
            {/* The opaque page card: z-10 above the fixed reveal footer (z-0), and
                `reveal-content` adds a margin-bottom of the footer's height so the
                card can slide up to uncover the stationary footer at the bottom. */}
            <div
              id="content"
              tabIndex={-1}
              className="reveal-content relative z-10 flex flex-1 flex-col outline-none"
            >
              <PageTransition>{children}</PageTransition>
            </div>
            {/* Pages on paper lie on a cutting mat; the others keep the dark footer. */}
            <FooterSwitch mat={<MatFooter lastUpdated={lastUpdated(locale)} />}>
              <Footer />
              <FooterReveal />
            </FooterSwitch>
            <FocusInView />
            </ResumeProvider>
            </LoveLetterProvider>
          </PageFadeProvider>
        </NextIntlClientProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
