import * as THREE from "three";
import { WALL_Z } from "./sizes";

export const FOV = 24;

/** What the card hangs in: the renderer, the camera, two lights and the wall behind it. */
export function createStage(canvas: HTMLCanvasElement) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.VSMShadowMap;
  // Reading the shader error log makes the page wait for the GPU. Dev only.
  renderer.debug.checkShaderErrors = process.env.NODE_ENV !== "production";

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 200);
  const keyLight = new THREE.DirectionalLight(0xffffff, 1.6);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(1024, 1024);
  keyLight.shadow.radius = 9;
  keyLight.shadow.blurSamples = 16;
  keyLight.shadow.bias = -0.0004;
  const fillLight = new THREE.DirectionalLight(0xffffff, 0.35);
  scene.add(keyLight, keyLight.target, fillLight, fillLight.target);

  // Shadow-only wall: invisible except where the card and strap shade it, so
  // the shadow lands on the page (and on the photos) behind the transparent canvas.
  const shadowMaterial = new THREE.ShadowMaterial({ color: 0x0f172a, opacity: 0.2 });
  const wallPlane = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), shadowMaterial);
  wallPlane.position.z = WALL_Z;
  wallPlane.receiveShadow = true;
  scene.add(wallPlane);

  return { renderer, scene, camera, keyLight, fillLight, wallPlane, shadowMaterial };
}
export type Stage = ReturnType<typeof createStage>;
