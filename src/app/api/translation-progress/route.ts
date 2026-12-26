import type { NextRequest } from "next/server";
import { adminDb } from "@/lib/firebase/admin";
import { isTranslatable } from "@/lib/translatable";
import {
  LOCK_TTL_MS,
  TRANSLATIONS,
  translationDocId,
  type TranslationDoc,
} from "@/lib/translations";
import type { TranslationProgress } from "@/lib/translationProgress";

/**
 * How far a running translation is, for the language island. A route and not a
 * server action, because the browser runs actions one at a time and the
 * translation itself is one. It reports counts only, so it needs no sign-in.
 */

// Everyone watching a page shares one read a second, which bounds the reads.
const SHARE_MS = 1000;
const recent = new Map<
  string,
  { at: number; read: Promise<TranslationProgress | null> }
>();

async function readProgress(id: string): Promise<TranslationProgress | null> {
  try {
    const snap = await adminDb().collection(TRANSLATIONS).doc(id).get();
    const lock = (snap.data() as TranslationDoc | undefined)?.lock;
    return lock && Date.now() - lock.at < LOCK_TTL_MS
      ? (lock.progress ?? null)
      : null;
  } catch {
    return null; // The translation goes on without its progress shown.
  }
}

export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const slug = params.get("slug");
  const locale = params.get("locale");
  if (!(await isTranslatable(params.get("type"), slug, locale))) {
    return new Response(null, { status: 404 });
  }

  const id = translationDocId(slug!, locale!);
  let entry = recent.get(id);
  if (!entry || Date.now() - entry.at > SHARE_MS) {
    entry = { at: Date.now(), read: readProgress(id) };
    recent.set(id, entry);
  }
  return Response.json(
    { progress: await entry.read },
    { headers: { "Cache-Control": "no-store" } },
  );
}
