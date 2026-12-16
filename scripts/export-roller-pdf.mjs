#!/usr/bin/env node
/**
 * Exports the 100 × 200 cm roller (`/es/roller?print=1&ppm=4`) to a vector+3D PDF at 1:1 scale
 * (1000 × 2000 mm = 39.3701 × 78.7402 in) using Google Chrome via the DevTools Protocol.
 *
 * Usage:
 *   pnpm roller:pdf
 *   pnpm roller:pdf --url=http://localhost:3000/en/roller --ppm=5 --out=roller/tilcai-roller-en-100x200cm.pdf
 */
import { spawn } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";

const args = Object.fromEntries(
  process.argv.slice(2).map((arg) => {
    const [k, ...rest] = arg.replace(/^--/, "").split("=");
    return [k, rest.join("=") || "1"];
  }),
);

const outFile = resolve(args.out || "roller/tilcai-roller-100x200cm.pdf");
const ppm = Number(args.ppm || 4);
const lang = args.lang === "en" ? "en" : "es";
const chromeBin = process.env.CHROME_BIN || "google-chrome";

async function waitHttp(url, timeoutMs = 30000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(url);
      if (res.ok) return res;
      if (res.status >= 500) {
        const text = await res.text();
        throw new Error(`HTTP ${res.status} from ${url}: ${text.slice(0, 300)}`);
      }
    } catch (err) {
      if (String(err?.message || "").startsWith("HTTP ")) throw err;
      /* retry while server starts */
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`Timed out waiting for ${url}`);
}

class CdpClient {
  #ws;
  #id = 0;
  #pending = new Map();

  constructor(ws) {
    this.#ws = ws;
    ws.addEventListener("message", (event) => {
      const msg = JSON.parse(String(event.data));
      if (msg.id && this.#pending.has(msg.id)) {
        const { resolve: ok, reject: fail } = this.#pending.get(msg.id);
        this.#pending.delete(msg.id);
        if (msg.error) fail(new Error(msg.error.message));
        else ok(msg.result);
      } else if (msg.method === "Runtime.exceptionThrown") {
        console.error("[roller:pdf][page exception]", msg.params?.exceptionDetails?.text, msg.params?.exceptionDetails?.exception?.description || "");
      } else if (msg.method === "Runtime.consoleAPICalled" && msg.params?.type === "error") {
        console.error("[roller:pdf][console.error]", ...(msg.params.args || []).map((a) => a.value ?? a.description ?? ""));
      }
    });
  }

  static async connect(wsUrl) {
    const ws = new WebSocket(wsUrl);
    await new Promise((ok, fail) => {
      ws.addEventListener("open", ok, { once: true });
      ws.addEventListener("error", fail, { once: true });
    });
    return new CdpClient(ws);
  }

  send(method, params = {}) {
    const id = ++this.#id;
    return new Promise((ok, fail) => {
      this.#pending.set(id, { resolve: ok, reject: fail });
      this.#ws.send(JSON.stringify({ id, method, params }));
    });
  }

  close() {
    this.#ws.close();
  }
}

let serverProc = null;
let targetUrl = args.url;

try {
  if (!targetUrl) {
    const port = Number(args.port || 3487);
    const base = `http://127.0.0.1:${port}`;
    let running = false;
    try {
      const probe = await fetch(`${base}/${lang}/roller`, { signal: AbortSignal.timeout(800) });
      running = probe.ok;
    } catch {
      running = false;
    }
    if (!running) {
      console.log(`[roller:pdf] Starting Next server on ${base}…`);
      serverProc = spawn("./node_modules/.bin/next", ["dev", "--port", String(port), "--hostname", "127.0.0.1"], {
        stdio: ["ignore", "inherit", "inherit"],
        detached: true,
        env: { ...process.env, NEXT_TELEMETRY_DISABLED: "1" },
      });
      await waitHttp(`${base}/${lang}/roller`, 60000);
    }
    targetUrl = `${base}/${lang}/roller`;
  }

  const url = new URL(targetUrl);
  url.searchParams.set("print", "1");
  url.searchParams.set("ppm", String(ppm));

  const profileDir = mkdtempSync(join(tmpdir(), "tilcai-roller-chrome-"));
  const debugPort = 9322 + Math.floor(Math.random() * 400);
  const chromeArgs = [
    "--headless=new",
    "--no-sandbox",
    "--disable-dev-shm-usage",
    "--enable-webgl",
    "--ignore-gpu-blocklist",
    ...(args.software === "1"
      ? ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"]
      : []),
    `--remote-debugging-port=${debugPort}`,
    `--user-data-dir=${profileDir}`,
    "about:blank",
  ];
  const chrome = spawn(chromeBin, chromeArgs, { stdio: ["ignore", "pipe", "pipe"] });

  try {
    const versionRes = await waitHttp(`http://127.0.0.1:${debugPort}/json/version`, 15000);
    const targetsRes = await fetch(`http://127.0.0.1:${debugPort}/json/list`);
    const targets = await targetsRes.json();
    void versionRes;
    const pageTarget = targets.find((t) => t.type === "page");
    if (!pageTarget) throw new Error("No page target found in headless Chrome");

    const cdp = await CdpClient.connect(pageTarget.webSocketDebuggerUrl);
    await cdp.send("Page.enable");
    await cdp.send("Runtime.enable");
    await cdp.send("Emulation.setDeviceMetricsOverride", {
      width: 1200,
      height: 3000,
      deviceScaleFactor: 1,
      mobile: false,
    });

    console.log(`[roller:pdf] Rendering ${url.toString()}…`);
    await cdp.send("Page.navigate", { url: url.toString() });

    const deadline = Date.now() + 90000;
    let ready = false;
    while (Date.now() < deadline) {
      const check = await cdp.send("Runtime.evaluate", {
        expression: `({ ready: document.documentElement.dataset.rollerReady === "1", error: document.documentElement.dataset.rollerError || null })`,
        returnByValue: true,
      });
      const val = check?.result?.value;
      if (val?.error) throw new Error(`Roller browser error: ${val.error}`);
      if (val?.ready === true) {
        ready = true;
        break;
      }
      await new Promise((r) => setTimeout(r, 300));
    }
    if (!ready) throw new Error("Timed out waiting for Three.js 3D scene snapshot (data-roller-ready=1)");

    const pdf = await cdp.send("Page.printToPDF", {
      landscape: false,
      printBackground: true,
      preferCSSPageSize: true,
      paperWidth: 1000 / 25.4,
      paperHeight: 2000 / 25.4,
      marginTop: 0,
      marginBottom: 0,
      marginLeft: 0,
      marginRight: 0,
      scale: 1,
    });

    mkdirSync(dirname(outFile), { recursive: true });
    const bytes = Buffer.from(pdf.data, "base64");
    writeFileSync(outFile, bytes);
    console.log(`[roller:pdf] Saved ${outFile} (${(bytes.byteLength / (1024 * 1024)).toFixed(2)} MB, 1000 × 2000 mm)`);
    cdp.close();
  } finally {
    chrome.kill("SIGTERM");
    await new Promise((r) => setTimeout(r, 250));
    try {
      rmSync(profileDir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
    } catch {
      /* ignore late Chrome lock cleanup */
    }
  }
} finally {
  if (serverProc?.pid) {
    try {
      process.kill(-serverProc.pid, "SIGTERM");
    } catch {
      serverProc.kill("SIGTERM");
    }
  }
}
