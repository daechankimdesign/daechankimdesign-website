import * as THREE from "three";
import { BEVEL, JOINTS, mix, THICKNESS, WALL_Z, type Layout } from "./sizes";

const NODE_WEIGHT = 1 / 0.05;
const MAX_STEP = 1 / 960;
const ITERATIONS = 2;

type Body = {
  position: THREE.Vector3;
  previous: THREE.Vector3;
  velocity: THREE.Vector3;
  quaternion: THREE.Quaternion;
  previousQuaternion: THREE.Quaternion;
  angular: THREE.Vector3;
  mass: number;
  inverseInertia: THREE.Vector3;
  hang: THREE.Vector3;
  corners: THREE.Vector3[];
};
type Grab = {
  local: THREE.Vector3;
  rotation: THREE.Quaternion;
  reach: number;
  from: THREE.Vector3;
  target: THREE.Vector3;
};
export type Sim = {
  nodes: THREE.Vector3[];
  previous: THREE.Vector3[];
  velocities: THREE.Vector3[];
  lengths: Float64Array;
  impulses: Float64Array;
  rest: number;
  anchor: THREE.Vector3;
  body: Body;
  grab: Grab | null;
  twist: number;
  twistRaw: number;
  calm: number;
};

// gravity 1, damping 0.62 (settles ~2s after landing), elasticity 0.5.
export const PHYSICS = (() => {
  const gravity = 40;
  const springy = 0.5;
  const settle = 0.62;
  return {
    gravity,
    hold: gravity * mix(2.2, 5.5, springy),
    stiffness: gravity * 10 * JOINTS,
    spring: gravity * mix(0.1, 0.4, springy) * JOINTS,
    bandDamping: gravity * mix(0.3, 0.08, springy) * JOINTS,
    linearDrag: 0.25 * Math.pow(16, settle),
    angularDrag: 0.5 * Math.pow(12, settle),
    air: 0.15,
    broadside: 0.5,
    spinAir: 0.03,
    nodeDrag: 2,
    nodeAir: 0.2,
    twist: 30,
    twistDamping: 3,
    grip: 40,
    gripDamping: 6,
  };
})();

const vectors = () => Array.from({ length: JOINTS + 1 }, () => new THREE.Vector3());
export const createSimulation = (): Sim => ({
  nodes: vectors(),
  previous: vectors(),
  velocities: vectors(),
  lengths: new Float64Array(JOINTS),
  impulses: new Float64Array(JOINTS),
  rest: 1,
  anchor: new THREE.Vector3(),
  body: {
    position: new THREE.Vector3(),
    previous: new THREE.Vector3(),
    velocity: new THREE.Vector3(),
    quaternion: new THREE.Quaternion(),
    previousQuaternion: new THREE.Quaternion(),
    angular: new THREE.Vector3(),
    mass: 1,
    inverseInertia: new THREE.Vector3(1, 1, 1),
    hang: new THREE.Vector3(),
    corners: [],
  },
  grab: null,
  twist: 0,
  twistRaw: 0,
  calm: 0,
});

export const scratch = {
  a: new THREE.Vector3(),
  b: new THREE.Vector3(),
  c: new THREE.Vector3(),
  d: new THREE.Vector3(),
  e: new THREE.Vector3(),
  f: new THREE.Vector3(),
  g: new THREE.Vector3(),
  pin: new THREE.Vector3(),
  q: new THREE.Quaternion(),
  r: new THREE.Quaternion(),
};

export const applyInverseInertia = (body: Body, vector: THREE.Vector3, out: THREE.Vector3) => {
  scratch.r.copy(body.quaternion).invert();
  out.copy(vector).applyQuaternion(scratch.r);
  out.set(out.x * body.inverseInertia.x, out.y * body.inverseInertia.y, out.z * body.inverseInertia.z);
  return out.applyQuaternion(body.quaternion);
};

const rotateBody = (q: THREE.Quaternion, w: THREE.Vector3) => {
  const { x: qx, y: qy, z: qz, w: qw } = q;
  q.x += 0.5 * (w.x * qw + w.y * qz - w.z * qy);
  q.y += 0.5 * (w.y * qw + w.z * qx - w.x * qz);
  q.z += 0.5 * (w.z * qw + w.x * qy - w.y * qx);
  q.w += 0.5 * (-w.x * qx - w.y * qy - w.z * qz);
  q.normalize();
};

const bodyWeight = (body: Body, r: THREE.Vector3, normal: THREE.Vector3) => {
  const rn = scratch.c.crossVectors(r, normal);
  return 1 / body.mass + rn.dot(applyInverseInertia(body, rn, scratch.d));
};

const pushBody = (body: Body, r: THREE.Vector3, impulse: THREE.Vector3) => {
  body.position.addScaledVector(impulse, 1 / body.mass);
  rotateBody(body.quaternion, applyInverseInertia(body, scratch.e.crossVectors(r, impulse), scratch.f));
};

