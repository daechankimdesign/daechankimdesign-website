import * as THREE from "three";
import type { Card } from "./card";
import type { Loop } from "./loop";
import { applyInverseInertia, type Sim } from "./simulation";

// Flick: an impulse into the wall at the click point, then a decaying roll shake.
const FLICK = 2.2;
const SHAKE = 4.2;
// Hover: one push away from the cursor when it arrives, then at most one gentle
// push per HOVER_REST ms while it stays, so the card never keeps popping.
const HOVER_PUSH = 2.4;
const HOVER_NUDGE = 0.9;
const HOVER_REST = 2200;
const HOVER_REARM = 900;

/** Finds where the pointer meets the card. */
function createPicker(canvas: HTMLCanvasElement, camera: THREE.Camera, { cardGroup, faces }: Card) {
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  const toPointer = (e: { clientX: number; clientY: number }) => {
    const rect = canvas.getBoundingClientRect();
    pointer.set(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1);
    raycaster.setFromCamera(pointer, camera);
  };
  const pickCard = () => {
    cardGroup.updateMatrixWorld();
    return raycaster.intersectObjects(faces, false)[0] ?? null;
  };
  return { raycaster, toPointer, pickCard };
}

// Flick: push into the wall at the click point (the card swings back off the
// contact and knocks the wall), then a short decaying roll: the shake.
const flick = (sim: Sim, { time, kicks }: Loop["run"], point: THREE.Vector3) => {
  const body = sim.body;
  const r = new THREE.Vector3().subVectors(point, body.position);
  const impulse = new THREE.Vector3(-r.x * 0.3, 0.35, -FLICK);
  body.velocity.addScaledVector(impulse, 1 / body.mass);
  body.angular.add(applyInverseInertia(body, new THREE.Vector3().crossVectors(r, impulse), new THREE.Vector3()));
  const side = r.x >= 0 ? -1 : 1;
  kicks.length = 0;
  [0.04, 0.12, 0.2, 0.28, 0.36].forEach((t, i) => {
    kicks.push({ at: time + t, w: SHAKE * side * (i % 2 ? -1 : 1) * Math.pow(0.66, i) });
  });
};

// Where the pointer took hold, kept in the card's own frame.
const grabAt = (sim: Sim, hit: THREE.Intersection): Sim["grab"] => ({
  local: hit.point.clone().sub(sim.body.position).applyQuaternion(sim.body.quaternion.clone().invert()),
  rotation: sim.body.quaternion.clone(),
  reach: hit.distance,
  from: hit.point.clone(),
  target: hit.point.clone(),
});

// Swings the card away from the cursor. False when the cursor is at its very centre.
const pushAway = (sim: Sim, point: THREE.Vector3, speed: number) => {
  const away = new THREE.Vector3().subVectors(sim.body.position, point);
  away.z = 0;
  if (away.lengthSq() <= 1e-6) return false;
  sim.body.velocity.addScaledVector(away.normalize(), speed);
  sim.body.velocity.z -= 0.3;
  return true;
};

type InputOptions = {
  hero: HTMLElement;
  canvas: HTMLCanvasElement;
  camera: THREE.Camera;
  card: Card;
  sim: Sim;
  loop: Loop;
  reduce: boolean;
  onActivate: () => void;
};

/** The HERO hit-tests the card: the canvas itself never takes events. Returns a
 *  function that stops listening. */
export function addInput({
  hero,
  canvas,
  camera,
  card,
  sim,
  loop: { run, start },
  reduce,
  onActivate,
}: InputOptions) {
  const picker = createPicker(canvas, camera, card);
  const timers = new Set<ReturnType<typeof setTimeout>>();
  let press: { x: number; y: number; time: number; point: THREE.Vector3 } | null = null;
  let hovering = false;
  let lastNudge = 0;
  let swallowClick = false;
  // data-card on the hero drives the grab cursor (hero-wall.css) and tells the
  // wall not to tilt a paper the card is covering.
  const setCursor = (mode: "" | "hover" | "grab") => {
    if (mode) hero.dataset.card = mode;
    else delete hero.dataset.card;
  };

  const onDown = (e: PointerEvent) => {
    swallowClick = false;
    if (e.button > 0 || run.held) return;
    picker.toPointer(e);
    const hit = picker.pickCard();
    if (!hit) return;
    e.preventDefault();
    e.stopPropagation();
    swallowClick = true;
    sim.grab = grabAt(sim, hit);
    press = { x: e.clientX, y: e.clientY, time: performance.now(), point: hit.point.clone() };
    hero.setPointerCapture?.(e.pointerId);
    setCursor("grab");
    start();
  };
  const onMove = (e: PointerEvent) => {
    picker.toPointer(e);
    if (sim.grab) {
      if (press && Math.hypot(e.clientX - press.x, e.clientY - press.y) > 6) press = null;
      picker.raycaster.ray.at(sim.grab.reach, sim.grab.target);
      start();
      return;
    }
    if (e.pointerType === "touch" || run.held) return;
    const hit = picker.pickCard();
    // Hovering pushes the card away from the cursor, so it swings: one push
    // when the cursor arrives, then a long rest between gentle nudges.
    if (hit && !reduce) {
      const now = performance.now();
      if ((!hovering && now - lastNudge > HOVER_REARM) || now - lastNudge > HOVER_REST) {
        lastNudge = now;
        if (pushAway(sim, hit.point, hovering ? HOVER_NUDGE : HOVER_PUSH)) start();
      }
    }
    const over = !!hit;
    if (over !== hovering) {
      hovering = over;
      setCursor(over ? "hover" : "");
    }
  };
  const onUp = (e: PointerEvent) => {
    if (!sim.grab) return;
    sim.grab = null;
    if (press && e.type === "pointerup" && performance.now() - press.time < 350) {
      flick(sim, run, press.point);
      // A click is also the way in: after the flick, go to About.
      const t = setTimeout(() => {
        timers.delete(t);
        onActivate();
      }, 650);
      timers.add(t);
    }
    press = null;
    if (hero.hasPointerCapture?.(e.pointerId)) hero.releasePointerCapture(e.pointerId);
    setCursor(hovering && e.pointerType !== "touch" ? "hover" : "");
    const t = setTimeout(() => {
      timers.delete(t);
      swallowClick = false;
    }, 0);
    timers.add(t);
    start();
  };
  const onClick = (e: MouseEvent) => {
    if (!swallowClick) return;
    swallowClick = false;
    e.preventDefault();
    e.stopPropagation();
  };
  const onTouchStart = (e: TouchEvent) => {
    if (e.touches.length !== 1 || run.held) return;
    picker.toPointer(e.touches[0]);
    if (picker.pickCard()) e.preventDefault();
  };
  const onLeave = () => {
    if (hovering && !sim.grab) {
      hovering = false;
      setCursor("");
    }
  };

  const off = new AbortController();
  const { signal } = off;
  hero.addEventListener("pointerdown", onDown, { capture: true, signal });
  hero.addEventListener("pointermove", onMove, { signal });
  for (const end of ["pointerup", "pointercancel", "lostpointercapture"] as const) hero.addEventListener(end, onUp, { signal });
  hero.addEventListener("pointerleave", onLeave, { signal });
  hero.addEventListener("click", onClick, { capture: true, signal });
  hero.addEventListener("touchstart", onTouchStart, { passive: false, signal });

  return () => {
    off.abort();
    timers.forEach(clearTimeout);
    setCursor("");
  };
}
