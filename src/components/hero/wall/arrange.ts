import type { Slot } from "./parts";

const SLOTS: Slot[] = ["s1", "s2", "s3", "s4", "s5"];

/** What arrange() writes on a paper. */
const PLACE = ["--r", "--tr", "--jx", "--jy"];
export type Arrangement = { slot?: string; place: string[] }[];

/** How the papers hang now, to hang them the same way on a rebuilt wall. */
export const readArrangement = (items: HTMLElement[]): Arrangement =>
  items.map((el) => ({ slot: el.dataset.slot, place: PLACE.map((p) => el.style.getPropertyValue(p)) }));

export function arrangeAs(items: HTMLElement[], arrangement: Arrangement) {
  items.forEach((el, i) => {
    el.dataset.slot = arrangement[i].slot;
    PLACE.forEach((p, k) => el.style.setProperty(p, arrangement[i].place[k]));
  });
}

/**
 * A fresh shuffle of the five slots on every visit.
 * Tilts are dealt from spread-out bands (gentle to steep), so each
 * arrangement mixes near-straight and strongly angled items, and the side
 * papers fan OUTWARD: each turns about its top centre, so a left paper turns
 * clockwise and a right one anticlockwise, swinging its bottom (and caption)
 * away from the card and the centre paper rather than under them.
 */
export function arrange(items: HTMLElement[]) {
  const slots = [...SLOTS];
  for (let i = slots.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [slots[i], slots[j]] = [slots[j], slots[i]];
  }
  const bands = [3, 5.5, 8, 10.5, 13].sort(() => Math.random() - 0.5);
  const lean: Record<Slot, number> = { s1: 1, s3: 1, s2: -1, s4: -1, s5: Math.random() < 0.5 ? -1 : 1 };
  const jitter = (amount: number) => `${((Math.random() * 2 - 1) * amount).toFixed(2)}%`;
  items.forEach((el, i) => {
    el.dataset.slot = slots[i];
    el.style.setProperty("--r", (lean[slots[i]] * (bands[i] + (Math.random() * 1.6 - 0.8))).toFixed(1));
    el.style.setProperty("--tr", ((Math.random() * 2 - 1) * 11).toFixed(1));
    el.style.setProperty("--jx", jitter(1.5));
    el.style.setProperty("--jy", jitter(1.5));
  });
}
