#!/usr/bin/env node
/**
 * Yjun Play — Passkey Admin + VIP invite module integration test (offline, Node 22+, no deps).
 * Runs the real public/_lib/passkey-admin.js against an in-memory KV + real public HTML assets.
 *
 *   node scripts/test_admin.mjs
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const PUBLIC = path.join(ROOT, "public");
const ORIGIN = "https://yjun-play.pages.dev";
const RP_ID = "yjun-play.pages.dev";
const enc = new TextEncoder();

/* ---------- import the module (copy to .mjs so Node treats it as ESM without package.json) ---------- */
const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "yp-admin-"));
const modPath = path.join(tmpDir, "passkey-admin.mjs");
fs.copyFileSync(path.join(PUBLIC, "_lib", "passkey-admin.js"), modPath);
const mod = await import(pathToFileURL(modPath).href);
const { createAdminSuite } = mod;

/* ---------- test runner ---------- */
let pass = 0;
let fail = 0;
const failures = [];
function check(name, ok, detail) {
  if (ok) {
    pass++;
    console.log("PASS " + name);
  } else {
    fail++;
    failures.push({ name, detail });
    console.log("FAIL " + name + (detail !== undefined ? " :: " + JSON.stringify(detail).slice(0, 300) : ""));
  }
}

/* ---------- in-memory KV ---------- */
class MemKV {
  constructor() { this.m = new Map(); }
  async get(key, type) {
    const e = this.m.get(key);
    if (!e) return null;
    if (e.exp && Date.now() > e.exp) { this.m.delete(key); return null; }
    if (type === "json") return JSON.parse(e.val);
    return e.val;
  }
  async put(key, val, opts) {
    const ttl = opts && opts.expirationTtl ? opts.expirationTtl * 1000 : 0;
    this.m.set(key, { val: String(val), exp: ttl ? Date.now() + ttl : 0 });
  }
  async delete(key) { this.m.delete(key); }
  async list(opts) {
    const prefix = (opts && opts.prefix) || "";
    const names = [];
    for (const [k, e] of this.m) {
      if (e.exp && Date.now() > e.exp) { this.m.delete(k); continue; }
      if (k.startsWith(prefix)) names.push(k);
    }
    names.sort();
    return { keys: names.map((name) => ({ name })), list_complete: true, cursor: undefined };
  }
  keysWithPrefix(prefix) {
    const out = [];
    for (const [k, e] of this.m) {
      if (e.exp && Date.now() > e.exp) continue;
      if (k.startsWith(prefix)) out.push(k);
    }
    return out.sort();
  }
}

/* ---------- fake ASSETS ---------- */
const HTML_FILES = new Map([
  ["/", "index.html"],
  ["/index.html", "index.html"],
  ["/split", "split/index.html"],
  ["/split/", "split/index.html"],
  ["/split/index.html", "split/index.html"],
  ["/ring", "ring/index.html"],
  ["/ring/", "ring/index.html"],
  ["/ring/index.html", "ring/index.html"],
  ["/parry", "parry/index.html"],
  ["/parry/", "parry/index.html"],
  ["/parry/index.html", "parry/index.html"]
]);
const assets = {
  async fetch(req) {
    const u = new URL(req.url);
    const f = HTML_FILES.get(u.pathname);
    if (!f) return new Response("not found", { status: 404, headers: { "Content-Type": "text/plain" } });
    const body = fs.readFileSync(path.join(PUBLIC, f), "utf8");
    return new Response(body, {
      status: 200,
      headers: { "Content-Type": "text/html; charset=utf-8", "ETag": "W/test", "Content-Length": String(Buffer.byteLength(body)) }
    });
  }
};

/* ---------- suite + env ---------- */
const kv = new MemKV();
const SUITE_ENV_SECRET = "unit-test-auth-secret-0123456789abcdef";
const SUITE_SETUP_TOKEN = "unit-test-setup-token-0123456789abcdef";
const env = {
  PLAY_KV: kv,
  AUTH_SECRET: SUITE_ENV_SECRET,
  ADMIN_SETUP_TOKEN: SUITE_SETUP_TOKEN,
  ASSETS: assets
};
const suite = createAdminSuite({
  siteName: "Yjun Play",
  rpId: RP_ID,
  origin: ORIGIN,
  kvBinding: "PLAY_KV",
  cookiePrefix: "yp",
  setupTokenEnv: "ADMIN_SETUP_TOKEN",
  secretEnvs: ["ADMIN_SESSION_SECRET", "AUTH_SECRET"],
  vipPages: ["/", "/index.html", "/split", "/split/", "/split/index.html", "/ring", "/ring/", "/ring/index.html", "/parry", "/parry/", "/parry/index.html"]
});

async function call(method, pathname, opts) {
  const o = opts || {};
  const url = new URL(pathname, ORIGIN);
  const headers = Object.assign({}, o.headers || {});
  let body;
  if (o.body !== undefined) {
    body = typeof o.body === "string" ? o.body : JSON.stringify(o.body);
    headers["Content-Type"] = "application/json";
  }
  const request = new Request(url.toString(), { method, headers, body });
  let res = await suite.handleApi(request, env, url);
  if (!res && o.allowDoc) res = await suite.handleDocument(request, env, url);
  return res;
}
async function callJson(method, pathname, opts) {
  const res = await call(method, pathname, opts);
  if (!res) return { status: 0, headers: new Headers(), data: null, res: null };
  let data = null;
  try { data = await res.json(); } catch (_) {}
  return { status: res.status, headers: res.headers, data, res };
}
function setCookies(res) {
  if (!res || !res.headers) return [];
  if (typeof res.headers.getSetCookie === "function") return res.headers.getSetCookie();
  const v = res.headers.get("set-cookie");
  return v ? [v] : [];
}
function cookieValue(setCookie, name) {
  const m = String(setCookie || "").match(new RegExp("^" + name + "=([^;]*)"));
  return m ? m[1] : "";
}

