// What the card follows on the page besides its layout: the theme and the scroll.

// The card trails the page on scroll by this share of the scroll distance.
const PARALLAX = 0.3;

/** Calls `onChange` with whether the page is dark, now and whenever the theme changes. */
export function watchTheme(onChange: (dark: boolean) => void) {
  const root = document.documentElement;
  const setDark = () => {
    const theme = root.dataset.theme;
    const dark = theme ? theme === "dark" : matchMedia("(prefers-color-scheme: dark)").matches;
    onChange(dark);
  };
  const themeObserver = new MutationObserver(setDark);
  themeObserver.observe(root, { attributes: true, attributeFilter: ["data-theme"] });
  setDark();
  return () => themeObserver.disconnect();
}

/** Scroll parallax: the card trails the page a little. */
export function trailScroll(canvas: HTMLCanvasElement) {
  let parRaf = 0;
  const parallax = () => {
    parRaf = 0;
    canvas.style.setProperty("--par", `${(Math.min(window.scrollY, window.innerHeight) * PARALLAX).toFixed(1)}px`);
  };
  const onScroll = () => {
    if (!parRaf) parRaf = requestAnimationFrame(parallax);
  };
  window.addEventListener("scroll", onScroll, { passive: true });
  parallax();
  return () => {
    cancelAnimationFrame(parRaf);
    window.removeEventListener("scroll", onScroll);
  };
}
