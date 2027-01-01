// Sizes the card's modules share, in world units.
export const CARD = [1.6, 2.25] as const;
export const THICKNESS = 0.018;
export const BEVEL = 0.007;
export const JOINTS = 4;
export const STRAP_WIDTH = 0.36 * 0.65;
export const RING_RADIUS = 0.095;
export const EYELET_RADIUS = 0.036;
export const CLAMP_BODY = 0.15;
// The wall sits this far behind the card's rest plane (world units). Sets both
// the shadow offset and where a flicked card stops.
export const WALL_Z = -0.22;

export type Layout = {
  width: number;
  height: number;
  radius: number;
  slot: { width: number; height: number; y: number };
  ringY: number;
  hangY: number;
};

export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