const solveSegment = (sim: Sim, i: number, h: number) => {
  const { nodes, body } = sim;
  const a = nodes[i];
  const wa = i === 0 ? 0 : NODE_WEIGHT;
  const last = i === JOINTS - 1;
  const r = scratch.g;
  let b = nodes[i + 1];
  if (last) {
    r.copy(body.hang).applyQuaternion(body.quaternion);
    b = scratch.b.copy(body.position).add(r);
  }
  const delta = scratch.a.subVectors(b, a);
  const length = delta.length();
  const stretch = length - sim.rest;
  if (stretch <= 0 || length < 1e-9) return;
  const normal = delta.divideScalar(length);
  const wb = last ? bodyWeight(body, r, normal) : NODE_WEIGHT;
  const rate = (length - sim.lengths[i]) / h;
  const tension =
    PHYSICS.hold * Math.tanh((PHYSICS.stiffness * stretch) / PHYSICS.hold) +
    PHYSICS.spring * stretch +
    PHYSICS.bandDamping * Math.max(0, rate);
  const room = tension * h * h - sim.impulses[i];
  if (room <= 0) return;
  const lambda = Math.min(stretch / (wa + wb), room);
  sim.impulses[i] += lambda;
  if (wa) a.addScaledVector(normal, lambda * wa);
  if (last) pushBody(body, r, normal.multiplyScalar(-lambda));
  else b.addScaledVector(normal, -lambda * wb);
};

const solvePin = (body: Body, grab: Grab, target: THREE.Vector3) => {
  const r = scratch.g.copy(grab.local).applyQuaternion(body.quaternion);
  const delta = scratch.a.copy(target).sub(body.position).sub(r);
  const distance = delta.length();
  if (distance < 1e-9) return;
  const normal = delta.divideScalar(distance);
  const lambda = distance / bodyWeight(body, r, normal);
  pushBody(body, r, normal.multiplyScalar(lambda));
};

// The card can't pass through the wall: positional contact at each corner, so
// it hits, rotates off the contact point and slides. Velocity is re-derived
// from positions afterwards, which makes the contact inelastic.
const wallR = new THREE.Vector3();
const wallN = new THREE.Vector3(0, 0, 1);
const wallJ = new THREE.Vector3();
const solveWall = (body: Body) => {
  for (const corner of body.corners) {
    wallR.copy(corner).applyQuaternion(body.quaternion);
    const depth = WALL_Z - (body.position.z + wallR.z);
    if (depth <= 0) continue;
    pushBody(body, wallR, wallJ.copy(wallN).multiplyScalar(depth / bodyWeight(body, wallR, wallN)));
  }
};

export const configureSimulation = (sim: Sim, layout: Layout, length: number) => {
  sim.rest = length / JOINTS;
  const { width, height } = layout;
  const body = sim.body;
  const t = THICKNESS + BEVEL * 2;
  body.mass = 1;
  body.inverseInertia.set(12 / (height * height + t * t), 12 / (width * width + t * t), 12 / (width * width + height * height));
  body.hang.set(0, layout.hangY, 0);
  const hw = width / 2;
  const hh = height / 2;
  const ht = t / 2;
  body.corners = [];
  for (const z of [-ht, ht]) for (const y of [-hh, hh]) for (const x of [-hw, hw]) body.corners.push(new THREE.Vector3(x, y, z));
};

// "rest" = hanging straight down; "drop" = strap pointing UP from the anchor
// (all of it above the page), so the card free-falls into view.
export const placeHanging = (sim: Sim, layout: Layout, mode: "rest" | "drop") => {
  const { nodes, previous, velocities, body, anchor } = sim;
  nodes[0].copy(anchor);
  const lean = -0.16;
  const dir = mode === "drop" ? new THREE.Vector3(Math.sin(lean), Math.cos(lean), 0) : new THREE.Vector3(0, -1, 0);
  for (let i = 1; i <= JOINTS; i++) nodes[i].copy(nodes[i - 1]).addScaledVector(dir, sim.rest);
  body.quaternion.identity();
  if (mode === "drop") body.quaternion.setFromAxisAngle(new THREE.Vector3(0, 0, 1), -0.1);
  body.hang.set(0, layout.hangY, 0);
  const offset = scratch.a.copy(body.hang).applyQuaternion(body.quaternion);
  body.position.copy(nodes[JOINTS]).sub(offset);
  body.previous.copy(body.position);
  body.previousQuaternion.copy(body.quaternion);
  body.velocity.set(0, 0, 0);
  body.angular.set(0, 0, mode === "drop" ? 0.5 : 0);
  for (let i = 0; i <= JOINTS; i++) {
    previous[i].copy(nodes[i]);
    velocities[i].set(0, 0, 0);
  }
  sim.lengths.fill(sim.rest);
  sim.twist = 0;
  sim.twistRaw = 0;
  sim.calm = 0;
};

