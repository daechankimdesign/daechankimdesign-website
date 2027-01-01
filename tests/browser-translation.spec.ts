import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { expect, test, type Page } from "@playwright/test";
import matter from "gray-matter";

/**
 * A browser that translates a page moves its text into <font> elements. React does
 * not know, and fails when it later removes text that is no longer where it left it.
 * With no error boundary, the whole page then goes down (issue 117).
 *
 * This acts as the translator on every case study in every language. It ignores
 * translate="no" on purpose: a page has to survive a translator that does too.
 *
 * Without credentials, as in the pull request checks, /ko and /es show the English
 * story with their own menus and labels.
 */
const CONTENT = path.join(process.cwd(), "src/content/en");
const PREFIXES = { en: "", ko: "/ko", es: "/es" };

/** The demos that play by themselves, and how many full turns each has to survive. */
const DEMOS = { ZetoChat: 2, PaymentSlider: 1, ZoomSequence: 1 };
type Demo = keyof typeof DEMOS;

const read = (dir: string) =>
  readdirSync(path.join(CONTENT, dir))
    .filter((file) => file.endsWith(".mdx"))
    .map((file) => {
      const { content, data } = matter(readFileSync(path.join(CONTENT, dir, file), "utf8"));
      return {
        slug: file.replace(/\.mdx$/, ""),
        demos: (Object.keys(DEMOS) as Demo[]).filter((name) => content.includes(`<${name}`)),
        isProtected: data.protected === true,
      };
    });

const pages = [
  ...read("projects").map((p) => ({ ...p, url: `/project/case-study/${p.slug}` })),
  // Protected pages are checked as everyone sees them, with the password block shut.
  ...read("sandbox")
    .filter((p) => p.isProtected)
    .map((p) => ({ ...p, url: `/project/play/${p.slug}` })),
];

const PIXEL = Buffer.from("R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7", "base64");

/** Only the site itself answers: no analytics, no paid translation, no media. */
async function isolate(page: Page, baseURL: string) {
  await page.route("**/*", (route) => {
    const request = route.request();
    const url = new URL(request.url());
    if (request.resourceType() === "image") {
      return route.fulfill({ contentType: "image/gif", body: PIXEL });
    }
    const allowed =
      url.origin === baseURL &&
      // Server actions, such as the translate button, are POST requests.
      request.method() === "GET" &&
      request.resourceType() !== "media" &&
      !url.pathname.startsWith("/ingest");
    return allowed ? route.continue() : route.abort();
  });
}

/** Moves all text into <font> elements, now and whenever more is added. */
function translate() {
  const skip = "font, script, style, noscript, textarea, svg";
  const wrap = (root: Node) => {
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    const found: Text[] = [];
    // A text node passed as the root is the walker's current node, not its next one.
    for (let n: Node | null = walker.currentNode; n; n = walker.nextNode()) {
      if (n instanceof Text && n.data.trim() && !n.parentElement?.closest(skip)) found.push(n);
    }
    for (const text of found) {
      const font = document.createElement("font");
      text.replaceWith(font);
      font.append(text);
    }
  };
  wrap(document.body);
  new MutationObserver((changes) => {
    for (const { type, target, addedNodes } of changes) {
      if (type === "characterData") wrap(target);
      else addedNodes.forEach((node) => node.isConnected && wrap(node));
    }
  }).observe(document.body, { childList: true, subtree: true, characterData: true });
}

/**
 * Finds the self-playing demos by their pause buttons, which every one must have, and
 * counts the full turns of each: all its steps shown, then back to the first.
 */
