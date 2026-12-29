/**
 * Yjun Play — Cloudflare Pages advanced-mode worker
 * KV binding: PLAY_KV
 *
 *   GET  /api/leaderboard?game=button|reflex|memory   → top 10 (or all three boards)
 *   POST /api/leaderboard  {game, name, score}         → validate + insert into top 10, returns rank
 *   POST /api/subscribe    {email, lang}               → sub:<email> (dedupe) + total_subscribers
 *   POST /api/sponsor-inquiry {company, email, area, message, lang} → sponsor:<id>
 *   POST /api/auth/register {email, password}       → PBKDF2-SHA256 hash in user:<email>, HMAC session
 *   POST /api/auth/login    {email, password}       → session token
 *   POST /api/auth/logout                           → bumps pv (invalidates old sessions)
 *   GET  /api/auth/me                               → {user, profile}
 *   GET/PUT /api/profile                            → nickname, best scores, challenge W/L/T in user:<email>
 *   GET  /api/auth/google/start · /api/auth/google/callback (env GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET)
 *   GET  /api/health
 * Passkey admin + VIP invite links (/_lib/passkey-admin.js):
 *   /api/admin/* · /api/vip/status · /?vip=<token> · /split/?vip=<token>
 * Everything else falls through to static assets (env.ASSETS).
 */
import { createAdminSuite } from "./_lib/passkey-admin.js";

const adminSuite = createAdminSuite({
  siteName: "Yjun Play",
  rpId: "yjun-play.pages.dev",
  origin: "https://yjun-play.pages.dev",
  kvBinding: "PLAY_KV",
  cookiePrefix: "yp",
  setupTokenEnv: "ADMIN_SETUP_TOKEN",
  secretEnvs: ["ADMIN_SESSION_SECRET", "AUTH_SECRET"],
  vipPages: ["/", "/index.html", "/split", "/split/", "/split/index.html", "/ring", "/ring/", "/ring/index.html", "/parry", "/parry/", "/parry/index.html", "/swipe", "/swipe/", "/swipe/index.html"]
});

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
    "Access-Control-Allow-Methods": "GET, POST, PUT, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization",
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

/* ================================================================== auth + profile
 * Email + password (PBKDF2-SHA256) and Google OAuth, HMAC-SHA256 session tokens,
 * cloud sync of nickname, per-game best scores and challenge win/lose/tie record.
 * KV binding PLAY_KV: user:<email>, oauth_state:<state>.
 */
const AUTH_ITER = 100000;
const SESSION_TTL_SEC = 60 * 60 * 24 * 30; /* 30 days */
const PROFILE_MAX_BYTES = 16384;
const SITE_URL = "https://yjun-play.pages.dev/";
const GOOGLE_AUTH_ENDPOINT = "https://accounts.google.com/o/oauth2/v2/auth";
const GOOGLE_TOKEN_ENDPOINT = "https://oauth2.googleapis.com/token";
const GOOGLE_TOKENINFO_ENDPOINT = "https://oauth2.googleapis.com/tokeninfo";
const authRateMap = new Map();
const RECORD_KEYS = ["win", "lose", "tie"];
const textEnc = new TextEncoder();
const textDec = new TextDecoder();

function bytesToHex(bytes) {
  let s = "";
  for (let i = 0; i < bytes.length; i++) s += bytes[i].toString(16).padStart(2, "0");
  return s;
}

function hexToBytes(hex) {
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i++) out[i] = parseInt(hex.substr(i * 2, 2), 16);
  return out;
}

