import * as THREE from "three";

export const ROLLER_PALETTE = {
  night: "#090618",
  violet: "#7546FF",
  lilac: "#C779FF",
  cyan: "#55E5DE",
  white: "#F3EFF9",
  electric: "#3D5AFE",
} as const;

export const ROLLER_PIXEL_COLORS = [
  ROLLER_PALETTE.violet,
  ROLLER_PALETTE.electric,
  ROLLER_PALETTE.electric,
  ROLLER_PALETTE.lilac,
  ROLLER_PALETTE.cyan,
  "#2A1A86",
] as const;

/** Deterministic pseudo-random generator used by roller & links 3D backdrops. */
export function createRollerRng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Refractive Fluent-style physical glass material matching the TilcAI roller. */
export function createRollerGlass(overrides: Partial<THREE.MeshPhysicalMaterialParameters> = {}) {
  return new THREE.MeshPhysicalMaterial({
    color: "#ffffff",
    metalness: 0,
    roughness: 0.03,
    transmission: 1,
    thickness: 1.4,
    ior: 1.52,
    dispersion: 9,
    iridescence: 0.9,
    iridescenceIOR: 1.35,
    iridescenceThicknessRange: [120, 720],
    clearcoat: 1,
    clearcoatRoughness: 0.04,
    specularIntensity: 1,
    envMapIntensity: 1.45,
    attenuationColor: new THREE.Color("#D9CCFF"),
    attenuationDistance: 5,
    ...overrides,
  });
}

/** Paint a radial ambient glow pool onto a 2D backdrop canvas. */
export function drawRollerGlow(g: CanvasRenderingContext2D, w: number, h: number, x: number, y: number, r: number, color: string, alpha: number) {
  const grad = g.createRadialGradient(x, y, 0, x, y, r);
  const c = new THREE.Color(color);
  const rgb = `${Math.round(c.r * 255)},${Math.round(c.g * 255)},${Math.round(c.b * 255)}`;
  grad.addColorStop(0, `rgba(${rgb},${alpha})`);
  grad.addColorStop(1, `rgba(${rgb},0)`);
  g.fillStyle = grad;
  g.fillRect(0, 0, w, h);
}

/** Paint tilted chromatic ribbons so refractive glass bodies visibly bend & disperse light. */
export function drawRollerRibbons(
  g: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  span: number,
  tilt: number,
  scale = 1,
  alphaScale = 1,
) {
  g.save();
  g.translate(cx, cy);
  g.rotate(tilt);
  const stripes: Array<[number, number, string, number]> = [
    [-42 * scale, 14 * scale, ROLLER_PALETTE.cyan, 0.65 * alphaScale],
    [-16 * scale, 20 * scale, ROLLER_PALETTE.white, 0.35 * alphaScale],
    [14 * scale, 18 * scale, ROLLER_PALETTE.lilac, 0.65 * alphaScale],
    [42 * scale, 10 * scale, ROLLER_PALETTE.violet, 0.7 * alphaScale],
  ];
  const half = span / 2;
  for (const [oy, thickness, col, alpha] of stripes) {
    const grad = g.createLinearGradient(-half, 0, half, 0);
    const c = new THREE.Color(col);
    const rgb = `${Math.round(c.r * 255)},${Math.round(c.g * 255)},${Math.round(c.b * 255)}`;
    grad.addColorStop(0, `rgba(${rgb},0)`);
    grad.addColorStop(0.2, `rgba(${rgb},${alpha})`);
    grad.addColorStop(0.8, `rgba(${rgb},${alpha})`);
    grad.addColorStop(1, `rgba(${rgb},0)`);
    g.fillStyle = grad;
    g.fillRect(-half, oy - thickness / 2, span, thickness);
  }
  g.restore();
}

/** Soft radial glow sprite texture for floating dust particles. */
export function createDustTexture(): THREE.CanvasTexture {
  const sprite = document.createElement("canvas");
  sprite.width = sprite.height = 64;
  const sg = sprite.getContext("2d")!;
  const grad = sg.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, "rgba(255,255,255,1)");
  grad.addColorStop(0.25, "rgba(255,255,255,0.55)");
  grad.addColorStop(1, "rgba(255,255,255,0)");
  sg.fillStyle = grad;
  sg.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(sprite);
}
