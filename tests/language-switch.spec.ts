import { expect, test, type Page } from "@playwright/test";

// A language switch rebuilds the page under [locale]. These check that the reader
// only sees the words change: nothing plays its entrance again, the ID card keeps
// hanging, and the place on the page is kept.

declare global {
  interface Window {
    /** How many WebGL scenes the page has started. */
    scenes: number;
    watched: Record<string, number> | null;
    fades: { old: boolean; box: DOMRect; from: number; to: number }[];
  }
  interface HTMLCanvasElement {
    first?: boolean;
  }
}

const NAMES = { en: "English", ko: "한국어", es: "Español" } as const;
type Lang = keyof typeof NAMES;

const ZETO = "/project/case-study/zeto-proactive-ai-for-credit-card-decisions";
const at = (lang: Lang, path: string) => (lang === "en" ? path : `/${lang}${path === "/" ? "" : path}`);

const control = (page: Page, lang: Lang) => page.getByRole("button", { name: NAMES[lang], exact: true });

async function pick(page: Page, from: Lang, to: Lang) {
  // As the page loads, the control slides in and can leave the pointer behind, which
  // closes the list. Then the pointer comes back.
  await expect(async () => {
    if ((await control(page, to).getAttribute("aria-current")) === "true") return; // the last click did it
    // The list opens when the pointer arrives, so it has to come from elsewhere.
    await page.mouse.move(300, 500);
    await control(page, from).hover({ timeout: 2000 });
    // The translation message, if it is out, covers the other languages.
    if ((await control(page, from).getAttribute("aria-expanded")) === "true") await control(page, from).click({ timeout: 2000 });
    await control(page, to).click({ timeout: 2000 });
  }).toPass({ timeout: 20_000 });
}

/** Waits for the page in the new language. The server builds some on the first visit. */
const arrive = (page: Page, lang: Lang) =>
  expect(page.locator("html")).toHaveAttribute("lang", lang, { timeout: 30_000 });

/** Records, on every frame, how see-through each part of the page on screen is. */
async function watch(page: Page, parts: string[]) {
  await page.evaluate((selectors) => {
    const seen: Record<string, number> = {};
    const startLang = document.documentElement.lang;
    let frames = 0;
    const opacity = (el: Element) => {
      let o = 1;
      for (let n: Element | null = el; n; n = n.parentElement) o *= Number(getComputedStyle(n).opacity);
      return o;
    };
    const look = () => {
      if (document.documentElement.lang !== startLang) frames++;
      for (const s of selectors) {
        const all = [...document.querySelectorAll(s)].filter((el) => {
          const b = el.getBoundingClientRect();
          return b.bottom > 0 && b.top < innerHeight && b.width > 0;
        });
        const low = all.length ? Math.min(...all.map(opacity)) : 0;
        seen[s] = Math.min(seen[s] ?? 1, low);
      }
      if (frames < 40) requestAnimationFrame(look);
      else window.watched = seen;
    };
    window.watched = null;
    requestAnimationFrame(look);
  }, parts);
  return async () => {
    await page.waitForFunction(() => window.watched);
    return page.evaluate(() => window.watched!);
  };
}

const wallIsUp = (page: Page) => expect(page.locator(".hw-item[data-pinned]")).toHaveCount(5, { timeout: 20_000 });

const wall = (page: Page) =>
  page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>(".hw-item")].map((el) => [el.dataset.slot, el.style.getPropertyValue("--r")].join(" ")),
  );

test.use({ actionTimeout: 10_000 });

