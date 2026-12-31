export interface Env {
  DB: D1Database;
  ADMIN_API_KEY: string;
  ALLOWED_ORIGIN?: string;
  TELEGRAM_BOT_TOKEN?: string;
  TELEGRAM_WEBHOOK_SECRET?: string;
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


    // Telegram webhook: creates report drafts for human review; never submits reports.
    if (url.pathname === "/api/bot/telegram" && request.method === "POST") {
      const expected = request.headers.get("x-telegram-bot-api-secret-token") || "";
      if (!env.TELEGRAM_WEBHOOK_SECRET || !safeEqual(expected, env.TELEGRAM_WEBHOOK_SECRET)) {
        return json({ error: "unauthorized_webhook" }, 401, origin);
      }
      const update = await request.json().catch(() => null) as {
        message?: { chat?: { id?: number }; text?: string };
      } | null;
      const chatId = update?.message?.chat?.id;
      const messageText = (update?.message?.text || "").trim();
      if (!chatId || !messageText) return json({ ok: true }, 200, origin);
      let reply = "أهلاً بك في DARK REPORTS.\nاستخدم: /new https://رابط-الحساب-أو-الفيديو\nسيتم إنشاء مسودة للمراجعة البشرية فقط.";
      if (messageText.startsWith("/new ")) {
        const subject = messageText.slice(5).trim();
        if (!/^https?:\/\//i.test(subject) || subject.length > 1000) {
          reply = "الرابط غير صالح. أرسل /new متبوعًا برابط يبدأ بـ https://";
        } else {
          const id = crypto.randomUUID();
          await env.DB.prepare("INSERT INTO emperor_reports (id, report_type, subject_ref, status, result_json, board_key) VALUES (?, 'telegram_intake', ?, 'needs_details', ?, 'dark_emperor')")
            .bind(id, subject, JSON.stringify({ intake: "telegram", chatId: String(chatId), stage: "awaiting_description" })).run();
          await env.DB.prepare("INSERT INTO audit_events (id, action, resource_type, resource_id, metadata_json) VALUES (?, 'telegram_report_intake_created', 'report', ?, ?)")
            .bind(crypto.randomUUID(), id, JSON.stringify({ channel: "telegram", chatId: String(chatId) })).run();
          reply = "تم إنشاء مسودة استقبال رقم: " + id + "\nأكمل وصف الوقائع من لوحة DARK REPORTS.";
        }
      } else if (messageText.startsWith("/describe ")) {
        const parts = messageText.slice(10).trim().split(/\s+/);
        const reportId = parts.shift() || "";
        const description = parts.join(" ").trim();
        if (!/^[0-9a-f-]{36}$/i.test(reportId) || description.length < 12 || description.length > 3000) {
          reply = "الصيغة: /describe رقم_المسودة وصف الوقائع (12 إلى 3000 حرف).";
        } else {
          const draft = await env.DB.prepare("SELECT result_json FROM emperor_reports WHERE id = ? AND report_type = 'telegram_intake'").bind(reportId).first<{ result_json: string | null }>();
          let intake: Record<string, unknown> = {};
          try { intake = JSON.parse(draft?.result_json || "{}") as Record<string, unknown>; } catch {}
          if (!draft || String(intake.chatId || "") !== String(chatId)) {
            reply = "لم أجد مسودة بهذا الرقم مرتبطة بهذه المحادثة.";
          } else {
            const updated = { ...intake, description, stage: "ready_for_human_review", description_received_at: new Date().toISOString() };
            await env.DB.prepare("UPDATE emperor_reports SET result_json = ?, status = 'needs_review' WHERE id = ?")
              .bind(JSON.stringify(updated), reportId).run();
            await env.DB.prepare("INSERT INTO audit_events (id, action, resource_type, resource_id, metadata_json) VALUES (?, 'telegram_report_description_added', 'report', ?, ?)")
              .bind(crypto.randomUUID(), reportId, JSON.stringify({ channel: "telegram", chatId: String(chatId) })).run();
            reply = "تم إلحاق الوصف بالمسودة بنجاح. الملف الآن بانتظار المراجعة البشرية، ولن يُرسل أي بلاغ تلقائيًا.";
          }
        }
      } else if (messageText === "/start" || messageText === "/help") {
        reply = "أهلاً بك في DARK REPORTS.\n/new رابط_TikTok — إنشاء مسودة\n/describe رقم_المسودة وصف_الوقائع — إكمال الوصف\nكل الملفات للمراجعة البشرية فقط.";
      } else {
        reply = "الأوامر المتاحة: /new رابط_TikTok أو /describe رقم_المسودة وصف_الوقائع. لا يتم إرسال أي بلاغ تلقائيًا.";
      }
      if (!env.TELEGRAM_BOT_TOKEN) return json({ ok: true, warning: "telegram_token_not_configured" }, 200, origin);
      const sent = await fetch("https://api.telegram.org/bot" + env.TELEGRAM_BOT_TOKEN + "/sendMessage", {
        method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ chat_id: chatId, text: reply })
      });
      if (!sent.ok) return json({ error: "telegram_delivery_failed" }, 502, origin);
      return json({ ok: true }, 200, origin);
    }

    const auth = request.headers.get("authorization") || "";
    const supplied = auth.startsWith("Bearer ") ? auth.slice(7) : "";
    if (!env.ADMIN_API_KEY || !safeEqual(supplied, env.ADMIN_API_KEY)) {
      return json({ error: "unauthorized" }, 401, origin);
    }

    if (url.pathname === "/api/admin/reports" && request.method === "GET") {
      const board = url.searchParams.get("board");
      if (board && !["dark_emperor", "dark_reports_pro"].includes(board)) return json({ error: "invalid_board" }, 400, origin);
      const query = board
        ? env.DB.prepare("SELECT id, customer_id, report_type, subject_ref, status, result_json, board_key, created_at FROM emperor_reports WHERE board_key = ? ORDER BY created_at DESC LIMIT 200").bind(board)
        : env.DB.prepare("SELECT id, customer_id, report_type, subject_ref, status, result_json, board_key, created_at FROM emperor_reports ORDER BY created_at DESC LIMIT 200");
      const rows = await query.all();
      return json({ reports: rows.results ?? [] }, 200, origin);
    }

    if (url.pathname === "/api/admin/reports" && request.method === "POST") {
      const body = await request.json().catch(() => null) as { board?: string; customerId?: string; reportType?: string; subjectRef?: string; result?: unknown } | null;
      if (!body || !["dark_emperor", "dark_reports_pro"].includes(body.board || "") || !body.reportType || !body.subjectRef) {
        return json({ error: "board_report_type_and_subject_required" }, 400, origin);
      }
      const id = crypto.randomUUID();
      const resultJson = body.result === undefined ? null : JSON.stringify(body.result);
      await env.DB.prepare("INSERT INTO emperor_reports (id, customer_id, report_type, subject_ref, status, result_json, board_key) VALUES (?, ?, ?, ?, 'queued', ?, ?)")
        .bind(id, body.customerId || null, body.reportType.slice(0, 80), body.subjectRef.slice(0, 1000), resultJson, body.board).run();
      await env.DB.prepare("INSERT INTO audit_events (id, action, resource_type, resource_id, metadata_json) VALUES (?, 'report_created', 'report', ?, ?)")
        .bind(crypto.randomUUID(), id, JSON.stringify({ board: body.board, reportType: body.reportType })).run();
      return json({ id, board: body.board, status: "queued" }, 201, origin);
    }

    if (url.pathname === "/api/admin/sources" && request.method === "GET") {
      const rows = await env.DB.prepare("SELECT id, name, category, endpoint, enabled, access_type, terms_url, last_checked_at FROM data_sources ORDER BY category, name").all();
      return json({ sources: rows.results ?? [] }, 200, origin);
    }


    // Agency account registry: metadata only. Never accept passwords, cookies, or session tokens.
    if (url.pathname === "/api/admin/agency-accounts" && request.method === "GET") {
      const rows = await env.DB.prepare(
        "SELECT id, platform, username, platform_account_id, owner_label, agency_label, status, created_at FROM agency_accounts ORDER BY created_at DESC LIMIT 300"
      ).all();
      return json({ accounts: rows.results ?? [] }, 200, origin);
    }

    if (url.pathname === "/api/admin/agency-accounts" && request.method === "POST") {
      const body = await request.json().catch(() => null) as {
        platform?: string; username?: string; platformAccountId?: string;
        ownerLabel?: string; agencyLabel?: string;
      } | null;
      if (!body?.username || !body.ownerLabel) return json({ error: "username_and_owner_required" }, 400, origin);
      const id = crypto.randomUUID();
      await env.DB.prepare(
        "INSERT INTO agency_accounts (id, platform, username, platform_account_id, owner_label, agency_label, status) VALUES (?, ?, ?, ?, ?, ?, 'pending_authorization')"
      ).bind(id, (body.platform || "tiktok").slice(0, 40), body.username.replace(/^@/, "").slice(0, 100),
        body.platformAccountId?.slice(0, 160) || null, body.ownerLabel.slice(0, 160), body.agencyLabel?.slice(0, 160) || null).run();
      await env.DB.prepare(
        "INSERT INTO audit_events (id, action, resource_type, resource_id, metadata_json) VALUES (?, 'agency_account_registered', 'agency_account', ?, ?)"
      ).bind(crypto.randomUUID(), id, JSON.stringify({ platform: body.platform || "tiktok", username: body.username.slice(0, 100) })).run();
      return json({ id, status: "pending_authorization" }, 201, origin);
    }

    if (url.pathname === "/api/admin/account-authorizations" && request.method === "GET") {
      const rows = await env.DB.prepare(
        "SELECT id, account_id, scope_text, starts_at, expires_at, status, consent_reference, created_at FROM account_authorizations ORDER BY created_at DESC LIMIT 300"
      ).all();
      return json({ authorizations: rows.results ?? [] }, 200, origin);
    }

    if (url.pathname === "/api/admin/account-authorizations" && request.method === "POST") {
      const body = await request.json().catch(() => null) as {
        accountId?: string; scopeText?: string; startsAt?: string; expiresAt?: string; consentReference?: string;
      } | null;
      if (!body?.accountId || !body.scopeText || !body.consentReference) {
        return json({ error: "account_scope_and_consent_reference_required" }, 400, origin);
      }
      const account = await env.DB.prepare("SELECT id FROM agency_accounts WHERE id = ?").bind(body.accountId).first();
      if (!account) return json({ error: "agency_account_not_found" }, 404, origin);
      const id = crypto.randomUUID();
      await env.DB.prepare(
        "INSERT INTO account_authorizations (id, account_id, scope_text, starts_at, expires_at, status, consent_reference) VALUES (?, ?, ?, ?, ?, 'active', ?)"
      ).bind(id, body.accountId, body.scopeText.slice(0, 2000), body.startsAt || null, body.expiresAt || null, body.consentReference.slice(0, 500)).run();
      await env.DB.prepare("UPDATE agency_accounts SET status = 'authorized' WHERE id = ?").bind(body.accountId).run();
      await env.DB.prepare(
        "INSERT INTO audit_events (id, action, resource_type, resource_id, metadata_json) VALUES (?, 'account_authorization_created', 'account_authorization', ?, ?)"
      ).bind(crypto.randomUUID(), id, JSON.stringify({ accountId: body.accountId, scopeText: body.scopeText.slice(0, 500), expiresAt: body.expiresAt || null })).run();
      return json({ id, accountId: body.accountId, status: "active" }, 201, origin);
    }

    if (url.pathname === "/api/admin/report-account-links" && request.method === "GET") {
      const rows = await env.DB.prepare(
        "SELECT l.id, l.report_id, l.account_id, a.username, l.purpose, l.status, l.created_at FROM emperor_report_account_links l JOIN agency_accounts a ON a.id = l.account_id ORDER BY l.created_at DESC LIMIT 300"
      ).all();
      return json({ links: rows.results ?? [] }, 200, origin);
    }

    if (url.pathname === "/api/admin/report-account-links" && request.method === "POST") {
      const body = await request.json().catch(() => null) as { reportId?: string; accountId?: string; purpose?: string } | null;
      if (!body?.reportId || !body.accountId || !body.purpose) return json({ error: "report_account_and_purpose_required" }, 400, origin);
      const report = await env.DB.prepare("SELECT id FROM emperor_reports WHERE id = ?").bind(body.reportId).first();
      if (!report) return json({ error: "report_not_found" }, 404, origin);
      const authorization = await env.DB.prepare(
        "SELECT id FROM account_authorizations WHERE account_id = ? AND status = 'active' AND (starts_at IS NULL OR starts_at <= CURRENT_TIMESTAMP) AND (expires_at IS NULL OR expires_at > CURRENT_TIMESTAMP) ORDER BY created_at DESC LIMIT 1"
      ).bind(body.accountId).first();
      if (!authorization) return json({ error: "active_authorization_required" }, 403, origin);
      const id = crypto.randomUUID();
      await env.DB.prepare(
        "INSERT INTO emperor_report_account_links (id, report_id, account_id, authorization_id, purpose, status) VALUES (?, ?, ?, ?, ?, 'review_only')"
      ).bind(id, body.reportId, body.accountId, authorization.id, body.purpose.slice(0, 1000)).run();
      await env.DB.prepare(
        "INSERT INTO audit_events (id, action, resource_type, resource_id, metadata_json) VALUES (?, 'report_account_linked', 'report', ?, ?)"
      ).bind(crypto.randomUUID(), body.reportId, JSON.stringify({ accountId: body.accountId, linkId: id, authorizationId: authorization.id, status: "review_only" })).run();
      return json({ id, reportId: body.reportId, accountId: body.accountId, status: "review_only", submission: "manual_by_owner_or_client_only" }, 201, origin);
    }

    if (url.pathname === "/api/admin/overview" && request.method === "GET") {
      try {
        const [reports, sources, jobs] = await Promise.all([
          env.DB.prepare("SELECT COUNT(*) AS count FROM emperor_reports").first(),
          env.DB.prepare("SELECT COUNT(*) AS count FROM data_sources WHERE enabled = 1").first(),
          env.DB.prepare("SELECT COUNT(*) AS count FROM jobs WHERE status = 'queued'").first()
        ]);
        return json({ reports: reports?.count ?? 0, activeSources: sources?.count ?? 0, queuedJobs: jobs?.count ?? 0 }, 200, origin);
      } catch {
        return json({ error: "database_not_ready" }, 503, origin);
      }
    }

    // Durable job queue: enqueue and inspect work; execution is intentionally separate.
    if (url.pathname === "/api/admin/jobs" && request.method === "GET") {
      const status = url.searchParams.get("status");
      const allowedStatuses = ["queued", "running", "completed", "failed", "cancelled"];
      if (status && !allowedStatuses.includes(status)) return json({ error: "invalid_status" }, 400, origin);
      const query = status
        ? env.DB.prepare("SELECT id, job_type, status, input_json, result_json, created_at, updated_at FROM jobs WHERE status = ? ORDER BY created_at DESC LIMIT 200").bind(status)
        : env.DB.prepare("SELECT id, job_type, status, input_json, result_json, created_at, updated_at FROM jobs ORDER BY created_at DESC LIMIT 200");
      const rows = await query.all();
      return json({ jobs: rows.results ?? [] }, 200, origin);
    }

    if (url.pathname === "/api/admin/jobs" && request.method === "POST") {
      const body = await request.json().catch(() => null) as { jobType?: string; input?: unknown } | null;
      const allowedTypes = ["public_profile_analysis", "data_import_validate", "report_draft_prepare", "source_health_check"];
      if (!body?.jobType || !allowedTypes.includes(body.jobType)) return json({ error: "unsupported_job_type" }, 400, origin);
      const inputJson = JSON.stringify(body.input ?? {});
      if (inputJson.length > 12000) return json({ error: "job_input_too_large" }, 413, origin);
      const id = crypto.randomUUID();
      await env.DB.prepare(
        "INSERT INTO jobs (id, job_type, status, input_json, result_json, created_at, updated_at) VALUES (?, ?, 'queued', ?, NULL, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)"
      ).bind(id, body.jobType, inputJson).run();
      await env.DB.prepare(
        "INSERT INTO audit_events (id, action, resource_type, resource_id, metadata_json) VALUES (?, 'job_enqueued', 'job', ?, ?)"
      ).bind(crypto.randomUUID(), id, JSON.stringify({ jobType: body.jobType })).run();
      return json({ id, jobType: body.jobType, status: "queued", execution: "not_started" }, 201, origin);
    }

    const cancelJobMatch = url.pathname.match(/^\/api\/admin\/jobs\/([0-9a-f-]{36})\/cancel$/i);
    if (cancelJobMatch && request.method === "POST") {
      const id = cancelJobMatch[1];
      const result = await env.DB.prepare(
        "UPDATE jobs SET status = 'cancelled', updated_at = CURRENT_TIMESTAMP WHERE id = ? AND status = 'queued'"
      ).bind(id).run();
      if (!result.meta?.changes) return json({ error: "job_not_found_or_not_cancellable" }, 409, origin);
      await env.DB.prepare(
        "INSERT INTO audit_events (id, action, resource_type, resource_id, metadata_json) VALUES (?, 'job_cancelled', 'job', ?, '{}')"
      ).bind(crypto.randomUUID(), id).run();
      return json({ id, status: "cancelled" }, 200, origin);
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