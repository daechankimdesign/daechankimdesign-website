/** Where the grid goes: a cell `u`, `n` cells across from the
 *  margin `m`, rows from `y0` down to `bottom`, and the iPad's screen with its bezel. */
type Grid = {
  small: boolean; u: number; n: number; m: number; y0: number; rows: number; bottom: number;
  sx: number; sy: number; sw: number; sh: number; bz: number;
};

/** Draws the mat's lines and numbers. */
export function printGrid(print: SVGSVGElement, { small, u, n, m, y0, rows, bottom, sx, sy, sw, sh, bz }: Grid) {
  // The mat runs on under the page: its lines leave through the top, with no
  // edge and no numbers there.
  const f = (x: number) => x.toFixed(1);
  let minor = "", major = "", nums = "";
  for (let i = 0.5; i < n; i += 0.5) {
    const l = `M${f(m + i * u + 0.5)} 0V${f(bottom)}`;
    if (i % 1) minor += l;
    else major += l;
  }
  for (let j = -Math.floor((y0 / u) * 2) / 2; j < rows; j += 0.5) {
    const l = `M${f(m)} ${f(y0 + j * u + 0.5)}H${f(m + n * u)}`;
    if (j % 1) minor += l;
    else major += l;
  }
  // Small numbers beside the main lines, counted from the lower left corner.
  const g = small ? 2 : 4, t = small ? 9 : 12;
  const under = (x: number, y: number) => x + t > sx - bz - 1 && x < sx + sw + bz + 1 && y > sy - bz - 1 && y - t < sy + sh + bz + 1;
  const num = (x: number, y: number, k: number, right = false) => {
    if (!under(right ? x - t : x, y)) nums += `<text x="${f(x)}" y="${f(y)}"${right ? ' text-anchor="end"' : ""}>${k}</text>`;
  };
  for (let i = 1; i < n; i++) num(m + i * u + g, bottom - g - 1, i);
  for (let j = 1; j < rows; j++) {
    num(m + g, bottom - j * u - g, j);
    num(m + n * u - g, bottom - j * u - g, j, true);
  }
  print.innerHTML = `<g fill="none" stroke="currentColor"><path d="${minor}" stroke-opacity=".14"/><path d="${major}" stroke-opacity=".38"/><path d="M${f(m + 0.5)} 0V${f(bottom + 0.5)}H${f(m + n * u + 0.5)}V0" stroke-opacity=".6"/></g>${nums}`;
}
