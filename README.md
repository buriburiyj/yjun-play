# Yjun Play — 친구랑 바로 대결하는 순간 미니게임 허브

1020대가 친구에게 링크를 보내 바로 대결하는 도파민 웹 미니게임 허브.  
라이브: **https://yjun-play.pages.dev/** · GitHub: `buriburiyj/yjun-play` · Cloudflare Pages + KV `PLAY_KV`

## 미니게임 3종 (모바일 터치 최적화)
1. **🔘 절대 못 누르는 버튼** — 10단계 트롤링: 도망치기 → 작아지기 → 4개 분열(가짜 3) → "눌러도 0점" 함정 → 타임어택(6~10단계). 통과 단계 100점 + 45초 이내 속도 보너스 최대 200점 (최대 1200점).
2. **⚡ 반응속도 & 정확히 5.00초 멈추기** — ① 초록불 반응 3회 평균(ms) ② 숨긴 타이머를 감으로 5.00초에 정지(오차 ms). 각 1000점 만점, 합산 최대 2000점.
3. **🧠 순간 기억 그리드** — 숫자 1→N이 잠깐 보였다가 사라지면 30초 안에 순서대로 탭. 라운드마다 4→12개로 증가. 라운드 100점 + 남은 시간 보너스.

## 단독 아케이드 게임 4종
- **🧱 스와이프 브릭 브레이커 / SWIPE BRICK BREAKER** (`/swipe/`, GitHub Pages `https://buriburiyj.github.io/yjun-play/swipe/`): Monthly23 정통 규칙 그대로의 **클래식 기본판** — 스크린샷 그대로의 매트 회색(`#808080`) 필드, `#101010` 상·하단 구분선, 6열 × 8줄(+1줄 헤드룸 = 화면 9줄). 상단 HUD는 `최고기록 : N` · `현재점수 : N` + `↺`(재시작) · `1×/2×/3×`(무료 배속) · `PWR/공×2`(무료 2배 데미지) · `🔊/🔇`(소리)뿐. 화면 아무 곳이나 끌어 조준(점선, 10°~170° 클램프 · 바닥 아래로 끌면 취소 · 우클릭 취소) → 놓으면 하늘색 공(`#5aa9ff`) 스트림 발사, 공마다 벽돌 1뎀(부숴도 공은 늘지 않음). **새 윗줄의 HP = 현재점수**(턴 1은 1, 턴 2는 2 …), 점수 구간별 생성 수(100 미만 1~4 · 100~300 2~4 · 300 초과 2~5, 항상 빈 열 1개 이상)와 매 줄 초록 `◎`(+1공) 하나. **초록 공**: 파란 공이 닿는 순간 초록 점이 되어 바닥으로 곧장 떨어져 대기 → 턴이 끝날 때 발사 위치로 모여 공 +1. **첫 귀환 공**이 다음 턴 발사 X(`firstLandX`)가 되고 나머지 공은 바닥을 미끄러져 그리로 모임. 공이 다 돌아오면 점수 +1 → 벽돌·아이템 한 줄 내림 → 새 윗줄(HP=점수) → 바닥 줄에 벽돌이 닿으면 GAME OVER(`최고기록`·`점수`·`다시 하기`). 발사 중에만 `↓` 회수 · 배속 버튼, 수평 무한 튕김 방지(1초 이상 수평이면 수직 넛지), `localStorage`(`yjun_swipe_basic_v1`)에 최고기록+진행 스냅샷 저장(새로고침해도 진행 유지). **무료 업그레이드(광고 0)**: `SPEED` 1×/2×/3× — 한 버튼으로 순환, 턴·재시작·새로고침 넘어 유지(`localStorage`), 240Hz 서브스텝(최대 60)이라 3×에서도 터널링 없음 · `POWER` `공×2` — 한 대에 2뎀(HP 0 아래로 안 내려감), 공이 주황 `#ff7043`으로 변하고 버튼이 검정+주황 `공×2`로 켜짐. **타격감**: 벽돌은 모서리 2.5px 각진 타일 + 4px 간격 + 진해진 숫자(`#3f3f44`) + 1px 안쪽 밑면 음영, 맞으면 70ms 크림색 히트 플래시 + 0.94 스케일 펀치, 부서지면 벽돌 색 그대로 6~8개 사각 조각 파편(260ms, 약한 중력), Web Audio로 마림바 틱(연속 히트마다 음이 살짝 올라감)·초록 픽업 팝·부서짐 크런치. 모드·스테이지·상점·코인·아이템 같은 군더더기는 전부 제거한 기본판. 상대경로 자산(`./swipe.css`·`./swipe.js`)이라 GitHub Pages 하위 경로에서도 동작.
- **⚡ 셔링크 패리 / SHRINK PARRY** (`/parry/`): 벽이 좁아지는 네온 사각형 안을 공이 벽에서 벽으로 날아간다. **화면 아무 곳이나 탭**(또는 `Space`/`Enter`/클릭)으로 타이밍 패링 — 다가오는 링이 목표 링에 겹치는 순간이 판정 창(벽 하이라이트 + 링이 라임 → 화이트골드로 변함). **PERFECT**(0~0.115s, 120점×콤보): 70ms 히트스톱·금빛 충격파·메탈 검 소리·벽이 바깥으로 밀림(+0.05×170) / **GOOD**(0~0.235s, 45점×콤보): 라임 스파크·콤보 유지·벽이 살짝 조여듦(임팩트 후 0.05s 유예 — 공이 벽에 닿은 직후 탭해도 GOOD, 그 뒤엔 MISS) / **MISS**(너무 빠르거나 임팩트 후 0.05s 넘게 늦음, 150ms 더블탭 쿨다운): 붉은 섬광·저음 쿵·조각·**0.25초 즉시 재시작**(탭으로도 재시작). 5패리마다 속도 +8%(시작 156 유닛/s = 첫 릴리스 195에서 −20%, 최대 ×2.4)·최소 방 크기 축소·무드 cyan→lime→gold→orange→crimson-white, 15연속부터 가끔 번쩍이며 가속하는 **페인트**(텔레그래프는 실시간 거리/속도로 항상 정직). `localStorage` 최고 점수·연속·PERFECT, 1탭 점수 복사, EN/KO 토글(기본 EN, 한국어 브라우저 KO), 음소거. 로그인 없음.
- **🌀 링 탈출 5%** (`/ring/`, `gameit-03` “Every Bounce Makes It 5% Faster” 연동): 링 안의 공이 링에 튕길 때마다 **+5% 가속**(HUD `×speed`·mph·바운스, 44바운스 ×8.56 = 120 mph). 링을 드래그(비틀기)·좌/우 탭으로 돌려 작은 틈을 피하다가, 스테이지 목표 배율(스테이지 1 ×1.34 → 3바운스마다 +1, 44바운스부터는 분쇄)을 채우면 틈을 공 쪽으로 맞춰 탈출. 스테이지마다 빨라지고·틈이 작아지고·4스테이지부터 2겹, 8스테이지부터 3겹 링. 44번째 바운스에서 링 분쇄(×8.56, 24조각). EN/KO 1탭 토글(기본 EN, 한국어 브라우저는 KO), localStorage 최고 기록, 1탭 공유 문구. 로그인 없음.
- **💥 분열 공 브레이커** (`/split/`, `gameit-02`): 공 1개가 벽에 부딪힐 때마다 2배(최대 2,048개), 번호 블록·코어 격파, 16초 타임어택. 스테이지별 점수·로컬 최고 기록·공유 문구.

