"use client";

/**
 * A blocking inline script that runs while the browser parses the server HTML.
 * React warns when it creates a `<script>` in the browser, which happens every
 * time a language switch rebuilds the `[locale]` layout. There the script is not
 * needed and never runs, so it is rendered as inert text/plain (Next 16
 * preventing-flash recipe). Has to be a client component: a server component
 * would send the browser "text/javascript" again.
 */
export function InlineScript({ html }: { html: string }) {
  return (
    <script
      type={typeof window === "undefined" ? "text/javascript" : "text/plain"}
      suppressHydrationWarning
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
