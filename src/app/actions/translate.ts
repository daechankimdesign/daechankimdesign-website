"use server";

import { randomUUID } from "node:crypto";
import { updateTag } from "next/cache";
import { evaluate } from "next-mdx-remote-client/rsc";
import { adminDb, adminAuth, adminAppCheck } from "@/lib/firebase/admin";
import { MDX_OPTIONS, readDiskSource, getSlugs, type ContentType } from "@/lib/mdx";
import { translateSegments } from "@/lib/gemini";
import { applyTranslations, extractSegments } from "@/lib/translate-segments";
import {
  DAY_MS,
  LOCK_TTL_MS,
  MAX_PAGE_FAILURES,
  MAX_VISITOR_REQUESTS,
  RATE_LIMITS,
  TRANSLATIONS,
  entriesToMap,
  translationDocId,
  translationTag,
  type TranslationDoc,
} from "@/lib/translations";
import { workMdxComponents } from "@/components/mdx";
import { routing, type Locale } from "@/i18n/routing";

export type TranslateResult = {
  status: "complete" | "pending" | "limited" | "error";
};

// `blog` has no content on disk yet.
const TRANSLATABLE_TYPES: ContentType[] = ["projects", "sandbox", "pages"];
// Defense-in-depth: slugs are filesystem/doc-id segments, never free text.
const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/**
 * Translates whatever a page is still missing in `locale` and stores it for
 * every later visitor. Repeat calls are cheap: they report `pending` while
 * another request holds the lock and `complete` when nothing is missing.
 */
export async function translatePage(input: {
  type: ContentType;
  slug: string;
  locale: string;
  appCheckToken: string;
  idToken: string;
}): Promise<TranslateResult> {
  const { type, slug, appCheckToken, idToken } = input;
  const locale = input.locale as Locale;

  // 1) Only real content in a supported language, which bounds the paid calls to
  //    the finite content × locale set.
  if (
    !routing.locales.includes(locale) ||
    locale === routing.defaultLocale ||
    !TRANSLATABLE_TYPES.includes(type) ||
    typeof slug !== "string" ||
    !SLUG_RE.test(slug) ||
    !(await getSlugs(type)).includes(slug)
  ) {
    return { status: "error" };
  }

  // 2) A real browser on this site (App Check) with an anonymous identity. Never
  //    trust a client-supplied uid.
  let uid: string;
  try {
    await adminAppCheck().verifyToken(appCheckToken);
    uid = (await adminAuth().verifyIdToken(idToken)).uid;
  } catch {
    return { status: "error" };
  }

  const source = await readDiskSource(type, slug);
  if (source === null) return { status: "error" };
  const segments = extractSegments(source);
  const missingFrom = (doc: TranslationDoc | undefined) => {
    const known = entriesToMap(doc?.entries);
    return segments.filter((s) => !known.has(s.text));
  };

  const db = adminDb();
  const tRef = db.collection(TRANSLATIONS).doc(translationDocId(slug, locale));
  const rRef = db.collection(RATE_LIMITS).doc(uid);
  const lock = { id: randomUUID(), at: Date.now() };

  // 3) Take the page lock and count the visitor's request in one transaction, so
  //    simultaneous clicks pay for a single translation.
  let outcome: TranslateResult["status"] | "acquired";
  try {
    outcome = await db.runTransaction(async (tx) => {
      const [tSnap, rSnap] = await Promise.all([tx.get(tRef), tx.get(rRef)]);
      const doc = tSnap.data() as TranslationDoc | undefined;
      if (missingFrom(doc).length === 0) return "complete";
      if (doc?.lock && lock.at - doc.lock.at < LOCK_TTL_MS) return "pending";
      if (
        doc?.failures &&
        doc.failures.count >= MAX_PAGE_FAILURES &&
        lock.at - doc.failures.since < DAY_MS
      ) {
        return "limited";
      }
      const windowEnd = rSnap.get("expiresAt")?.toMillis() ?? 0;
      const count = windowEnd > lock.at ? Number(rSnap.get("count")) : 0;
      if (count >= MAX_VISITOR_REQUESTS) return "limited";

      tx.set(tRef, { slug, locale, type, lock }, { merge: true });
      tx.set(rRef, {
        uid,
        count: count + 1,
        expiresAt: new Date(count > 0 ? windowEnd : lock.at + DAY_MS),
      });
      return "acquired";
    });
  } catch (err) {
    console.error(`translatePage(${slug}, ${locale}) could not start:`, err);
    return { status: "error" };
  }
  // The page may still be cached from before another server finished this.
  if (outcome === "complete") updateTag(translationTag(slug, locale));
  if (outcome !== "acquired") return { status: outcome };

  // 4) Translate only what is missing, prove the page renders, then store.
  try {
    const doc = (await tRef.get()).data() as TranslationDoc | undefined;
    const all = entriesToMap(doc?.entries);
    for (const [text, translation] of await translateSegments(
      missingFrom(doc),
      locale,
    )) {
      all.set(text, translation);
    }

    const { error } = await evaluate({
      source: applyTranslations(source, all).mdx,
      options: MDX_OPTIONS,
      components: workMdxComponents,
    });
    if (error) throw error;

    await db.runTransaction(async (tx) => {
      const current = (await tx.get(tRef)).data() as TranslationDoc | undefined;
      if (current?.lock?.id !== lock.id) throw new Error("Lost the page lock");
      tx.set(tRef, {
        slug,
        locale,
        type,
        // Only texts still in the English file; the rest is no longer used.
        entries: segments.map((s) => ({
          source: s.text,
          translation: all.get(s.text)!,
        })),
        lock: null,
        failures: null,
        updatedAt: Date.now(),
      } satisfies TranslationDoc);
    });
    updateTag(translationTag(slug, locale));
    return { status: "complete" };
  } catch (err) {
    console.error(`translatePage(${slug}, ${locale}) failed:`, err);
    // Release our own lock and count the failure. Earlier entries stay. If this
    // write fails too, the lock expires after LOCK_TTL_MS.
    await db
      .runTransaction(async (tx) => {
        const current = (await tx.get(tRef)).data() as TranslationDoc | undefined;
        if (current?.lock?.id !== lock.id) return;
        const now = Date.now();
        const recent =
          current.failures && now - current.failures.since < DAY_MS
            ? current.failures
            : { count: 0, since: now };
        tx.update(tRef, {
          lock: null,
          failures: { ...recent, count: recent.count + 1 },
        });
      })
      .catch(() => {});
    return { status: "error" };
  }
}