test.beforeEach(async ({ page }) => {
  test.setTimeout(90_000);
  // The pictures come from Storage, and none of this is about them.
  await page.route(/\/api\/(media|hero-media)\//, (route) => route.abort());
  await page.addInitScript(() => {
    window.scenes = 0;
    const made = new WeakSet();
    HTMLCanvasElement.prototype.getContext = new Proxy(HTMLCanvasElement.prototype.getContext, {
      apply(get, canvas: HTMLCanvasElement, args: [string]) {
        if (args[0].startsWith("webgl") && canvas.isConnected && !made.has(canvas)) {
          made.add(canvas);
          window.scenes++;
        }
        const context = Reflect.apply(get, canvas, args);
        // GitHub's runners have no graphics card, and drawing the card there leaves the
        // page 3 frames a second. The scene runs as always, but its pixels are not drawn.
        if (args[0].startsWith("webgl") && context)
          for (const draw of ["drawArrays", "drawElements", "drawArraysInstanced", "drawElementsInstanced"])
            if (draw in context) Object.assign(context, { [draw]: () => {} });
        return context;
      },
    });
  });
});

test("home keeps its words, wall and ID card on screen", async ({ page }) => {
  await page.goto("/");
  await wallIsUp(page);
  await expect.poll(() => page.evaluate(() => window.scenes)).toBe(1);
  await page.locator(".hw-card-canvas").evaluate((el) => ((el as HTMLCanvasElement).first = true));
  const before = await wall(page);

  const pairs: [Lang, Lang][] = [["en", "ko"], ["ko", "es"], ["es", "en"]];
  for (const [from, to] of pairs) {
    const done = await watch(page, [".hw-item", ".hw-card-canvas"]);
    await pick(page, from, to);
    await arrive(page, to);
    for (const [part, low] of Object.entries(await done())) expect(low, `${part}, ${from} to ${to}`).toBeGreaterThan(0.99);
    expect(await wall(page)).toEqual(before);
    // The highlights are there, not being drawn again.
    const marks = page.locator("h1 svg path");
    expect(await marks.count()).toBeGreaterThan(0);
    expect(await marks.evaluateAll((all) => all.map((el) => getComputedStyle(el).animationName))).not.toContainEqual(
      expect.stringContaining("rough"),
    );
    expect(await page.locator(".hw-card-canvas").evaluate((el) => (el as HTMLCanvasElement).first)).toBe(true);
  }
  expect(await page.evaluate(() => window.scenes)).toBe(1);
});

test("a case study stays readable mid-page, and keeps its place", async ({ page }) => {
  await page.goto(`${ZETO}?utm_source=test`);
  await page.mouse.wheel(0, 1600);
  await page.waitForTimeout(3200);
  const y = await page.evaluate(() => scrollY);
  const done = await watch(page, ["article > p, article > div > p, article h2"]);
  await pick(page, "en", "ko");
  await arrive(page, "ko");
  for (const low of Object.values(await done())) expect(low).toBeGreaterThan(0.99);
  expect(new URL(page.url()).pathname + new URL(page.url()).search).toBe(`/ko${ZETO}?utm_source=test`);
  expect(Math.abs((await page.evaluate(() => scrollY)) - y)).toBeLessThan(4);
});

test("the words change from the top down, and old and new never overlap", async ({ page }) => {
  await page.goto("/");
  await wallIsUp(page);
  await page.evaluate(() => {
    window.fades = [];
    const animate = Element.prototype.animate;
    Element.prototype.animate = function (frames, options) {
      if (document.documentElement.lang === "ko" && this.closest("h1, h1 ~ *, [data-old-words]"))
        window.fades.push({
          old: this.closest("[data-old-words]") !== null,
          box: this.getBoundingClientRect().toJSON(),
          from: Number((options as KeyframeAnimationOptions).delay ?? 0),
          to: Number((options as KeyframeAnimationOptions).delay ?? 0) + Number((options as KeyframeAnimationOptions).duration),
        });
      return animate.call(this, frames, options);
    };
  });
  await pick(page, "en", "ko");
  await arrive(page, "ko");
  const fades = await page.evaluate(() => window.fades);
  for (const old of [true, false]) {
    const delays = fades.filter((f) => f.old === old).sort((a, b) => a.box.top - b.box.top).map((f) => f.from);
    expect(delays.length).toBeGreaterThan(3);
    expect(delays).toEqual([...delays].sort((a, b) => a - b));
    expect(delays.at(-1)).toBeGreaterThan(delays[0]);
  }
  const pairs = fades.filter((f) => f.old).flatMap((o) =>
    fades
      .filter(({ old, box: b }) => !old && o.box.left < b.right && b.left < o.box.right && o.box.top < b.bottom && b.top < o.box.bottom)
      .map((n) => n.from - o.to),
  );
  expect(pairs.length).toBeGreaterThan(3);
  expect(Math.min(...pairs)).toBeGreaterThanOrEqual(0);
  await expect(page.locator("[data-old-words]")).toHaveCount(0);
  await expect(page.locator("h1 > span").first()).toHaveCSS("opacity", "1");
});

test("reduced motion swaps the words at once", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await wallIsUp(page);
  const done = await watch(page, ["h1 > span", ".hw-item"]);
  await pick(page, "en", "ko");
  await arrive(page, "ko");
  for (const [part, low] of Object.entries(await done())) expect(low, part).toBeGreaterThan(0.99);
});

