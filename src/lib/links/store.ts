import { appendFileSync, existsSync, mkdirSync, readFileSync } from "node:fs";
import { dirname } from "node:path";
import type { LinkVisit } from "./spec.ts";

/**
 * Where visits to tracked links are kept.
 *
 *  - Always in memory (the newest LINKS_STORE_CAPACITY visits) for the summary endpoint.
 *  - LINKS_STORE_FILE: JSON lines on disk, for a single long-lived server (container, VPS).
 *  - LINKS_WEBHOOK_URL: every visit is POSTed there as JSON — the durable path on serverless
 *    hosting (a database endpoint, an n8n/Make flow, a Google Apps Script that fills a sheet…).
 */
export interface LinkStore {
  record(visit: LinkVisit): Promise<void>;
  list(code?: string): LinkVisit[];
}

class MemoryLinkStore implements LinkStore {
  private visits: LinkVisit[] = [];
  private readonly capacity: number;
  private readonly file: string | undefined;
  private readonly webhook: string | undefined;
  private readonly webhookSecret: string | undefined;

  constructor(capacity: number, file: string | undefined, webhook: string | undefined, webhookSecret: string | undefined) {
    this.capacity = capacity;
    this.file = file;
    this.webhook = webhook;
    this.webhookSecret = webhookSecret;
    if (file && existsSync(file)) {
      for (const line of readFileSync(file, "utf8").split("\n")) {
        if (!line.trim()) continue;
        try {
          this.visits.push(JSON.parse(line) as LinkVisit);
        } catch {
          /* a truncated last line after a crash is skipped */
        }
      }
      this.visits = this.visits.slice(-capacity);
    }
  }

  async record(visit: LinkVisit): Promise<void> {
    this.visits.push(visit);
    if (this.visits.length > this.capacity) this.visits.splice(0, this.visits.length - this.capacity);
    if (this.file) {
      mkdirSync(dirname(this.file), { recursive: true });
      appendFileSync(this.file, `${JSON.stringify(visit)}\n`);
    }
    if (this.webhook) {
      try {
        await fetch(this.webhook, {
          method: "POST",
          headers: { "content-type": "application/json", ...(this.webhookSecret ? { authorization: `Bearer ${this.webhookSecret}` } : {}) },
          body: JSON.stringify(visit),
          signal: AbortSignal.timeout(4000),
        });
      } catch (error) {
        console.error("[links] webhook delivery failed", (error as Error).message);
      }
    }
  }

  list(code?: string): LinkVisit[] {
    return code ? this.visits.filter((visit) => visit.code === code) : [...this.visits];
  }
}

const globalStore = globalThis as typeof globalThis & { __tilcaiLinkStore?: LinkStore };

export function linkStore(env: Record<string, string | undefined> = process.env): LinkStore {
  globalStore.__tilcaiLinkStore ??= new MemoryLinkStore(
    Number(env.LINKS_STORE_CAPACITY) || 5000,
    env.LINKS_STORE_FILE || undefined,
    env.LINKS_WEBHOOK_URL || undefined,
    env.LINKS_WEBHOOK_SECRET || undefined,
  );
  return globalStore.__tilcaiLinkStore;
}

/** Counts for one code: what the summary endpoint returns. Bots and pre-launch proofs apart. */
export function summarize(visits: LinkVisit[]) {
  const real = visits.filter((visit) => visit.device.type !== "bot" && !visit.preLaunch);
  const tally = (key: (visit: LinkVisit) => string | number | null) => {
    const counts: Record<string, number> = {};
    for (const visit of real) {
      const value = String(key(visit) ?? "unknown");
      counts[value] = (counts[value] ?? 0) + 1;
    }
    return counts;
  };
  return {
    visits: real.length,
    uniqueVisitors: new Set(real.map((visit) => visit.visitorId)).size,
    uniqueNetworks: new Set(real.map((visit) => visit.ipHash).filter(Boolean)).size,
    returning: real.filter((visit) => visit.returning).length,
    excluded: { bots: visits.filter((visit) => visit.device.type === "bot").length, preLaunch: visits.filter((visit) => visit.preLaunch).length },
    byChannel: tally((visit) => visit.channel),
    byDay: tally((visit) => visit.at.slice(0, 10)),
    byLocalHour: tally((visit) => visit.localHour),
    byDevice: tally((visit) => visit.device.type),
    byOs: tally((visit) => visit.device.os),
    byCountry: tally((visit) => visit.country),
    byCity: tally((visit) => visit.city),
    first: real[0]?.at ?? null,
    last: real.at(-1)?.at ?? null,
  };
}