/* ---------- base64url helpers ---------- */
const b64u = {
  enc(buf) { return Buffer.from(buf).toString("base64url"); },
  dec(str) { return new Uint8Array(Buffer.from(str, "base64url")); }
};

/* ---------- mini CBOR encoder for synthetic WebAuthn objects ---------- */
function concat(...arrs) {
  const len = arrs.reduce((a, b) => a + b.length, 0);
  const out = new Uint8Array(len);
  let o = 0;
  for (const a of arrs) { out.set(a, o); o += a.length; }
  return out;
}
function cborHead(major, val) {
  if (val < 24) return new Uint8Array([(major << 5) | val]);
  if (val < 256) return new Uint8Array([(major << 5) | 24, val]);
  if (val < 65536) return new Uint8Array([(major << 5) | 25, val >> 8, val & 255]);
  return new Uint8Array([(major << 5) | 26, (val >>> 24) & 255, (val >>> 16) & 255, (val >>> 8) & 255, val & 255]);
}
function cborInt(n) { return n >= 0 ? cborHead(0, n) : cborHead(1, -1 - n); }
function cborBytes(u8) { return concat(cborHead(2, u8.length), u8); }
function cborText(s) { const b = enc.encode(s); return concat(cborHead(3, b.length), b); }
function cborMap(entries) {
  const parts = [cborHead(5, entries.length)];
  for (const [k, v] of entries) parts.push(k, v);
  return concat(...parts);
}

/* ---------- synthetic authenticator (P-256 / ES256) ---------- */
async function sha256(bytes) { return new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)); }
function rawToDer(raw) {
  function intToDer(u8) {
    let i = 0;
    while (i < u8.length - 1 && u8[i] === 0) i++;
    let v = u8.slice(i);
    if (v[0] & 0x80) v = concat(new Uint8Array([0]), v);
    return concat(new Uint8Array([0x02, v.length]), v);
  }
  const r = intToDer(raw.slice(0, 32));
  const s = intToDer(raw.slice(32));
  const body = concat(r, s);
  return concat(new Uint8Array([0x30, body.length]), body);
}
function u32(n) { const b = new Uint8Array(4); new DataView(b.buffer).setUint32(0, n >>> 0); return b; }

async function makeKey(label) {
  const kp = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
  const jwk = await crypto.subtle.exportKey("jwk", kp.publicKey);
  const x = b64u.dec(jwk.x);
  const y = b64u.dec(jwk.y);
  const cose = cborMap([
    [cborInt(1), cborInt(2)],
    [cborInt(3), cborInt(-7)],
    [cborInt(-1), cborInt(1)],
    [cborInt(-2), cborBytes(x)],
    [cborInt(-3), cborBytes(y)]
  ]);
  const credId = new Uint8Array(16);
  crypto.getRandomValues(credId);
  return { label, kp, cose, credId, id: b64u.enc(credId) };
}

async function registerPasskey(key, opts) {
  const o = opts || {};
  const optBody = { label: o.label !== undefined ? o.label : key.label };
  if (o.setupToken !== undefined) optBody.setupToken = o.setupToken;
  const optExtra = o.cookie ? { headers: { Cookie: o.cookie } } : {};
  const optRes = await callJson("POST", "/api/admin/register/options", Object.assign({ body: optBody }, optExtra));
  if (optRes.status !== 200) return { optRes };
  const opt = optRes.data;
  const origin = o.origin || ORIGIN;
  const clientData = enc.encode(JSON.stringify({
    type: "webauthn.create", challenge: opt.challenge, origin, crossOrigin: false
  }));
  const rpHash = await sha256(enc.encode(opt.rp.id));
  const flags = 0x45; // UP | UV | AT
  const aaguid = new Uint8Array(16);
  const credIdLen = new Uint8Array([key.credId.length >> 8, key.credId.length & 255]);
  const authData = concat(rpHash, new Uint8Array([flags]), u32(0), aaguid, credIdLen, key.credId, key.cose);
  const attObj = cborMap([
    [cborText("fmt"), cborText("none")],
    [cborText("attStmt"), cborMap([])],
    [cborText("authData"), cborBytes(authData)]
  ]);
  const verifyBody = {
    credential: {
      id: key.id,
      rawId: key.id,
      clientDataJSON: b64u.enc(clientData),
      attestationObject: b64u.enc(attObj)
    },
    label: o.label !== undefined ? o.label : key.label
  };
  if (o.setupToken !== undefined) verifyBody.setupToken = o.setupToken;
  const verifyRes = await callJson("POST", "/api/admin/register/verify", Object.assign({ body: verifyBody }, optExtra));
  verifyRes.opt = opt;
  return verifyRes;
}

