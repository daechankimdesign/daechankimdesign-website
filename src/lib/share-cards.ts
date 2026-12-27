import type { StaticImageData } from "next/image";
import fallback from "@/content/share/default.jpg";
import localHistory from "@/content/share/accelerating-institutions-to-preserve-the-local-history.jpg";
import furniture from "@/content/share/translate-furniture-as-a-service-to-tackle-social-phenomenon.jpg";
import zeto from "@/content/share/zeto-proactive-ai-for-credit-card-decisions.jpg";
import sucholary from "@/content/share/academic-jargon-translator-helps-to-synthesize-complex-concepts-for-my-girlfriend.jpg";
import tripCalendar from "@/content/share/group-trip-calendar.jpg";
import parkMaps from "@/content/share/interactive-maps-for-local-residents-to-learn-and-discover-the-parks.jpg";
import vendorpass from "@/content/share/vendorpass.jpg";

// The picture a link preview shows, 1200x630, made by scripts/make-share-cards.mjs.
// Imported so the build bundles them: the deploy serves no public/ paths.
const CARDS: Record<string, StaticImageData> = {
  "accelerating-institutions-to-preserve-the-local-history": localHistory,
  "translate-furniture-as-a-service-to-tackle-social-phenomenon": furniture,
  "zeto-proactive-ai-for-credit-card-decisions": zeto,
  "academic-jargon-translator-helps-to-synthesize-complex-concepts-for-my-girlfriend": sucholary,
  "group-trip-calendar": tripCalendar,
  "interactive-maps-for-local-residents-to-learn-and-discover-the-parks": parkMaps,
  vendorpass,
};

/** A project's share picture, or the site's default when it has none. */
export function shareImage(slug?: string) {
  const card = (slug && CARDS[slug]) || fallback;
  return { url: card.src, width: card.width, height: card.height };
}
