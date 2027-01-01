import type * as THREE from "three";
import { placeHanging, scratch, stepSimulation, type Sim } from "./simulation";
import type { Layout } from "./sizes";

/** Runs the card: one frame at a time while it moves, and not at all once it rests. */
export function createLoop({
  sim,
  layout,
  restAnchor,
  render,
  reduce,
}: {
  sim: Sim;
  layout: Layout;
  restAnchor: THREE.Vector3;
  render: () => void;
  reduce: boolean;
}) {
  const kicks: { at: number; w: number }[] = [];
  /** `held` keeps the card out of view, ready to drop. */
  const run = { time: 0, visible: true, alive: true, held: !reduce, kicks };
  let raf = 0;
  let last = performance.now();

  const placeIntro = (mode: "rest" | "drop") => {
    sim.grab = null;
    kicks.length = 0;
    sim.anchor.copy(restAnchor);
    placeHanging(sim, layout, mode);
  };

  const tick = (now: number) => {
    raf = 0;
    if (!run.alive) return;
    const dt = Math.min(1 / 30, Math.max(1 / 240, (now - last) / 1000));
    last = now;
    if (run.held) {
      render();
      return;
    }
    run.time += dt;
    for (let i = 0; i < kicks.length; i++) {
      if (run.time < kicks[i].at) continue;
      const n = scratch.a.set(0, 0, 1).applyQuaternion(sim.body.quaternion);
      sim.body.angular.addScaledVector(n, kicks[i].w);
      kicks.splice(i--, 1);
    }
    stepSimulation(sim, dt);
    const body = sim.body;
    if (!Number.isFinite(body.position.x + body.position.y + body.position.z + body.quaternion.w)) {
      sim.grab = null;
      placeIntro("rest");
    }
    render();
    // Settled and untouched → stop drawing until something moves it again.
    const resting = sim.calm > 1.2 && !sim.grab && kicks.length === 0;
    if (run.visible && !resting) raf = requestAnimationFrame(tick);
  };

  const start = () => {
    if (raf || !run.visible || !run.alive) return;
    sim.calm = 0;
    last = performance.now();
    raf = requestAnimationFrame(tick);
  };

  return { run, placeIntro, start, stop: () => cancelAnimationFrame(raf) };
}
export type Loop = ReturnType<typeof createLoop>;