function watchDemos() {
  const opacity = (el: Element) => (el as HTMLElement).style.opacity;
  const turns: Record<string, number> = {};
  const unknown: string[] = [];
  for (const button of document.querySelectorAll("article [data-clip-button]")) {
    const demo = button.parentElement!;
    const stops = [...demo.querySelectorAll("button[aria-pressed]")];
    const live = demo.querySelector('[aria-live="polite"]');
    const labels = [...(live?.querySelectorAll(":scope > span") ?? [])];
    let name: string;
    let total: number;
    let step: () => number;
    if (stops.length) {
      name = "PaymentSlider";
      total = stops.length;
      step = () => stops.findIndex((el) => el.getAttribute("aria-pressed") === "true");
    } else if (labels.length) {
      name = "ZoomSequence";
      total = labels.length;
      step = () => labels.findIndex((el) => opacity(el) === "1");
    } else if (live) {
      // The conversation fills, then empties.
      name = "ZetoChat";
      total = 2;
      step = () => Math.min(live.childElementCount, 1);
    } else {
      // A video or moving image has no text to lose.
      if (!demo.querySelector("video, img")) unknown.push(demo.outerHTML.slice(0, 200));
      continue;
    }
    demo.dataset.demo = name;
    turns[name] = 0;
    let seen = new Set([step()]);
    new MutationObserver(() => {
      const now = step();
      if (now === 0 && seen.size === total) {
        turns[name]++;
        seen = new Set();
      }
      seen.add(now);
    }).observe(demo, { subtree: true, childList: true, attributes: true });
  }
  (window as unknown as { turns: typeof turns }).turns = turns;
  return { names: Object.keys(turns).sort(), unknown };
}

/** Opens a page, starts the translator, and returns the check that the page is still up. */
async function open(page: Page, baseURL: string, locale: string, { url, isProtected, demos }: (typeof pages)[number]) {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(`${error.name}: ${error.message}`));
  await isolate(page, baseURL);

  const response = await page.goto(PREFIXES[locale as keyof typeof PREFIXES] + url);
  expect(response?.status()).toBe(200);
  await expect(page.locator("html")).toHaveAttribute("lang", locale);

  // A translator starts once React has taken over the page, which it does from the top
  // down and marks on each element. Starting earlier breaks something else.
  await page.waitForFunction(() => {
    const parts = ["article", "footer"].map((name) => document.querySelector(name));
    return parts.every((el) => el && Object.keys(el).some((key) => key.startsWith("__reactFiber")));
  });
  const article = await page.locator("article").first().elementHandle();
  const found = await page.evaluate(watchDemos);
  expect(found.unknown, "self-playing demos this test does not know").toEqual([]);
  expect(found.names).toEqual([...demos].sort());

  await page.evaluate(translate);
  // It reached the story, which is only a short opening on a protected page.
  expect(await page.locator("article font").count()).toBeGreaterThan(isProtected ? 0 : 20);

  // The page is up while the article it opened with is still in it.
  const check = async () => {
    expect(errors, "page errors").toEqual([]);
    expect(await article!.evaluate((el) => el.isConnected), "the article is still there").toBe(true);
  };
  return { errors, check };
}

for (const entry of pages) {
  for (const locale of Object.keys(PREFIXES)) {
    const title = `${locale} ${entry.slug}${entry.isProtected ? " (locked)" : ""}`;

    test(title, async ({ page, baseURL }) => {
      const { check } = await open(page, baseURL!, locale, entry);
      // Down the page a part at a time, so everything that appears on view appears.
      const height = await page.evaluate(() => document.documentElement.scrollHeight);
      for (let y = 0; y < height; y += 500) {
        await page.evaluate((top) => window.scrollTo({ top, behavior: "instant" }), y);
        await page.waitForTimeout(200);
      }
      await check();
    });

    for (const demo of entry.demos) {
      test(`${title} ${demo}`, async ({ page, baseURL }) => {
        const { errors, check } = await open(page, baseURL!, locale, entry);
        const root = page.locator(`[data-demo="${demo}"]`);
        await root.evaluate((el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
        const turns = () =>
          page.evaluate((name) => (window as unknown as { turns: Record<string, number> }).turns[name], demo);
        // Stops at the first error instead of waiting for turns that never come.
        await expect
          .poll(async () => errors.length > 0 || (await turns()) >= DEMOS[demo], { timeout: 75_000 })
          .toBe(true);
        await check();
        // It did ignore the mark: the demo's own text was moved too.
        expect(await root.locator("font").count()).toBeGreaterThan(0);
      });
    }
  }
}