## 단독 게임 QA
```bash
# 로컬: wrangler pages dev public --port 8899 --ip 127.0.0.1 --kv PLAY_KV --binding AUTH_SECRET=local-qa-...
python3 scripts/verify_parry.py --base http://127.0.0.1:8899/ --shots shots_parry   # 130 checks
python3 scripts/verify_parry.py --base https://yjun-play.pages.dev/ --live --mobile-shot downloads/shrink-parry-mobile.png --desktop-shot downloads/shrink-parry-desktop.png
python3 scripts/verify_ring.py --base http://127.0.0.1:8899/ --shots shots_ring   # 95 checks
python3 scripts/verify_ring.py --base https://yjun-play.pages.dev/ --live --mobile-shot downloads/ring-escape-mobile.png --desktop-shot downloads/ring-escape-desktop.png
python3 scripts/verify_swipe.py                                                                 # 143 checks (built-in local server)
python3 scripts/verify_swipe.py --base https://buriburiyj.github.io/yjun-play/ --live --power-shot downloads/yjun-swipe-power-live.png
```

## 기능
- **친구 도전장 링크**: 결과 화면 `[🔗 도전장 링크 복사]` → `?game=reflex&challenger=닉네임&score=1234` → 진입 시 상단 `🔥 닉네임님의 기록(N점) 깨기 도전!` 배너, 기록 화면에서 승/무/패 판정.
- **실시간 랭킹 TOP 10** (`_worker.js` + `PLAY_KV`): `GET /api/leaderboard?game=button|reflex|memory`, `POST /api/leaderboard {game,name,score}`. 빈 닉네임·12자 초과·기호만·링크·욕설·게임별 점수 범위(button 0–1200, reflex/memory 0–2000) 서버 검증, IP 레이트리밋.
- **구독 1줄 알림**: `POST /api/subscribe {email,lang}` → KV `sub:<email>` 중복 방지.
- **스폰서·광고 문의**: 모달 → `POST /api/sponsor-inquiry` → KV `sponsor:<id>` + `yjunclaude@gmail.com` mailto 폴백. 허위 스폰서·제휴 링크 없음.
- **🔐 이메일·Google 로그인 + 기록 동기화(선택)**: 헤더 `로그인` → 이메일+비밀번호(PBKDF2-SHA256 10만 회) 회원가입/로그인 또는 **Google로 계속하기**(OAuth 2.0). 로그인하면 헤더에 아바타·닉네임 배지(데스크톱은 최고 합계 `🏆`)가 뜨고, 계정 모달에서 **닉네임·게임별 최고 기록·친구 도전 승/무/패 전적**을 `PLAY_KV` `user:<email>`에 동기화·복원합니다. 로그인 상태면 랭킹 등록 시 닉네임이 자동으로 채워지고, 랭킹 등록·게임 종료 시 최고 기록이 서버에서 `Math.max` 병합됩니다. 로그아웃해도 로컬 기록은 유지, 로그아웃 시 `pv` 증가로 기존 토큰 무효화.
- **다국어 KO/EN/JA** (`assets/i18n.js` 단일 테이블 → 세 언어 키 수 항상 동일, 208키), **PWA** (`manifest.webmanifest`, `sw.js` 캐시 v15, 설치 배너), **SEO** (title/description/canonical/OG/Twitter/JSON-LD/robots/sitemap).
- 다크 네온 아케이드 톤, 모바일(390×844)·데스크톱(1280×900) 가로 오버플로 0·콘솔 에러 0.
- **🔐 패스키 어드민 + VIP 초대 링크** (`/admin/`, `public/_lib/passkey-admin.js` 재사용 모듈): 아래 참고.

