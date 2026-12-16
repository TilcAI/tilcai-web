import { sameSecret } from "@/lib/monitor/signature";
import { TRACKED_LINKS } from "@/lib/links/registry";
import { linkStore, summarize } from "@/lib/links/store";

/**
 * Counts per tracked link. `Authorization: Bearer <LINKS_DASHBOARD_TOKEN>`; without the token
 * configured it is open in development and closed in production. `?code=rl01` for one link,
 * `&raw=1` to include the visits themselves.
 */
export async function GET(request: Request): Promise<Response> {
  const token = process.env.LINKS_DASHBOARD_TOKEN;
  if (!token && process.env.NODE_ENV === "production") return Response.json({ error: "not_configured" }, { status: 503 });
  if (token) {
    const bearer = /^Bearer (.+)$/.exec(request.headers.get("authorization") ?? "")?.[1];
    if (!bearer || !sameSecret(bearer, token)) return Response.json({ error: "unauthorized" }, { status: 401 });
  }
  const q = new URL(request.url).searchParams;
  const code = q.get("code")?.toLowerCase();
  const links = TRACKED_LINKS.filter((link) => !code || link.code === code);
  const store = linkStore();
  return Response.json(
    {
      links: links.map((link) => {
        const visits = store.list(link.code);
        return { ...link, summary: summarize(visits), ...(q.get("raw") === "1" ? { visits } : {}) };
      }),
    },
    { headers: { "cache-control": "no-store" } },
  );
}
