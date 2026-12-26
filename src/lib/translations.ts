import { unstable_cache } from "next/cache";
import { adminDb } from "@/lib/firebase/admin";
import type { ContentType } from "@/lib/mdx";
import type { TranslationProgress } from "@/lib/translationProgress";
import corrections from "@/content/translation-corrections.json";

/**
 * Firestore document at `translations/{slug}_{locale}`: one entry per English
 * text. Pages read the English file and swap these in (translate-segments.ts),
 * so a layout change needs no new translation and an edited paragraph costs only
 * that paragraph.
 */
export type TranslationDoc = {
  slug: string;
  locale: string;
  type: ContentType;
  entries: { source: string; translation: string }[];
  /** Held while a request runs. Ignored once older than LOCK_TTL_MS. */
  lock: { id: string; at: number; progress?: TranslationProgress } | null;
  /** Failed attempts since `since`, to stop paying for a page that keeps failing. */
  failures: { count: number; since: number } | null;
  updatedAt: number;
};

/** `rateLimits/{uid}`: translations one visitor started in the current window. */
export type RateLimitDoc = {
  uid: string;
  count: number;
  /** A Date, because Firestore's TTL policy only expires timestamp fields. */
  expiresAt: Date;
};

export const DAY_MS = 24 * 60 * 60 * 1000;
/** Longer than a request can run, so a lock this old belongs to a dead one. */
export const LOCK_TTL_MS = 6 * 60 * 1000;
export const MAX_PAGE_FAILURES = 3;
export const MAX_VISITOR_REQUESTS = 25;

export const TRANSLATIONS = "translations";
export const RATE_LIMITS = "rateLimits";

export const translationDocId = (slug: string, locale: string) =>
  `${slug}_${locale}`;

/** Cache tag tying a page's read to its translation, so the action can bust it. */
export const translationTag = (slug: string, locale: string) =>
  `translations:${slug}:${locale}`;

export const entriesToMap = (entries: TranslationDoc["entries"] = []) =>
  new Map(entries.map((e) => [e.source, e.translation]));

/**
 * Stored entries with the owner's hand-written corrections on top. A correction
 * is keyed by its English text, so it applies on every page that has that text
 * and stops applying once the English is edited.
 */
export const withCorrections = (
  entries: TranslationDoc["entries"],
  locale: string,
) =>
  new Map([
    ...entriesToMap(entries),
    ...Object.entries(
      (corrections as Record<string, Record<string, string>>)[locale] ?? {},
    ),
  ]);

/**
 * Page-render read path: the stored entries, or null when there are none.
 * Wrapped in `unstable_cache` and tagged so `updateTag(translationTag(...))`
 * inside the translate action invalidates both this entry AND the full-route
 * cache of any page that read through it (incl. the English-fallback render).
 */
export function getCachedTranslation(
  slug: string,
  locale: string,
): Promise<TranslationDoc["entries"] | null> {
  return unstable_cache(
    async () => {
      try {
        const snap = await adminDb()
          .collection(TRANSLATIONS)
          .doc(translationDocId(slug, locale))
          .get();
        const entries = (snap.data() as TranslationDoc | undefined)?.entries;
        return entries?.length ? entries : null;
      } catch (err) {
        // No credentials / Firestore unreachable: degrade to the English
        // fallback rather than 500 the page, but log so outages are visible.
        console.error(`getCachedTranslation(${slug}, ${locale}) failed:`, err);
        return null;
      }
    },
    ["translation-entries", slug, locale],
    // `tags` gives same-instance read-your-own-writes via updateTag(); the
    // bounded `revalidate` is the cross-instance safety net (updateTag's manifest
    // is per-process and App Hosting runs up to maxInstances), so a `null` cached
    // before a sibling instance completed the translation self-heals within ~60s.
    { tags: [translationTag(slug, locale)], revalidate: 60 },
  )();
}
