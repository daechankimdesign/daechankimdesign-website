import * as THREE from "three";

// How many shaders compile at once. All of them together kept the browser from
// drawing for up to half a second; two at a time do not.
const AT_ONCE = 2;

type Draw = { mesh: THREE.Mesh; camera: THREE.Camera; scene: THREE.Scene; offscreen: boolean };

/**
 * Compiles the shaders a scene needs without blocking the page.
 *
 * three's own compileAsync only covers materials that hang in the scene. The
 * studio lighting and the soft shadow use hidden ones, which used to compile in
 * the middle of the first frame and freeze the page. So `rehearse` runs that
 * frame once with drawing switched off: every draw is noted, then compiled in
 * the background, against the same kind of target it will be drawn to.
 *
 * It is only a head start. A shader missed here compiles on first use.
 */
export async function compileAhead(renderer: THREE.WebGLRenderer, lights: THREE.Scene, rehearse: () => void) {
  const draws = new Map<THREE.Material, Draw>();
  const draw = renderer.renderBufferDirect;
  renderer.renderBufferDirect = (camera, scene: THREE.Scene | null, geometry, material) => {
    if (draws.has(material)) return;
    // The real geometry matters: a shader differs with and without normals.
    const mesh = new THREE.Mesh(geometry, material);
    draws.set(material, { mesh, camera, scene: scene ?? lights, offscreen: renderer.getRenderTarget() !== null });
  };
  try {
    rehearse();
  } finally {
    renderer.renderBufferDirect = draw;
  }

  const target = new THREE.WebGLRenderTarget(1, 1);
  const queue = [...draws.values()];
  const work = async () => {
    for (let next = queue.shift(); next; next = queue.shift()) {
      renderer.setRenderTarget(next.offscreen ? target : null);
      const compiled = renderer.compileAsync(next.mesh, next.camera, next.scene);
      renderer.setRenderTarget(null);
      await compiled;
    }
  };
  try {
    await Promise.all(Array.from({ length: AT_ONCE }, work));
  } finally {
    renderer.setRenderTarget(null);
    target.dispose();
  }
}