async function buildAssertion(key, opts) {
  const o = opts || {};
  const optRes = await callJson("POST", "/api/admin/login/options", { body: {} });
  if (optRes.status !== 200) return { optRes };
  const opt = optRes.data;
  const challenge = o.challenge || opt.challenge;
  const origin = o.origin || ORIGIN;
  const signCount = o.signCount !== undefined ? o.signCount : 1;
  const flags = o.flags !== undefined ? o.flags : 0x05; // UP | UV
  const clientData = enc.encode(JSON.stringify({ type: "webauthn.get", challenge, origin, crossOrigin: false }));
  const rpHash = await sha256(enc.encode(o.rpId || RP_ID));
  const authData = concat(rpHash, new Uint8Array([flags]), u32(signCount));
  const clientHash = await sha256(clientData);
  const signed = concat(authData, clientHash);
  let rawSig = new Uint8Array(await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, key.kp.privateKey, signed));
  if (o.tamper) rawSig[0] ^= 0xff;
  const derSig = o.rawSig ? rawSig : rawToDer(rawSig);
  const body = {
    id: key.id,
    clientDataJSON: b64u.enc(clientData),
    authenticatorData: b64u.enc(authData),
    signature: b64u.enc(derSig)
  };
  return { opt, body };
}

/* ================================================================== TEST START */
console.log("== 1. unauthenticated / admin setup surface ==");
{
  const st = await callJson("GET", "/api/admin/setup/status");
  check("setup/status public 200 setupOpen=true", st.status === 200 && st.data.setupOpen === true && st.data.adminConfigured === true, st.data);

  for (const [method, p, body] of [
    ["GET", "/api/admin/me"],
    ["GET", "/api/admin/overview"],
    ["GET", "/api/admin/passkeys"],
    ["POST", "/api/admin/passkeys/delete", { id: "x" }],
    ["GET", "/api/admin/invites"],
    ["POST", "/api/admin/invites", { label: "x" }],
    ["POST", "/api/admin/invites/revoke", { token: "x" }],
    ["POST", "/api/admin/logout"]
  ]) {
    const r = await callJson(method, p, body !== undefined ? { body } : {});
    check(`unauth ${method} ${p} → 401`, r.status === 401 && r.data.error === "unauthorized", [r.status, r.data]);
  }

  const noToken = await callJson("POST", "/api/admin/register/options", { body: {} });
  check("register/options without setup token → 403 invalid_setup_token", noToken.status === 403 && noToken.data.error === "invalid_setup_token", [noToken.status, noToken.data]);
  const badToken = await callJson("POST", "/api/admin/register/options", { body: { setupToken: "wrong-token" } });
  check("register/options wrong setup token → 403 invalid_setup_token", badToken.status === 403 && badToken.data.error === "invalid_setup_token", [badToken.status, badToken.data]);

  const lo = await callJson("POST", "/api/admin/login/options", { body: {} });
  const loOk = lo.status === 200 && typeof lo.data.challenge === "string" && lo.data.challenge.length >= 40 &&
    lo.data.rpId === RP_ID && lo.data.userVerification === "required" && Array.isArray(lo.data.allowCredentials) && lo.data.hasPasskeys === false;
  check("login/options → challenge + rpId yjun-play.pages.dev", loOk, lo.data);
  const loGet = await callJson("GET", "/api/admin/login/options");
  check("login/options GET also returns challenge", loGet.status === 200 && loGet.data.rpId === RP_ID, loGet.status);
  check("login/options challenges stored with adm:chal: prefix", kv.keysWithPrefix("adm:chal:").length === 2, kv.keysWithPrefix("adm:chal:").length);
  await kv.delete("adm:chal:" + lo.data.challenge);
  await kv.delete("adm:chal:" + loGet.data.challenge);

  const vstat = await callJson("GET", "/api/vip/status");
  check("/api/vip/status no cookie → { vip:false }", vstat.status === 200 && vstat.data.vip === false, vstat.data);
}

console.log("\n== 2. first passkey setup (one-time token) ==");
const key1 = await makeKey("iPhone Face ID");
const key2 = await makeKey("Mac Touch ID");
let adminCookie = "";

