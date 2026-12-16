import assert from "node:assert/strict";
import test from "node:test";
import { TRACKED_LINKS, findLink } from "../src/lib/links/registry.ts";
import { clientIp, describeDevice, destinationUrl, localHourIn, parseLinkCode, qrPayload, shortUrl, truncateIp } from "../src/lib/links/spec.ts";
import { summarize } from "../src/lib/links/store.ts";

test("a code is read in any casing, and its suffix says how the visitor came", () => {
  assert.deepEqual(parseLinkCode("RL01-Q"), { code: "rl01", channel: "qr" });
  assert.deepEqual(parseLinkCode("rl01"), { code: "rl01", channel: "typed" });
  assert.deepEqual(parseLinkCode("rl01-n"), { code: "rl01", channel: "nfc" });
  assert.equal(parseLinkCode("rl01-x"), null);
  assert.equal(parseLinkCode("roller"), null);
  assert.equal(parseLinkCode("../etc"), null);
});

test("the QR payload is lowercase and retains the scan channel", () => {
  const payload = qrPayload("tilcai.com", "rl01");
  assert.equal(payload, "https://tilcai.com/r/rl01-q");
  assert.equal(qrPayload("TILCAI.COM", "RL01"), payload);
  assert.deepEqual(parseLinkCode(new URL(payload).pathname.split("/").at(-1)!), { code: "rl01", channel: "qr" });
  assert.equal(shortUrl("TILCAI.COM", "RL01"), "tilcai.com/r/rl01");
});

test("every registered link has a unique, well-formed code and a local destination", () => {
  const codes = new Set<string>();
  for (const link of TRACKED_LINKS) {
    assert.match(link.code, /^[a-z]{2}\d{2}$/);
    assert.ok(!codes.has(link.code), `${link.code} is unique`);
    codes.add(link.code);
    assert.ok(link.destination.startsWith("/"), "destination is a path of this site");
    assert.match(link.campaign, /^[a-z0-9_]+$/);
    assert.match(link.liveFrom, /^\d{4}-\d{2}-\d{2}$/);
  }
  assert.ok(findLink("rl01"), "the roller link exists");
});

test("the destination carries the UTM set and the visit id", () => {
  const url = new URL(destinationUrl(findLink("rl01")!, "https://www.tilcai.com", "visit-1", "qr"));
  assert.equal(url.pathname, "/links");
  assert.equal(url.searchParams.get("utm_medium"), "print");
  assert.equal(url.searchParams.get("utm_content"), "rl01_qr");
  assert.equal(url.searchParams.get("tl_visit"), "visit-1");
});

test("addresses: first proxy hop, truncated to a network", () => {
  assert.equal(clientIp(new Headers({ "x-forwarded-for": "190.129.10.20, 10.0.0.1" })), "190.129.10.20");
  assert.equal(clientIp(new Headers({ "x-forwarded-for": "<script>" })), null);
  assert.equal(truncateIp("190.129.10.20"), "190.129.10.0");
  assert.equal(truncateIp("2800:cd0:1234:5678::1"), "2800:cd0:1234::");
  assert.equal(truncateIp("::ffff:190.129.10.20"), "190.129.10.0");
});

test("devices are described coarsely and bots are told apart", () => {
  const iphone = describeDevice("Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1");
  assert.deepEqual(iphone, { type: "mobile", os: "iOS", browser: "Safari", inApp: null });
  assert.equal(describeDevice("Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/131.0 Mobile Safari/537.36").os, "Android");
  assert.equal(describeDevice("WhatsApp/2.23 A").type, "bot");
  assert.equal(describeDevice(null).type, "unknown");
});

test("local hour follows the visitor's zone", () => {
  assert.equal(localHourIn("America/La_Paz", new Date("2026-12-15T03:30:00Z")), 23);
  assert.equal(localHourIn("Not/AZone", new Date()), null);
  assert.equal(localHourIn(null, new Date()), null);
});

test("the summary leaves bots and pre-launch proofs out", () => {
  const base = { schema: "tilcai.link-visit/1" as const, code: "rl01", channel: "qr" as const, localHour: 10, timezone: null, ip: null, ipTruncated: null, ipHash: "a", returning: false, language: null, country: "BO", region: null, city: null, referer: null, expired: false };
  const mobile = { type: "mobile" as const, os: "iOS", browser: "Safari", inApp: null };
  const s = summarize([
    { ...base, id: "1", at: "2026-12-15T10:00:00Z", visitorId: "v1", device: mobile, preLaunch: false },
    { ...base, id: "2", at: "2026-12-15T11:00:00Z", visitorId: "v1", device: mobile, preLaunch: false, returning: true },
    { ...base, id: "3", at: "2026-12-14T11:00:00Z", visitorId: "v2", device: mobile, preLaunch: true },
    { ...base, id: "4", at: "2026-12-15T12:00:00Z", visitorId: "v3", device: { type: "bot", os: "n/a", browser: "n/a", inApp: null }, preLaunch: false },
  ]);
  assert.equal(s.visits, 2);
  assert.equal(s.uniqueVisitors, 1);
  assert.equal(s.returning, 1);
  assert.deepEqual(s.excluded, { bots: 1, preLaunch: 1 });
});
