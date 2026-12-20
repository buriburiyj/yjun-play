# Yjun Play — 친구랑 바로 대결하는 순간 미니게임 허브

1020대가 친구에게 링크를 보내 바로 대결하는 도파민 웹 미니게임 허브.  
라이브: **https://yjun-play.pages.dev/** · GitHub: `buriburiyj/yjun-play` · Cloudflare Pages + KV `PLAY_KV`

## 미니게임 3종 (모바일 터치 최적화)
1. **🔘 절대 못 누르는 버튼** — 10단계 트롤링: 도망치기 → 작아지기 → 4개 분열(가짜 3) → "눌러도 0점" 함정 → 타임어택(6~10단계). 통과 단계 100점 + 45초 이내 속도 보너스 최대 200점 (최대 1200점).
2. **⚡ 반응속도 & 정확히 5.00초 멈추기** — ① 초록불 반응 3회 평균(ms) ② 숨긴 타이머를 감으로 5.00초에 정지(오차 ms). 각 1000점 만점, 합산 최대 2000점.
3. **🧠 순간 기억 그리드** — 숫자 1→N이 잠깐 보였다가 사라지면 30초 안에 순서대로 탭. 라운드마다 4→12개로 증가. 라운드 100점 + 남은 시간 보너스.

## 기능
- **친구 도전장 링크**: 결과 화면 `[🔗 도전장 링크 복사]` → `?game=reflex&challenger=닉네임&score=1234` → 진입 시 상단 `🔥 닉네임님의 기록(N점) 깨기 도전!` 배너, 기록 화면에서 승/무/패 판정.
- **실시간 랭킹 TOP 10** (`_worker.js` + `PLAY_KV`): `GET /api/leaderboard?game=button|reflex|memory`, `POST /api/leaderboard {game,name,score}`. 빈 닉네임·12자 초과·기호만·링크·욕설·게임별 점수 범위(button 0–1200, reflex/memory 0–2000) 서버 검증, IP 레이트리밋.
- **구독 1줄 알림**: `POST /api/subscribe {email,lang}` → KV `sub:<email>` 중복 방지.
- **스폰서·광고 문의**: 모달 → `POST /api/sponsor-inquiry` → KV `sponsor:<id>` + `yjunclaude@gmail.com` mailto 폴백. 허위 스폰서·제휴 링크 없음.
- **🔐 이메일·Google 로그인 + 기록 동기화(선택)**: 헤더 `로그인` → 이메일+비밀번호(PBKDF2-SHA256 10만 회) 회원가입/로그인 또는 **Google로 계속하기**(OAuth 2.0). 로그인하면 헤더에 아바타·닉네임 배지(데스크톱은 최고 합계 `🏆`)가 뜨고, 계정 모달에서 **닉네임·게임별 최고 기록·친구 도전 승/무/패 전적**을 `PLAY_KV` `user:<email>`에 동기화·복원합니다. 로그인 상태면 랭킹 등록 시 닉네임이 자동으로 채워지고, 랭킹 등록·게임 종료 시 최고 기록이 서버에서 `Math.max` 병합됩니다. 로그아웃해도 로컬 기록은 유지, 로그아웃 시 `pv` 증가로 기존 토큰 무효화.
- **다국어 KO/EN/JA** (`assets/i18n.js` 단일 테이블 → 세 언어 키 수 항상 동일, 181키), **PWA** (`manifest.webmanifest`, `sw.js` 캐시 v7, 설치 배너), **SEO** (title/description/canonical/OG/Twitter/JSON-LD/robots/sitemap).
- 다크 네온 아케이드 톤, 모바일(390×844)·데스크톱(1280×900) 가로 오버플로 0·콘솔 에러 0.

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
- Pages 시크릿: `AUTH_SECRET`(세션 HMAC, 필수), `GOOGLE_CLIENT_SECRET`(vault `GOOGLE_CLIENT_SECRET` — `free-ai auth` 웹 클라이언트 공용)
- 변수: `GOOGLE_CLIENT_ID` = `1078489061668-aibi937hhordii6jb5ph1dgb9i00nk4o.apps.googleusercontent.com` (Google Cloud `orbital-ego-517909-f6`의 `free-ai auth` 웹 클라이언트, 승인된 리디렉션 URI에 `https://yjun-play.pages.dev/api/auth/google/callback`·JS 원본에 `https://yjun-play.pages.dev` 추가 완료 2026-12-20)
- 로그인은 선택이며, 로그인 시에만 이메일·PBKDF2 해시·동기화 프로필(닉네임·최고 점수·전적)이 KV에 저장됩니다. OAuth 앱은 free-ai와 같이 테스트 모드(등록된 3개 이메일만 허용)입니다.

## 구조
```
work/yjun-play/
├─ wrangler.toml            # Pages: PLAY_KV 바인딩 + [vars] GOOGLE_CLIENT_ID
├─ public/
│  ├─ index.html            # 허브·게임 뷰·결과·스폰서 모달·PWA 배너 + SEO 메타
│  ├─ assets/styles.css     # 다크 네온 아케이드 스타일
│  ├─ assets/i18n.js        # KO/EN/JA 단일 테이블 (181키)
│  ├─ assets/app.js         # 허브·게임 3종·도전장·랭킹·구독·스폰서·PWA·로그인/프로필 동기화
│  ├─ _worker.js            # /api/auth/*·/api/profile·/api/leaderboard·/api/subscribe·/api/sponsor-inquiry·/api/health
│  ├─ _routes.json          # /api/* 만 Worker 라우팅
│  ├─ manifest.webmanifest, sw.js, _headers, robots.txt, sitemap.xml, og-image.png
│  └─ icons/                # icon.svg·192·512·maskable·apple-touch
└─ scripts/
   ├─ make_assets.py        # 아이콘·OG 이미지 생성
   ├─ smoke.py              # 로컬 스모크 (콘솔·오버플로·다국어)
   └─ verify.py             # Playwright 라이브 검증 + API 실동작 + 스크린샷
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
```