{
  const noTok = await registerPasskey(key1, {});
  check("register/verify without setup token → 403", noTok.optRes.status === 403 && noTok.optRes.data.error === "invalid_setup_token", [noTok.optRes.status, noTok.optRes.data]);
  const badTok = await registerPasskey(key1, { setupToken: "nope" });
  check("register/verify wrong setup token → 403", badTok.optRes.status === 403 && badTok.optRes.data.error === "invalid_setup_token", [badTok.optRes.status, badTok.optRes.data]);

  const reg = await registerPasskey(key1, { setupToken: SUITE_SETUP_TOKEN, label: "iPhone Face ID" });
  check("register/verify with token → 200", reg.status === 200 && reg.data.ok === true && reg.data.id === key1.id && reg.data.label === "iPhone Face ID", [reg.status, reg.data]);
  const sc = setCookies(reg.res);
  const adminSetCookie = sc.find((c) => c.startsWith("yp_admin=")) || "";
  check("admin session cookie: HttpOnly; Secure; SameSite=Lax", /HttpOnly/.test(adminSetCookie) && /Secure/.test(adminSetCookie) && /SameSite=Lax/.test(adminSetCookie), adminSetCookie.replace(/=[^;]+/, "=[redacted]"));
  adminCookie = "yp_admin=" + cookieValue(adminSetCookie, "yp_admin");
  check("register/options returned rp.id = yjun-play.pages.dev", reg.opt && reg.opt.rp && reg.opt.rp.id === RP_ID, reg.opt && reg.opt.rp);

  const st2 = await callJson("GET", "/api/admin/setup/status");
  check("setup/status now setupOpen=false", st2.data.setupOpen === false, st2.data);
  const reuse = await registerPasskey(await makeKey("Attacker"), { setupToken: SUITE_SETUP_TOKEN });
  check("setup token permanently dead after first passkey → 401 unauthorized", reuse.optRes.status === 401 && reuse.optRes.data.error === "unauthorized", [reuse.optRes.status, reuse.optRes.data]);
  const closedOpts = await callJson("POST", "/api/admin/register/options", { body: { setupToken: SUITE_SETUP_TOKEN } });
  check("register/options with old setup token after setup → 401", closedOpts.status === 401, [closedOpts.status, closedOpts.data]);

  const me = await callJson("GET", "/api/admin/me", { headers: { Cookie: adminCookie } });
  check("/api/admin/me with session cookie → 200", me.status === 200 && me.data.admin === true && me.data.credId === key1.id, me.data);
  const meBad = await callJson("GET", "/api/admin/me", { headers: { Cookie: "yp_admin=v1.dead.beef.sig" } });
  check("/api/admin/me forged cookie → 401", meBad.status === 401, meBad.status);
}

console.log("\n== 3. passkey login (ES256 WebAuthn assertion) ==");
{
  const a = await buildAssertion(key1, { signCount: 1 });
  const r = await callJson("POST", "/api/admin/login/verify", { body: a.body });  check("login/verify valid ES256 DER assertion → 200", r.status === 200 && r.data.ok === true && r.data.admin === true, [r.status, r.data]);
  const sc = setCookies(r.res);
  const adminSetCookie = sc.find((c) => c.startsWith("yp_admin=")) || "";
  check("login sets signed HttpOnly admin cookie", adminSetCookie.indexOf("yp_admin=v1.") === 0 && /HttpOnly/.test(adminSetCookie) && /SameSite=Lax/.test(adminSetCookie), adminSetCookie.replace(/=[^;]+/, "=[redacted]"));
  adminCookie = "yp_admin=" + cookieValue(adminSetCookie, "yp_admin");

  const stored = await kv.get("adm:cred:" + key1.id, "json");
  check("credential signCount stored & lastUsedAt updated", stored.signCount === 1 && !!stored.lastUsedAt, { signCount: stored.signCount, lastUsedAt: stored.lastUsedAt });
  check("used challenge deleted from KV (single-use)", (await kv.get("adm:chal:" + a.opt.challenge)) === null, a.opt.challenge);

  const replay = await callJson("POST", "/api/admin/login/verify", { body: a.body });
  check("replayed assertion (same challenge) rejected → 400 challenge_invalid", replay.status === 400 && replay.data.error === "challenge_invalid", [replay.status, replay.data]);

  const wrongOrigin = await buildAssertion(key1, { signCount: 2, origin: "https://evil.example" });
  const woRes = await callJson("POST", "/api/admin/login/verify", { body: wrongOrigin.body });
  check("wrong origin assertion rejected → 400 origin_mismatch", woRes.status === 400 && woRes.data.error === "origin_mismatch", [woRes.status, woRes.data]);

  const tampered = await buildAssertion(key1, { signCount: 2, tamper: true });
  const tRes = await callJson("POST", "/api/admin/login/verify", { body: tampered.body });
  check("tampered signature rejected → 401 invalid_signature", tRes.status === 401 && tRes.data.error === "invalid_signature", [tRes.status, tRes.data]);

  const noUv = await buildAssertion(key1, { signCount: 2, flags: 0x01 });
  const uvRes = await callJson("POST", "/api/admin/login/verify", { body: noUv.body });
  check("assertion without UV flag rejected → 401 user_verification_required", uvRes.status === 401 && uvRes.data.error === "user_verification_required", [uvRes.status, uvRes.data]);

  const regress = await buildAssertion(key1, { signCount: 1 });
  const rgRes = await callJson("POST", "/api/admin/login/verify", { body: regress.body });
  check("signCount regression rejected → 401 counter_regression", rgRes.status === 401 && rgRes.data.error === "counter_regression", [rgRes.status, rgRes.data]);

  const rawSig = await buildAssertion(key1, { signCount: 2, rawSig: true });
  const rawRes = await callJson("POST", "/api/admin/login/verify", { body: rawSig.body });
  check("raw r||s signature (64B) also accepted (signCount 2) → 200", rawRes.status === 200 && rawRes.data.ok === true, [rawRes.status, rawRes.data]);

  const unknown = await buildAssertion(key2, { signCount: 1 });
  const unRes = await callJson("POST", "/api/admin/login/verify", { body: unknown.body });
  check("assertion from unregistered key rejected → 401 unknown_credential", unRes.status === 401 && unRes.data.error === "unknown_credential", [unRes.status, unRes.data]);
}