## 패스키 어드민 · VIP 초대 링크 (재사용 모듈 `public/_lib/passkey-admin.js`)

- **`/admin/` 관리자 콘솔**: Face ID / Touch ID(WebAuthn ES256) 패스키 로그인, 최초 1회만 `ADMIN_SETUP_TOKEN`으로 첫 기기 등록(등록 후 토큰 영구 폐쇄, 추가 기기는 로그인 세션 필요), VIP 초대 링크 생성(라벨·7일/30일/무제한·기기 수 1~5대)·목록·원탭 회수, 패스키 기기 추가/삭제(마지막 1개는 삭제 불가), 간단 현황.
- **VIP 초대 링크**: `https://yjun-play.pages.dev/?vip=<token>` 또는 `/split/?vip=<token>`. 토큰 검증 → 기기 쿠키(`HttpOnly; Secure; SameSite=Lax`, 만료일까지) 바인딩 → **302로 `?vip=` 제거한 주소**로 이동. 다른 기기·만료·회수·없는 토큰이면 `?vip_msg=used|expired|revoked|invalid`로 안내 배너만 띄우고 일반 게스트 모드로 계속 이용.
- **VIP 광고·홍보 100% 제거**: Worker가 VIP 문서 응답에서 `<!--vip:promo-->…<!--/vip:promo-->` 블록(상단 `▶ Yjun Lab` 칩, 푸터 전체·스폰서 문의 버튼·모달)을 **서버에서 삭제**하고 `<head>` 직후에 `html.vip-clean` 스크립트를 주입 → 로드 중 깜빡임 없음. 남은 요소는 `data-promo` + CSS `.vip-clean [data-promo]{display:none!important}`로 숨김. VIP는 부분 로그인 게이트도 통과(`/api/vip/status` → `{vip:true,label}`), 헤더에 작은 `VIP` 칩만 표시.
- **API**: `/api/admin/setup/status`, `register/options|verify`, `login/options|verify`, `logout`, `me`, `overview`, `passkeys`, `passkeys/delete`, `invites`, `invites/revoke`, `/api/vip/status` (관리 엔드포인트는 미인증 401, 챌린지 1회용 TTL 300s, RP ID `yjun-play.pages.dev`·origin 정확 검증, signCount 검사).
- **KV**: `adm:cred:<id>`, `adm:chal:<chal>`, `adm:sess:<sid>`, `adm:cfg`, `vip:inv:<token>` (기기 id·시각만 저장, IP/UA 기록 없음, lastUsedAt는 24시간에 1회만 갱신해 KV 쓰기 절약).
- **시크릿**: `ADMIN_SETUP_TOKEN`(일회용, vault `YJUN_PLAY_ADMIN_SETUP_TOKEN`), `AUTH_SECRET`(세션·기기 쿠키 HMAC).
- 다른 5개 사이트 이식 방법: [`public/_lib/README.md`](public/_lib/README.md).
- 테스트: `node scripts/test_admin.mjs` (오프라인 96 checks), `python3 scripts/verify_admin_e2e.py --base http://localhost:8788 --token <dev token>` (Chromium 가상 인증기로 실제 등록·로그인·VIP·광고 제거 35 checks).

