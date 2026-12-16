"use client";

import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { useEffect, useRef, useState } from "react";
import {
  ROLLER_PALETTE as PALETTE,
  ROLLER_PIXEL_COLORS,
  createDustTexture,
  createRollerGlass,
  createRollerRng,
  drawRollerGlow,
  drawRollerRibbons,
} from "../roller/rollerTheme";

interface GlassBody {
  mesh: THREE.Mesh;
  base: THREE.Vector3;
  baseRot: THREE.Euler;
  spin: THREE.Vector3;
  phase: number;
}

/**
 * Ambient 3D roller backdrop for `/links`: deep night gradient, chromatic ribbons,
 * dashed orbits, refractive Fluent glass bodies, and bottom voxel dissolve, leaving
 * the central 520px link column unobstructed and high-contrast.
 */
export function LinksBackdrop({ className }: { className?: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        canvas,
        antialias: true,
        alpha: false,
        powerPreference: "high-performance",
      });
    } catch {
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.setClearColor(PALETTE.night);
    (renderer as THREE.WebGLRenderer & { transmissionResolutionScale?: number }).transmissionResolutionScale = 0.5;

    const scene = new THREE.Scene();
    const FOV = 32;
    const DIST = 16;
    const BG_Z = -3.0;
    const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 100);
    camera.position.set(0, 0, DIST);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTarget = pmrem.fromScene(new RoomEnvironment(), 0.03);
    scene.environment = envTarget.texture;
    scene.environmentIntensity = 1.05;
    pmrem.dispose();

    const key = new THREE.DirectionalLight("#ffffff", 2.2);
    key.position.set(-4, 8, 10);
    const rim = new THREE.DirectionalLight(PALETTE.lilac, 1.4);
    rim.position.set(6, -4, 6);
    scene.add(key, rim, new THREE.AmbientLight("#8f86c9", 0.55));

    const bgMaterial = new THREE.MeshBasicMaterial({ toneMapped: false });
    let bgPlane: THREE.Mesh | null = null;
    let bgTexture: THREE.CanvasTexture | null = null;
    let bodies: GlassBody[] = [];
    let pixels: THREE.InstancedMesh | null = null;
    let pixelData: Array<{ x: number; y: number; z: number; s: number; phase: number }> = [];
    let dust: THREE.Points | null = null;
    let dustBase = new Float32Array(0);
    let dustBoundH = 5;
    const dustMap = createDustTexture();
    const dummy = new THREE.Object3D();
    const glassGroup = new THREE.Group();
    const pixelGroup = new THREE.Group();
    const orbitGroup = new THREE.Group();
    scene.add(glassGroup, pixelGroup, orbitGroup);

    let orbits: Array<{ line: THREE.Line; dots: THREE.Mesh[]; curve: THREE.EllipseCurve; speed: number }> = [];

    const clearGroup = (group: THREE.Group) => {
      while (group.children.length > 0) {
        const child = group.children.pop()!;
        child.traverse((obj) => {
          const mesh = obj as THREE.Mesh;
          mesh.geometry?.dispose();
          const mat = mesh.material as THREE.Material | THREE.Material[] | undefined;
          if (Array.isArray(mat)) mat.forEach((m) => m.dispose());
          else mat?.dispose();
        });
      }
    };

    const rebuild = () => {
      const host = canvas.parentElement;
      const w = Math.max(320, host?.clientWidth || window.innerWidth);
      const h = Math.max(320, host?.clientHeight || window.innerHeight);
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      renderer.setPixelRatio(dpr);
      renderer.setSize(w, h, false);

      const aspect = w / h;
      camera.aspect = aspect;
      camera.updateProjectionMatrix();

      const halfH = Math.tan(THREE.MathUtils.degToRad(FOV / 2)) * DIST;
      const halfW = halfH * aspect;
      const bgScale = (DIST - BG_Z) / DIST;

      // Rebuild backdrop plane & 2D texture with the roller's deep gradient, grid, glows, and ribbons.
      if (bgPlane) {
        bgPlane.geometry.dispose();
        scene.remove(bgPlane);
      }
      bgPlane = new THREE.Mesh(new THREE.PlaneGeometry(halfW * 2 * bgScale, halfH * 2 * bgScale), bgMaterial);
      bgPlane.position.z = BG_Z;
      scene.add(bgPlane);

      const texW = Math.min(1600, Math.round(w * Math.min(dpr, 1.25)));
      const texH = Math.min(1600, Math.round(h * Math.min(dpr, 1.25)));
      const c2d = document.createElement("canvas");
      c2d.width = texW;
      c2d.height = texH;
      const g = c2d.getContext("2d")!;
      g.scale(texW / w, texH / h);

      const base = g.createLinearGradient(0, 0, 0, h);
      base.addColorStop(0, "#07051A");
      base.addColorStop(0.45, PALETTE.night);
      base.addColorStop(0.75, "#08051B");
      base.addColorStop(1, "#0F0A3A");
      g.fillStyle = base;
      g.fillRect(0, 0, w, h);

      const desktop = w >= 900;
      const glowScale = Math.min(w, h) / 860;
      drawRollerGlow(g, w, h, w * 0.84, h * 0.14, 420 * glowScale, PALETTE.violet, 0.34);
      drawRollerGlow(g, w, h, w * 0.14, h * 0.28, 360 * glowScale, PALETTE.cyan, 0.22);
      drawRollerGlow(g, w, h, w * 0.18, h * 0.82, 380 * glowScale, PALETTE.violet, 0.34);
      drawRollerGlow(g, w, h, w * 0.84, h * 0.78, 360 * glowScale, PALETTE.cyan, 0.24);
      drawRollerGlow(g, w, h, w * 0.5, h * 1.02, 560 * Math.max(0.9, glowScale), PALETTE.electric, 0.42);

      // Subtle architectural grid matching GlassScene.
      g.strokeStyle = "rgba(243,239,249,0.045)";
      g.lineWidth = 0.7;
      for (let x = 80; x < w; x += 80) {
        g.beginPath();
        g.moveTo(x, 0);
        g.lineTo(x, h);
        g.stroke();
      }
      for (let y = 80; y < h; y += 80) {
        g.beginPath();
        g.moveTo(0, y);
        g.lineTo(w, y);
        g.stroke();
      }

      const ribbonScale = desktop ? 0.78 : 0.48;
      const ribbonAlpha = desktop ? 0.62 : 0.5;
      drawRollerRibbons(g, w * 0.5, h * (desktop ? 0.14 : 0.12), w * 1.35, -0.1, ribbonScale, ribbonAlpha);
      drawRollerRibbons(g, w * 0.5, h * (desktop ? 0.88 : 0.9), w * 1.35, 0.06, ribbonScale, ribbonAlpha);

      // Subtle dashed orbital accents framing the center shell.
      g.setLineDash([4, 7]);
      g.lineWidth = 1.1;
      g.strokeStyle = "rgba(85,229,222,0.28)";
      g.beginPath();
      g.ellipse(w * 0.5, h * 0.5, Math.min(w * 0.46, 560), Math.min(h * 0.42, 420), -0.04, 0, Math.PI * 2);
      g.stroke();
      g.setLineDash([]);

      bgTexture?.dispose();
      bgTexture = new THREE.CanvasTexture(c2d);
      bgTexture.colorSpace = THREE.SRGBColorSpace;
      bgMaterial.map = bgTexture;
      bgMaterial.needsUpdate = true;

      // Rebuild refractive 3D glass bodies strictly in outer wings (desktop) or edges (mobile).
      clearGroup(glassGroup);
      bodies = [];
      const addBody = (
        geometry: THREE.BufferGeometry,
        material: THREE.Material,
        nx: number,
        ny: number,
        z: number,
        rot: [number, number, number],
        spin: [number, number, number],
        phase: number,
      ) => {
        const mesh = new THREE.Mesh(geometry, material);
        const depthScale = (DIST - z) / DIST;
        const basePos = new THREE.Vector3(nx * halfW * depthScale, ny * halfH * depthScale, z);
        mesh.position.copy(basePos);
        mesh.rotation.set(...rot);
        glassGroup.add(mesh);
        bodies.push({ mesh, base: basePos, baseRot: mesh.rotation.clone(), spin: new THREE.Vector3(...spin), phase });
      };

      const s = desktop ? Math.min(1.0, Math.max(0.76, halfW / 7.2)) : 0.52;
      const xEdge = desktop ? 0.68 : 0.84;
      addBody(
        new THREE.TorusGeometry(0.78 * s, 0.2 * s, 40, 120),
        createRollerGlass({ thickness: 0.9 }),
        -xEdge,
        desktop ? 0.56 : 0.78,
        0.7,
        [0.95, 0.32, 0.45],
        [0.04, 0.09, 0.05],
        0.4,
      );
      addBody(
        new RoundedBoxGeometry(1.32 * s, 1.32 * s, 1.32 * s, 8, 0.2 * s),
        createRollerGlass(),
        xEdge,
        desktop ? 0.6 : 0.76,
        0.8,
        [0.55, 0.62, 0.18],
        [0.05, 0.08, 0.02],
        1.2,
      );
      addBody(
        new THREE.SphereGeometry(0.32 * s, 48, 24),
        createRollerGlass({ thickness: 0.9, attenuationColor: new THREE.Color("#C8F5F2") }),
        desktop ? -0.49 : -0.76,
        desktop ? -0.02 : -0.68,
        1.2,
        [0, 0, 0],
        [0, 0.2, 0],
        5.2,
      );
      addBody(
        new RoundedBoxGeometry(1.42 * s, 1.42 * s, 1.42 * s, 8, 0.22 * s),
        createRollerGlass({ attenuationColor: new THREE.Color("#C8F5F2") }),
        desktop ? -0.66 : -0.82,
        desktop ? -0.68 : -0.82,
        0.7,
        [-0.58, 0.36, -0.32],
        [-0.04, 0.06, 0.03],
        1.9,
      );
      addBody(
        new RoundedBoxGeometry(1.24 * s, 1.24 * s, 1.24 * s, 8, 0.19 * s),
        createRollerGlass({ dispersion: 11, thickness: 1.5, attenuationColor: new THREE.Color("#E5D4FF") }),
        desktop ? 0.67 : 0.82,
        desktop ? -0.66 : -0.8,
        0.9,
        [0.48, 0.72, -0.35],
        [0.03, 0.1, 0.02],
        4.4,
      );

      // Rebuild dashed 3D orbits along the upper and lower ribbon bands.
      clearGroup(orbitGroup);
      orbits = [];
      const orbitSpecs = [
        { ny: desktop ? 0.58 : 0.76, rx: halfW * 0.78, ry: 0.62 * s, tilt: [1.18, 0.1, -0.15] as const, color: PALETTE.cyan, dots: 3, speed: 1 },
        { ny: desktop ? -0.67 : -0.82, rx: halfW * 0.76, ry: 0.56 * s, tilt: [1.12, -0.1, 0.12] as const, color: PALETTE.lilac, dots: 2, speed: -0.75 },
      ];
      for (const spec of orbitSpecs) {
        const gOrbit = new THREE.Group();
        gOrbit.position.set(0, spec.ny * halfH * ((DIST - 0.25) / DIST), 0.25);
        gOrbit.rotation.set(spec.tilt[0], spec.tilt[1], spec.tilt[2]);
        const curve = new THREE.EllipseCurve(0, 0, spec.rx, spec.ry, 0, Math.PI * 2, false, 0);
        const pts = curve.getPoints(180).map((p) => new THREE.Vector3(p.x, p.y, 0));
        const line = new THREE.Line(
          new THREE.BufferGeometry().setFromPoints(pts),
          new THREE.LineDashedMaterial({ color: spec.color, dashSize: 0.08, gapSize: 0.08, transparent: true, opacity: 0.45 }),
        );
        line.computeLineDistances();
        gOrbit.add(line);
        const dots: THREE.Mesh[] = [];
        for (let i = 0; i < spec.dots; i++) {
          const dot = new THREE.Mesh(
            new THREE.SphereGeometry(0.055 * Math.max(0.75, s), 18, 10),
            new THREE.MeshBasicMaterial({ color: spec.color, toneMapped: false }),
          );
          gOrbit.add(dot);
          dots.push(dot);
        }
        orbitGroup.add(gOrbit);
        orbits.push({ line, dots, curve, speed: spec.speed });
      }

      // Rebuild bottom 3D voxel pixel dissolve matching the roller base.
      clearGroup(pixelGroup);
      pixelData = [];
      const rand = createRollerRng(42);
      const cell = desktop ? 0.17 : 0.15;
      const bandHeight = halfH * 0.17;
      for (let py = -halfH + cell * 0.4; py < -halfH + bandHeight; py += cell) {
        const progress = 1 - (py - (-halfH)) / bandHeight;
        const prob = progress * progress * 0.85;
        for (let px = -halfW + cell * 0.5; px < halfW; px += cell) {
          if (rand() > prob) continue;
          pixelData.push({ x: px, y: py, z: -0.6 + rand() * 0.45, s: 0.55 + rand() * 0.45, phase: rand() * Math.PI * 2 });
        }
      }
      if (pixelData.length > 0) {
        const pMat = new THREE.MeshStandardMaterial({
          roughness: 0.35,
          metalness: 0.1,
          emissive: new THREE.Color("#1a0f52"),
          emissiveIntensity: 0.55,
        });
        const boxSize = desktop ? 0.12 : 0.1;
        pixels = new THREE.InstancedMesh(new RoundedBoxGeometry(boxSize, boxSize, boxSize, 2, boxSize * 0.16), pMat, pixelData.length);
        const col = new THREE.Color();
        pixelData.forEach((_, idx) => pixels!.setColorAt(idx, col.set(ROLLER_PIXEL_COLORS[Math.floor(rand() * ROLLER_PIXEL_COLORS.length)]!)));
        pixelGroup.add(pixels);
      } else {
        pixels = null;
      }

      // Rebuild floating luminous dust across current viewport bounds.
      if (dust) {
        dust.geometry.dispose();
        (dust.material as THREE.Material).dispose();
        scene.remove(dust);
      }
      const dRand = createRollerRng(99);
      const dCount = 150;
      const positions = new Float32Array(dCount * 3);
      const colors = new Float32Array(dCount * 3);
      const dPalette = [PALETTE.white, PALETTE.cyan, PALETTE.lilac, PALETTE.white];
      const dc = new THREE.Color();
      dustBoundH = halfH;
      for (let i = 0; i < dCount; i++) {
        const z = -1.4 + dRand() * 2.6;
        const depthScale = (DIST - z) / DIST;
        const x = (dRand() * 2 - 1) * halfW * depthScale;
        const y = (dRand() * 2 - 1) * halfH * depthScale;
        positions.set([x, y, z], i * 3);
        dc.set(dPalette[i % dPalette.length]!);
        colors.set([dc.r, dc.g, dc.b], i * 3);
      }
      dustBase = positions.slice();
      const dGeom = new THREE.BufferGeometry();
      dGeom.setAttribute("position", new THREE.BufferAttribute(positions, 3));
      dGeom.setAttribute("color", new THREE.BufferAttribute(colors, 3));
      dust = new THREE.Points(
        dGeom,
        new THREE.PointsMaterial({
          size: 0.055,
          map: dustMap,
          vertexColors: true,
          transparent: true,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
          opacity: 0.6,
        }),
      );
      scene.add(dust);
    };

    const renderFrame = (t: number) => {
      for (const body of bodies) {
        body.mesh.position.set(body.base.x, body.base.y + Math.sin(t * 0.45 + body.phase) * 0.06, body.base.z);
        body.mesh.rotation.set(body.baseRot.x + t * body.spin.x, body.baseRot.y + t * body.spin.y, body.baseRot.z + t * body.spin.z);
      }

      if (pixels) {
        pixelData.forEach((p, i) => {
          const depthScale = (DIST - (p.z + Math.sin(t * 0.8 + p.phase) * 0.1)) / DIST;
          const twinkle = 0.85 + Math.sin(t * 1.3 + p.phase * 3) * 0.15;
          dummy.position.set(p.x * depthScale, p.y * depthScale, p.z);
          dummy.rotation.set(0, Math.sin(t * 0.3 + p.phase) * 0.35, 0);
          dummy.scale.setScalar(p.s * twinkle);
          dummy.updateMatrix();
          pixels!.setMatrixAt(i, dummy.matrix);
        });
        pixels.instanceMatrix.needsUpdate = true;
      }

      if (dust) {
        const pos = dust.geometry.getAttribute("position") as THREE.BufferAttribute;
        const span = dustBoundH * 2;
        for (let i = 0; i < pos.count; i++) {
          const bx = dustBase[i * 3]!;
          const by = dustBase[i * 3 + 1]!;
          const drift = ((((by + dustBoundH + t * 0.09 * (0.5 + (i % 7) / 7)) % span) + span) % span) - dustBoundH;
          pos.setXYZ(i, bx + Math.sin(t * 0.3 + i) * 0.04, drift, dustBase[i * 3 + 2]!);
        }
        pos.needsUpdate = true;
      }

      const orbitProg = (t / 16) % 1;
      for (const o of orbits) {
        o.dots.forEach((dot, i) => {
          const u = (((orbitProg * o.speed + i / o.dots.length) % 1) + 1) % 1;
          const pt = o.curve.getPoint(u);
          dot.position.set(pt.x, pt.y, 0);
        });
      }

      renderer.render(scene, camera);
    };

    rebuild();
    renderFrame(7.4);
    setReady(true);

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let raf = 0;
    let elapsed = 7.4;
    let last = 0;

    const tick = (now: number) => {
      if (document.visibilityState === "visible") {
        if (last) elapsed += Math.min(0.05, (now - last) / 1000);
        last = now;
        renderFrame(elapsed);
      } else {
        last = 0;
      }
      raf = requestAnimationFrame(tick);
    };

    if (!reducedMotion) {
      raf = requestAnimationFrame(tick);
    }

    let resizeTimer: ReturnType<typeof setTimeout> | undefined;
    const onResize = () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => {
        rebuild();
        renderFrame(elapsed);
      }, 120);
    };
    window.addEventListener("resize", onResize);
    const ro = typeof ResizeObserver !== "undefined" && canvas.parentElement ? new ResizeObserver(onResize) : null;
    if (ro && canvas.parentElement) ro.observe(canvas.parentElement);

    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(resizeTimer);
      window.removeEventListener("resize", onResize);
      ro?.disconnect();
      clearGroup(glassGroup);
      clearGroup(pixelGroup);
      clearGroup(orbitGroup);
      bgPlane?.geometry.dispose();
      bgMaterial.dispose();
      bgTexture?.dispose();
      dustMap.dispose();
      if (dust) {
        dust.geometry.dispose();
        (dust.material as THREE.Material).dispose();
      }
      envTarget.dispose();
      renderer.dispose();
    };
  }, []);

  return <canvas ref={canvasRef} className={className} data-ready={ready ? "1" : "0"} aria-hidden="true" />;
}