console.log("\n== 4. passkey device management ==");
{
  const addOpts = await callJson("POST", "/api/admin/register/options", { body: { label: "Mac Touch ID" }, headers: { Cookie: adminCookie } });
  check("register/options with admin session (add device) → 200", addOpts.status === 200 && addOpts.data.setupOpen === false && addOpts.data.excludeCredentials.length === 1, addOpts.data && { setupOpen: addOpts.data.setupOpen, exclude: addOpts.data.excludeCredentials.length });
  const reg2 = await registerPasskey(key2, { cookie: adminCookie, label: "Mac Touch ID" });
  check("second passkey registered with admin session → 200", reg2.status === 200 && reg2.data.id === key2.id, [reg2.status, reg2.data]);

  const list = await callJson("GET", "/api/admin/passkeys", { headers: { Cookie: adminCookie } });
  check("GET passkeys lists 2 devices", list.status === 200 && list.data.passkeys.length === 2, list.data && list.data.passkeys && list.data.passkeys.map((p) => p.label));

  const delBad = await callJson("POST", "/api/admin/passkeys/delete", { body: { id: key2.id } });
  check("delete passkey without session → 401", delBad.status === 401, delBad.status);

  const del2 = await callJson("POST", "/api/admin/passkeys/delete", { body: { id: key2.id }, headers: { Cookie: adminCookie } });
  check("delete second passkey → 200 remaining=1", del2.status === 200 && del2.data.remaining === 1, [del2.status, del2.data]);
  const delLast = await callJson("POST", "/api/admin/passkeys/delete", { body: { id: key1.id }, headers: { Cookie: adminCookie } });
  check("deleting last remaining passkey blocked → 400 last_passkey", delLast.status === 400 && delLast.data.error === "last_passkey", [delLast.status, delLast.data]);
}

