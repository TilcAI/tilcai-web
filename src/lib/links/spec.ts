import type { TrackedLink } from "./registry.ts";

/**
 * The pure part of TilcAI's tracked links (docs/link-analytics.md): reading the code a visitor
 * typed or scanned, describing the device and building the destination. No I/O here, so the
 * rules are testable without a server.
 */

/** How the visitor arrived. The QR carries the `-q` suffix; the printed short URL does not. */
export type LinkChannel = "qr" | "typed" | "nfc";

const CHANNEL_SUFFIX: Record<string, LinkChannel> = { q: "qr", n: "nfc" };

/**
 * `RL01-Q`, `rl01-q`, `rl01` → `{ code: "rl01", channel }`. QR codes are printed in uppercase
 * (QR alphanumeric mode is ~40 % denser than byte mode), so codes are case-insensitive.
 */
export function parseLinkCode(raw: string): { code: string; channel: LinkChannel } | null {
  const match = /^([a-z]{2}\d{2})(?:-([a-z]))?$/.exec(decodeURIComponent(raw).trim().toLowerCase());
  if (!match) return null;
  const channel = match[2] ? CHANNEL_SUFFIX[match[2]] : "typed";
  return channel ? { code: match[1]!, channel } : null;
}

/** The URL that goes inside a QR: uppercase so the whole string fits QR alphanumeric mode. */
export const qrPayload = (host: string, code: string): string => `HTTPS://${host.toUpperCase()}/R/${code.toUpperCase()}-Q`;

/** The URL printed for people to type. */
export const shortUrl = (host: string, code: string): string => `${host.toLowerCase()}/r/${code.toLowerCase()}`;

/** The client address, from the proxy headers the host sets. First hop only. */
export function clientIp(headers: Headers): string | null {
  const forwarded = headers.get("x-vercel-forwarded-for") ?? headers.get("x-forwarded-for") ?? headers.get("x-real-ip");
  const first = forwarded?.split(",")[0]?.trim();
  return first && /^[0-9a-f.:]{3,45}$/i.test(first) ? first : null;
}

/** IPv4 to its /24, IPv6 to its /48: enough for network and city, not for one household. */
export function truncateIp(ip: string): string {
  if (ip.includes(".") && !ip.includes(":")) return ip.split(".").slice(0, 3).concat("0").join(".");
  const v4mapped = /::ffff:(\d+\.\d+\.\d+\.\d+)$/i.exec(ip);
  if (v4mapped) return truncateIp(v4mapped[1]!);
  const [head = ""] = ip.split("::");
  const groups = head.split(":").filter(Boolean);
  return `${groups.slice(0, 3).join(":")}::`;
}

export interface DeviceInfo {
  type: "mobile" | "tablet" | "desktop" | "bot" | "unknown";
  os: string;
  browser: string;
  /** What opened the link inside an app (Instagram, WhatsApp, the iOS camera…). */
  inApp: string | null;
}

const BOT = /bot|crawl|spider|slurp|preview|facebookexternalhit|whatsapp\/|telegrambot|discordbot|curl|wget|python-requests|headless/i;

/** A short description of the device. Deliberately coarse: no full user-agent fingerprinting. */
export function describeDevice(ua: string | null): DeviceInfo {
  if (!ua) return { type: "unknown", os: "unknown", browser: "unknown", inApp: null };
  if (BOT.test(ua)) return { type: "bot", os: "n/a", browser: "n/a", inApp: null };
  const os = /iPhone|iPad|iPod/.test(ua) ? "iOS" : /Android/.test(ua) ? "Android" : /Windows/.test(ua) ? "Windows" : /Mac OS X/.test(ua) ? "macOS" : /CrOS/.test(ua) ? "ChromeOS" : /Linux/.test(ua) ? "Linux" : "other";
  const type = /iPad|Tablet/.test(ua) || (/Android/.test(ua) && !/Mobile/.test(ua)) ? "tablet" : /Mobi|iPhone|Android/.test(ua) ? "mobile" : "desktop";
  const browser = /EdgA?\//.test(ua) ? "Edge" : /SamsungBrowser/.test(ua) ? "Samsung" : /OPR\//.test(ua) ? "Opera" : /Firefox|FxiOS/.test(ua) ? "Firefox" : /Chrome|CriOS/.test(ua) ? "Chrome" : /Safari/.test(ua) ? "Safari" : "other";
  const inApp = /Instagram/.test(ua) ? "Instagram" : /FBAN|FBAV/.test(ua) ? "Facebook" : /LinkedInApp/.test(ua) ? "LinkedIn" : /Line\//.test(ua) ? "Line" : /; wv\)/.test(ua) ? "webview" : null;
  return { type, os, browser, inApp };
}

/** The destination with UTM parameters and the visit id, so the landing can join both sides. */
export function destinationUrl(link: TrackedLink, base: string, visitId: string, channel: LinkChannel): string {
  const url = new URL(link.destination, base);
  url.searchParams.set("utm_source", link.source);
  url.searchParams.set("utm_medium", link.medium);
  url.searchParams.set("utm_campaign", link.campaign);
  url.searchParams.set("utm_content", `${link.code}_${channel}`);
  url.searchParams.set("tl_visit", visitId);
  return url.toString();
}

/** One visit, as stored and as forwarded to the analytics webhook. */
export interface LinkVisit {
  schema: "tilcai.link-visit/1";
  id: string;
  code: string;
  channel: LinkChannel;
  /** Moment of the request, ISO 8601 UTC. */
  at: string;
  /** Local hour of the visitor (0-23) when the host gives a time zone; useful for footfall. */
  localHour: number | null;
  timezone: string | null;
  /** Full address only when LINKS_STORE_RAW_IP=1 (see the privacy section of the guide). */
  ip: string | null;
  ipTruncated: string | null;
  /** HMAC of the full address with LINKS_IP_SALT: counts unique networks without keeping the IP. */
  ipHash: string | null;
  /** First-party, random, 1-year cookie: tells a first scan from a repeat. */
  visitorId: string;
  returning: boolean;
  device: DeviceInfo;
  language: string | null;
  country: string | null;
  region: string | null;
  city: string | null;
  referer: string | null;
  /** Visit before liveFrom (proofs, tests) or after liveUntil. */
  preLaunch: boolean;
  expired: boolean;
}

/** Local hour in `timezone`, or null when the zone is missing or unknown. */
export function localHourIn(timezone: string | null, at: Date): number | null {
  if (!timezone) return null;
  try {
    const hour = new Intl.DateTimeFormat("en-US", { timeZone: timezone, hour: "numeric", hourCycle: "h23" }).format(at);
    return Number(hour);
  } catch {
    return null;
  }
}
