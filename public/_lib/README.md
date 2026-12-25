# passkey-admin — reusable WebAuthn Passkey Admin + VIP invite module

Drop-in Cloudflare Pages (advanced mode `_worker.js`) module used first by `Yjun Play`.
Zero dependencies, Web Crypto only (ES256), KV-backed.

## Files to copy into another site (`buriburiyj/*`)

```
public/_lib/passkey-admin.js   # server module (imported by public/_worker.js)
public/admin/index.html        # /admin/ console UI (KO/EN, mobile-first dark arcade)
public/admin/admin.css
public/admin/admin.js
```

## Wiring (3 small edits)

1. `public/_worker.js`

```js
import { createAdminSuite } from "./_lib/passkey-admin.js";

const adminSuite = createAdminSuite({
  siteName: "Yjun Play",             // any site name
  rpId: "yjun-play.pages.dev",       // hostname without scheme/port
  origin: "https://yjun-play.pages.dev",
  kvBinding: "PLAY_KV",              // this site's KV binding
  cookiePrefix: "yp",                // cookies: yp_admin, yp_vip
  setupTokenEnv: "ADMIN_SETUP_TOKEN",
  secretEnvs: ["ADMIN_SESSION_SECRET", "AUTH_SECRET"], // first defined is used for HMAC
  vipPages: ["/", "/index.html", "/split", "/split/", "/split/index.html"]
});

// inside fetch(request, env) at the top:
const r1 = await adminSuite.handleApi(request, env, url); if (r1) return r1;
const r2 = await adminSuite.handleDocument(request, env, url); if (r2) return r2;
```

2. `public/_routes.json` — add the VIP document pages to `include` so the worker sees `?vip=` and can rewrite HTML:

```json
{ "version": 1, "include": ["/api/*", "/", "/index.html", "/split", "/split/", "/split/index.html"], "exclude": [] }
```

3. Promo/ad nodes get `data-promo` and are wrapped in `<!--vip:promo--> … <!--/vip:promo-->`
(server strips the block for VIPs) plus CSS:

```css
.vip-clean [data-promo] { display: none !important; }
```

The worker also injects `<script>document.documentElement.classList.add("vip-clean");</script>`
right after `<head>` for VIP document responses, so promos never flash on load.

## Client hooks (optional but recommended)

- `GET /api/vip/status` → `{ ok, vip: true, label }` / `{ ok, vip: false }` (read-only, 1 KV read, no writes)
- VIP notice param after a rejected link: `?vip_msg=used|expired|revoked|invalid`
- VIP bypasses the partial-login gate: treat `state.vip.active` as an unlimited pass.

## Secrets

| Secret | Purpose |
|---|---|
| `ADMIN_SETUP_TOKEN` | cryptographically random one-time token; only accepted while zero passkeys exist |
| `AUTH_SECRET` (or `ADMIN_SESSION_SECRET`) | HMAC key for admin session cookie + VIP device cookie |

Once the first passkey is stored in KV (`adm:cred:*`), `register/options` and
`register/verify` permanently require an authenticated admin session (the setup token stops working).

## Endpoints

| Method | Path | Auth |
|---|---|---|
| GET | `/api/admin/setup/status` | public |
| POST | `/api/admin/register/options` | setup token (setup open) or admin session (add device) |
| POST | `/api/admin/register/verify` | same as above |
| GET/POST | `/api/admin/login/options` | public (rate-limited) |
| POST | `/api/admin/login/verify` | public (rate-limited) |
| POST | `/api/admin/logout` | admin session |
| GET | `/api/admin/me` | admin session |
| GET | `/api/admin/overview` | admin session |
| GET | `/api/admin/passkeys` | admin session |
| POST | `/api/admin/passkeys/delete` | admin session (last passkey blocked) |
| GET/POST | `/api/admin/invites` | admin session |
| POST | `/api/admin/invites/revoke` | admin session |
| GET | `/api/vip/status` | public (cookie) |

## KV layout (`PLAY_KV` for Yjun Play)

| Key | Meaning |
|---|---|
| `adm:cred:<credId>` | passkey public key (x/y JWK), signCount, label, dates |
| `adm:chal:<challenge>` | single-use challenge, TTL 300s, deleted on verify |
| `adm:sess:<sid>` | admin session, TTL 7d |
| `adm:cfg` | setup completion marker |
| `vip:inv:<token>` | invite `{token,label,createdAt,expiresAt,maxDevices,devices[],revoked,lastUsedAt}` |

Devices store only a random id + timestamps (no IPs, no user agents).
`lastUsedAt` is updated at most once per 24h per invite to spare KV writes.
