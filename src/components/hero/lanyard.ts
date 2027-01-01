/**
 * The hero's 3D ID card on a lanyard (three.js). Loaded on demand by
 * HeroIdCard via dynamic import(), so three.js is its own chunk, fetched after
 * the hero has painted; the hero's text and wall never wait for it.
 *
 * Adapted from a lanyard component (rope-constrained rigid body, XPBD-style
 * solve, printed strap band, PMREM studio lighting). Changes from it:
 *  1. Click = a flick into the wall + a decaying shake, then onActivate (About).
 *     The original tap-to-flip and its turn target are gone.
 *  2. Entrance = a drop from above the page, released on the hero's beat.
 *  3. Framing from the WALL element: the card is --card-h × the wall's width
 *     tall and its top rests at --card-top × the wall's height, so it scales
 *     with the layout (hero-wall.css).
 *  4. A shadow-only wall plane behind the card that the card also collides
 *     with: a flick knocks it back against the wall, and its shadow lands on
 *     the taped photos.
 *  5. The face is drawn as an ID card (photo, name, role, invitation).
 *  6. Hovering swings it gently away from the cursor; scrolling, it trails the
 *     page a little (parallax).
 *  7. No breeze: it settles still and stops rendering.
 *
 * This file starts it all and cleans up. The rest is in ./lanyard/.
 */
import { createCard } from "./lanyard/card";
import { createFraming, type Place } from "./lanyard/framing";
import { addInput } from "./lanyard/input";
import { createLoop } from "./lanyard/loop";
import { trailScroll, watchTheme } from "./lanyard/page";
import { loadImage, type CardLabels } from "./lanyard/print";
import { createSimulation, shiftSimulation } from "./lanyard/simulation";
import { createStage } from "./lanyard/stage";
import { createStrap } from "./lanyard/strap";
import { lightAndCompile } from "./lanyard/studio";

export type { CardLabels };

export type LanyardAPI = {
  /** Hold the card out of view, ready to drop. */
  reset: () => void;
  /** Let it fall into place. */
  release: () => void;
  /** Hang the same card, as it is now, in front of a rebuilt hero. Put the canvas in
   *  that hero first. */
  moveTo: (next: { wall: HTMLElement; labels: CardLabels; onActivate: () => void }) => void;
  destroy: () => void;
};

/**
 * Builds the scene on `canvas` (which must span the hero section), framed off
 * `wall`. Resolves once every shader is compiled, so the hero's animation never
 * hitches on the card's first frame. Throws if WebGL is unavailable.
 */
export async function createLanyard({
  canvas,
  wall,
  reduce,
  photo,
  labels,
  family,
  onActivate,
}: {
  canvas: HTMLCanvasElement;
  wall: HTMLElement;
  reduce: boolean;
  /** Same-origin URL (WebGL needs a readable image: /api/hero-media). */
  photo: string;
  labels: CardLabels;
  /** CSS font-family for the printed text (the site's Noto Sans). */
  family: string;
  /** A click on the card: after the flick, take the visitor to About. */
  onActivate: () => void;
}): Promise<LanyardAPI> {
  const findHero = () => (canvas.closest("section") as HTMLElement | null) ?? canvas.parentElement ?? document.body;
  const place: Place = { hero: findHero(), wall };
  const stage = createStage(canvas);
  const { renderer, scene, camera, shadowMaterial, wallPlane } = stage;
  const card = createCard(stage, labels, family);
  const sim = createSimulation();
  const { frame, restAnchor } = createFraming(stage, sim, card.layout, place);
  const updateBand = createStrap(card, sim, camera);

  const render = () => {
    card.cardGroup.position.copy(sim.body.position);
    card.cardGroup.quaternion.copy(sim.body.quaternion);
    updateBand();
    renderer.render(scene, camera);
  };

  const loop = createLoop({ sim, layout: card.layout, restAnchor, render, reduce });
  const { run, placeIntro, start } = loop;

  let placed = false;
  const resize = () => {
    frame();
    if (!placed) {
      placeIntro(reduce ? "rest" : "drop");
      placed = true;
    } else if (run.held) {
      placeIntro("drop");
    }
    render();
    start();
  };

  const environment = await lightAndCompile(renderer, scene, camera);

  // Everything that listens to the hero and the wall. Returns a function that stops it.
  const watchPlace = (activate: () => void) => {
    const removeInput = addInput({ hero: place.hero, canvas, camera, card, sim, loop, reduce, onActivate: activate });
    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(place.hero);
    resizeObserver.observe(place.wall);
    const intersection = new IntersectionObserver(([entry]) => {
      run.visible = entry.isIntersecting;
      if (run.visible) start();
    });
    intersection.observe(place.hero);
    return () => {
      removeInput();
      resizeObserver.disconnect();
      intersection.disconnect();
    };
  };
  let leavePlace = watchPlace(onActivate);
  const onVisibility = () => {
    if (!document.hidden) start();
  };
  document.addEventListener("visibilitychange", onVisibility);
  const stopTrailing = reduce ? null : trailScroll(canvas);
  // Theme: the shadow is stronger on the dark wall.
  const stopTheme = watchTheme((dark) => {
    shadowMaterial.opacity = dark ? 0.5 : 0.2;
    if (placed) render();
  });
  resize();

  // Paint the faces once the font and the photo are in.
  const ready = Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 2500))]);
  let portrait: HTMLImageElement | null = null;
  Promise.all([ready, loadImage(photo)]).then(([, img]) => {
    if (!run.alive) return;
    portrait = img;
    card.print(img);
    render();
  });

  return {
    reset() {
      if (reduce || !run.alive) return;
      run.held = true;
      run.time = 0;
      placeIntro("drop");
      render();
    },
    release() {
      if (reduce || !run.alive) return;
      run.held = false;
      start();
    },
    moveTo(next) {
      if (!run.alive) return;
      leavePlace();
      place.wall = next.wall;
      place.hero = findHero();
      const from = restAnchor.clone();
      frame();
      shiftSimulation(sim, from.subVectors(restAnchor, from));
      if (run.held) placeIntro("drop");
      card.print(portrait, next.labels);
      leavePlace = watchPlace(next.onActivate);
      render();
      start();
    },
    destroy() {
      run.alive = false;
      loop.stop();
      stopTrailing?.();
      leavePlace();
      stopTheme();
      document.removeEventListener("visibilitychange", onVisibility);
      card.dispose();
      wallPlane.geometry.dispose();
      shadowMaterial.dispose();
      environment.dispose();
      renderer.dispose();
    },
  };
}
