import "server-only";
import { createHash, createHmac, timingSafeEqual } from "node:crypto";

/**
 * The password of the protected projects (`protected: true` in a play page's
 * frontmatter). One password opens them all. It exists only as the server secret
 * PROJECT_PASSWORD, and without that secret nothing opens.
 *
 * The page itself (play/[slug]) is public and cached, and holds only the article's
 * opening (getOpening in mdx.ts). The blur over it hides nothing from a curious reader.
 * /api/unlock checks the password and sets a signed cookie, and play/[slug]/open
 * reads the cookie and sends the article, which is never cached.
 */
export const ACCESS_COOKIE = "project_access";
const ACCESS_MS = 12 * 60 * 60 * 1000;

const secret = () => process.env.PROJECT_PASSWORD || null;

// Hashed first, so the comparison takes the same time for any length.
const digest = (text: string) => createHash("sha256").update(text).digest();
const same = (a: string, b: string) => timingSafeEqual(digest(a), digest(b));

// Wrong passwords of the last hour. Kept in this server's memory, so each of the
// (at most two) servers counts its own and a restart clears it. The address comes
// from a header a script can fake, which the limit over all addresses covers.
const HOUR_MS = 60 * 60 * 1000;
const MAX_PER_ADDRESS = 10;
const MAX_IN_TOTAL = 100;
let failures: { address: string; at: number }[] = [];

export type PasswordResult = "ok" | "wrong" | "limited" | "unavailable";

export function checkPassword(password: string, address: string): PasswordResult {
  const expected = secret();
  if (!expected) return "unavailable";
  const now = Date.now();
  failures = failures.filter((f) => now - f.at < HOUR_MS);
  const own = failures.filter((f) => f.address === address).length;
  if (own >= MAX_PER_ADDRESS || failures.length >= MAX_IN_TOTAL) return "limited";
  if (same(password, expected)) return "ok";
  failures.push({ address, at: now });
  return "wrong";
}

const sign = (expires: string, key: string) =>
  createHmac("sha256", key).update(`${ACCESS_COOKIE}:${expires}`).digest("hex");

/** The cookie's value after a correct password. A new password ends old access. */
export function createAccess(): string {
  const key = secret();
  if (!key) throw new Error("PROJECT_PASSWORD is not set");
  const expires = String(Date.now() + ACCESS_MS);
  return `${expires}.${sign(expires, key)}`;
}

export function hasAccess(cookie: string | undefined): boolean {
  const key = secret();
  const [expires, signature] = cookie?.split(".") ?? [];
  if (!key || !expires || !signature) return false;
  return same(signature, sign(expires, key)) && Number(expires) > Date.now();
}