## 로그인 API · 바인딩

| Method | Path | 설명 |
|---|---|---|
| POST | `/api/auth/register` | `{email, password}` → PBKDF2-SHA256(10만 회, 16B 랜덤 솔트) 해시를 KV `user:<email>`에 저장, HMAC-SHA256 세션(30일) 발급 |
| POST | `/api/auth/login` | `{email, password}` 검증 후 세션 토큰 발급, `{user, profile}` 반환 |
| POST | `/api/auth/logout` | Bearer 토큰의 `pv` 증가 → 모든 기존 세션 무효화 |
| GET | `/api/auth/me` | Bearer → `{user, profile}` |
| GET/PUT | `/api/profile` | Bearer → `{nick, best:{button,reflex,memory}, record:{win,lose,tie}, byGame}` 조회/저장(점수·전적은 최댓값 병합, 범위 클램프, 닉네임은 랭킹과 동일 규칙 검증) |
| GET | `/api/auth/google/start` | Google OAuth 시작(`?origin=&path=` 허용 Origin만), KV `oauth_state:<state>` 10분 TTL |
| GET | `/api/auth/google/callback` | code 교환 → tokeninfo `aud`·`email_verified` 확인 → `user:<email>` 생성/연결 → `#auth=<토큰>`으로 복귀 |
| GET | `/api/health` | `auth_configured`, `google_configured` 포함 |

- KV 바인딩 `PLAY_KV` (`wrangler.toml`, id `487b9c1a8d4c4c308dd294e3973f1de4`)
- Pages 시크릿: `AUTH_SECRET`(세션 HMAC, 필수), `GOOGLE_CLIENT_SECRET`(vault `GOOGLE_CLIENT_SECRET` — `free-ai auth` 웹 클라이언트 공용), `ADMIN_SETUP_TOKEN`(패스키 최초 등록용 일회용 토큰, vault `YJUN_PLAY_ADMIN_SETUP_TOKEN`)
- 변수: `GOOGLE_CLIENT_ID` = `1078489061668-aibi937hhordii6jb5ph1dgb9i00nk4o.apps.googleusercontent.com` (Google Cloud `orbital-ego-517909-f6`의 `free-ai auth` 웹 클라이언트, 승인된 리디렉션 URI에 `https://yjun-play.pages.dev/api/auth/google/callback`·JS 원본에 `https://yjun-play.pages.dev` 추가 완료 2026-12-20)
- 로그인은 선택이며, 로그인 시에만 이메일·PBKDF2 해시·동기화 프로필(닉네임·최고 점수·전적)이 KV에 저장됩니다. OAuth 앱은 free-ai와 같이 테스트 모드(등록된 3개 이메일만 허용)입니다.

