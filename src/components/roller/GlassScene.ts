import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";

/**
 * The roller's WebGL layer: luminous chromatic bands and orbital geometry on a deep night canvas,
 * refracted through transparent 3D Fluent glass bodies placed in the spaces *between* UI sections
 * so all typography stays crisp and unobstructed in the foreground DOM layer.
 */
export const POSTER_MM = { w: 800, h: 2000 } as const;

const PALETTE = {
  night: "#090618",
  violet: "#7546FF",
  lilac: "#C779FF",
  cyan: "#55E5DE",
  white: "#F3EFF9",
  electric: "#3D5AFE",
};

const MM_PER_UNIT = 100;
const FOV = 30;
const DIST = POSTER_MM.h / MM_PER_UNIT / 2 / Math.tan(THREE.MathUtils.degToRad(FOV / 2));
const BG_Z = -2.4;
/** Poster millimetres → world units on the z = 0 plane. */
const wx = (mm: number) => (mm - POSTER_MM.w / 2) / MM_PER_UNIT;
const wy = (mm: number) => (POSTER_MM.h / 2 - mm) / MM_PER_UNIT;
/** The same at depth z: keeps the object where the layout puts it once projected. */
const atDepth = (mmX: number, mmY: number, z: number) => new THREE.Vector3(wx(mmX) * ((DIST - z) / DIST), wy(mmY) * ((DIST - z) / DIST), z);

