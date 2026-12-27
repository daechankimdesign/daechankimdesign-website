import { ACCESS_COOKIE, checkPassword, createAccess } from "@/lib/protected";
import { cookies } from "next/headers";

const STATUS = { ok: 200, wrong: 401, limited: 429, unavailable: 503 } as const;
const answer = (status: number) =>
  new Response(null, { status, headers: { "Cache-Control": "private, no-store" } });

/** Checks a protected project's password. The article itself comes from play/[slug]/open. */
export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as { password?: unknown } | null;
  const password = body?.password;
  if (typeof password !== "string" || password.length > 200) return answer(400);

  const address = request.headers.get("x-forwarded-for")?.split(",")[0].trim() ?? "";
  const result = checkPassword(password, address);
  if (result === "ok") {
    // No expiry date: the browser drops it when it closes.
    (await cookies()).set(ACCESS_COOKIE, createAccess(), {
      httpOnly: true,
      secure: true,
      sameSite: "lax",
      path: "/",
    });
  }
  if (result === "unavailable") console.error("[unlock] PROJECT_PASSWORD is not set");
  return answer(STATUS[result]);
}
