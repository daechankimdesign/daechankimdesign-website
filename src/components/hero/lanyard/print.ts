import { CARD } from "./sizes";

const FACE_W = 1024;
const FACE_H = Math.round((FACE_W * CARD[1]) / CARD[0]);

export type CardLabels = { name: string; role: string; cta: string; strap: string };

const setSpacing = (ctx: CanvasRenderingContext2D, px: number) => {
  if ("letterSpacing" in ctx) ctx.letterSpacing = `${px}px`;
};

// Front: photo, then the hierarchy name (largest, bold, ink) > role (regular,
// muted) > invitation (the smallest line, set apart at the foot, carried by
// weight and colour rather than size). The top band stays empty for the slot.
export const paintFront = (canvas: HTMLCanvasElement, photo: HTMLImageElement | null, labels: CardLabels, family: string) => {
  canvas.width = FACE_W;
  canvas.height = FACE_H;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const m = 76;
  const py = 188;
  const pw = FACE_W - m * 2;
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, FACE_W, FACE_H);
  ctx.save();
  const clip = new Path2D();
  clip.roundRect(m, py, pw, pw, 18);
  ctx.clip(clip);
  ctx.fillStyle = "#e3e3e3";
  ctx.fillRect(m, py, pw, pw);
  if (photo) {
    ctx.imageSmoothingQuality = "high";
    const s = Math.max(pw / photo.width, pw / photo.height);
    ctx.drawImage(photo, m + (pw - photo.width * s) / 2, py + (pw - photo.height * s) / 2, photo.width * s, photo.height * s);
  }
  ctx.restore();
  ctx.fillStyle = "#1e1e1e";
  ctx.font = `700 88px ${family}`;
  setSpacing(ctx, -2.6);
  ctx.fillText(labels.name, m - 3, py + pw + 118);
  ctx.fillStyle = "#6f6f6f";
  ctx.font = `400 46px ${family}`;
  setSpacing(ctx, -1.2);
  ctx.fillText(labels.role, m, py + pw + 184);
  ctx.fillStyle = "#1e1e1e";
  ctx.font = `500 40px ${family}`;
  setSpacing(ctx, -0.6);
  ctx.fillText(labels.cta, m, FACE_H - 62);
};

export const paintBack = (canvas: HTMLCanvasElement, labels: CardLabels, family: string) => {
  canvas.width = FACE_W;
  canvas.height = FACE_H;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.fillStyle = "#f3f4f6";
  ctx.fillRect(0, 0, FACE_W, FACE_H);
  ctx.textAlign = "center";
  ctx.fillStyle = "#1e1e1e";
  ctx.font = `700 64px ${family}`;
  setSpacing(ctx, -1.8);
  ctx.fillText(labels.name, FACE_W / 2, FACE_H / 2);
  ctx.fillStyle = "#6f6f6f";
  ctx.font = `400 38px ${family}`;
  setSpacing(ctx, -0.8);
  ctx.fillText(labels.role, FACE_W / 2, FACE_H / 2 + 64);
};

// Printed strap: one seamless tile of text, drawn landscape, then turned to run
// along the band. Returns the tile's length-to-width ratio.
export const paintStrap = (canvas: HTMLCanvasElement, text: string, family: string) => {
  const across = 192;
  const font = `700 62px ${family}`;
  const probe = document.createElement("canvas").getContext("2d");
  if (!probe) return 2;
  probe.font = font;
  setSpacing(probe, 6);
  const along = Math.max(64, Math.ceil(probe.measureText(text).width));
  const art = document.createElement("canvas");
  art.width = along;
  art.height = across;
  const a = art.getContext("2d");
  if (!a) return 2;
  a.fillStyle = "#1a1a1c";
  a.fillRect(0, 0, along, across);
  a.fillStyle = "rgba(255,255,255,0.16)";
  for (let x = 0; x < along; x += 18) {
    a.fillRect(x, 16, 10, 2);
    a.fillRect(x, across - 18, 10, 2);
  }
  a.font = font;
  setSpacing(a, 6);
  a.textBaseline = "middle";
  a.fillStyle = "rgba(255,255,255,0.86)";
  a.fillText(text, 0, across / 2 + 3);
  canvas.width = across;
  canvas.height = along;
  const ctx = canvas.getContext("2d");
  if (!ctx) return 2;
  ctx.save();
  ctx.translate(across, 0);
  ctx.rotate(Math.PI / 2);
  ctx.drawImage(art, 0, 0, along, across);
  ctx.restore();
  return along / across;
};

export const loadImage = (src: string) =>
  new Promise<HTMLImageElement | null>((resolve) => {
    const img = new Image();
    img.decoding = "async";
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