function b64urlEncode(bytes) {
  let s = "";
  for (let i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function b64urlEncodeText(str) {
  return b64urlEncode(textEnc.encode(str));
}

function b64urlDecodeText(str) {
  let s = String(str || "").replace(/-/g, "+").replace(/_/g, "/");
  s += "=".repeat((4 - (s.length % 4)) % 4);
  const bin = atob(s);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return textDec.decode(bytes);
}

function constantTimeEqual(a, b) {
  const x = String(a || "");
  const y = String(b || "");
  if (x.length !== y.length) return false;
  let diff = 0;
  for (let i = 0; i < x.length; i++) diff |= x.charCodeAt(i) ^ y.charCodeAt(i);
  return diff === 0;
}

async function pbkdf2Hex(password, saltHex, iterations) {
  const keyMaterial = await crypto.subtle.importKey("raw", textEnc.encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", salt: hexToBytes(saltHex), iterations: iterations || AUTH_ITER, hash: "SHA-256" },
    keyMaterial,
    256
  );
  return bytesToHex(new Uint8Array(bits));
}

async function hmacSign(data, secret) {
  const key = await crypto.subtle.importKey("raw", textEnc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", key, textEnc.encode(data));
  return b64urlEncode(new Uint8Array(sig));
}

async function issueSessionToken(env, email, pv) {
  const now = Math.floor(Date.now() / 1000);
  const header = b64urlEncodeText(JSON.stringify({ alg: "HS256", typ: "JWT" }));
  const payload = b64urlEncodeText(JSON.stringify({ sub: email, iat: now, exp: now + SESSION_TTL_SEC, pv: pv || 1 }));
  const body = header + "." + payload;
  const sig = await hmacSign(body, env.AUTH_SECRET);
  return {
    token: body + "." + sig,
    expiresAt: new Date((now + SESSION_TTL_SEC) * 1000).toISOString()
  };
}

async function verifySessionToken(env, token) {
  if (!token || !env.AUTH_SECRET || !env.PLAY_KV) return null;
  const parts = String(token).split(".");
  if (parts.length !== 3) return null;
  const expected = await hmacSign(parts[0] + "." + parts[1], env.AUTH_SECRET);
  if (!constantTimeEqual(parts[2], expected)) return null;
  let payload = null;
  try { payload = JSON.parse(b64urlDecodeText(parts[1])); } catch (_) { return null; }
  if (!payload || !payload.sub) return null;
  const now = Math.floor(Date.now() / 1000);
  if (!payload.exp || payload.exp < now) return null;
  let user = null;
  try { user = await env.PLAY_KV.get("user:" + payload.sub, "json"); } catch (_) {}
  if (!user || !user.email) return null;
  if ((user.pv || 1) !== (payload.pv || 1)) return null;
  return { email: user.email, user, payload };
}

function bearerToken(request) {
  const auth = request.headers.get("Authorization") || "";
  if (!/^Bearer\s+/i.test(auth)) return "";
  return auth.replace(/^Bearer\s+/i, "").trim();
}

function publicUser(user) {
  const provider = user.provider || (user.hash ? "password" : (user.googleSub ? "google" : "password"));
  return {
    email: user.email,
    provider,
    name: user.name || "",
    picture: user.picture || "",
    createdAt: user.createdAt || null,
    has_password: !!user.hash,
    google_linked: !!user.googleSub
  };
}

function emptyProfile() {
  const byGame = {};
  for (const g of Object.keys(GAMES)) byGame[g] = { win: 0, lose: 0, tie: 0 };
  return {
    nick: "",
    best: { button: 0, reflex: 0, memory: 0 },
    record: { win: 0, lose: 0, tie: 0 },
    byGame,
    updatedAt: null
  };
}

function clampInt(v, min, max) {
  const n = Number(v);
  if (!Number.isFinite(n)) return 0;
  return Math.max(min, Math.min(max, Math.round(n)));
}

function normalizeProfile(raw) {
  const p = emptyProfile();
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return p;
  if (typeof raw.nick === "string" && raw.nick) {
    const v = validName(raw.nick);
    if (v.ok) p.nick = v.name;
  }
  if (raw.best && typeof raw.best === "object") {
    for (const g of Object.keys(GAMES)) p.best[g] = clampInt(raw.best[g], 0, GAMES[g].max);
  }
  if (raw.record && typeof raw.record === "object") {
    for (const k of RECORD_KEYS) p.record[k] = clampInt(raw.record[k], 0, 999999);
  }
  if (raw.byGame && typeof raw.byGame === "object") {
    for (const g of Object.keys(GAMES)) {
      const src = raw.byGame[g];
      if (!src || typeof src !== "object") continue;
      for (const k of RECORD_KEYS) p.byGame[g][k] = clampInt(src[k], 0, 999999);
    }
  }
  p.updatedAt = typeof raw.updatedAt === "string" ? raw.updatedAt : null;
  return p;
}

/* Merge an incoming profile into the stored one. Best scores and W/L/T counters only grow
 * (Math.max), so a stale local copy can never lower cloud records. Empty nick clears it. */
function sanitizeProfile(input, existing) {
  const out = normalizeProfile(existing);
  if (!input || typeof input !== "object" || Array.isArray(input)) return out;
  if (typeof input.nick === "string") {
    const cleaned = cleanText(input.nick, 64);
    if (!cleaned) {
      out.nick = "";
    } else {
      const v = validName(cleaned);
      if (v.ok) out.nick = v.name;
    }
  }
  if (input.best && typeof input.best === "object") {
    for (const g of Object.keys(GAMES)) {
      if (input.best[g] == null) continue;
      const s = Number(input.best[g]);
      if (!Number.isFinite(s)) continue;
      out.best[g] = Math.max(out.best[g], clampInt(s, 0, GAMES[g].max));
    }
  }
  if (input.record && typeof input.record === "object") {
    for (const k of RECORD_KEYS) {
      if (input.record[k] == null) continue;
      const n = Number(input.record[k]);
      if (!Number.isFinite(n)) continue;
      out.record[k] = Math.max(out.record[k], clampInt(n, 0, 999999));
    }
  }
  if (input.byGame && typeof input.byGame === "object") {
    for (const g of Object.keys(GAMES)) {
      const src = input.byGame[g];
      if (!src || typeof src !== "object") continue;
      for (const k of RECORD_KEYS) {
        if (src[k] == null) continue;
        const n = Number(src[k]);
        if (!Number.isFinite(n)) continue;
        out.byGame[g][k] = Math.max(out.byGame[g][k], clampInt(n, 0, 999999));
      }
    }
  }
  return out;
}

async function handleRegister(request, env, cors) {
  const parsed = await readJsonBody(request, 8192);
  if (parsed.error) return json({ ok: false, error: parsed.error }, parsed.error === "payload_too_large" ? 413 : 400, cors);
  const email = normalizeEmail(parsed.body.email);
  const password = String(parsed.body.password == null ? "" : parsed.body.password);
  if (!validEmail(email)) return json({ ok: false, error: "invalid_email" }, 400, cors);
  if (password.length < 6) return json({ ok: false, error: "password_too_short" }, 400, cors);
  if (password.length > 200) return json({ ok: false, error: "password_too_long" }, 400, cors);

  const key = "user:" + email;
  let existing = null;
  try { existing = await env.PLAY_KV.get(key, "json"); } catch (_) {}
  if (existing) {
    if (existing.googleSub && !existing.hash) return json({ ok: false, error: "use_google" }, 409, cors);
    return json({ ok: false, error: "email_taken" }, 409, cors);
  }
  const salt = randomHex(16);
  const hash = await pbkdf2Hex(password, salt, AUTH_ITER);
  const now = new Date().toISOString();
  const record = {
    email,
    provider: "password",
    salt,
    hash,
    iter: AUTH_ITER,
    pv: 1,
    createdAt: now,
    updatedAt: now,
    profile: emptyProfile()
  };
  await env.PLAY_KV.put(key, JSON.stringify(record));
  const session = await issueSessionToken(env, email, record.pv);
  return json({
    ok: true,
    email,
    token: session.token,
    expiresAt: session.expiresAt,
    user: publicUser(record),
    profile: record.profile
  }, 200, cors);
}

async function handleLogin(request, env, cors) {
  const parsed = await readJsonBody(request, 8192);
  if (parsed.error) return json({ ok: false, error: parsed.error }, parsed.error === "payload_too_large" ? 413 : 400, cors);
  const email = normalizeEmail(parsed.body.email);
  const password = String(parsed.body.password == null ? "" : parsed.body.password);
  if (!validEmail(email) || !password) return json({ ok: false, error: "invalid_credentials" }, 401, cors);

  const user = await env.PLAY_KV.get("user:" + email, "json");
  if (!user || !user.hash || !user.salt) {
    if (user && user.googleSub) return json({ ok: false, error: "use_google" }, 401, cors);
    return json({ ok: false, error: "invalid_credentials" }, 401, cors);
  }
  const hash = await pbkdf2Hex(password, user.salt, user.iter || AUTH_ITER);
  if (!constantTimeEqual(hash, user.hash)) return json({ ok: false, error: "invalid_credentials" }, 401, cors);

  const session = await issueSessionToken(env, email, user.pv || 1);
  return json({
    ok: true,
    email,
    token: session.token,
    expiresAt: session.expiresAt,
    user: publicUser(user),
    profile: normalizeProfile(user.profile)
  }, 200, cors);
}

async function handleLogout(request, env, cors) {
  if (request.method !== "POST") return json({ ok: false, error: "method_not_allowed" }, 405, cors);
  const v = await verifySessionToken(env, bearerToken(request));
  if (v) {
    const user = v.user;
    user.pv = (user.pv || 1) + 1;
    user.updatedAt = new Date().toISOString();
    await env.PLAY_KV.put("user:" + user.email, JSON.stringify(user));
  }
  return json({ ok: true }, 200, cors);
}

async function handleMe(request, env, cors) {
  const v = await verifySessionToken(env, bearerToken(request));
  if (!v) return json({ ok: false, error: "unauthorized" }, 401, cors);
  return json({ ok: true, user: publicUser(v.user), profile: normalizeProfile(v.user.profile) }, 200, cors);
}

async function handleProfileGet(request, env, cors) {
  const v = await verifySessionToken(env, bearerToken(request));
  if (!v) return json({ ok: false, error: "unauthorized" }, 401, cors);
  return json({ ok: true, profile: normalizeProfile(v.user.profile) }, 200, cors);
}

async function handleProfilePut(request, env, cors) {
  const v = await verifySessionToken(env, bearerToken(request));
  if (!v) return json({ ok: false, error: "unauthorized" }, 401, cors);
  const parsed = await readJsonBody(request, PROFILE_MAX_BYTES);
  if (parsed.error) return json({ ok: false, error: parsed.error }, parsed.error === "payload_too_large" ? 413 : 400, cors);
  const incoming = (parsed.body.profile && typeof parsed.body.profile === "object") ? parsed.body.profile : parsed.body;
  const now = new Date().toISOString();
  const user = v.user;
  const merged = sanitizeProfile(incoming, user.profile);
  merged.updatedAt = now;
  user.profile = merged;
  user.updatedAt = now;
  await env.PLAY_KV.put("user:" + user.email, JSON.stringify(user));
  return json({ ok: true, profile: merged }, 200, cors);
}

function googleConfigured(env) {
  return !!(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET && env.AUTH_SECRET && env.PLAY_KV);
}

function googleRedirectUri(env, request) {
  return env.GOOGLE_REDIRECT_URI || (new URL(request.url).origin + "/api/auth/google/callback");
}

function siteOriginAllowed(origin) {
  if (!origin) return false;
  return ALLOWED.indexOf(origin) !== -1 || LOCAL_RE.test(origin);
}

function authRedirect(target, extra) {
  const sep = /[#&]$/.test(target) ? "" : (target.indexOf("#") >= 0 ? "&" : "#");
  return new Response(null, { status: 302, headers: { Location: target + sep + extra, "Cache-Control": "no-store" } });
}

async function handleGoogleStart(request, url, env, cors) {
  if (!env.PLAY_KV) return json({ ok: false, error: "kv_not_bound" }, 500, cors);
  if (!googleConfigured(env)) return json({ ok: false, error: "google_not_configured" }, 503, cors);
  const state = randomHex(24);
  let target = SITE_URL + "#";
  const ro = url.searchParams.get("origin") || "";
  const rp = url.searchParams.get("path") || "";
  if (ro && siteOriginAllowed(ro)) {
    const path = rp && /^\/(?!\/)/.test(rp) ? rp : "/";
    target = ro + path + "#";
  }
  await env.PLAY_KV.put("oauth_state:" + state, JSON.stringify({ target, ts: Date.now() }), { expirationTtl: 600 });
  const params = new URLSearchParams({
    client_id: env.GOOGLE_CLIENT_ID,
    redirect_uri: googleRedirectUri(env, request),
    response_type: "code",
    scope: "openid email profile",
    state,
    include_granted_scopes: "true",
    prompt: "select_account"
  });
  return new Response(null, { status: 302, headers: { Location: GOOGLE_AUTH_ENDPOINT + "?" + params.toString(), "Cache-Control": "no-store" } });
}

async function handleGoogleCallback(request, url, env) {
  const err = url.searchParams.get("error");
  const code = url.searchParams.get("code") || "";
  const state = url.searchParams.get("state") || "";
  let record = null;
  if (state && env.PLAY_KV) {
    try { record = await env.PLAY_KV.get("oauth_state:" + state, "json"); } catch (_) {}
    try { await env.PLAY_KV.delete("oauth_state:" + state); } catch (_) {}
  }
  const target = (record && record.target) || (SITE_URL + "#");
  if (!googleConfigured(env)) return authRedirect(target, "auth_error=google_not_configured");
  if (err) return authRedirect(target, "auth_error=" + encodeURIComponent(err));
  if (!code || !state || !record) return authRedirect(target, "auth_error=invalid_state");

  const form = new URLSearchParams({
    code,
    client_id: env.GOOGLE_CLIENT_ID,
    client_secret: env.GOOGLE_CLIENT_SECRET,
    redirect_uri: googleRedirectUri(env, request),
    grant_type: "authorization_code"
  });
  let tokenData = null;
  try {
    const r = await fetch(GOOGLE_TOKEN_ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: form.toString()
    });
    tokenData = await r.json();
    if (!r.ok) return authRedirect(target, "auth_error=token_exchange_failed");
  } catch (_) {
    return authRedirect(target, "auth_error=token_exchange_failed");
  }
  const idToken = tokenData && tokenData.id_token;
  if (!idToken) return authRedirect(target, "auth_error=missing_id_token");

  let info = null;
  try {
    const r = await fetch(GOOGLE_TOKENINFO_ENDPOINT + "?id_token=" + encodeURIComponent(idToken));
    info = await r.json();
    if (!r.ok) return authRedirect(target, "auth_error=invalid_id_token");
  } catch (_) {
    return authRedirect(target, "auth_error=invalid_id_token");
  }
  if (String(info.aud || "") !== String(env.GOOGLE_CLIENT_ID)) return authRedirect(target, "auth_error=aud_mismatch");
  const emailVerified = info.email_verified === true || info.email_verified === "true";
  const email = normalizeEmail(info.email);
  if (!emailVerified || !validEmail(email)) return authRedirect(target, "auth_error=email_not_verified");

  const key = "user:" + email;
  let user = null;
  try { user = await env.PLAY_KV.get(key, "json"); } catch (_) {}
  const now = new Date().toISOString();
  if (!user) {
    user = {
      email,
      provider: "google",
      googleSub: String(info.sub || ""),
      pv: 1,
      createdAt: now,
      updatedAt: now,
      profile: emptyProfile()
    };
  } else {
    user.googleSub = String(info.sub || user.googleSub || "");
    if (!user.hash) user.provider = "google";
    user.pv = user.pv || 1;
    user.updatedAt = now;
    if (!user.profile) user.profile = emptyProfile();
  }
  if (info.name) user.name = String(info.name).slice(0, 80);
  if (info.picture) user.picture = String(info.picture).slice(0, 400);
  await env.PLAY_KV.put(key, JSON.stringify(user));
  const session = await issueSessionToken(env, email, user.pv || 1);
  return authRedirect(target, "auth=" + encodeURIComponent(session.token));
}

async function handleAuthRoute(request, url, env, origin) {
  const path = url.pathname;
  if (path === "/api/auth/google/start") {
    if (request.method !== "GET") return json({ ok: false, error: "method_not_allowed" }, 405, origin);
    return handleGoogleStart(request, url, env, origin);
  }
  if (path === "/api/auth/google/callback") {
    if (request.method !== "GET") return json({ ok: false, error: "method_not_allowed" }, 405, origin);
    return handleGoogleCallback(request, url, env);
  }
  if (!env.PLAY_KV) return json({ ok: false, error: "kv_not_bound" }, 500, origin);
  if (!env.AUTH_SECRET) return json({ ok: false, error: "auth_not_configured" }, 503, origin);

  if (path === "/api/auth/register" || path === "/api/auth/signup" || path === "/api/auth/login") {
    if (request.method !== "POST") return json({ ok: false, error: "method_not_allowed" }, 405, origin);
    const ip = request.headers.get("CF-Connecting-IP") || "anon";
    if (!checkRate("auth", ip, 40)) return json({ ok: false, error: "rate_limited" }, 429, origin);
    return path === "/api/auth/login" ? handleLogin(request, env, origin) : handleRegister(request, env, origin);
  }
  if (path === "/api/auth/logout") {
    if (request.method !== "POST") return json({ ok: false, error: "method_not_allowed" }, 405, origin);
    return handleLogout(request, env, origin);
  }
  if (path === "/api/auth/me") {
    if (request.method !== "GET") return json({ ok: false, error: "method_not_allowed" }, 405, origin);
    return handleMe(request, env, origin);
  }
  if (path === "/api/profile") {
    if (request.method === "GET") return handleProfileGet(request, env, origin);
    if (request.method === "PUT" || request.method === "POST") return handleProfilePut(request, env, origin);
    return json({ ok: false, error: "method_not_allowed" }, 405, origin);
  }
  return json({ ok: false, error: "not_found" }, 404, origin);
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

  let authUser = null;
  try { authUser = await verifySessionToken(env, bearerToken(request)); } catch (_) {}

  let nameCheck = validName(body.name);
  if (!nameCheck.ok && authUser && authUser.user.profile && authUser.user.profile.nick) {
    const fallback = validName(authUser.user.profile.nick);
    if (fallback.ok) nameCheck = fallback;
  }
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
  // Signed-in ranking submission also raises the synced per-game best score.
  if (authUser) {
    const u = authUser.user;
    const now = new Date().toISOString();
    u.profile = sanitizeProfile({ best: { [game]: score } }, u.profile);
    u.profile.updatedAt = now;
    u.updatedAt = now;
    try { await env.PLAY_KV.put("user:" + u.email, JSON.stringify(u)); } catch (_) {}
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

    /* passkey admin + VIP invite links (reusable module public/_lib/passkey-admin.js) */
    const adminApiRes = await adminSuite.handleApi(request, env, url);
    if (adminApiRes) return adminApiRes;
    const adminDocRes = await adminSuite.handleDocument(request, env, url);
    if (adminDocRes) return adminDocRes;

    if (url.pathname.indexOf("/api/") === 0) {
      if (request.method === "OPTIONS") return preflight(origin);

      if (url.pathname === "/api/health") {
        return json({
          ok: true,
          service: "yjun-play",
          kv_configured: !!(env && env.PLAY_KV),
          leaderboard_configured: !!(env && env.PLAY_KV),
          subscribe_configured: !!(env && env.PLAY_KV),
          sponsor_configured: !!(env && env.PLAY_KV),
          auth_configured: !!(env && env.PLAY_KV && env.AUTH_SECRET),
          google_configured: !!(env && env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET && env.AUTH_SECRET && env.PLAY_KV),
          admin_configured: !!(env && env.PLAY_KV && env.ADMIN_SETUP_TOKEN && (env.AUTH_SECRET || env.ADMIN_SESSION_SECRET)),
          vip_configured: !!(env && env.PLAY_KV && (env.AUTH_SECRET || env.ADMIN_SESSION_SECRET))
        }, 200, origin);
      }

      if (url.pathname.indexOf("/api/auth/") === 0 || url.pathname === "/api/profile") {
        return handleAuthRoute(request, url, env, origin);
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
