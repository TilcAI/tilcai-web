import { createHmac, randomUUID } from "node:crypto";
import { after } from "next/server";
import { findLink } from "@/lib/links/registry";
import { clientIp, describeDevice, destinationUrl, localHourIn, parseLinkCode, truncateIp, type LinkVisit } from "@/lib/links/spec";
import { linkStore } from "@/lib/links/store";
import { siteUrl } from "@/lib/site";

const VISITOR_COOKIE = "tl_vid";
const ONE_YEAR = 365 * 24 * 3600;

const cookieOf = (request: Request, name: string): string | null => {
  for (const part of (request.headers.get("cookie") ?? "").split(";")) {
    const [key, ...value] = part.trim().split("=");
    if (key === name) return decodeURIComponent(value.join("="));
  }
  return null;
};

const header = (request: Request, name: string): string | null => {
  const value = request.headers.get(name);
  if (!value) return null;
  try {
    return decodeURIComponent(value).slice(0, 120);
  } catch {
    return value.slice(0, 120);
  }
};

/**
 * Tracked link: `/r/<code>` (typed) or `/R/<CODE>-Q` (scanned). Records the visit after the
 * response and sends the visitor on with a 302 — never 301, which browsers cache and would skip
 * the count on the next scan. Rules: docs/link-analytics.md.
 */
export async function GET(request: Request, ctx: { params: Promise<{ code: string }> }): Promise<Response> {
  const { code: raw } = await ctx.params;
  const parsed = parseLinkCode(raw);
  const link = parsed ? findLink(parsed.code) : undefined;
  if (!parsed || !link) return Response.redirect(new URL("/es", siteUrl), 302);

  const now = new Date();
  const existingVisitor = cookieOf(request, VISITOR_COOKIE);
  const visitorId = existingVisitor && /^[0-9a-f-]{36}$/.test(existingVisitor) ? existingVisitor : randomUUID();
  const visitId = randomUUID();
  const ip = clientIp(request.headers);
  const salt = process.env.LINKS_IP_SALT;
  const timezone = header(request, "x-vercel-ip-timezone");
  const day = now.toISOString().slice(0, 10);

  const visit: LinkVisit = {
    schema: "tilcai.link-visit/1",
    id: visitId,
    code: link.code,
    channel: parsed.channel,
    at: now.toISOString(),
    localHour: localHourIn(timezone, now),
    timezone,
    ip: ip && process.env.LINKS_STORE_RAW_IP === "1" ? ip : null,
    ipTruncated: ip ? truncateIp(ip) : null,
    ipHash: ip && salt ? createHmac("sha256", salt).update(ip).digest("hex").slice(0, 24) : null,
    visitorId,
    returning: visitorId === existingVisitor,
    device: describeDevice(request.headers.get("user-agent")),
    language: request.headers.get("accept-language")?.split(",")[0]?.trim().slice(0, 20) ?? null,
    country: header(request, "x-vercel-ip-country") ?? header(request, "cf-ipcountry"),
    region: header(request, "x-vercel-ip-country-region"),
    city: header(request, "x-vercel-ip-city"),
    referer: request.headers.get("referer")?.slice(0, 200) ?? null,
    preLaunch: day < link.liveFrom,
    expired: Boolean(link.liveUntil && day > link.liveUntil),
  };

  after(() => linkStore().record(visit));

  const base = process.env.NEXT_PUBLIC_SITE_URL || (process.env.NODE_ENV === "development" ? new URL(request.url).origin : siteUrl);
  return new Response(null, {
    status: 302,
    headers: {
      location: destinationUrl(link, base, visitId, parsed.channel),
      "cache-control": "no-store, max-age=0",
      "referrer-policy": "no-referrer",
      "x-robots-tag": "noindex",
      "set-cookie": `${VISITOR_COOKIE}=${visitorId}; Path=/; Max-Age=${ONE_YEAR}; SameSite=Lax; HttpOnly${base.startsWith("https") ? "; Secure" : ""}`,
    },
  });
}