interface Body {
  mesh: THREE.Mesh;
  base: THREE.Vector3;
  baseRot: THREE.Euler;
  spin: THREE.Vector3;
  phase: number;
  scale: number;
}

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Deterministic pseudo-random numbers: the print is identical on every export. */
function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export class GlassScene {
  readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera: THREE.PerspectiveCamera;
  private readonly bodies: Body[] = [];
  private bgMaterial!: THREE.MeshBasicMaterial;
  private bgTexture: THREE.CanvasTexture | null = null;
  private pixels!: THREE.InstancedMesh;
  private pixelData: Array<{ x: number; y: number; z: number; s: number; phase: number }> = [];
  private dust!: THREE.Points;
  private dustBase!: Float32Array;
  private orbits: Array<{ line: THREE.Line; dots: THREE.Mesh[]; curve: THREE.EllipseCurve; group: THREE.Group; speed: number }> = [];
  private readonly dummy = new THREE.Object3D();
  private bgPxPerMm = 0;
  /** 0 → 1: entrance of the glass bodies (driven by anime.js from the React side). */
  intro = 1;
  /** Progress along the orbits, 0 → 1, looping (also driven by anime.js). */
  orbit = 0;

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, preserveDrawingBuffer: true, powerPreference: "high-performance" });
    this.renderer.setPixelRatio(1);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.setClearColor(PALETTE.night);

    this.camera = new THREE.PerspectiveCamera(FOV, POSTER_MM.w / POSTER_MM.h, 0.1, 100);
    this.camera.position.set(0, 0, DIST);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.03).texture;
    this.scene.environmentIntensity = 1.05;
    pmrem.dispose();

    const key = new THREE.DirectionalLight("#ffffff", 2.2);
    key.position.set(-4, 8, 10);
    const rim = new THREE.DirectionalLight(PALETTE.lilac, 1.4);
    rim.position.set(6, -4, 6);
    this.scene.add(key, rim, new THREE.AmbientLight("#8f86c9", 0.5));

    this.buildBackground();
    this.buildGlass();
    this.buildPixels();
    this.buildDust();
    this.buildOrbits();
  }

  /** Largest buffer side the GPU accepts. */
  get maxSide(): number {
    const gl = this.renderer.getContext();
    const dims = gl.getParameter(gl.MAX_VIEWPORT_DIMS) as Int32Array;
    return Math.min(gl.getParameter(gl.MAX_TEXTURE_SIZE) as number, dims[0]!, dims[1]!);
  }

  /** Drawing-buffer resolution in pixels per poster millimetre (4 px/mm ≈ 102 dpi). */
  setResolution(pxPerMm: number) {
    const ppm = Math.min(pxPerMm, this.maxSide / POSTER_MM.h);
    this.renderer.setSize(Math.round(POSTER_MM.w * ppm), Math.round(POSTER_MM.h * ppm), false);
    (this.renderer as THREE.WebGLRenderer & { transmissionResolutionScale?: number }).transmissionResolutionScale = ppm > 3 ? 0.5 : 1;
    const bgPpm = Math.min(ppm, 4);
    if (Math.abs(bgPpm - this.bgPxPerMm) > 0.05) this.paintBackground(bgPpm);
    return ppm;
  }

  // ── Backdrop ───────────────────────────────────────────────────────────────────────────

  private buildBackground() {
    const f = (DIST - BG_Z) / DIST;
    this.bgMaterial = new THREE.MeshBasicMaterial({ toneMapped: false });
    const plane = new THREE.Mesh(new THREE.PlaneGeometry((POSTER_MM.w / MM_PER_UNIT) * f, (POSTER_MM.h / MM_PER_UNIT) * f), this.bgMaterial);
    plane.position.z = BG_Z;
    this.scene.add(plane);
  }

  private paintBackground(ppm: number) {
    this.bgPxPerMm = ppm;
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(POSTER_MM.w * ppm);
    canvas.height = Math.round(POSTER_MM.h * ppm);
    const g = canvas.getContext("2d")!;
    g.scale(ppm, ppm);
    const { w, h } = POSTER_MM;

    // Deep night base: calm and dark behind the header (0–250 mm) and main headline (900–1460 mm)
    // so text contrast stays ultra-high from a distance.
    const base = g.createLinearGradient(0, 0, 0, h);
    base.addColorStop(0, "#07051A");
    base.addColorStop(0.45, PALETTE.night);
    base.addColorStop(0.75, "#08051B");
    base.addColorStop(1, "#0F0A3A");
    g.fillStyle = base;
    g.fillRect(0, 0, w, h);

    const glow = (x: number, y: number, r: number, color: string, alpha: number) => {
      const grad = g.createRadialGradient(x, y, 0, x, y, r);
      const c = new THREE.Color(color);
      const rgb = `${Math.round(c.r * 255)},${Math.round(c.g * 255)},${Math.round(c.b * 255)}`;
      grad.addColorStop(0, `rgba(${rgb},${alpha})`);
      grad.addColorStop(1, `rgba(${rgb},0)`);
      g.fillStyle = grad;
      g.fillRect(0, 0, w, h);
    };

    // Ambient pools concentrated in the QR card zone and the two 3D glass inter-component bands.
    glow(670, 440, 340, PALETTE.violet, 0.5);
    glow(130, 580, 280, PALETTE.cyan, 0.22);
    // Band A (between QR card and headline: y ≈ 730–890 mm)
    glow(210, 800, 260, PALETTE.cyan, 0.42);
    glow(610, 790, 290, PALETTE.violet, 0.52);
    // Band B (between headline and bottom domain: y ≈ 1500–1760 mm)
    glow(200, 1600, 320, PALETTE.violet, 0.5);
    glow(610, 1590, 300, PALETTE.cyan, 0.36);
    glow(400, 1980, 560, PALETTE.electric, 0.5);

    // Crisp luminous ribbons & concentric signal arcs in Band A and Band B so the transparent
    // 3D glass figures visibly bend, magnify, and chromatically disperse sharp graphic lines!
    const drawRibbonBand = (cy: number, tilt: number) => {
      g.save();
      g.translate(w / 2, cy);
      g.rotate(tilt);
      const stripes: Array<[number, number, string, number]> = [
        [-42, 14, PALETTE.cyan, 0.65],
        [-16, 20, PALETTE.white, 0.35],
        [14, 18, PALETTE.lilac, 0.65],
        [42, 10, PALETTE.violet, 0.7],
      ];
      for (const [oy, thickness, col, alpha] of stripes) {
        const grad = g.createLinearGradient(-460, 0, 460, 0);
        const c = new THREE.Color(col);
        const rgb = `${Math.round(c.r * 255)},${Math.round(c.g * 255)},${Math.round(c.b * 255)}`;
        grad.addColorStop(0, `rgba(${rgb},0)`);
        grad.addColorStop(0.22, `rgba(${rgb},${alpha})`);
        grad.addColorStop(0.78, `rgba(${rgb},${alpha})`);
        grad.addColorStop(1, `rgba(${rgb},0)`);
        g.fillStyle = grad;
        g.fillRect(-460, oy - thickness / 2, 920, thickness);
      }
      g.restore();
    };
    drawRibbonBand(805, -0.14);
    drawRibbonBand(1595, 0.13);

    // Subtle geometric grid & orbital rings in the two glass bands.
    g.strokeStyle = "rgba(243,239,249,0.05)";
    g.lineWidth = 0.4;
    for (let x = 80; x < w; x += 80) {
      g.beginPath();
      g.moveTo(x, 260);
      g.lineTo(x, h);
      g.stroke();
    }
    for (let y = 320; y < h; y += 80) {
      g.beginPath();
      g.moveTo(0, y);
      g.lineTo(w, y);
      g.stroke();
    }

    g.setLineDash([4, 7]);
    g.lineWidth = 1.2;
    g.strokeStyle = "rgba(85,229,222,0.45)";
    g.beginPath();
    g.ellipse(400, 490, 385, 245, -0.1, 0, Math.PI * 2);
    g.stroke();
    g.strokeStyle = "rgba(199,121,255,0.42)";
    g.beginPath();
    g.ellipse(400, 1595, 340, 145, 0.08, 0, Math.PI * 2);
    g.stroke();
    g.setLineDash([]);

    this.bgTexture?.dispose();
    this.bgTexture = new THREE.CanvasTexture(canvas);
    this.bgTexture.colorSpace = THREE.SRGBColorSpace;
    this.bgTexture.anisotropy = 4;
    this.bgMaterial.map = this.bgTexture;
    this.bgMaterial.needsUpdate = true;
  }

  // ── Glass (placed strictly in inter-component transition zones) ────────────────────────

  private glass(overrides: Partial<THREE.MeshPhysicalMaterialParameters> = {}) {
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

  private addBody(geometry: THREE.BufferGeometry, material: THREE.Material, mmX: number, mmY: number, z: number, rot: [number, number, number], spin: [number, number, number], phase: number, scale = 1) {
    const mesh = new THREE.Mesh(geometry, material);
    const base = atDepth(mmX, mmY, z);
    mesh.position.copy(base);
    mesh.rotation.set(...rot);
    this.scene.add(mesh);
    this.bodies.push({ mesh, base, baseRot: mesh.rotation.clone(), spin: new THREE.Vector3(...spin), phase, scale });
  }

  private buildGlass() {
    // ── Transition Band A (y ≈ 760–840 mm): between the QR card and the main headline ──
    this.addBody(new THREE.TorusGeometry(0.92, 0.24, 48, 140), this.glass({ thickness: 0.9 }), 185, 800, 1.0, [0.95, 0.32, 0.45], [0.04, 0.09, 0.05], 0.4);
    this.addBody(new RoundedBoxGeometry(1.55, 1.55, 1.55, 8, 0.24), this.glass(), 615, 795, 1.1, [0.55, 0.62, 0.18], [0.05, 0.08, 0.02], 1.2);
    this.addBody(new THREE.SphereGeometry(0.36, 64, 32), this.glass({ thickness: 0.9, attenuationColor: new THREE.Color("#C8F5F2") }), 410, 775, 1.6, [0, 0, 0], [0, 0.2, 0], 5.2);

    // ── Transition Band B (y ≈ 1545–1650 mm): between the headline and bottom tilcai.com ──
    this.addBody(new RoundedBoxGeometry(1.9, 1.9, 1.9, 8, 0.26), this.glass({ attenuationColor: new THREE.Color("#C8F5F2") }), 195, 1590, 1.0, [-0.42, 0.34, -0.52], [-0.04, 0.06, 0.03], 1.9);

    const tri = new THREE.Shape();
    const r = 0.64;
    for (let i = 0; i < 3; i++) {
      const a = (i * Math.PI * 2) / 3 - Math.PI / 2;
      if (i === 0) tri.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      else tri.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    tri.closePath();
    const prism = new THREE.ExtrudeGeometry(tri, {
      depth: 1.85,
      bevelEnabled: true,
      bevelSegments: 8,
      steps: 1,
      bevelSize: 0.13,
      bevelThickness: 0.13,
      curveSegments: 12,
    });
    prism.center();
    this.addBody(prism, this.glass({ dispersion: 11, thickness: 1.5, attenuationColor: new THREE.Color("#E5D4FF") }), 610, 1585, 1.3, [0.42, 0.38, -0.68], [0.03, 0.1, 0.02], 4.4);
    this.addBody(new THREE.IcosahedronGeometry(0.5, 0), this.glass({ dispersion: 10, attenuationColor: new THREE.Color("#CFFAF6") }), 415, 1625, 1.8, [0.4, 0.8, 0.1], [0.12, 0.08, 0.05], 2.5);
  }

  // ── Particles ──────────────────────────────────────────────────────────────────────────

  /** Clean 3D pixel dissolve at the base of the roller. */
  private buildPixels() {
    const rand = rng(42);
    const cell = 18;
    for (let y = 1740; y < POSTER_MM.h + cell; y += cell)
      for (let x = cell / 2; x < POSTER_MM.w; x += cell) {
        const p = smooth(1780, 1985, y) * 0.92;
        if (rand() > p) continue;
        this.pixelData.push({ x, y, z: -0.6 + rand() * 0.5, s: 0.55 + rand() * 0.45, phase: rand() * Math.PI * 2 });
      }
    const colors = [PALETTE.violet, PALETTE.electric, PALETTE.electric, PALETTE.lilac, PALETTE.cyan, "#2A1A86"];
    const material = new THREE.MeshStandardMaterial({ roughness: 0.35, metalness: 0.1, emissive: new THREE.Color("#1a0f52"), emissiveIntensity: 0.55 });
    this.pixels = new THREE.InstancedMesh(new RoundedBoxGeometry(0.15, 0.15, 0.15, 2, 0.025), material, this.pixelData.length);
    const color = new THREE.Color();
    this.pixelData.forEach((_, i) => this.pixels.setColorAt(i, color.set(colors[Math.floor(rand() * colors.length)]!)));
    this.scene.add(this.pixels);
  }

  private buildDust() {
    const rand = rng(99);
    const count = 420;
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const palette = [PALETTE.white, PALETTE.cyan, PALETTE.lilac, PALETTE.white];
    const c = new THREE.Color();
    for (let i = 0; i < count; i++) {
      const z = -1.5 + rand() * 3.2;
      const p = atDepth(30 + rand() * 740, 280 + rand() * 1640, z);
      positions.set([p.x, p.y, p.z], i * 3);
      c.set(palette[i % palette.length]!);
      colors.set([c.r, c.g, c.b], i * 3);
    }
    this.dustBase = positions.slice();
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    const sprite = document.createElement("canvas");
    sprite.width = sprite.height = 64;
    const sg = sprite.getContext("2d")!;
    const grad = sg.createRadialGradient(32, 32, 0, 32, 32, 32);
    grad.addColorStop(0, "rgba(255,255,255,1)");
    grad.addColorStop(0.25, "rgba(255,255,255,0.55)");
    grad.addColorStop(1, "rgba(255,255,255,0)");
    sg.fillStyle = grad;
    sg.fillRect(0, 0, 64, 64);
    const map = new THREE.CanvasTexture(sprite);
    this.dust = new THREE.Points(
      geometry,
      new THREE.PointsMaterial({ size: 0.06, map, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.7 }),
    );
    this.scene.add(this.dust);
  }

  /** Dashed orbits placed strictly in the two inter-component glass bands. */
  private buildOrbits() {
    const specs = [
      { mmX: 400, mmY: 800, z: 0.3, rx: 3.1, ry: 0.95, tilt: [1.18, 0.12, -0.18] as const, color: PALETTE.cyan, dots: 3, speed: 1 },
      { mmX: 400, mmY: 1595, z: 0.25, rx: 3.0, ry: 1.05, tilt: [1.08, -0.16, 0.2] as const, color: PALETTE.lilac, dots: 2, speed: -0.75 },
    ];
    for (const spec of specs) {
      const group = new THREE.Group();
      group.position.copy(atDepth(spec.mmX, spec.mmY, spec.z));
      group.rotation.set(spec.tilt[0], spec.tilt[1], spec.tilt[2]);
      const curve = new THREE.EllipseCurve(0, 0, spec.rx, spec.ry, 0, Math.PI * 2, false, 0);
      const points = curve.getPoints(220).map((p) => new THREE.Vector3(p.x, p.y, 0));
      const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(points), new THREE.LineDashedMaterial({ color: spec.color, dashSize: 0.09, gapSize: 0.09, transparent: true, opacity: 0.8 }));
      line.computeLineDistances();
      group.add(line);
      const dots: THREE.Mesh[] = [];
      for (let i = 0; i < spec.dots; i++) {
        const dot = new THREE.Mesh(new THREE.SphereGeometry(0.075, 24, 12), new THREE.MeshBasicMaterial({ color: spec.color, toneMapped: false }));
        group.add(dot);
        dots.push(dot);
      }
      this.scene.add(group);
      this.orbits.push({ line, dots, curve, group, speed: spec.speed });
    }
  }

  // ── Frame ──────────────────────────────────────────────────────────────────────────────

  /** Render the scene at time `t` (seconds). Deterministic for a given t, intro and orbit. */
  render(t: number) {
    const ease = (x: number) => 1 - Math.pow(1 - x, 3);
    this.bodies.forEach((body, i) => {
      const local = Math.min(1, Math.max(0, this.intro * 1.6 - i * 0.12));
      const k = ease(local);
      body.mesh.scale.setScalar(body.scale * (0.001 + 0.999 * k));
      body.mesh.position.set(body.base.x, body.base.y + Math.sin(t * 0.45 + body.phase) * 0.08 - (1 - k) * 0.6, body.base.z);
      body.mesh.rotation.set(body.baseRot.x + t * body.spin.x, body.baseRot.y + t * body.spin.y, body.baseRot.z + t * body.spin.z);
    });

    this.pixelData.forEach((p, i) => {
      const pos = atDepth(p.x, p.y, p.z + Math.sin(t * 0.8 + p.phase) * 0.12);
      const twinkle = 0.85 + Math.sin(t * 1.3 + p.phase * 3) * 0.15;
      this.dummy.position.copy(pos);
      this.dummy.rotation.set(0, Math.sin(t * 0.3 + p.phase) * 0.4, 0);
      this.dummy.scale.setScalar(p.s * twinkle);
      this.dummy.updateMatrix();
      this.pixels.setMatrixAt(i, this.dummy.matrix);
    });
    this.pixels.instanceMatrix.needsUpdate = true;

    const pos = this.dust.geometry.getAttribute("position") as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const bx = this.dustBase[i * 3]!;
      const by = this.dustBase[i * 3 + 1]!;
      const drift = ((by + 10 + t * 0.12 * (0.5 + (i % 7) / 7)) % 20) - 10;
      pos.setXYZ(i, bx + Math.sin(t * 0.3 + i) * 0.05, drift, this.dustBase[i * 3 + 2]!);
    }
    pos.needsUpdate = true;

    for (const orbit of this.orbits) {
      orbit.dots.forEach((dot, i) => {
        const u = (((this.orbit * orbit.speed + i / orbit.dots.length) % 1) + 1) % 1;
        const p = orbit.curve.getPoint(u);
        dot.position.set(p.x, p.y, 0);
      });
      (orbit.line.material as THREE.LineDashedMaterial).opacity = 0.8 * this.intro;
    }

    this.renderer.render(this.scene, this.camera);
  }

  dispose() {
    this.bgTexture?.dispose();
    this.scene.traverse((object) => {
      const mesh = object as THREE.Mesh;
      mesh.geometry?.dispose();
      const material = mesh.material as THREE.Material | THREE.Material[] | undefined;
      if (Array.isArray(material)) material.forEach((m) => m.dispose());
      else material?.dispose();
    });
    this.scene.environment?.dispose();
    this.renderer.dispose();
  }
}