console.log("\n== 5. VIP invite link flow ==");
let inviteToken = "";
let vipCookie = "";
{
  const unauthCreate = await callJson("POST", "/api/admin/invites", { body: { label: "nope" } });
  check("create invite without session → 401", unauthCreate.status === 401, unauthCreate.status);

  const cr = await callJson("POST", "/api/admin/invites", { body: { label: "친구 A", expiresIn: "7d", maxDevices: 1 }, headers: { Cookie: adminCookie } });
  const inv = cr.data && cr.data.invite;
  check("create VIP invite → 200 with ?vip= url", cr.status === 200 && inv && inv.label === "친구 A" && inv.maxDevices === 1 && inv.status === "active" && cr.data.url === ORIGIN + "/?vip=" + inv.token && cr.data.splitUrl === ORIGIN + "/split/?vip=" + inv.token && cr.data.ringUrl === ORIGIN + "/ring/?vip=" + inv.token && inv.ringUrl === ORIGIN + "/ring/?vip=" + inv.token && cr.data.parryUrl === ORIGIN + "/parry/?vip=" + inv.token && inv.parryUrl === ORIGIN + "/parry/?vip=" + inv.token, cr.data);
  inviteToken = inv.token;
  check("invite token random (>= 30 chars base64url)", /^[A-Za-z0-9_-]{30,}$/.test(inviteToken), inviteToken.length);

  // device 1 claims
  const claim1 = await call("GET", "/?vip=" + inviteToken, { allowDoc: true });
  const loc1 = claim1.headers.get("location");
  const sc1 = setCookies(claim1);
  const vipSetCookie = sc1.find((c) => c.startsWith("yp_vip=")) || "";
  check("device 1 ?vip= → 302 stripped clean URL '/'", claim1.status === 302 && loc1 === "/", [claim1.status, loc1]);
  check("device 1 gets HttpOnly; Secure; SameSite=Lax VIP cookie", vipSetCookie.indexOf("yp_vip=v1.") === 0 && /HttpOnly/.test(vipSetCookie) && /Secure/.test(vipSetCookie) && /SameSite=Lax/.test(vipSetCookie), vipSetCookie.replace(/=[^;]+/, "=[redacted]"));
  const maxAgeM = vipSetCookie.match(/Max-Age=(\d+)/);
  check("VIP cookie Max-Age ≈ 7 days", !!maxAgeM && Number(maxAgeM[1]) > 6 * 86400 && Number(maxAgeM[1]) <= 7 * 86400, maxAgeM && maxAgeM[1]);
  vipCookie = "yp_vip=" + cookieValue(vipSetCookie, "yp_vip");

  const storedInv = await kv.get("vip:inv:" + inviteToken, "json");
  check("invite record: 1 device bound, no IP/UA fields", storedInv.devices.length === 1 && Object.keys(storedInv.devices[0]).sort().join(",") === "boundAt,id,lastUsedAt", storedInv.devices[0]);

  // device 2 without cookie → rejected with notice, no cookie
  const claim2 = await call("GET", "/?vip=" + inviteToken, { allowDoc: true });
  check("device 2 ?vip= (limit 1/1) → 302 ?vip_msg=used, no cookie", claim2.status === 302 && claim2.headers.get("location") === "/?vip_msg=used" && setCookies(claim2).length === 0, [claim2.status, claim2.headers.get("location"), setCookies(claim2).length]);

  // device 1 revisits ?vip= → clean redirect, still 1 device
  const claim1b = await call("GET", "/?vip=" + inviteToken, { allowDoc: true, headers: { Cookie: vipCookie } });
  check("device 1 revisits ?vip= → 302 '/' and no new device", claim1b.status === 302 && claim1b.headers.get("location") === "/" && (await kv.get("vip:inv:" + inviteToken, "json")).devices.length === 1, [claim1b.status, claim1b.headers.get("location")]);

  // ?vip= preserves other params (lang)
  const claimLang = await call("GET", "/split/?vip=" + inviteToken + "&lang=ko", { allowDoc: true, headers: { Cookie: vipCookie } });
  check("?vip= strip keeps other query params (/split/?lang=ko)", claimLang.status === 302 && claimLang.headers.get("location") === "/split/?lang=ko", claimLang.headers.get("location"));
  const claimRing = await call("GET", "/ring/?vip=" + inviteToken + "&lang=ko", { allowDoc: true, headers: { Cookie: vipCookie } });
  check("?vip= strip on /ring/ keeps other query params (/ring/?lang=ko)", claimRing.status === 302 && claimRing.headers.get("location") === "/ring/?lang=ko", claimRing.headers.get("location"));
  const claimParry = await call("GET", "/parry/?vip=" + inviteToken + "&lang=ko", { allowDoc: true, headers: { Cookie: vipCookie } });
  check("?vip= strip on /parry/ keeps other query params (/parry/?lang=ko)", claimParry.status === 302 && claimParry.headers.get("location") === "/parry/?lang=ko", claimParry.headers.get("location"));

  // VIP status API
  const st1 = await callJson("GET", "/api/vip/status", { headers: { Cookie: vipCookie } });
  check("/api/vip/status with VIP cookie → { vip:true, label }", st1.status === 200 && st1.data.vip === true && st1.data.label === "친구 A", st1.data);
  const stNo = await callJson("GET", "/api/vip/status");
  check("/api/vip/status without cookie → vip:false", stNo.data.vip === false, stNo.data);

  // ad-free / promo-free HTML for VIP on / and /split/
  const homeVip = await call("GET", "/", { allowDoc: true, headers: { Cookie: vipCookie } });
  const homeHtml = await homeVip.text();
  check("VIP GET / → 200 text/html private no-store", homeVip.status === 200 && /text\/html/.test(homeVip.headers.get("content-type")) && /private, no-store/.test(homeVip.headers.get("cache-control")), [homeVip.status, homeVip.headers.get("cache-control")]);
  check("VIP / HTML has early html.vip-clean script", /<head[^>]*><script>document\.documentElement\.classList\.add\("vip-clean"\);<\/script>/.test(homeHtml), homeHtml.slice(0, 200));
  check("VIP / HTML has promo blocks stripped server-side (data-promo/cross-promo/yt-chip/sponsor)", !homeHtml.includes("data-promo") && !homeHtml.includes("cross-promo") && !homeHtml.includes("yt-chip") && !homeHtml.includes("sponsorOpen") && !homeHtml.includes("sponsorOverlay") && !homeHtml.includes('href="https://www.youtube.com/@yjunlab_official"'), { dp: homeHtml.includes("data-promo"), cp: homeHtml.includes("cross-promo"), yt: homeHtml.includes("yt-chip"), so: homeHtml.includes("sponsorOpen"), a: homeHtml.includes('href="https://www.youtube.com/@yjunlab_official"') });
  check("VIP / core game UI intact (gamesGrid, lbList, authArea, subForm)", homeHtml.includes('id="gamesGrid"') && homeHtml.includes('id="lbList"') && homeHtml.includes('id="authArea"') && homeHtml.includes('id="subForm"'), true);

  const splitVip = await call("GET", "/split/", { allowDoc: true, headers: { Cookie: vipCookie } });
  const splitHtml = await splitVip.text();
  check("VIP GET /split/ → 200 vip-clean script + promo stripped", splitVip.status === 200 && splitHtml.includes('classList.add("vip-clean")') && splitHtml.includes('sbb-foot') && !splitHtml.includes('data-promo'), { status: splitVip.status, promo: splitHtml.includes('data-promo') });
  check("VIP /split/ canvas + HUD intact", splitHtml.includes('id="game"') && splitHtml.includes('id="hud"') && splitHtml.includes('id="titleScreen"'));

  const ringVip = await call("GET", "/ring/", { allowDoc: true, headers: { Cookie: vipCookie } });
  const ringHtml = await ringVip.text();
  check("VIP GET /ring/ → 200 vip-clean script + promo stripped", ringVip.status === 200 && ringHtml.includes('classList.add("vip-clean")') && ringHtml.includes('ring-foot') && !ringHtml.includes('data-promo'), { status: ringVip.status, promo: ringHtml.includes('data-promo') });
  check("VIP /ring/ canvas + HUD + title intact", ringHtml.includes('id="game"') && ringHtml.includes('id="hud"') && ringHtml.includes('id="titleScreen"') && ringHtml.includes('id="goalPill"'));

  const parryVip = await call("GET", "/parry/", { allowDoc: true, headers: { Cookie: vipCookie } });
  const parryHtml = await parryVip.text();
  check("VIP GET /parry/ → 200 vip-clean script + promo stripped", parryVip.status === 200 && parryHtml.includes('classList.add("vip-clean")') && parryHtml.includes('parry-foot') && !parryHtml.includes('data-promo'), { status: parryVip.status, promo: parryHtml.includes('data-promo') });
  check("VIP /parry/ canvas + HUD + title intact", parryHtml.includes('id="game"') && parryHtml.includes('id="hud"') && parryHtml.includes('id="titleScreen"') && parryHtml.includes('id="hudScore"') && parryHtml.includes('id="hudStreak"'));

  // non-VIP page untouched (handleDocument returns null so ASSETS serves original)
  const anonDoc = await call("GET", "/", { allowDoc: true });
  check("non-VIP GET / handleDocument → null (original HTML served)", anonDoc === null || anonDoc === undefined, anonDoc && anonDoc.status);
  const anonHtml = await (await assets.fetch(new Request(ORIGIN + "/"))).text();
  check("original HTML still has data-promo promos + no vip-clean script", anonHtml.includes("data-promo") && anonHtml.includes("cross-promo") && anonHtml.includes("sponsorOpen") && !anonHtml.includes('classList.add("vip-clean")'));
  const anonSplit = await call("GET", "/split/", { allowDoc: true });
  check("non-VIP GET /split/ handleDocument → null", anonSplit === null || anonSplit === undefined, anonSplit && anonSplit.status);
  const anonRing = await call("GET", "/ring/", { allowDoc: true });
  check("non-VIP GET /ring/ handleDocument → null", anonRing === null || anonRing === undefined, anonRing && anonRing.status);
  const anonRingHtml = await (await assets.fetch(new Request(ORIGIN + "/ring/"))).text();
  check("original /ring/ HTML still has data-promo + no vip-clean script", anonRingHtml.includes("data-promo") && !anonRingHtml.includes('classList.add("vip-clean")'));
  const anonParry = await call("GET", "/parry/", { allowDoc: true });
  check("non-VIP GET /parry/ handleDocument → null", anonParry === null || anonParry === undefined, anonParry && anonParry.status);
  const anonParryHtml = await (await assets.fetch(new Request(ORIGIN + "/parry/"))).text();
  check("original /parry/ HTML still has data-promo + no vip-clean script", anonParryHtml.includes("data-promo") && !anonParryHtml.includes('classList.add("vip-clean")'));

  // invites listing
  const listInv = await callJson("GET", "/api/admin/invites", { headers: { Cookie: adminCookie } });
  const li = listInv.data.invites && listInv.data.invites[0];
  check("invites list shows 1/1 claimed + lastUsedAt", listInv.status === 200 && listInv.data.invites.length === 1 && li.claimed === 1 && li.maxDevices === 1 && !!li.lastUsedAt && li.status === "active", li);
  const ov = await callJson("GET", "/api/admin/overview", { headers: { Cookie: adminCookie } });
  check("overview stats: activeVip=1 passkeys=1 totalVip=1", ov.status === 200 && ov.data.stats.activeVip === 1 && ov.data.stats.passkeys === 1 && ov.data.stats.totalVip === 1, ov.data && ov.data.stats);

  // revoke
  const rvUnauth = await callJson("POST", "/api/admin/invites/revoke", { body: { token: inviteToken } });
  check("revoke without session → 401", rvUnauth.status === 401, rvUnauth.status);
  const rv = await callJson("POST", "/api/admin/invites/revoke", { body: { token: inviteToken }, headers: { Cookie: adminCookie } });
  check("revoke invite → 200 status revoked", rv.status === 200 && rv.data.invite.status === "revoked", [rv.status, rv.data]);

  const stAfter = await callJson("GET", "/api/vip/status", { headers: { Cookie: vipCookie } });
  check("after revoke: /api/vip/status → vip:false", stAfter.data.vip === false, stAfter.data);
  const docAfter = await call("GET", "/", { allowDoc: true, headers: { Cookie: vipCookie } });
  check("after revoke: VIP cookie no longer gets cleaned HTML (falls back to null)", docAfter === null || docAfter === undefined, docAfter && docAfter.status);
  const claimRevoked = await call("GET", "/?vip=" + inviteToken, { allowDoc: true });
  check("after revoke: ?vip= → 302 /?vip_msg=revoked", claimRevoked.status === 302 && claimRevoked.headers.get("location") === "/?vip_msg=revoked", claimRevoked.headers.get("location"));

  const stAfterNotice = await callJson("GET", "/api/vip/status", { headers: { Cookie: vipCookie } });
  check("revoked status payload stays vip:false object", stAfterNotice.status === 200 && stAfterNotice.data.ok === true && stAfterNotice.data.vip === false, stAfterNotice.data);
}

