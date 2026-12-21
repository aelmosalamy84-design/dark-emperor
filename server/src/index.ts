export interface Env {
  DB: D1Database;
  ADMIN_API_KEY: string;
  ALLOWED_ORIGIN?: string;
}

const json = (data: unknown, status = 200, origin = "*") =>
  new Response(JSON.stringify(data), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "access-control-allow-origin": origin,
      "access-control-allow-methods": "GET,POST,OPTIONS",
      "access-control-allow-headers": "content-type,authorization",
      "cache-control": "no-store"
    }
  });

function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let out = 0;
  for (let i = 0; i < a.length; i++) out |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return out === 0;
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    const origin = env.ALLOWED_ORIGIN || "*";
    if (request.method === "OPTIONS") return new Response(null, {
      status: 204,
      headers: {
        "access-control-allow-origin": origin,
        "access-control-allow-methods": "GET,POST,OPTIONS",
        "access-control-allow-headers": "content-type,authorization"
      }
    });

    if (url.pathname === "/api/health" && request.method === "GET") {
      let database = "unavailable";
      try {
        await env.DB.prepare("SELECT 1 AS ok").first();
        database = "connected";
      } catch {}
      return json({ service: "DARK EMPEROR CORE", status: "online", database, version: "0.1.0" }, 200, origin);
    }

    const auth = request.headers.get("authorization") || "";
    const supplied = auth.startsWith("Bearer ") ? auth.slice(7) : "";
    if (!env.ADMIN_API_KEY || !safeEqual(supplied, env.ADMIN_API_KEY)) {
      return json({ error: "unauthorized" }, 401, origin);
    }

    if (url.pathname === "/api/admin/overview" && request.method === "GET") {
      try {
        const [reports, sources, jobs] = await Promise.all([
          env.DB.prepare("SELECT COUNT(*) AS count FROM reports").first(),
          env.DB.prepare("SELECT COUNT(*) AS count FROM data_sources WHERE enabled = 1").first(),
          env.DB.prepare("SELECT COUNT(*) AS count FROM jobs WHERE status = 'queued'").first()
        ]);
        return json({ reports: reports?.count ?? 0, activeSources: sources?.count ?? 0, queuedJobs: jobs?.count ?? 0 }, 200, origin);
      } catch {
        return json({ error: "database_not_ready" }, 503, origin);
      }
    }

    if (url.pathname === "/api/admin/ai/proposals" && request.method === "POST") {
      const body = await request.json().catch(() => null) as { title?: string; description?: string; risk?: string } | null;
      if (!body?.title || !body.description) return json({ error: "title_and_description_required" }, 400, origin);
      const id = crypto.randomUUID();
      await env.DB.prepare(
        "INSERT INTO ai_proposals (id, title, description, risk, status, created_at) VALUES (?, ?, ?, ?, 'pending_review', CURRENT_TIMESTAMP)"
      ).bind(id, body.title.slice(0,160), body.description.slice(0,4000), (body.risk || "medium").slice(0,20)).run();
      return json({ id, status: "pending_review", message: "اقتراح التطوير محفوظ وينتظر المراجعة البشرية." }, 201, origin);
    }

    return json({ error: "not_found" }, 404, origin);
  }
};