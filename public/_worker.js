/**
 * Yjun Play — Cloudflare Pages advanced-mode worker
 * KV binding: PLAY_KV
 *
 *   GET  /api/leaderboard?game=button|reflex|memory   → top 10 (or all three boards)
 *   POST /api/leaderboard  {game, name, score}         → validate + insert into top 10, returns rank
 *   POST /api/subscribe    {email, lang}               → sub:<email> (dedupe) + total_subscribers
 *   POST /api/sponsor-inquiry {company, email, area, message, lang} → sponsor:<id>
 *   GET  /api/health
 * Everything else falls through to static assets (env.ASSETS).
 */
const JSON_HEADERS = {
  "Content-Type": "application/json; charset=utf-8",
  "Cache-Control": "no-store",
  "X-Content-Type-Options": "nosniff"
};
const LOCAL_RE = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/;
const ALLOWED = ["https://yjun-play.pages.dev", "https://buriburiyj.github.io"];

const GAMES = {
  button: { min: 0, max: 1200 },
  reflex: { min: 0, max: 2000 },
  memory: { min: 0, max: 2000 }
};
const BOARD_LIMIT = 10;
const NAME_MAX = 12;

const SPONSOR_EMAIL = "yjunclaude@gmail.com";
const SPONSOR_AREAS = ["slot", "plan", "other"];
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PROFILE_RE = /[\p{L}\p{N}]/u;

const BAD_WORDS = [
  "시발", "씨발", "ㅅㅂ", "ㅆㅂ", "병신", "ㅂㅅ", "새끼", "개새", "좆", "지랄", "엿먹", "염병",
  "미친놈", "후레자식", "창녀", "妓", "fuck", "shit", "bitch", "asshole", "cunt", "dick",
  "whore", "slut", "nigger", "faggot", "porn", "rape", "sex"
];
const LINK_RE = /(https?:\/\/|www\.|\.com|\.net|\.kr|\.io|@)/i;

function corsOrigin(request) {
  const origin = request.headers.get("Origin") || "";
  if (!origin) return "";
  if (ALLOWED.indexOf(origin) !== -1 || LOCAL_RE.test(origin)) return origin;
  return "";
}

function json(obj, status, origin) {
  const h = new Headers(JSON_HEADERS);
  h.set("Vary", "Origin");
  if (origin) h.set("Access-Control-Allow-Origin", origin);
  return new Response(JSON.stringify(obj), { status: status || 200, headers: h });
}

function preflight(origin) {
  const h = new Headers({
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Access-Control-Max-Age": "86400",
    "Vary": "Origin"
  });
  if (origin) h.set("Access-Control-Allow-Origin", origin);
  return new Response(null, { status: 204, headers: h });
}

function randomHex(nBytes) {
  const b = new Uint8Array(nBytes);
  crypto.getRandomValues(b);
  let s = "";
  for (let i = 0; i < b.length; i++) s += b[i].toString(16).padStart(2, "0");
  return s;
}

const rateMaps = {};
function checkRate(bucket, ip, limit) {
  const map = (rateMaps[bucket] = rateMaps[bucket] || new Map());
  const now = Date.now();
  const WIN = 60000;
  let arr = (map.get(ip) || []).filter((t) => now - t < WIN);
  if (arr.length >= limit) { map.set(ip, arr); return false; }
  arr.push(now);
  map.set(ip, arr);
  if (map.size > 500) {
    for (const [k, v] of map) {
      if (!v.length || now - v[v.length - 1] > WIN) map.delete(k);
    }
  }
  return true;
}

function cleanText(value, maxLen) {
  return String(value == null ? "" : value)
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, maxLen);
}

function normalizeEmail(s) {
  return String(s == null ? "" : s).trim().toLowerCase();
}

function validEmail(e) {
  return typeof e === "string" && e.length >= 5 && e.length <= 254 && EMAIL_RE.test(e);
}

async function readJsonBody(request, maxBytes) {
  const len = Number(request.headers.get("Content-Length") || "0");
  if (len && len > maxBytes) return { error: "payload_too_large" };
  let text = "";
  try { text = await request.text(); } catch (_) { return { error: "invalid_body" }; }
  if (text.length > maxBytes) return { error: "payload_too_large" };
  try {
    const body = JSON.parse(text || "{}");
    if (!body || typeof body !== "object" || Array.isArray(body)) return { error: "invalid_body" };
    return { body };
  } catch (_) {
    return { error: "invalid_json" };
  }
}

