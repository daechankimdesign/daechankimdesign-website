import * as THREE from "three";
import { configureSimulation, PHYSICS, type Sim } from "./simulation";
import { JOINTS, type Layout } from "./sizes";
import { FOV, type Stage } from "./stage";

const KEY_DIR = new THREE.Vector3(-2.5, 4, 6);
const FILL_DIR = new THREE.Vector3(3, -1, 4);

/** The elements the card hangs in front of. They are read on every `frame`. */
export type Place = { hero: HTMLElement; wall: HTMLElement };

/** Frames the scene so the card hangs where the layout wants it. Call the returned
 *  `frame` when the hero or the wall changes size. */
export function createFraming(stage: Stage, sim: Sim, layout: Layout, place: Place) {
  const { renderer, camera, keyLight, fillLight } = stage;
  const restAnchor = new THREE.Vector3();
  const view = { width: 1, height: 1 };
  const target = { anchorX: 0, cardTop: 0, cardPx: 300 };

  // Where the card should rest, read off the wall (CSS owns the layout).
  const measure = () => {
    const h = place.hero.getBoundingClientRect();
    const w = place.wall.getBoundingClientRect();
    const cs = getComputedStyle(place.wall);
    target.cardPx = w.width * (parseFloat(cs.getPropertyValue("--card-h")) || 0.5);
    target.anchorX = w.left - h.left + w.width / 2;
    target.cardTop = w.top - h.top + w.height * (parseFloat(cs.getPropertyValue("--card-top")) || 0.15);
  };

  // Pixel framing: the camera scale makes the card exactly cardPx tall at its
  // rest plane, and the strap length lands its top edge at cardTop.
  const frameView = () => {
    const k = layout.height / target.cardPx;
    const viewHeight = view.height * k;
    camera.aspect = view.width / view.height;
    const distance = viewHeight / 2 / Math.tan((FOV * Math.PI) / 360);
    camera.position.set(0, 0, distance);
    camera.lookAt(0, 0, 0);
    // Fit the depth range tightly around the scene (the card never travels more
    // than a few units off the wall). A tall hero (mobile) puts the camera far
    // back, and with near = 0.1 the depth buffer could no longer separate the
    // face from the body 0.0006 units behind it: the face vanished.
    camera.near = Math.max(0.1, distance - 8);
    camera.far = distance + 12;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    const top = viewHeight / 2;
    const ax = (target.anchorX - view.width / 2) * k;
    const cardTop = top - target.cardTop * k;
    const hangTop = cardTop + (layout.hangY - layout.height / 2);
    const d = top - hangTop;
    const hangToBottom = layout.hangY + layout.height / 2;
    // High enough above the page that, for the drop, a strap pointing straight
    // up holds the whole card (and its shadow) out of view.
    const lift = Math.max(0.45, (hangToBottom + 0.8 - d) / 2);
    const sag = (JOINTS * PHYSICS.gravity) / (PHYSICS.stiffness + PHYSICS.spring);
    restAnchor.set(ax, top + lift, 0);
    configureSimulation(sim, layout, restAnchor.y - hangTop - sag);
    sim.anchor.copy(restAnchor);
    sim.nodes[0].copy(restAnchor);
    sim.previous[0].copy(restAnchor);
    const cy = cardTop - layout.height / 2;
    keyLight.target.position.set(ax, cy, 0);
    keyLight.position.copy(keyLight.target.position).add(KEY_DIR);
    fillLight.target.position.set(ax, cy, 0);
    fillLight.position.copy(fillLight.target.position).add(FILL_DIR);
    keyLight.target.updateMatrixWorld();
    fillLight.target.updateMatrixWorld();
    const sc = keyLight.shadow.camera;
    sc.left = -5;
    sc.right = 5;
    sc.top = 6;
    sc.bottom = -5;
    sc.near = 0.1;
    sc.far = 30;
    sc.updateProjectionMatrix();
  };

  const frame = () => {
    view.width = Math.max(1, place.hero.clientWidth);
    view.height = Math.max(1, place.hero.clientHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(view.width, view.height, false);
    measure();
    frameView();
  };

  return { frame, restAnchor };
}