export const stepSimulation = (sim: Sim, dt: number) => {
  const steps = Math.max(1, Math.ceil(dt / MAX_STEP - 1e-6));
  const h = dt / steps;
  const { nodes, previous, velocities, body } = sim;
  const grab = sim.grab;
  const pin = scratch.pin;
  const nodeDrag = Math.exp(-PHYSICS.nodeDrag * h);
  const linearDrag = Math.exp(-PHYSICS.linearDrag * h);
  const angularDrag = Math.exp(-PHYSICS.angularDrag * h);

  for (let s = 0; s < steps; s++) {
    for (let i = 1; i < JOINTS; i++) {
      const v = velocities[i];
      v.y -= PHYSICS.gravity * h;
      previous[i].copy(nodes[i]);
      nodes[i].addScaledVector(v, h);
    }

    body.previous.copy(body.position);
    body.previousQuaternion.copy(body.quaternion);
    const q = body.quaternion;
    if (grab) {
      const turn = scratch.q.copy(grab.rotation).multiply(scratch.r.copy(q).invert());
      if (turn.w < 0) turn.set(-turn.x, -turn.y, -turn.z, -turn.w);
      const torque = scratch.a.set(turn.x, turn.y, turn.z).multiplyScalar(2 * PHYSICS.grip);
      torque.addScaledVector(body.angular, -PHYSICS.gripDamping);
      body.angular.addScaledVector(applyInverseInertia(body, torque, scratch.b), h);
    }
    const up = scratch.a.set(0, 1, 0).applyQuaternion(q);
    const front = scratch.b.set(-up.x * up.z, -up.y * up.z, 1 - up.z * up.z);
    if (front.lengthSq() > 1e-3) {
      const facing = scratch.d.set(0, 0, 1).applyQuaternion(q);
      const raw = Math.atan2(scratch.e.crossVectors(front, facing).dot(up), front.dot(facing));
      let turned = raw - sim.twistRaw;
      if (turned > Math.PI) turned -= Math.PI * 2;
      else if (turned < -Math.PI) turned += Math.PI * 2;
      sim.twist += turned;
      sim.twistRaw = raw;
    }
    if (!grab) {
      // Always untwists back to facing front.
      const spin = body.angular.dot(up);
      body.angular.addScaledVector(up, (PHYSICS.twist * -sim.twist - PHYSICS.twistDamping * spin) * h);
    }
    body.velocity.y -= PHYSICS.gravity * h;
    body.position.addScaledVector(body.velocity, h);
    rotateBody(body.quaternion, scratch.f.copy(body.angular).multiplyScalar(h));

    sim.impulses.fill(0);
    if (grab) pin.lerpVectors(grab.from, grab.target, (s + 1) / steps);
    for (let iteration = 0; iteration < ITERATIONS; iteration++) {
      for (let i = 0; i < JOINTS; i++) solveSegment(sim, i, h);
      if (grab) solvePin(body, grab, pin);
      solveWall(body);
    }

    for (let i = 1; i < JOINTS; i++) {
      const v = velocities[i].subVectors(nodes[i], previous[i]).divideScalar(h).multiplyScalar(nodeDrag);
      v.multiplyScalar(1 / (1 + PHYSICS.nodeAir * v.length() * h));
    }
    body.velocity.subVectors(body.position, body.previous).divideScalar(h);
    const dq = scratch.q.copy(body.previousQuaternion).invert().premultiply(body.quaternion);
    body.angular.set(dq.x, dq.y, dq.z).multiplyScalar((2 / h) * (dq.w < 0 ? -1 : 1));

    const normal = scratch.a.set(0, 0, 1).applyQuaternion(body.quaternion);
    const across = body.velocity.dot(normal);
    const along = scratch.b.copy(body.velocity).addScaledVector(normal, -across);
    along.multiplyScalar(1 / (1 + PHYSICS.air * along.length() * h));
    body.velocity
      .copy(along)
      .addScaledVector(normal, across / (1 + PHYSICS.broadside * Math.abs(across) * h))
      .multiplyScalar(linearDrag);
    body.angular.multiplyScalar(angularDrag / (1 + PHYSICS.spinAir * body.angular.length() * h));
    if (body.velocity.lengthSq() > 3600) body.velocity.setLength(60);
    if (body.angular.lengthSq() > 1600) body.angular.setLength(40);

    nodes[JOINTS].copy(body.hang).applyQuaternion(body.quaternion).add(body.position);
    for (let i = 0; i < JOINTS; i++) sim.lengths[i] = nodes[i].distanceTo(nodes[i + 1]);
  }

  if (grab) grab.from.copy(grab.target);

  let energy = body.velocity.lengthSq() + body.angular.lengthSq() * 0.3;
  for (let i = 1; i < JOINTS; i++) energy += velocities[i].lengthSq() * 0.05;
  sim.calm = energy < 2e-4 ? sim.calm + dt : 0;
};

/** Carries everything that hangs along with its anchor, as it is, mid-swing or still. */
export const shiftSimulation = (sim: Sim, by: THREE.Vector3) => {
  // The first node is the anchor itself, which framing has already placed.
  for (const points of [sim.nodes, sim.previous]) points.slice(1).forEach((p) => p.add(by));
  sim.body.position.add(by);
  sim.body.previous.add(by);
};