/* ================================================================== leaderboard */
function validName(raw) {
  const name = cleanText(raw, 64);
  const chars = Array.from(name);
  if (chars.length < 1 || chars.length > NAME_MAX) return { ok: false, error: "invalid_name" };
  if (!PROFILE_RE.test(name)) return { ok: false, error: "invalid_name" };
  if (LINK_RE.test(name)) return { ok: false, error: "invalid_name" };
  const lower = name.toLowerCase().replace(/\s+/g, "");
  for (const w of BAD_WORDS) {
    if (lower.indexOf(w.toLowerCase()) !== -1) return { ok: false, error: "inappropriate_name" };
  }
  return { ok: true, name };
}

function sanitizeEntry(e) {
  if (!e || typeof e !== "object") return null;
  const name = cleanText(e.name, NAME_MAX);
  const score = Number(e.score);
  if (!name || !Number.isFinite(score)) return null;
  return { name, score: Math.max(0, Math.round(score)), ts: e.ts || null };
}

async function readBoard(env, game) {
  let list = null;
  try { list = await env.PLAY_KV.get("lb:" + game, "json"); } catch (_) {}
  if (!Array.isArray(list)) list = [];
  return list.map(sanitizeEntry).filter(Boolean);
}

function sortBoard(list) {
  return list.slice().sort((a, b) => (b.score - a.score) || (String(a.ts || "").localeCompare(String(b.ts || ""))));
}

async function handleLeaderboardGet(request, env, url, origin) {
  if (!env.PLAY_KV) return json({ ok: false, error: "kv_not_bound" }, 500, origin);
  const game = url.searchParams.get("game");
  if (game) {
    if (!GAMES[game]) return json({ ok: false, error: "invalid_game" }, 400, origin);
    const top = sortBoard(await readBoard(env, game)).slice(0, BOARD_LIMIT)
      .map((e) => ({ name: e.name, score: e.score, ts: e.ts }));
    return json({ ok: true, game, top }, 200, origin);
  }
  const boards = {};
  for (const g of Object.keys(GAMES)) {
    boards[g] = sortBoard(await readBoard(env, g)).slice(0, BOARD_LIMIT)
      .map((e) => ({ name: e.name, score: e.score, ts: e.ts }));
  }
  return json({ ok: true, boards }, 200, origin);
}

async function handleLeaderboardPost(request, env, origin) {
  if (!env.PLAY_KV) return json({ ok: false, error: "kv_not_bound" }, 500, origin);
  const ip = request.headers.get("CF-Connecting-IP") || "anon";
  if (!checkRate("lb", ip, 30)) return json({ ok: false, error: "rate_limited" }, 429, origin);
  const parsed = await readJsonBody(request, 2048);
  if (parsed.error) return json({ ok: false, error: parsed.error }, parsed.error === "payload_too_large" ? 413 : 400, origin);

  const body = parsed.body;
  const game = String(body.game || "");
  if (!GAMES[game]) return json({ ok: false, error: "invalid_game" }, 400, origin);

  const nameCheck = validName(body.name);
  if (!nameCheck.ok) return json({ ok: false, error: nameCheck.error }, 400, origin);

  if (typeof body.score === "number" && !Number.isFinite(body.score)) {
    return json({ ok: false, error: "invalid_score" }, 400, origin);
  }
  const score = Number(body.score);
  if (!Number.isInteger(score) || score < GAMES[game].min || score > GAMES[game].max) {
    return json({ ok: false, error: "invalid_score", min: GAMES[game].min, max: GAMES[game].max }, 400, origin);
  }

  const entry = { name: nameCheck.name, score, ts: new Date().toISOString() };
  const current = await readBoard(env, game);
  const merged = sortBoard(current.concat([entry])).slice(0, BOARD_LIMIT);
  const idx = merged.findIndex((e) => e.ts === entry.ts && e.name === entry.name && e.score === entry.score);
  const rank = idx === -1 ? 0 : idx + 1;
  // Only persist when the entry actually makes the top 10 (or board had room).
  if (rank > 0) {
    try {
      await env.PLAY_KV.put("lb:" + game, JSON.stringify(merged));
    } catch (_) {
      return json({ ok: false, error: "kv_write_failed" }, 500, origin);
    }
  }
  return json({
    ok: true,
    game,
    rank,
    in_top: rank > 0,
    top: merged.map((e) => ({ name: e.name, score: e.score, ts: e.ts }))
  }, 200, origin);
}

/* ================================================================== subscribe */
async function subscriberCount(env) {
  let total = 0;
  let cursor;
  for (let i = 0; i < 10; i++) {
    const res = await env.PLAY_KV.list({ prefix: "sub:", cursor });
    total += (res.keys || []).length;
    if (res.list_complete || !res.cursor) break;
    cursor = res.cursor;
  }
  return total;
}

