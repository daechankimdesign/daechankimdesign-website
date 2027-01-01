import * as THREE from "three";
import { buildBandGeometry, buildCardGeometry, buildClampGeometry, cardLayout } from "./geometry";
import { paintBack, paintFront, paintStrap, type CardLabels } from "./print";
import { BEVEL, CLAMP_BODY, EYELET_RADIUS, RING_RADIUS, STRAP_WIDTH, THICKNESS } from "./sizes";
import type { Stage } from "./stage";
import { buildGrainTexture, buildWeaveTexture, makeCanvasTexture } from "./textures";

const RING_TUBE = 0.0135;
/** Points along the strap. */
export const SAMPLES = 72;

/** The printed faces and strap. `print` draws them again, as when the photo is in. */
function createPrint(renderer: THREE.WebGLRenderer, first: CardLabels, family: string) {
  let labels = first;
  const anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const frontCanvas = document.createElement("canvas");
  const backCanvas = document.createElement("canvas");
  const strapCanvas = document.createElement("canvas");
  paintFront(frontCanvas, null, labels, family);
  paintBack(backCanvas, labels, family);
  const size = { tileRatio: paintStrap(strapCanvas, labels.strap, family) };
  const frontTexture = makeCanvasTexture(frontCanvas, anisotropy);
  const backTexture = makeCanvasTexture(backCanvas, anisotropy);
  const strapTexture = makeCanvasTexture(strapCanvas, anisotropy);
  strapTexture.wrapS = THREE.ClampToEdgeWrapping;
  strapTexture.wrapT = THREE.RepeatWrapping;
  const grain = buildGrainTexture();
  const weave = buildWeaveTexture();
  weave.repeat.set(2, 2 * size.tileRatio);

  return {
    /** The strap tile's length-to-width ratio. */
    size,
    textures: { front: frontTexture, back: backTexture, strap: strapTexture, grain, weave },
    print(photo: HTMLImageElement | null, words = labels) {
      labels = words;
      paintFront(frontCanvas, photo, labels, family);
      paintBack(backCanvas, labels, family);
      size.tileRatio = paintStrap(strapCanvas, labels.strap, family);
      weave.repeat.set(2, 2 * size.tileRatio);
      frontTexture.needsUpdate = true;
      backTexture.needsUpdate = true;
      strapTexture.needsUpdate = true;
    },
  };
}
type Textures = ReturnType<typeof createPrint>["textures"];

function createMaterials(textures: Textures) {
  const faceOptions = {
    normalMap: textures.grain,
    normalScale: new THREE.Vector2(0.06, 0.06),
    roughness: 0.42,
    metalness: 0,
    clearcoat: 1,
    clearcoatRoughness: 0.06,
  };
  const frontMaterial = new THREE.MeshPhysicalMaterial({ map: textures.front, ...faceOptions });
  const backMaterial = new THREE.MeshPhysicalMaterial({ map: textures.back, ...faceOptions });
  // The printed faces always win the depth test over the body.
  [frontMaterial, backMaterial].forEach((m) => {
    m.polygonOffset = true;
    m.polygonOffsetFactor = -1;
    m.polygonOffsetUnits = -4;
  });
  const edgeMaterial = new THREE.MeshPhysicalMaterial({ roughness: 0.35, clearcoat: 1, clearcoatRoughness: 0.08 });
  edgeMaterial.color.setRGB(0.92, 0.92, 0.92, THREE.SRGBColorSpace);
  const metalMaterial = new THREE.MeshStandardMaterial({ metalness: 1, color: "#d9dce2", roughness: 0.16 });
  const bandMaterial = new THREE.MeshPhysicalMaterial({
    map: textures.strap,
    normalMap: textures.weave,
    normalScale: new THREE.Vector2(0.7, 0.7),
    roughness: 0.68,
    sheen: 1,
    sheenRoughness: 0.42,
    sheenColor: new THREE.Color(0.32, 0.32, 0.34),
    side: THREE.DoubleSide,
  });
  return { front: frontMaterial, back: backMaterial, edge: edgeMaterial, metal: metalMaterial, band: bandMaterial };
}

/** The card, its ring, the strap and the clamp, added to the stage. */
export function createCard(stage: Stage, labels: CardLabels, family: string) {
  const { scene } = stage;
  const { size, textures, print } = createPrint(stage.renderer, labels, family);
  const materials = createMaterials(textures);
  const { front, back, edge, metal, band: bandMaterial } = materials;

  const layout = cardLayout(0.2);
  const cardGeometry = buildCardGeometry(layout);
  const cardGroup = new THREE.Group();
  const bodyMesh = new THREE.Mesh(cardGeometry.body, edge);
  const frontMesh = new THREE.Mesh(cardGeometry.face, front);
  const backMesh = new THREE.Mesh(cardGeometry.face.clone(), back);
  frontMesh.position.z = THICKNESS / 2 + BEVEL + 0.0006;
  backMesh.rotation.y = Math.PI;
  backMesh.position.z = -(THICKNESS / 2 + BEVEL + 0.0006);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(RING_RADIUS, RING_TUBE, 18, 72), metal);
  ring.rotation.y = Math.PI / 2 - 0.7;
  ring.position.set(0, layout.ringY, 0);
  cardGroup.add(bodyMesh, frontMesh, backMesh, ring);
  scene.add(cardGroup);

  const bandGeometry = buildBandGeometry(SAMPLES);
  const band = new THREE.Mesh(bandGeometry, bandMaterial);
  scene.add(band);

  const clampGroup = new THREE.Group();
  const clampMesh = new THREE.Mesh(buildClampGeometry(STRAP_WIDTH), metal);
  clampMesh.position.y = EYELET_RADIUS + CLAMP_BODY / 2 - 0.004;
  const eyelet = new THREE.Mesh(new THREE.TorusGeometry(EYELET_RADIUS, 0.0105, 14, 40), metal);
  clampGroup.add(clampMesh, eyelet);
  scene.add(clampGroup);
  const meshes = [bodyMesh, frontMesh, backMesh, ring, band, clampMesh, eyelet];
  meshes.forEach((m) => (m.castShadow = true));
  // Always drawn, so the shader rehearsal (studio.ts) sees every one of them.
  [...meshes, stage.wallPlane].forEach((m) => (m.frustumCulled = false));

  return {
    layout, cardGroup, clampGroup, bandGeometry, size, print,
    /** What the pointer can take hold of. */
    faces: [bodyMesh, frontMesh, backMesh],
    dispose() {
      meshes.forEach((m) => m.geometry.dispose());
      Object.values(materials).forEach((m) => m.dispose());
      Object.values(textures).forEach((t) => t.dispose());
    },
  };
}
export type Card = ReturnType<typeof createCard>;
