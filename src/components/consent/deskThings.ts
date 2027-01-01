// The things that fly with the big confetti. The pencil and the ruler follow the ones
// drawn for the first cutting mat footer. Every color is one of four paper tokens,
// and light and shade are the sheet and the ink laid over it, half see-through.
export type Inks = Record<"yellow" | "blue" | "sheet" | "ink", string>;
export type Thing = { image: HTMLImageElement; w: number; h: number };

type Drawing = [width: number, height: number, body: string];

/** Light along the top of a round thing, shade along its foot. */
const round = (c: Inks, id: string) =>
  `<linearGradient id="${id}" x2="0" y2="1"><stop stop-color="${c.sheet}" stop-opacity=".55"/><stop offset=".35" stop-color="${c.sheet}" stop-opacity="0"/><stop offset=".55" stop-color="${c.ink}" stop-opacity="0"/><stop offset="1" stop-color="${c.ink}" stop-opacity=".4"/></linearGradient>`;

const pencil = (c: Inks): Drawing => {
  const tip = "M185 0L276 13.4Q280 17 276 20.8L185 34Z";
  return [300, 34, `<defs>${round(c, "r")}</defs>
    <path d="${tip}" fill="${c.sheet}"/><path d="${tip}" fill="${c.yellow}" fill-opacity=".35"/><path d="${tip}" fill="url(#r)"/>
    <path d="M270 12.5Q266 17 270 21.7L298.5 17.9Q300 17 298.5 16.2Z" fill="${c.ink}"/>
    <path d="M40 0H202Q180 5 202 10Q180 17.5 202 25Q180 29.5 202 34H40Z" fill="${c.yellow}"/>
    <path d="M40 0H202Q180 5 202 10H40Z" fill="${c.sheet}" fill-opacity=".45"/>
    <path d="M40 25H202Q180 29.5 202 34H40Z" fill="${c.ink}" fill-opacity=".22"/>
    <text x="62" y="21" font-family="sans-serif" font-size="10" font-weight="700" letter-spacing="1.6" fill="${c.ink}" fill-opacity=".72">HB</text>
    <rect x="34" width="7" height="34" fill="${c.sheet}"/><path d="M9 0H34V34H9Q0 34 0 25V9Q0 0 9 0Z" fill="${c.ink}"/><path d="M6 6H34" stroke="${c.sheet}" stroke-opacity=".3" stroke-width="3"/>`];
};

const ruler = (c: Inks): Drawing => {
  const inch = 70, left = 14, w = left + inch * 3 + 34, h = 70;
  let ticks = "", numbers = "";
  for (let i = 0; i <= 48; i++) {
    const length = i % 16 === 0 ? 21 : i % 8 === 0 ? 15 : i % 4 === 0 ? 11 : i % 2 === 0 ? 8 : 5;
    ticks += `M${(left + (i * inch) / 16).toFixed(2)} 0v${length}`;
  }
  for (let i = 0; i <= 76; i++) {
    ticks += `M${(left + (i * inch) / 25.4).toFixed(2)} ${h}v-${i % 10 === 0 ? 14 : i % 5 === 0 ? 10 : 6}`;
  }
  for (let i = 1; i <= 3; i++) {
    numbers += `<text x="${left + i * inch - 5}" y="34" font-size="17" font-weight="600" text-anchor="end">${i}</text>`;
  }
  const shade = [[0, 0.34], [0.16, 0.18], [0.34, 0.32], [0.55, 0.14], [0.78, 0.3], [1, 0.22]]
    .map(([at, o]) => `<stop offset="${at}" stop-color="${c.ink}" stop-opacity="${o}"/>`)
    .join("");
  return [w, h, `<defs><linearGradient id="s">${shade}</linearGradient><mask id="h"><rect width="${w}" height="${h}" rx="2.5" fill="white"/><circle cx="${w - 16}" cy="35" r="8" fill="black"/></mask></defs>
    <g mask="url(#h)"><rect width="${w}" height="${h}" fill="${c.sheet}"/><rect width="${w}" height="${h}" fill="url(#s)"/><path d="${ticks}" stroke="${c.ink}"/><g fill="${c.ink}" font-family="sans-serif">${numbers}</g></g>`];
};

const pen = (c: Inks): Drawing => {
  const barrel = "M18 6H200V34H18Q14 34 14 30V10Q14 6 18 6Z";
  const metal = `<rect y="13" width="20" height="14" rx="4"/><rect x="196" y="5" width="8" height="30"/><path d="M276 15L296 18.4Q299 20 296 21.6L276 25Z"/><path d="M26 1H104Q109 1 109 5V9H98V7H26Z"/>`;
  return [300, 40, `<defs>${round(c, "r")}</defs>
    <path d="${barrel}" fill="${c.blue}"/><path d="${barrel}" fill="url(#r)"/>
    <path d="M204 6H246L276 15V25L246 34H204Z" fill="${c.ink}"/>
    <g fill="${c.sheet}">${metal}</g><g fill="${c.ink}" fill-opacity=".25">${metal}</g>`];
};

const cursor = (c: Inks, fill: "ink" | "blue"): Drawing => [24, 32,
  `<path d="M3 2.5V25.2L8.6 20L12.3 28.6L16.6 26.8L12.9 18.4H20.5Z" fill="${c[fill]}" stroke="${c.sheet}" stroke-width="2" stroke-linejoin="round"/>`];

const key = (c: Inks, label: string, w = 64): Drawing => [w, 64,
  `<rect width="${w}" height="64" rx="11" fill="${c.sheet}"/><rect width="${w}" height="64" rx="11" fill="${c.ink}" fill-opacity=".3"/><rect x="7" y="4" width="${w - 14}" height="48" rx="8" fill="${c.sheet}"/>${
    label === "cmd"
      ? `<path transform="translate(17 13) scale(1.25)" d="M9 6a3 3 0 1 0-3 3h12a3 3 0 1 0-3-3v12a3 3 0 1 0 3-3H6a3 3 0 1 0 3 3V6z" fill="none" stroke="${c.ink}" stroke-width="1.9"/>`
      : `<text x="${w / 2}" y="${label.length > 1 ? 34 : 37}" text-anchor="middle" font-family="system-ui,sans-serif" font-size="${label.length > 1 ? 18 : 25}" font-weight="600" fill="${c.ink}">${label}</text>`
  }`];

/** Each thing with its width on screen, in the colors of the current theme. */
export function deskThings(c: Inks): Thing[] {
  const all: [Drawing, number][] = [
    [pencil(c), 96], [key(c, "cmd"), 34], [cursor(c, "ink"), 22], [ruler(c), 92],
    [pen(c), 92], [key(c, "Z"), 34], [cursor(c, "blue"), 22], [key(c, "esc", 78), 42],
  ];
  return all.map(([[w, h, body], size]) => {
    const image = new Image();
    const k = (3 * size) / w; // drawn large enough for a sharp screen
    image.src = `data:image/svg+xml,${encodeURIComponent(
      `<svg xmlns="http://www.w3.org/2000/svg" width="${w * k}" height="${h * k}" viewBox="0 0 ${w} ${h}">${body}</svg>`,
    )}`;
    return { image, w: size, h: (size * h) / w };
  });
}