async function handleSubscribe(request, env, origin) {
  if (request.method !== "POST") return json({ ok: false, error: "method_not_allowed" }, 405, origin);
  if (!env.PLAY_KV) return json({ ok: false, error: "kv_not_bound" }, 500, origin);
  const ip = request.headers.get("CF-Connecting-IP") || "anon";
  if (!checkRate("sub", ip, 20)) return json({ ok: false, error: "rate_limited" }, 429, origin);
  const parsed = await readJsonBody(request, 4096);
  if (parsed.error) return json({ ok: false, error: parsed.error }, parsed.error === "payload_too_large" ? 413 : 400, origin);

  const email = normalizeEmail(parsed.body.email);
  if (!validEmail(email)) return json({ ok: false, error: "invalid_email" }, 400, origin);
  const lang = ["ko", "en", "ja"].indexOf(parsed.body.lang) !== -1 ? parsed.body.lang : "ko";

  const key = "sub:" + email;
  let existing = null;
  try { existing = await env.PLAY_KV.get(key, "json"); } catch (_) {}
  const now = new Date().toISOString();
  let duplicate = false;
  if (existing) {
    duplicate = true;
    if (existing.lang !== lang) {
      existing.lang = lang;
      existing.updatedAt = now;
      try { await env.PLAY_KV.put(key, JSON.stringify(existing)); } catch (_) {}
    }
  } else {
    await env.PLAY_KV.put(key, JSON.stringify({
      email,
      lang,
      topics: ["yjun-play-weekly"],
      source: "yjun-play",
      createdAt: now,
      updatedAt: now
    }));
  }
  let total = 0;
  try { total = await subscriberCount(env); } catch (_) {}
  return json({ ok: true, subscribed: true, duplicate, email, total_subscribers: total }, 200, origin);
}

/* ================================================================== sponsor */
async function handleSponsorInquiry(request, env, origin) {
  if (request.method !== "POST") return json({ ok: false, error: "method_not_allowed" }, 405, origin);
  if (!env.PLAY_KV) return json({ ok: false, error: "kv_not_bound" }, 500, origin);
  const ip = request.headers.get("CF-Connecting-IP") || "anon";
  if (!checkRate("sponsor", ip, 12)) return json({ ok: false, error: "rate_limited" }, 429, origin);
  const parsed = await readJsonBody(request, 8192);
  if (parsed.error) return json({ ok: false, error: parsed.error }, parsed.error === "payload_too_large" ? 413 : 400, origin);

  const company = cleanText(parsed.body.company, 120);
  const email = normalizeEmail(parsed.body.email);
  const message = cleanText(parsed.body.message, 1500);
  const area = SPONSOR_AREAS.indexOf(parsed.body.area) !== -1 ? parsed.body.area : "other";
  const lang = ["ko", "en", "ja"].indexOf(parsed.body.lang) !== -1 ? parsed.body.lang : "ko";

  if (company.length < 1) return json({ ok: false, error: "invalid_company" }, 400, origin);
  if (!validEmail(email)) return json({ ok: false, error: "invalid_email" }, 400, origin);
  if (message.length < 2) return json({ ok: false, error: "invalid_message" }, 400, origin);

  const id = "sp_" + Date.now().toString(36) + "_" + randomHex(5);
  const record = { id, company, email, area, message, lang, source: "yjun-play", createdAt: new Date().toISOString() };
  await env.PLAY_KV.put("sponsor:" + id, JSON.stringify(record));
  return json({ ok: true, received: true, id, mailto: SPONSOR_EMAIL }, 200, origin);
}

/* ================================================================== router */
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const origin = corsOrigin(request);

    if (url.pathname.indexOf("/api/") === 0) {
      if (request.method === "OPTIONS") return preflight(origin);

      if (url.pathname === "/api/health") {
        return json({
          ok: true,
          service: "yjun-play",
          kv_configured: !!(env && env.PLAY_KV),
          leaderboard_configured: !!(env && env.PLAY_KV),
          subscribe_configured: !!(env && env.PLAY_KV),
          sponsor_configured: !!(env && env.PLAY_KV)
        }, 200, origin);
      }

      if (url.pathname === "/api/leaderboard") {
        if (request.method === "GET") return handleLeaderboardGet(request, env, url, origin);
        if (request.method === "POST") return handleLeaderboardPost(request, env, origin);
        return json({ ok: false, error: "method_not_allowed" }, 405, origin);
      }

      if (url.pathname === "/api/subscribe") return handleSubscribe(request, env, origin);
      if (url.pathname === "/api/sponsor-inquiry") return handleSponsorInquiry(request, env, origin);

      return json({ ok: false, error: "not_found" }, 404, origin);
    }

    return env.ASSETS.fetch(request);
  }
};