## 구조
```
work/yjun-play/
├─ wrangler.toml            # Pages: PLAY_KV 바인딩 + [vars] GOOGLE_CLIENT_ID
├─ public/
│  ├─ index.html            # 허브·게임 뷰·결과·스폰서 모달·PWA 배너 + SEO 메타
│  ├─ assets/styles.css     # 다크 네온 아케이드 스타일
│  ├─ assets/i18n.js        # KO/EN/JA 단일 테이블 (208키)
│  ├─ assets/app.js         # 허브·게임 3종·도전장·랭킹·구독·스폰서·PWA·로그인/프로필 동기화 + VIP 모드
│  ├─ _worker.js            # /api/auth/*·/api/profile·/api/leaderboard·/api/subscribe·/api/sponsor-inquiry·/api/health + 패스키 어드민·VIP 훅
│  ├─ _lib/passkey-admin.js # 재사용 WebAuthn 패스키 어드민 + VIP 초대 모듈 (다른 5개 사이트 이식용, _lib/README.md)
│  ├─ admin/                # /admin/ 관리자 콘솔 (index.html·admin.css·admin.js)
│  ├─ split/                # /split/ 분열 공 브레이커 (index.html·split.css·split.js)
│  ├─ parry/                # /parry/ 셔링크 패리 SHRINK PARRY (index.html·parry.css·parry.js)
│  ├─ ring/                 # /ring/ 링 탈출 5% (index.html·ring.css·ring.js)
│  ├─ swipe/                # /swipe/ 스와이프 브릭 브레이커 (index.html·swipe.css·swipe.js, 상대경로)
│  ├─ _routes.json          # /api/* + VIP 문서 페이지(`/`, `/split/`, `/ring/`, `/parry/`)만 Worker 라우팅
│  ├─ manifest.webmanifest, sw.js, _headers, robots.txt, sitemap.xml, og-image.png
│  └─ icons/                # icon.svg·192·512·maskable·apple-touch
└─ scripts/
   ├─ make_assets.py        # 아이콘·OG 이미지 생성
   ├─ smoke.py              # 로컬 스모크 (콘솔·오버플로·다국어)
   ├─ verify_parry.py       # /parry/ QA (정적·허브 카드·VIP·텔레그래프·PERFECT/GOOD/MISS·즉시 재시도·후광 유예·승급·벽 밀침·페인트·스크린샷, 130 checks)
   ├─ verify_ring.py        # /ring/ QA (정적·허브 카드·물리·입력·스테이지 클리어/분쇄/리셋·스크린샷, 95 checks)
   ├─ verify_swipe.py       # /swipe/ 클래식 기본판 + 무료 SPEED·POWER QA (정적 팔레트·허브 카드·9줄 필드·조준 10°~170°·초록공 낙하/모임/+1공·firstLandX·턴 전환 HP=점수·회수/3배속 서브스텝·POWER 2뎀/주황 공/파편/플래시·음소거·↺·저장 복원·GAME OVER·데스크톱, 143 checks)
   ├─ verify.py             # Playwright 라이브 검증 + API 실동작 + 스크린샷
   ├─ test_admin.mjs        # 패스키 어드민 + VIP 오프라인 통합 테스트 (84 checks)
   └─ verify_admin_e2e.py   # 로컬 wrangler dev + 가상 인증기 E2E (35 checks)
```

## GitHub Pages (`/swipe/` 전용 정적 배포)
`gh-pages` 브랜치에 `swipe/`(상대경로 자산)와 루트 리다이렉트(`./swipe/`)만 올리면 `https://buriburiyj.github.io/yjun-play/swipe/` 로 바로 열린다. Cloudflare Pages(`yjun-play.pages.dev`)의 `/swipe/` 도 같은 파일을 함께 배포한다.

```bash
git subtree push --prefix public/swipe origin gh-pages   # (또는 swipe/ 복사한 orphan gh-pages 브랜치)
gh api -X POST repos/buriburiyj/yjun-play/pages -f 'source[branch]=gh-pages' -f 'source[path]=/'
```

## 배포
```bash
export PATH=/workspace/.node/node-v22.23.5-linux-x64/bin:$PATH
export CLOUDFLARE_ACCOUNT_ID=0fec19519f94f0ce7252c655bc80a3dc
WR=/workspace/.wrangler-tools/node_modules/.bin/wrangler
# 최초 1회 시크릿 (AUTH_SECRET은 새 랜덤, GOOGLE_CLIENT_SECRET은 vault/환경값)
printf '%s' "$GOOGLE_CLIENT_SECRET" | $WR pages secret put GOOGLE_CLIENT_SECRET --project-name yjun-play
python3 -c "import secrets;print(secrets.token_hex(32))" | $WR pages secret put AUTH_SECRET --project-name yjun-play
$WR pages deploy public --project-name yjun-play --branch=main --commit-dirty=true
```

## 검증
```bash
export LD_LIBRARY_PATH=/workspace/.libs/pw/usr/lib/x86_64-linux-gnu:/workspace/.libs/nspr/usr/lib/x86_64-linux-gnu
python3 scripts/verify.py --base https://yjun-play.pages.dev/ --shots shots --live-api
python3 scripts/verify_parry.py --base https://yjun-play.pages.dev/ --shots shots_parry --live
python3 scripts/verify_ring.py --base https://yjun-play.pages.dev/ --shots shots_ring --live
```