test("the end of the page stays in view", async ({ page }) => {
  await page.goto("/about");
  await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
  await expect(page.locator(".pp-strip[data-digital]")).toHaveCount(4, { timeout: 15_000 });
  const gap = () =>
    page.evaluate(() => Math.round(innerHeight - document.getElementById("content")!.getBoundingClientRect().bottom));
  const before = await gap();
  await pick(page, "en", "ko");
  await arrive(page, "ko");
  await page.waitForTimeout(600);
  expect(Math.abs((await gap()) - before)).toBeLessThan(4);
});

test("papers moved on the mat stay where they were put", async ({ page }) => {
  await page.goto("/about");
  await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
  await expect(page.locator(".pp-strip[data-digital]")).toHaveCount(4, { timeout: 15_000 });
  const letter = page.locator(".pp-letter");
  const box = (await letter.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 - 60, box.y + box.height / 2 + 30, { steps: 6 });
  await page.mouse.up();
  const place = () => letter.evaluate((el) => [el.style.getPropertyValue("--x"), el.style.getPropertyValue("--y")]);
  const before = await place();
  expect(before[0]).not.toBe("");
  const done = await watch(page, [".pp-strip", ".pp-strip .pp-sel"]);
  await pick(page, "en", "es");
  await arrive(page, "es");
  // Laid out and digital from the first frame, not arriving again.
  await expect(page.locator(".pp-strip[data-digital]")).toHaveCount(4, { timeout: 200 });
  for (const [part, low] of Object.entries(await done())) expect(low, part).toBeGreaterThan(0.99);
  expect(await place()).toEqual(before);
});

for (const [path, tail] of [["/project", "?f=projects"], ["/about", "#content"], ["/", "#work"]]) {
  test(`every pair of languages keeps ${path}${tail}`, async ({ page }) => {
    const langs = Object.keys(NAMES) as Lang[];
    for (const from of langs)
      for (const to of langs.filter((l) => l !== from)) {
        await page.context().clearCookies();
        await page.goto(at(from, path) + tail);
        await pick(page, from, to);
        await arrive(page, to);
        await expect
          .poll(() => page.evaluate(() => location.pathname.replace(/(.)\/$/, "$1") + location.search + location.hash))
          .toBe(at(to, path) + tail);
        if (path === "/project") await expect(page.locator(".pp-types button[aria-pressed=true]")).toHaveCount(1);
      }
  });
}

test("the keyboard stays on the language control", async ({ page }) => {
  await page.goto("/about");
  await control(page, "en").focus();
  await page.keyboard.press("Tab");
  await expect(control(page, "ko")).toBeFocused();
  await page.keyboard.press("Enter");
  await arrive(page, "ko");
  await expect(control(page, "ko")).toBeFocused();
});

test("a slow switch answers at once, and can be left for another page", async ({ page }) => {
  await page.goto("/about");
  await page.route(/\/ko\/about/, async (route) => {
    await new Promise((done) => setTimeout(done, 3000));
    await route.continue().catch(() => {});
  });
  await pick(page, "en", "ko");
  await expect(control(page, "ko")).toHaveAttribute("aria-current", "true", { timeout: 500 });
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await page.getByRole("navigation").getByRole("link", { name: "Work", exact: true }).first().click();
  await expect(page).toHaveURL(/:\d+\/$/);
  await expect(control(page, "en")).toHaveAttribute("aria-current", "true");
  // A page of its own, so it plays its entrance.
  expect(await page.locator(".hw-item[data-pinned]").count()).toBeLessThan(5);
  await wallIsUp(page);
});

test("other links still play the entrance", async ({ page }) => {
  await page.goto("/about");
  await pick(page, "en", "ko");
  await arrive(page, "ko");
  await page.getByRole("navigation").getByRole("link", { name: "작업" }).first().click();
  await expect(page).toHaveURL(/\/ko$/);
  // The wall is being taped up, so not everything is there yet.
  expect(await page.locator(".hw-item[data-pinned]").count()).toBeLessThan(5);
  await wallIsUp(page);
});
