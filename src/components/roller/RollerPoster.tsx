"use client";

import { animate, createTimeline, stagger } from "animejs";
import { useCallback, useEffect, useRef, useState } from "react";
import { GlassScene, POSTER_MM } from "./GlassScene";
import styles from "./Roller.module.css";
import { StyledQr } from "./StyledQr";

export interface RollerCopy {
  headline: string[];
  subheadline: string;
  scanTitle: string;
  scanBody: string;
  poweredBy: string;
  toolbar: { export: string; exporting: string; pause: string; play: string; quality: string; size: string; hint: string };
}

const MM_TO_PX = 96 / 25.4;
const PRINT_TIME = 7.4;

export function RollerPoster({
  copy,
  qrPayload,
  domain,
  printMode: initialPrint = false,
  printPpm: initialPpm = 4,
}: {
  copy: RollerCopy;
  qrPayload: string;
  domain: string;
  printMode?: boolean;
  printPpm?: number;
}) {
  const stageRef = useRef<HTMLDivElement>(null);
  const posterRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const snapshotRef = useRef<HTMLImageElement>(null);
  const sceneRef = useRef<GlassScene | null>(null);
  const [printMode, setPrintMode] = useState(initialPrint);
  const clock = useRef({ t: 0, last: 0, playing: !initialPrint });
  const [scale, setScale] = useState(0.1);
  const [playing, setPlaying] = useState(!initialPrint);
  const [exporting, setExporting] = useState(false);
  const [ppm, setPpm] = useState(initialPpm);
  const [ready, setReady] = useState(false);

  // Fit the 80 × 200 cm poster in the window (the poster itself is laid out in real millimetres).
  useEffect(() => {
    if (printMode) return;
    const fit = () => {
      const stage = stageRef.current;
      if (!stage) return;
      const pad = 32;
      const s = Math.min((stage.clientHeight - pad * 2) / (POSTER_MM.h * MM_TO_PX), (stage.clientWidth - pad * 2) / (POSTER_MM.w * MM_TO_PX));
      setScale(Math.max(0.05, s));
    };
    fit();
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, [printMode]);

  const previewPpm = useCallback(() => Math.min(2, Math.max(0.8, scale * MM_TO_PX * (window.devicePixelRatio || 1))), [scale]);

  // Three.js scene + render loop.
  useEffect(() => {
    let cancelled = false;
    let raf = 0;
    const search = new URLSearchParams(window.location.search);
    const isPrint = initialPrint || search.get("print") === "1";
    const queryPpm = Number(search.get("ppm"));
    const targetPpm = Number.isFinite(queryPpm) && queryPpm >= 1 && queryPpm <= 8 ? queryPpm : initialPpm;
    if (isPrint) {
      setPrintMode(true);
      setPlaying(false);
      clock.current.playing = false;
    }
    if (targetPpm !== initialPpm) setPpm(targetPpm);
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    (async () => {
      try {
        await document.fonts.ready.catch(() => undefined);
        if (cancelled || !canvasRef.current) return;
        const scene = new GlassScene(canvasRef.current);
        sceneRef.current = scene;

        if (isPrint) {
          scene.setResolution(targetPpm);
          scene.intro = 1;
          scene.orbit = 0.18;
          await snapshot(scene);
          setReady(true);
          return;
        }

        scene.setResolution(previewPpm());
        if (reducedMotion) {
          clock.current.playing = false;
          setPlaying(false);
          clock.current.t = PRINT_TIME;
        } else {
          scene.intro = 0;
          animate(scene, { intro: 1, duration: 2400, delay: 300, ease: "outQuart" });
          animate(scene, { orbit: [0, 1], duration: 14000, ease: "linear", loop: true });
        }
        const loop = (now: number) => {
          const c = clock.current;
          if (c.playing) c.t += Math.min(0.05, (now - (c.last || now)) / 1000);
          c.last = now;
          scene.render(c.t);
          raf = requestAnimationFrame(loop);
        };
        raf = requestAnimationFrame(loop);
        setReady(true);
      } catch (err) {
        console.error("[roller] failed to initialize 3D scene", err);
        document.documentElement.dataset.rollerError = err instanceof Error ? err.message : String(err);
      }
    })();
    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
      sceneRef.current?.dispose();
      sceneRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!printMode && ready && !exporting) sceneRef.current?.setResolution(previewPpm());
  }, [scale, ready, exporting, printMode, previewPpm]);

  // DOM choreography with anime.js (screen only; print renders resting state).
  useEffect(() => {
    if (printMode || !ready || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const root = posterRef.current!;
    const q = (sel: string) => Array.from(root.querySelectorAll<HTMLElement | SVGElement>(sel));
    const modules = q("[data-qr-modules] rect");
    const tl = createTimeline({ defaults: { ease: "outExpo" } });
    tl.add(q("[data-anim=head]"), { opacity: [0, 1], translateY: ["-12mm", "0mm"], duration: 1100, delay: stagger(100) })
      .add(q("[data-anim=hero]"), { opacity: [0, 1], translateY: ["14mm", "0mm"], duration: 1100, delay: stagger(110) }, "-=850")
      .add(q("[data-anim=mascot]"), { opacity: [0, 1], scale: [0.95, 1], translateY: ["12mm", "0mm"], duration: 1200 }, "-=750")
      .add(modules, { opacity: [0, 1], scale: [0.2, 1], duration: 650, delay: stagger(3, { from: "center" }) }, "-=950")
      .add(q("[data-qr-eye]"), { opacity: [0, 1], duration: 550, delay: stagger(110) }, "-=850")
      .add(q("[data-anim=card]"), { opacity: [0, 1], translateY: ["10mm", "0mm"], duration: 1000 }, "-=750")
      .add(q("[data-anim=copy]"), { opacity: [0, 1], translateX: ["8mm", "0mm"], duration: 850, delay: stagger(90) }, "-=750")
      .add(q("[data-anim=foot]"), { opacity: [0, 1], translateY: ["10mm", "0mm"], duration: 950 }, "-=650");
    const loops = [
      animate(q("[data-anim=scan]"), { translateY: ["0mm", "316mm"], opacity: [{ to: 1, duration: 300 }, { to: 1, duration: 1800 }, { to: 0, duration: 300 }], duration: 2400, loop: true, loopDelay: 900, ease: "inOutSine" }),
      animate(q("[data-anim=chevron]"), { opacity: [0.2, 1, 0.2], translateX: ["4mm", "-4mm"], duration: 1400, delay: stagger(160, { reversed: true }), loop: true, ease: "inOutSine" }),
      animate(q("[data-anim=shine]"), { translateX: ["-120%", "320%"], duration: 2600, loop: true, loopDelay: 2200, ease: "inOutQuad" }),
    ];
    return () => {
      tl.revert();
      loops.forEach((a) => a.revert());
    };
  }, [ready, printMode]);

  /** Freeze a frame at print resolution and swap the canvas for an image the PDF can embed. */
  const snapshot = async (scene: GlassScene) => {
    scene.render(PRINT_TIME);
    const canvas = canvasRef.current!;
    const img = snapshotRef.current!;
    img.src = canvas.toDataURL("image/jpeg", 0.95);
    await img.decode().catch(() => undefined);
    document.documentElement.dataset.rollerReady = "1";
  };

  const exportPdf = async () => {
    const scene = sceneRef.current;
    if (!scene) return;
    setExporting(true);
    const wasPlaying = clock.current.playing;
    clock.current.playing = false;
    const intro = scene.intro;
    scene.intro = 1;
    await new Promise((r) => setTimeout(r, 50));
    scene.setResolution(ppm);
    await snapshot(scene);
    const restore = () => {
      window.removeEventListener("afterprint", restore);
      scene.intro = intro;
      scene.setResolution(previewPpm());
      clock.current.playing = wasPlaying;
      setExporting(false);
    };
    window.addEventListener("afterprint", restore);
    window.print();
  };

  const togglePlay = () => {
    clock.current.playing = !clock.current.playing;
    setPlaying(clock.current.playing);
  };

  const width = POSTER_MM.w * MM_TO_PX;
  const height = POSTER_MM.h * MM_TO_PX;

  return (
    <div className={`${styles.root} ${printMode ? styles.printMode : ""}`} data-ready={ready ? "1" : "0"}>
      {!printMode && (
        <aside className={styles.toolbar} aria-label="Roller">
          <span className={styles.toolSize}>{copy.toolbar.size}</span>
          <button type="button" onClick={togglePlay} className={styles.toolButton}>
            {playing ? copy.toolbar.pause : copy.toolbar.play}
          </button>
          <label className={styles.toolSelect}>
            {copy.toolbar.quality}
            <select value={ppm} onChange={(e) => setPpm(Number(e.target.value))}>
              <option value={3}>3 px/mm · 76 dpi</option>
              <option value={4}>4 px/mm · 102 dpi</option>
              <option value={5}>5 px/mm · 127 dpi</option>
            </select>
          </label>
          <button type="button" onClick={exportPdf} className={`${styles.toolButton} ${styles.toolPrimary}`} disabled={!ready || exporting}>
            {exporting ? copy.toolbar.exporting : copy.toolbar.export}
          </button>
          <span className={styles.toolHint}>{copy.toolbar.hint}</span>
        </aside>
      )}

      <div ref={stageRef} className={styles.stage}>
        <div className={styles.frame} style={printMode ? undefined : { width: width * scale, height: height * scale }}>
          <div ref={posterRef} className={styles.poster} style={printMode ? undefined : { transform: `scale(${scale})` }}>
            {/* 3D WebGL backdrop & glass layer (z-index: 1). */}
            <canvas ref={canvasRef} className={styles.canvas} />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img ref={snapshotRef} className={styles.snapshot} alt="" />

            {/* Foreground content (z-index: 3): every text element sits strictly in front of 3D shapes. */}
            <header className={styles.header}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img data-anim="head" className={styles.logo} src="/brand/tilcai-logo-white.png" alt="TilcAI" />
              <div data-anim="head" className={styles.pill}>
                <span data-anim="shine" className={styles.pillShine} aria-hidden />
                <span className={styles.pillLabel}>{copy.poweredBy}</span>
                <span className={styles.pillDivider} aria-hidden />
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img className={styles.stellar} src="/roller/stellar-logo-white.svg" alt="Stellar" />
              </div>
            </header>

            {/* Monumental headline: upper eye-level zone, strictly in front of 3D elements. */}
            <section className={styles.hero}>
              <h1 className={styles.headline}>
                {copy.headline.map((line, idx) => (
                  <span
                    key={line}
                    data-anim="hero"
                    className={`${styles.headlineLine} ${idx === copy.headline.length - 1 ? styles.headlineAccent : ""}`}
                  >
                    {line}
                  </span>
                ))}
              </h1>
              <p data-anim="hero" className={styles.subheadline}>
                {copy.subheadline}
              </p>
            </section>

            {/* Center mascot showcase holding the real scannable TilcAI QR code. */}
            <section data-anim="mascot" className={styles.mascotShowcase}>
              <div className={styles.qrSlot}>
                <div className={styles.qrInner}>
                  <StyledQr payload={qrPayload} className={styles.qr} title="TilcAI QR" />
                  <span data-anim="scan" className={styles.scan} aria-hidden />
                </div>
              </div>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/roller/mascots-qr-frame.png" alt="" className={styles.mascotsOverlay} />
            </section>

            {/* Horizontal Fluent-glass CTA banner directly below the mascots & QR. */}
            <section data-anim="card" className={styles.ctaBar}>
              <span className={styles.cardEdge} aria-hidden />
              <span data-anim="copy" className={styles.ctaAccent} aria-hidden />
              <h2 data-anim="copy" className={styles.scanTitle}>
                {copy.scanTitle.split(" ").map((word, idx, arr) => (
                  <span key={word} className={idx === arr.length - 1 ? styles.scanTitleAccent : undefined}>
                    {word}
                  </span>
                ))}
              </h2>
              <span className={styles.ctaDivider} aria-hidden />
              <div className={styles.ctaRight}>
                <p data-anim="copy" className={styles.scanBody}>
                  {copy.scanBody}
                </p>
                <div data-anim="copy" className={styles.chevrons} aria-hidden>
                  {[0, 1, 2].map((i) => (
                    <span key={i} data-anim="chevron">
                      ‹
                    </span>
                  ))}
                </div>
              </div>
            </section>

            <footer className={styles.footer}>
              <span data-anim="foot" className={styles.domain}>
                {domain}
              </span>
            </footer>
          </div>
        </div>
      </div>
    </div>
  );
}
