import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import test from "node:test";
import { qrMatrix } from "../src/lib/roller/qr.ts";
import { findLink } from "../src/lib/links/registry.ts";
import { qrPayload, shortUrl } from "../src/lib/links/spec.ts";
import { ROLLER_COPY, ROLLER_HOST, ROLLER_LINK_CODE } from "../src/lib/roller/copy.ts";

const root = new URL("../", import.meta.url);

test("the roller link rl01 is registered and encodes as a compact QR v3 (29x29) symbol", () => {
  const link = findLink(ROLLER_LINK_CODE);
  assert.ok(link, "rl01 is registered");
  const payload = qrPayload(ROLLER_HOST, ROLLER_LINK_CODE);
  assert.equal(payload, "HTTPS://TILCAI.COM/R/RL01-Q");
  assert.equal(shortUrl(ROLLER_HOST, ROLLER_LINK_CODE), "tilcai.com/r/rl01");
  const matrix = qrMatrix(payload);
  assert.equal(matrix.size, 29, "alphanumeric uppercase + level H fits in 29x29 modules");
  assert.equal(matrix.dark(0, 0), true, "top-left finder outer corner is dark");
  assert.equal(matrix.dark(3, 3), true, "top-left finder center is dark");
});

test("all brand and partner assets required by the roller exist", () => {
  for (const rel of [
    "public/brand/tilcai-logo-white.png",
    "public/brand/tilcai-mark-white.png",
    "public/roller/stellar-logo-white.svg",
    "public/roller/stellar-logo-black.svg",
    "public/roller/mascots-qr-frame.png",
  ]) {
    assert.ok(existsSync(new URL(rel, root)), `${rel} exists`);
  }
  const stellarSvg = readFileSync(new URL("public/roller/stellar-logo-white.svg", root), "utf8");
  assert.match(stellarSvg, /viewBox="0 0 106 26"/);
  assert.match(stellarSvg, /fill="#FFFFFF"/);
});

test("Spanish and English roller copy are concise, distance-readable, and include Powered by label", () => {
  for (const lang of ["es", "en"] as const) {
    const c = ROLLER_COPY[lang];
    assert.equal(c.headline.length, 3);
    assert.ok(c.subheadline.length > 0);
    assert.match(c.poweredBy, /powered by/i);
    assert.ok(c.scanTitle.length > 0 && c.scanBody.length > 0);
  }
});
