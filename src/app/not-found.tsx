import { notoSans } from "./fonts";
import "./globals.css";

// For addresses outside every language, such as a missing file. The root layout has no
// <html>, so this file brings its own.
export default function RootNotFound() {
  return (
    <html lang="en" className={`${notoSans.variable} antialiased`}>
      <body className="font-sans">
        <main className="container-page pt-32 pb-24">
          <h1 className="text-h1">Page not found</h1>
          <p className="text-body text-fg-muted mt-4 mb-6">
            This address does not match a page on the site.
          </p>
          {/* A plain link: the site's own layout has to load from scratch. */}
          {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
          <a href="/project" className="link-button hairline-b">
            View the work
          </a>
        </main>
      </body>
    </html>
  );
}