console.log("\n== 6. expiry, invalid, multi-device, unlimited VIP invites ==");
{
  // invalid token
  const bad = await call("GET", "/?vip=not-a-real-token", { allowDoc: true });
  check("unknown token → 302 /?vip_msg=invalid", bad.status === 302 && bad.headers.get("location") === "/?vip_msg=invalid", bad.headers.get("location"));
  const badParry = await call("GET", "/parry/?vip=not-a-real-token", { allowDoc: true });
  check("unknown token on /parry/ → 302 /parry/?vip_msg=invalid", badParry.status === 302 && badParry.headers.get("location") === "/parry/?vip_msg=invalid", badParry.headers.get("location"));
  const badParry2 = await call("GET", "/parry/?vip=unknown", { allowDoc: true });
  check("/parry/?vip=unknown → 302 vip_msg=invalid (brief check)", badParry2.status === 302 && badParry2.headers.get("location") === "/parry/?vip_msg=invalid", badParry2.headers.get("location"));

  // multi-device invite
  const cr2 = await callJson("POST", "/api/admin/invites", { body: { label: "가족", expiresIn: "30d", maxDevices: 2 }, headers: { Cookie: adminCookie } });
  const t2 = cr2.data.invite.token;
  const d1 = await call("GET", "/?vip=" + t2, { allowDoc: true });
  const d1c = "yp_vip=" + cookieValue(setCookies(d1).find((c) => c.startsWith("yp_vip=")) || "", "yp_vip");
  const d2 = await call("GET", "/?vip=" + t2, { allowDoc: true });
  const d2c = "yp_vip=" + cookieValue(setCookies(d2).find((c) => c.startsWith("yp_vip=")) || "", "yp_vip");
  const d3 = await call("GET", "/?vip=" + t2, { allowDoc: true });
  check("maxDevices=2: device1 + device2 allowed, device3 → used", d1.status === 302 && d2.status === 302 && !!cookieValue(d1c, "yp_vip") && !!cookieValue(d2c, "yp_vip") && d3.headers.get("location") === "/?vip_msg=used", [d1.headers.get("location"), d2.headers.get("location"), d3.headers.get("location")]);
  const inv2 = await kv.get("vip:inv:" + t2, "json");
  check("multi-device invite has 2 bound devices", inv2.devices.length === 2, inv2.devices.length);

  // expired invite (create then backdate expiresAt in KV)
  const cr3 = await callJson("POST", "/api/admin/invites", { body: { label: "만료테스트", expiresIn: "7d", maxDevices: 1 }, headers: { Cookie: adminCookie } });
  const t3 = cr3.data.invite.token;
  const rec3 = await kv.get("vip:inv:" + t3, "json");
  rec3.expiresAt = new Date(Date.now() - 60000).toISOString();
  await kv.put("vip:inv:" + t3, JSON.stringify(rec3));
  const expClaim = await call("GET", "/?vip=" + t3, { allowDoc: true });
  check("expired invite ?vip= → 302 /?vip_msg=expired", expClaim.status === 302 && expClaim.headers.get("location") === "/?vip_msg=expired", expClaim.headers.get("location"));
  const invList3 = await callJson("GET", "/api/admin/invites", { headers: { Cookie: adminCookie } });
  const e3 = invList3.data.invites.find((i) => i.token === t3);
  check("invites list marks expired status", e3 && e3.status === "expired", e3 && e3.status);

  // unlimited
  const cr4 = await callJson("POST", "/api/admin/invites", { body: { label: "무제한", expiresIn: "never", maxDevices: 3 }, headers: { Cookie: adminCookie } });
  const t4 = cr4.data.invite.token;
  const unlim = await call("GET", "/split/?vip=" + t4, { allowDoc: true });
  const uc = setCookies(unlim).find((c) => c.startsWith("yp_vip=")) || "";
  const ma = uc.match(/Max-Age=(\d+)/);
  check("unlimited invite: expiresAt null & cookie Max-Age 400d", cr4.data.invite.expiresAt === null && unlim.status === 302 && unlim.headers.get("location") === "/split/" && !!ma && Number(ma[1]) === 34560000, [cr4.data.invite.expiresAt, ma && ma[1]]);

  // default label fallback
  const cr5 = await callJson("POST", "/api/admin/invites", { body: { label: "", expiresIn: "7d" }, headers: { Cookie: adminCookie } });
  check("empty label falls back to 'VIP', default maxDevices=1", cr5.data.invite.label === "VIP" && cr5.data.invite.maxDevices === 1, cr5.data.invite);

  // invalid expires
  const crBad = await callJson("POST", "/api/admin/invites", { body: { label: "x", expiresIn: "9y" }, headers: { Cookie: adminCookie } });
  check("invalid expiresIn → 400 invalid_expires", crBad.status === 400 && crBad.data.error === "invalid_expires", [crBad.status, crBad.data]);

  // logout invalidates session
  const lo = await callJson("POST", "/api/admin/logout", { headers: { Cookie: adminCookie } });
  check("logout → 200 + clears cookie", lo.status === 200 && /yp_admin=;/.test((setCookies(lo).find((c) => c.startsWith("yp_admin=")) || "")), setCookies(lo));
  const meAfter = await callJson("GET", "/api/admin/me", { headers: { Cookie: adminCookie } });
  check("session dead after logout → 401", meAfter.status === 401, meAfter.status);
}

console.log("\n== 7. verification helpers (CBOR/COSE/DER) ==");
{
  const key = await makeKey("x");
  const parsed = mod.parseCoseKey(key.cose);
  check("parseCoseKey roundtrip x/y 32B, alg -7", parsed.alg === -7 && parsed.x.length === 32 && parsed.y.length === 32);
  const raw = new Uint8Array(64);
  for (let i = 0; i < 64; i++) raw[i] = (i * 7 + 3) & 255;
  const der = rawToDer(raw);
  const back = mod.derToRawSignature(der);
  check("derToRawSignature restores raw 64B r||s", back.length === 64 && back.every((v, i) => v === raw[i]));
  check("cborDecode rejects/parses basic types", mod.cborDecode(cborText("ok")).value === "ok" && mod.cborDecode(cborInt(-7)).value === -7);
}

fs.rmSync(tmpDir, { recursive: true, force: true });
console.log(`\n==== RESULT: ${pass} PASS, ${fail} FAIL ====`);
if (fail) {
  for (const f of failures) console.log(" - " + f.name + " :: " + JSON.stringify(f.detail).slice(0, 300));
  process.exit(1);
}
