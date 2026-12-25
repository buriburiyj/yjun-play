/* Ring Escape 5% — standalone arcade game (Yjun Play · gameit-03 "Every Bounce Makes It 5% Faster")
 * One glowing ball bounces inside a spinning circular ring with a tiny gap.
 * Every ring hit: +5% speed, rising chime, cyan → green → yellow → orange → red.
 * Reach the stage target ×, then line up the gap and escape — or survive to bounce 44 (×8.56) and shatter the ring.
 * No login, no libraries, pure canvas + Web Audio API procedural SFX. */
(function () {
  "use strict";

  /* ================================================================ i18n */
  var STR = {
    en: {
      hub: "Yjun Play",
      kicker: "YJUN PLAY ARCADE",
      tagline: "Every bounce makes it 5% faster.",
      title_desc: "Twist the ring to keep the tiny gap away from the ball. Every bounce speeds it up 5%. Hit the stage target ×, then line up the gap and let it escape — or survive to ×8.56 and shatter the ring!",
      how1: "🔄 Twist the ring",
      how2: "💥 +5% speed per bounce",
      how3: "🚪 Reach target ×, then escape",
      play: "PLAY",
      play_sub: "Free · No sign-up",
      best_none: "BEST — No record yet",
      best_line: "BEST · Stage {stage} · {mult} · {bounces} bounces",
      stage: "STAGE", speed: "SPEED", bounces: "BOUNCES", score: "SCORE",
      goal_wait: "🎯 Reach {t} — then escape",
      goal_open: "⚡ ESCAPE NOW — line up the gap!",
      goal_shatter: "💥 Survive {n} bounces — SHATTER the ring!",
      ring_badge: "RING {a}/{b}",
      ring_break: "Ring {a}/{b} passed — keep going!",
      hint: "Twist the ring — move the gap",
      paused: "PAUSED",
      pause_sub: "Stage {stage} · {mult} · {bounces} bounces",
      resume: "Resume",
      restart: "Restart run",
      hub_btn: "← Yjun Play hub",
      clear_title: "ESCAPED!",
      clear_sub: "Stage {n} cleared at {mult} ({mph} mph)!",
      shatter_title: "RING SHATTERED!",
      shatter_sub: "44 bounces — max speed {mult} ({mph} mph)!",
      early_title: "TOO EARLY!",
      early_sub: "Reach {t} before it escapes — keep the gap away and try again.",
      stat_bounces: "Bounces", stat_speed: "×speed", stat_mph: "Speed", stat_score: "Score",
      bonus_escape: "🚪 Escape bonus +{b}",
      bonus_shatter: "💥 Shatter bonus +{b}",
      next_stage: "Next Stage →",
      retry_stage: "Retry Stage",
      restart_run: "Restart run",
      new_best: "🎉 New personal best!",
      share_btn: "📋 Copy share text",
      share_copied: "Copied! Paste it to a friend.",
      share_fail: "Copy failed — long-press the text below to copy.",
      share_escape: "I escaped at {mult} ({mph} mph) on Stage {stage} in Ring Escape 5% — beat me! {url}",
      share_shatter: "I shattered the ring at {mult} ({mph} mph) in Ring Escape 5% — beat me! {url}",
      share_early: "I got to Stage {stage} (×{mult}, {mph} mph) in Ring Escape 5% — beat me! {url}",
      foot: "Ring Escape 5% · Yjun Play · gameit-03 “Every Bounce Makes It 5% Faster”",
      yt: "▶ Yjun Lab",
      vip_chip_title: "VIP mode · ads & promos hidden",
      vip_msg_invalid: "We couldn't find that VIP link. You can keep playing in normal mode.",
      vip_msg_used: "This VIP link was already claimed on another device. You can keep playing in normal mode.",
      vip_msg_expired: "This VIP link has expired. You can keep playing in normal mode.",
      vip_msg_revoked: "This VIP link was revoked. You can keep playing in normal mode."
    },
    ko: {
      hub: "Yjun Play",
      kicker: "YJUN PLAY ARCADE",
      tagline: "튕길 때마다 5%씩 빨라진다.",
      title_desc: "링을 돌려 작은 틈이 공에 닿지 않게 막아라. 튕길 때마다 5%씩 빨라진다. 스테이지 목표 배율을 채우면 틈을 공 쪽으로 맞춰 탈출시키거나, ×8.56까지 버텨서 링을 부숴라!",
      how1: "🔄 링을 돌려 틈 옮기기",
      how2: "💥 튕길 때마다 +5% 가속",
      how3: "🚪 목표 배율 채우고 탈출",
      play: "PLAY",
      play_sub: "무료 · 가입 없음",
      best_none: "최고 기록 — 아직 없음",
      best_line: "최고 기록 · 스테이지 {stage} · {mult} · {bounces}바운스",
      stage: "스테이지", speed: "속도", bounces: "바운스", score: "점수",
      goal_wait: "🎯 {t} 달성 후 탈출",
      goal_open: "⚡ 지금 탈출! 틈을 공 쪽으로!",
      goal_shatter: "💥 {n}바운스 버티면 링 분쇄!",
      ring_badge: "링 {a}/{b}",
      ring_break: "링 {a}/{b} 통과 — 계속 가자!",
      hint: "링을 돌려서 틈 옮기기",
      paused: "일시정지",
      pause_sub: "스테이지 {stage} · {mult} · {bounces}바운스",
      resume: "계속하기",
      restart: "처음부터",
      hub_btn: "← Yjun Play 허브",
      clear_title: "탈출 성공!",
      clear_sub: "스테이지 {n} 클리어 — {mult} ({mph} mph)!",
      shatter_title: "링 분쇄!",
      shatter_sub: "44바운스 — 최고 속도 {mult} ({mph} mph)!",
      early_title: "너무 빨리 탈출!",
      early_sub: "{t}까지 올려야 통과 — 틈을 공에서 떨어뜨리고 다시 도전!",
      stat_bounces: "바운스", stat_speed: "배율", stat_mph: "속도", stat_score: "점수",
      bonus_escape: "🚪 탈출 보너스 +{b}",
      bonus_shatter: "💥 분쇄 보너스 +{b}",
      next_stage: "다음 스테이지 →",
      retry_stage: "다시 도전",
      restart_run: "처음부터",
      new_best: "🎉 개인 최고 기록 갱신!",
      share_btn: "📋 공유 문구 복사",
      share_copied: "복사 완료! 친구한테 붙여넣어 보내.",
      share_fail: "복사 실패 — 아래 문구를 길게 눌러 복사해.",
      share_escape: "링 탈출 5%에서 스테이지 {stage}를 {mult}({mph} mph)로 탈출! 이겨봐 → {url}",
      share_shatter: "링 탈출 5%에서 {mult}({mph} mph)로 링을 부쉈다! 이겨봐 → {url}",
      share_early: "링 탈출 5%에서 스테이지 {stage} 도전 중 ({mult}, {mph} mph) — 이겨봐! {url}",
      foot: "링 탈출 5% · Yjun Play · gameit-03 “Every Bounce Makes It 5% Faster”",
      yt: "▶ Yjun Lab",
      vip_chip_title: "VIP 모드 · 광고·홍보 숨김",
      vip_msg_invalid: "VIP 링크를 찾을 수 없어요. 일반 모드로 계속 플레이할 수 있어요.",
      vip_msg_used: "이 VIP 링크는 이미 다른 기기에서 사용됐어요. 일반 모드로 계속 플레이할 수 있어요.",
      vip_msg_expired: "VIP 링크가 만료됐어요. 일반 모드로 계속 플레이할 수 있어요.",
      vip_msg_revoked: "이 VIP 링크는 회수됐어요. 일반 모드로 계속 플레이할 수 있어요."
    }
  };

  /* ================================================================ constants */
  var GROW = 1.05;                 // +5% speed per bounce
  var MAX_BOUNCES = 44;            // 44th bounce shatters the ring (×8.557)
  var V0 = 1250;                   // world px/s at ×1.00 (24 px ball = 24 cm basketball → 0.5 cm/px)
  var WORLD_R = 400;               // outer ring wall radius (world units)
  var PX_TO_MPH = 0.5 / 100 * 2.236936;
  var TAU = Math.PI * 2;
  var TWIST_GAIN = 1.4;            // twist-drag gain (finger angle → ring angle)
  var SPIN_RATE = 4.4;             // rad/s while holding left/right side or ←/→
  var NUDGE = 0.36;                // rad per quick tap on left/right side
  var TIERS = [
    { c: "#38e1ff", rgb: [56, 225, 255] },   // cyan
    { c: "#4dff8b", rgb: [77, 255, 139] },   // green
    { c: "#ffe14d", rgb: [255, 225, 77] },   // yellow
    { c: "#ff9436", rgb: [255, 148, 54] },   // orange
    { c: "#ff4d5e", rgb: [255, 77, 94] }     // red
  ];
  var TIER_MIN = [0, 6, 13, 22, 32];
  var BEST_KEY = "ring_best_v1", LANG_KEY = "ring_lang", MUTE_KEY = "ring_mute_v1";

  /* ================================================================ state */
  var S = {
    mode: "title",            // title (attract demo) | playing | clear | early | result | paused
    stage: 1, ringIdx: 0,
    bounces: 0, mult: 1, tier: 0,
    target: 6, stageBonus: 0,
    runScore: 0, stageScore: 0,
    resultKind: "", clearKind: "", clearT: 0, slowT: 0, timeScale: 1,
    flash: 0, shake: 0, ballPulse: 0,
    demoDead: false, demoWait: 0,
    time: 0,
    lang: "en", muted: false, newBest: false, hintSeen: false,
    best: { stage: 0, bounces: 0, mult: 0, score: 0 }
  };

  /* ================================================================ dom */
  function $(id) { return document.getElementById(id); }
  var canvas = $("game");
  var ctx = canvas.getContext("2d", { alpha: false });
  var stageWrap = $("stageWrap");
  var elTitle = $("titleScreen"), elPause = $("pauseScreen"), elResult = $("resultScreen");
  var elGoal = $("goalPill"), elHint = $("hintPill"), elToast = $("toast");
  var btnPause = $("pauseBtn"), btnMute = $("muteBtn");
  var elHudStage = $("hudStage"), elHudMult = $("hudMult"), elHudMph = $("hudMph");
  var elHudBounce = $("hudBounce"), elHudScore = $("hudScore"), elHudMeter = $("hudMeter");
  var elHudTargetMark = $("hudTargetMark");
  var elHudSpeedCell = document.querySelector(".hud-speed"), elHudBounceCell = document.querySelector(".hud-bounce");
  var elResEmoji = $("resEmoji"), elResTitle = $("resTitle"), elResSub = $("resSub"), elResBonus = $("resBonus"), elResBest = $("resBest");
  var elStatBounces = $("statBounces"), elStatSpeed = $("statSpeed"), elStatMph = $("statMph"), elStatScore = $("statScore");
  var elShareText = $("shareText"), elShareMsg = $("shareMsg");

  var W = 390, H = 640, DPR = 1, CX = 195, CY = 320, SC = 0.44;
  var bgGrad = null, stars = [];

  /* world */
  var rings = [];
  var B = { x: 0, y: 0, vx: 0, vy: 0, r: 24, tr: [] };
  var parts = [], shocks = [], floats = [], shards = [];

  /* ================================================================ helpers */
  function t(key, p) {
    var s = (STR[S.lang] && STR[S.lang][key]) || STR.en[key] || key;
    if (p) Object.keys(p).forEach(function (k) { s = s.split("{" + k + "}").join(String(p[k])); });
    return s;
  }
  function fmt(n) {
    var v = Math.round(Number(n) || 0);
    try { return v.toLocaleString(S.lang === "ko" ? "ko-KR" : "en-US"); } catch (_) { return String(v); }
  }
  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function rand(a, b) { return a + Math.random() * (b - a); }
  function normAng(a) { a = a % TAU; return a < 0 ? a + TAU : a; }
  function angDelta(a, b) { var d = (a - b) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; }
  function angDist(a, b) { return Math.abs(angDelta(a, b)); }
  function rgba(tier, a) { var c = TIERS[tier].rgb; return "rgba(" + c[0] + "," + c[1] + "," + c[2] + "," + a + ")"; }
  function tierOf(b) { return b >= TIER_MIN[4] ? 4 : b >= TIER_MIN[3] ? 3 : b >= TIER_MIN[2] ? 2 : b >= TIER_MIN[1] ? 1 : 0; }
  function multOf(b) { return Math.pow(GROW, b); }

  /* stage configuration */
  function stageRingRadii(n) { return n <= 3 ? [400] : (n <= 7 ? [300, 400] : [252, 326, 400]); }
  function gapDeg(n) { return Math.max(12, 32 - 2.2 * (n - 1)); }
  function stageSpeed(n) { return Math.min(2.2, 1 + 0.08 * (n - 1)); }
  function driftRate(n) { return Math.min(1.0, 0.16 + 0.035 * (n - 1)); }
  function targetBounces(n) { return Math.min(MAX_BOUNCES, 6 + 3 * (n - 1)); }
  function mphOf(mult, n) { return Math.round(V0 * stageSpeed(n) * mult * PX_TO_MPH); }

  function showToast(msg) {
    if (!elToast) return;
    elToast.textContent = msg;
    elToast.hidden = false;
    elToast.style.animation = "none";
    void elToast.offsetWidth;
    elToast.style.animation = "";
    clearTimeout(showToast._tm);
    showToast._tm = setTimeout(function () { elToast.hidden = true; }, 1700);
  }

  /* ================================================================ audio (Web Audio procedural) */
  var AudioCtx = window.AudioContext || window.webkitAudioContext;
  var actx = null, master = null, noiseBuf = null;
  var lastSfx = {};

  function ensureAudio() {
    if (!AudioCtx) return;
    if (!actx) {
      try {
        actx = new AudioCtx();
        master = actx.createGain();
        master.gain.value = S.muted ? 0 : 0.55;
        master.connect(actx.destination);
        var len = Math.floor(actx.sampleRate * 0.5);
        noiseBuf = actx.createBuffer(1, len, actx.sampleRate);
        var d = noiseBuf.getChannelData(0);
        for (var i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      } catch (_) { actx = null; master = null; }
    }
    if (actx && actx.state === "suspended") { try { actx.resume(); } catch (_) {} }
  }
  function sfxOk(key, ms) {
    if (S.muted || !actx || !master) return false;
    var now = performance.now();
    if (lastSfx[key] && now - lastSfx[key] < ms) return false;
    lastSfx[key] = now;
    return true;
  }
  function tone(freq, dur, type, vol, slideTo, delay) {
    if (!actx || !master) return;
    var t0 = actx.currentTime + (delay || 0);
    var o = actx.createOscillator(), g = actx.createGain();
    o.type = type || "sine";
    o.frequency.setValueAtTime(Math.max(20, freq), t0);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t0 + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(master);
    o.start(t0); o.stop(t0 + dur + 0.03);
  }
  function noise(dur, f0, f1, vol, q, delay) {
    if (!actx || !master || !noiseBuf) return;
    var t0 = actx.currentTime + (delay || 0);
    var src = actx.createBufferSource(); src.buffer = noiseBuf;
    var f = actx.createBiquadFilter(); f.type = "bandpass"; f.Q.value = q || 1.2;
    f.frequency.setValueAtTime(Math.max(40, f0), t0);
    f.frequency.exponentialRampToValueAtTime(Math.max(40, f1), t0 + dur);
    var g = actx.createGain();
    g.gain.setValueAtTime(Math.max(0.0002, vol), t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(f); f.connect(g); g.connect(master);
    src.start(t0); src.stop(t0 + dur + 0.03);
  }
  /* rising ping — same pitch series as the gameit-03 short: 261.63 Hz × 1.05^(n−1) */
  function pingFreq(n) { return 261.63 * Math.pow(GROW, Math.max(0, n - 1)); }
  function audioBounce(n) {
    if (!sfxOk("b", 24)) return;
    var f = pingFreq(n);
    if (f > 3600) f = f / 2;
    tone(f, 0.13, "sine", 0.17);
    tone(f * 2, 0.055, "triangle", 0.05);
    tone(f * 0.5, 0.09, "sine", 0.05);
    noise(0.02, 3200, 1400, 0.016, 2.2);
  }
  function audioTier(tier) {
    if (!actx) return;
    var k = 1 + tier * 0.12;
    [523.25, 659.25, 783.99, 1046.5].forEach(function (f, i) { tone(f * k, 0.14, "triangle", 0.09, null, i * 0.045); });
  }
  function audioRingBreak() {
    if (!actx) return;
    [659.25, 880, 1318.5].forEach(function (f, i) { tone(f, 0.14, "triangle", 0.11, null, i * 0.05); });
    noise(0.2, 800, 3000, 0.05, 1.4);
  }
  function audioEscape() {
    if (!actx) return;
    tone(220, 0.26, "sine", 0.12, 880);
    [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach(function (f, i) { tone(f, 0.22, "triangle", 0.12, null, 0.04 + i * 0.055); tone(f * 2, 0.10, "sine", 0.035, null, 0.04 + i * 0.055); });
    noise(0.32, 500, 4200, 0.055, 1.1);
  }
  function audioShatter() {
    if (!actx) return;
    noise(0.5, 1400, 90, 0.3, 0.8);
    tone(70, 0.46, "sine", 0.26, 36);
    tone(300, 0.25, "sawtooth", 0.06, 70, 0.02);
    [1046.5, 1318.5, 1568, 2093].forEach(function (f, i) { tone(f, 0.3, "triangle", 0.1, null, 0.06 + i * 0.05); });
  }
  function audioEarly() {
    if (!actx) return;
    [440, 370, 311, 262].forEach(function (f, i) { tone(f, 0.16, "triangle", 0.13, null, i * 0.1); });
  }
  function audioClick() { if (sfxOk("click", 40)) tone(620, 0.035, "square", 0.045); }
  function audioTick() { if (sfxOk("tick", 70)) tone(480, 0.035, "square", 0.04); }
  function audioStart() { if (!actx) return; [392, 523.25, 659.25].forEach(function (f, i) { tone(f, 0.12, "triangle", 0.1, null, i * 0.055); }); }

  /* ================================================================ stage building */
  /* launch with a nonzero impact parameter (b ≈ 0.30–0.42 R) so the ball traces a rosette like the short */
  function launchBall(sp) {
    var phi = rand(0, TAU);
    var Reff = rings[0].r - B.r;
    var b0 = rand(0.30, 0.42) * Reff * (Math.random() < 0.5 ? 1 : -1);
    B.x = -Math.sin(phi) * b0; B.y = Math.cos(phi) * b0;
    B.vx = Math.cos(phi) * sp; B.vy = Math.sin(phi) * sp;
    B.tr.length = 0;
  }

  function buildStage(n) {
    S.stage = n;
    S.ringIdx = 0;
    S.bounces = 0; S.mult = 1; S.tier = 0;
    S.stageScore = 0; S.stageBonus = 0;
    S.target = targetBounces(n);
    S.demoDead = false; S.demoWait = 0;
    B.r = n >= 8 ? 20 : 24;
    var radii = stageRingRadii(n);
    var gap = gapDeg(n) * Math.PI / 180;
    var base = driftRate(n) * (n % 2 === 1 ? 1 : -1);
    rings = [];
    for (var i = 0; i < radii.length; i++) {
      var r = radii[i];
      rings.push({
        r: r,
        angle: 0,
        gapRad: gap,
        escHalf: Math.max(0.018, gap / 2 - B.r / r),
        drift: i === 0 ? base : base * (i % 2 === 1 ? -0.75 : 0.6),
        passed: false
      });
    }
    launchBall(V0 * stageSpeed(n));
    var ni = nextImpactInfo();
    rings[0].angle = normAng((ni ? ni.angle : Math.atan2(B.vy, B.vx)) + Math.PI);
    for (var k = 1; k < rings.length; k++) rings[k].angle = rand(0, TAU);
    shards.length = 0;
    S.timeScale = 1; S.slowT = 0; S.clearT = 0;
    S.resultKind = ""; S.clearKind = "";
    S.flash = 0; S.shake = 0; S.ballPulse = 0;
    hudCache = {}; goalCache = "";
  }

  function setupDemo() {
    S.demoDead = false; S.demoWait = 0;
    S.stage = 1; S.ringIdx = 0;
    S.bounces = 0; S.mult = 1; S.tier = 0; S.target = targetBounces(1);
    S.runScore = 0; S.stageScore = 0; S.stageBonus = 0;
    B.r = 24;
    rings = [{ r: 400, angle: 0, gapRad: 0, escHalf: 0, drift: 0.3, passed: false }];
    launchBall(V0 * 0.92);
    hudCache = {}; goalCache = "";
  }

  function setOverlay(which) {
    elTitle.hidden = which !== "title";
    elPause.hidden = which !== "pause";
    elResult.hidden = which !== "result";
  }

  function startRun() {
    ensureAudio(); audioStart();
    S.runScore = 0;
    buildStage(1);
    S.mode = "playing";
    setOverlay(null);
    btnPause.disabled = false; btnPause.setAttribute("aria-pressed", "false");
    elHint.hidden = !!S.hintSeen;
    elToast.hidden = true;
    ptr.mode = null; ptr.id = null;
    keys.left = false; keys.right = false;
  }
  function nextStage() {
    ensureAudio(); audioStart();
    buildStage(S.stage + 1);
    S.mode = "playing";
    setOverlay(null);
    btnPause.disabled = false; btnPause.setAttribute("aria-pressed", "false");
    elHint.hidden = true;
  }
  function retryStage() {
    ensureAudio(); audioStart();
    buildStage(S.stage);
    S.mode = "playing";
    setOverlay(null);
    btnPause.disabled = false; btnPause.setAttribute("aria-pressed", "false");
    elHint.hidden = true;
  }
  function pauseGame() {
    if (S.mode !== "playing") return;
    S.mode = "paused";
    setOverlay("pause");
    btnPause.setAttribute("aria-pressed", "true");
    elPause.querySelector("#pauseSub").textContent = t("pause_sub", { stage: String(S.stage), mult: "×" + S.mult.toFixed(2), bounces: String(S.bounces) });
    ptr.mode = null; ptr.id = null; keys.left = false; keys.right = false;
  }
  function resumeGame() {
    if (S.mode !== "paused") return;
    S.mode = "playing";
    setOverlay(null);
    btnPause.setAttribute("aria-pressed", "false");
  }
  function togglePause() { if (S.mode === "playing") pauseGame(); else if (S.mode === "paused") resumeGame(); }

  /* ================================================================ physics (exact time-of-impact, circular billiard) */
  function circleRoots(px, py, vx, vy, R) {
    var a = vx * vx + vy * vy;
    if (a === 0) return null;
    var bq = 2 * (px * vx + py * vy);
    var c = px * px + py * py - R * R;
    var disc = bq * bq - 4 * a * c;
    if (disc < 0) return null;
    var s = Math.sqrt(disc);
    return [(-bq - s) / (2 * a), (-bq + s) / (2 * a)];
  }

  function nextImpact() {
    var outerR = rings[S.ringIdx].r - B.r;
    var innerR = S.ringIdx > 0 ? rings[S.ringIdx - 1].r + B.r : 0;
    var bestT = Infinity, kind = null;
    var r1 = circleRoots(B.x, B.y, B.vx, B.vy, outerR);
    if (r1) { var t1 = r1[1]; if (t1 > 1e-7 && t1 < bestT) { bestT = t1; kind = "outer"; } }
    if (innerR > 0) {
      var r2 = circleRoots(B.x, B.y, B.vx, B.vy, innerR);
      if (r2) { var t2 = r2[0]; if (t2 > 1e-7 && t2 < bestT) { bestT = t2; kind = "inner"; } }
    }
    return { t: bestT, kind: kind };
  }

  function nextImpactInfo() {
    if (!rings.length) return null;
    var hit = nextImpact();
    if (!hit.kind) return null;
    var x = B.x + B.vx * hit.t, y = B.y + B.vy * hit.t;
    var ang = Math.atan2(y, x);
    return { kind: hit.kind, t: hit.t, angle: ang, x: x, y: y };
  }

  function physicsFrame(dt) {
    var remain = dt, guard = 0;
    while (remain > 1e-7 && guard++ < 12) {
      var hit = nextImpact();
      if (!hit.kind || hit.t > remain) {
        B.x += B.vx * remain; B.y += B.vy * remain;
        break;
      }
      B.x += B.vx * hit.t; B.y += B.vy * hit.t;
      remain -= hit.t;
      resolveImpact(hit.kind);
      if (S.mode !== "playing" && S.mode !== "title") break;
      if (S.demoDead) break;
    }
  }

  function resolveImpact(kind) {
    var R = Math.hypot(B.x, B.y) || 1e-6;
    var ang = Math.atan2(B.y, B.x);
    var ring = rings[S.ringIdx];
    var demo = S.mode === "title";
    /* escape through the gap (only the wall the ball is hitting from inside) */
    if (kind === "outer" && !demo && !ring.passed && angDist(ang, ring.angle) <= ring.escHalf) {
      escapeOut(ang, ring);
      return;
    }
    /* 44th ring hit → shatter (in play) */
    if (!demo && S.bounces + 1 >= MAX_BOUNCES) {
      shatterAll(ang, ring);
      return;
    }
    /* elastic reflection about the circle normal, then ×1.05 */
    var nx = B.x / R, ny = B.y / R;
    var dot = B.vx * nx + B.vy * ny;
    B.vx -= 2 * dot * nx; B.vy -= 2 * dot * ny;
    B.vx *= GROW; B.vy *= GROW;
    if (kind === "outer") { var f = (R - 0.06) / R; B.x *= f; B.y *= f; }
    else { var f2 = (R + 0.06) / R; B.x *= f2; B.y *= f2; }
    var wallR = kind === "outer" ? ring.r : rings[S.ringIdx - 1].r;
    onBounce(ang, wallR, demo);
    if (demo && S.bounces >= MAX_BOUNCES) demoShatter(ang);
  }

  function onBounce(ang, wallR, demo) {
    S.bounces++;
    S.mult = multOf(S.bounces);
    var tier = tierOf(S.bounces);
    var ux = Math.cos(ang), uy = Math.sin(ang);
    var wx = ux * wallR, wy = uy * wallR;
    if (!demo) {
      var pts = Math.max(1, Math.round(10 * S.mult));
      S.stageScore += pts;
      floatText(wx, wy, "+" + pts, tier);
      audioBounce(S.bounces);
      S.ballPulse = 1;
      if (tier !== S.tier) {
        S.tier = tier;
        audioTier(tier);
        S.flash = Math.max(S.flash, 0.16);
        S.shake = Math.max(S.shake, 5);
        shock(wx, wy, wallR * 0.25, wallR * 0.95, 0.45, tier);
      }
    }
    S.tier = tier;
    burst(wx, wy, tier, demo ? 6 : 11, 210, 3.2);
    shock(wx, wy, 0, 78, 0.28, tier);
    S.shake = Math.max(S.shake, Math.min(11, 2.2 + S.bounces * 0.18));
  }

  function escapeOut(ang, ring) {
    var ux = Math.cos(ang), uy = Math.sin(ang);
    if (S.ringIdx < rings.length - 1) {
      /* pass through an inner ring → enter the annulus */
      ring.passed = true;
      S.ringIdx++;
      burst(ux * ring.r, uy * ring.r, S.tier, 22, 280, 4);
      shock(ux * ring.r, uy * ring.r, 0, 120, 0.4, S.tier);
      S.shake = Math.max(S.shake, 6); S.flash = Math.max(S.flash, 0.2);
      audioRingBreak();
      showToast(t("ring_break", { a: String(S.ringIdx), b: String(rings.length) }));
      goalCache = "";
      return;
    }
    var wx = ux * ring.r, wy = uy * ring.r;
    if (S.bounces >= S.target) {
      /* ESCAPED — stage clear */
      S.resultKind = "escape"; S.clearKind = "escape";
      S.stageBonus = Math.round(100 * S.mult * S.stage);
      S.runScore += S.stageScore + S.stageBonus;
      S.mode = "clear"; S.clearT = 0; S.slowT = 0.24; S.timeScale = 0.5;
      S.flash = Math.max(S.flash, 0.5); S.shake = Math.max(S.shake, 9);
      burst(wx, wy, S.tier, 34, 440, 5);
      shock(wx, wy, 0, 260, 0.6, S.tier);
      updateBest(true);
      audioEscape();
    } else {
      /* escaped before the target → too early */
      S.resultKind = "early"; S.clearKind = "early";
      S.mode = "early"; S.clearT = 0; S.slowT = 0.34; S.timeScale = 0.45;
      S.shake = Math.max(S.shake, 6);
      burst(wx, wy, 3, 16, 230, 4);
      updateBest(false);
      audioEarly();
    }
  }

  function shatterAll(ang, ring) {
    S.bounces = MAX_BOUNCES;
    S.mult = multOf(MAX_BOUNCES);
    S.tier = 4;
    S.stageScore += Math.round(10 * S.mult);
    B.vx *= GROW; B.vy *= GROW;
    for (var i = 0; i < rings.length; i++) spawnShards(rings[i], 24);
    S.resultKind = "shatter"; S.clearKind = "shatter";
    S.stageBonus = Math.round(300 * S.mult * S.stage);
    S.runScore += S.stageScore + S.stageBonus;
    S.mode = "clear"; S.clearT = 0; S.slowT = 0.6; S.timeScale = 0.26;
    S.flash = 1; S.shake = 18;
    var ux = Math.cos(ang), uy = Math.sin(ang);
    burst(ux * ring.r, uy * ring.r, 4, 46, 640, 6);
    shock(ux * ring.r, uy * ring.r, 0, 440, 0.85, 4);
    updateBest(true);
    audioShatter();
  }

  function demoShatter(ang) {
    spawnShards(rings[0], 24);
    var ux = Math.cos(ang), uy = Math.sin(ang);
    burst(ux * rings[0].r, uy * rings[0].r, 4, 30, 540, 5);
    shock(ux * rings[0].r, uy * rings[0].r, 0, 380, 0.7, 4);
    S.bounces = MAX_BOUNCES; S.mult = multOf(MAX_BOUNCES); S.tier = 4;
    B.vx *= GROW; B.vy *= GROW;
    S.flash = 0.8; S.shake = 14;
    S.demoDead = true; S.demoWait = 1.15;
  }

  function moveBallFree(dt) {
    B.x += B.vx * dt; B.y += B.vy * dt;
  }

  /* ================================================================ best / records */
  function saveBest() { try { localStorage.setItem(BEST_KEY, JSON.stringify(S.best)); } catch (_) {} }
  function loadSaved() {
    try {
      var b = JSON.parse(localStorage.getItem(BEST_KEY) || "null");
      if (b && typeof b === "object") {
        S.best = {
          stage: Math.max(0, parseInt(b.stage, 10) || 0),
          bounces: Math.max(0, parseInt(b.bounces, 10) || 0),
          mult: Math.max(0, Number(b.mult) || 0),
          score: Math.max(0, parseInt(b.score, 10) || 0)
        };
      }
    } catch (_) {}
    try { S.muted = localStorage.getItem(MUTE_KEY) === "1"; } catch (_) {}
  }
  function bestText() {
    if (!S.best.stage && !S.best.bounces) return t("best_none");
    return t("best_line", { stage: String(S.best.stage), mult: "×" + S.best.mult.toFixed(2), bounces: fmt(S.best.bounces) });
  }
  function refreshTitleBest() { var el = $("titleBest"); if (el) el.textContent = bestText(); }
  function updateBest(onClear) {
    var nb = false;
    if (S.bounces > S.best.bounces) { S.best.bounces = S.bounces; nb = true; }
    if (S.mult > S.best.mult) { S.best.mult = S.mult; nb = true; }
    if (onClear) {
      if (S.stage > S.best.stage) { S.best.stage = S.stage; nb = true; }
      if (S.runScore > S.best.score) { S.best.score = S.runScore; nb = true; }
      S.newBest = nb;
    } else {
      S.newBest = false;
    }
    saveBest();
  }

  /* ================================================================ effects */
  function burst(x, y, tier, count, power, size) {
    for (var i = 0; i < count; i++) {
      var a = rand(0, TAU), sp = rand(0.25, 1) * power;
      parts.push({ x: x, y: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0, max: rand(0.25, 0.62), size: size * rand(0.6, 1.5), tier: tier });
    }
    if (parts.length > 260) parts.splice(0, parts.length - 260);
  }
  function shock(x, y, r0, r1, dur, tier) { shocks.push({ x: x, y: y, r0: r0, r1: r1, t: 0, dur: dur, tier: tier }); }
  function floatText(x, y, text, tier) { floats.push({ x: x, y: y, text: text, tier: tier, t: 0, dur: 0.7 }); }
  function spawnShards(ring, n) {
    for (var k = 0; k < n; k++) {
      var a = (k / n) * TAU + rand(-0.03, 0.03);
      var arc = ring.r * (TAU / n) * 0.78;
      var rad = rand(260, 920), tan = rand(-420, 420);
      shards.push({
        x: Math.cos(a) * ring.r, y: Math.sin(a) * ring.r,
        vx: Math.cos(a) * rad - Math.sin(a) * tan,
        vy: Math.sin(a) * rad + Math.cos(a) * tan,
        rot: a + Math.PI / 2, rotV: rand(-6, 6),
        len: arc, thick: 16, life: 0, max: rand(1.1, 1.75), tier: S.tier
      });
    }
  }
  function updateFx(dt) {
    var i;
    for (i = parts.length - 1; i >= 0; i--) {
      var p = parts[i];
      p.life += dt;
      if (p.life >= p.max) { parts.splice(i, 1); continue; }
      p.x += p.vx * dt; p.y += p.vy * dt;
      p.vx *= (1 - 2.2 * dt); p.vy *= (1 - 2.2 * dt);
    }
    for (i = shocks.length - 1; i >= 0; i--) {
      var s = shocks[i]; s.t += dt;
      if (s.t >= s.dur) shocks.splice(i, 1);
    }
    for (i = floats.length - 1; i >= 0; i--) {
      var f = floats[i]; f.t += dt; f.y -= 60 * dt;
      if (f.t >= f.dur) floats.splice(i, 1);
    }
    for (i = shards.length - 1; i >= 0; i--) {
      var sh = shards[i]; sh.life += dt;
      if (sh.life >= sh.max) { shards.splice(i, 1); continue; }
      sh.x += sh.vx * dt; sh.y += sh.vy * dt;
      sh.vx *= (1 - 0.9 * dt); sh.vy *= (1 - 0.9 * dt);
      sh.rot += sh.rotV * dt;
    }
  }

  /* ================================================================ ring rotation / input */
  function rotateActive(d) {
    if (!rings.length) return;
    var r = rings[S.ringIdx];
    if (r && !r.passed) r.angle = normAng(r.angle + d);
  }
  function rotateRings(dt) {
    for (var i = S.ringIdx; i < rings.length; i++) {
      var rg = rings[i];
      if (rg.passed) continue;
      rg.angle = normAng(rg.angle + rg.drift * dt);
    }
  }

  var ptr = { id: null, mode: null, x0: 0, y0: 0, t0: 0, lastAng: 0, lx: 0, ly: 0, moved: 0, side: 1 };
  var keys = { left: false, right: false };

  function canvasPos(e) {
    var r = canvas.getBoundingClientRect();
    return { x: (e.clientX - r.left) * (W / r.width), y: (e.clientY - r.top) * (H / r.height) };
  }
  function hideHint() { if (!elHint.hidden) { elHint.hidden = true; S.hintSeen = true; } }

  canvas.addEventListener("pointerdown", function (e) {
    e.preventDefault();
    ensureAudio();
    if (S.mode !== "playing") return;
    var p = canvasPos(e);
    ptr.id = e.pointerId; ptr.mode = "pending";
    ptr.x0 = p.x; ptr.y0 = p.y; ptr.lx = p.x; ptr.ly = p.y;
    ptr.t0 = performance.now(); ptr.moved = 0;
    var dx = p.x - CX, dy = p.y - CY;
    ptr.side = dx < 0 ? -1 : 1;
    ptr.lastAng = Math.atan2(dy, dx);
    try { canvas.setPointerCapture(e.pointerId); } catch (_) {}
    hideHint();
  }, { passive: false });

  canvas.addEventListener("pointermove", function (e) {
    if (ptr.mode === null || ptr.id !== e.pointerId || S.mode !== "playing") return;
    e.preventDefault();
    var p = canvasPos(e);
    ptr.moved += Math.hypot(p.x - ptr.lx, p.y - ptr.ly);
    var dx = p.x - CX, dy = p.y - CY;
    var rad = Math.hypot(dx, dy);
    var now = performance.now();
    if (ptr.mode === "pending") {
      if (ptr.moved > 16) ptr.mode = "twist";
      else if (now - ptr.t0 > 130) ptr.mode = "hold";
    } else if (ptr.mode === "hold" && ptr.moved > 34) {
      ptr.mode = "twist";
      ptr.lastAng = Math.atan2(dy, dx);
    }
    if (ptr.mode === "twist" && rad > 18) {
      var ang = Math.atan2(dy, dx);
      rotateActive(angDelta(ang, ptr.lastAng) * TWIST_GAIN);
      ptr.lastAng = ang;
    } else if (rad > 18) {
      ptr.lastAng = Math.atan2(dy, dx);
    }
    ptr.lx = p.x; ptr.ly = p.y;
  }, { passive: false });

  function endPointer(e) {
    if (ptr.mode === null) return;
    if (e && ptr.id !== e.pointerId) return;
    var wasTap = false, side = ptr.side;
    if (ptr.mode === "pending") {
      var dur = performance.now() - ptr.t0;
      if (dur < 320 && ptr.moved <= 16) wasTap = true;
    }
    ptr.mode = null; ptr.id = null;
    if (wasTap && S.mode === "playing") {
      rotateActive(side * NUDGE);
      audioTick();
      hideHint();
    }
  }
  canvas.addEventListener("pointerup", function (e) { e.preventDefault(); endPointer(e); }, { passive: false });
  canvas.addEventListener("pointercancel", function () { ptr.mode = null; ptr.id = null; });
  canvas.addEventListener("contextmenu", function (e) { e.preventDefault(); });

  window.addEventListener("keydown", function (e) {
    if (e.key === "ArrowLeft") { keys.left = true; if (S.mode === "playing") e.preventDefault(); }
    else if (e.key === "ArrowRight") { keys.right = true; if (S.mode === "playing") e.preventDefault(); }
    else if (e.key === "Escape" || e.key === "p" || e.key === "P") { togglePause(); }
  });
  window.addEventListener("keyup", function (e) {
    if (e.key === "ArrowLeft") keys.left = false;
    else if (e.key === "ArrowRight") keys.right = false;
  });

  /* ================================================================ result / share / mute / lang / VIP */
  function refreshResultTexts() {
    var kind = S.resultKind || "escape";
    var multTxt = "×" + S.mult.toFixed(2);
    var mphTxt = mphOf(S.mult, S.stage) + " mph";
    var targetTxt = "×" + Math.pow(GROW, S.target).toFixed(2);
    if (kind === "early") elResSub.textContent = t("early_sub", { t: targetTxt });
    else if (kind === "shatter") elResSub.textContent = t("shatter_sub", { mult: multTxt, mph: mphTxt });
    else elResSub.textContent = t("clear_sub", { n: String(S.stage), mult: multTxt, mph: mphTxt });
    elStatBounces.textContent = S.bounces + " / " + MAX_BOUNCES;
    elStatSpeed.textContent = multTxt;
    elStatMph.textContent = mphTxt;
    elStatScore.textContent = fmt(S.runScore);
    if (kind !== "early") {
      elResBonus.hidden = false;
      elResBonus.textContent = t(kind === "shatter" ? "bonus_shatter" : "bonus_escape", { b: fmt(S.stageBonus) });
    } else {
      elResBonus.hidden = true; elResBonus.textContent = "";
    }
    elResBest.textContent = (S.newBest ? t("new_best") + " · " : "") + bestText();
    elShareText.value = buildShareText();
    $("nextBtn").hidden = kind === "early";
    $("retryBtn").hidden = kind !== "early";
  }

  function showResult(kind) {
    S.resultKind = kind;
    S.mode = "result";
    setOverlay("result");
    btnPause.disabled = true; btnPause.setAttribute("aria-pressed", "false");
    elHint.hidden = true; elToast.hidden = true;
    var isEarly = kind === "early", isShatter = kind === "shatter";
    elResEmoji.textContent = isEarly ? "😵" : (isShatter ? "💥" : "🚪");
    elResTitle.textContent = isEarly ? t("early_title") : (isShatter ? t("shatter_title") : t("clear_title"));
    elResTitle.classList.toggle("over", isEarly);
    elShareMsg.textContent = ""; elShareMsg.classList.remove("err");
    refreshResultTexts();
  }

  function buildShareText() {
    var kind = S.resultKind || "escape";
    var url = "https://yjun-play.pages.dev/ring/";
    try { if (location.protocol.indexOf("http") === 0) url = location.origin + "/ring/"; } catch (_) {}
    var mult = "×" + S.mult.toFixed(2);
    var mph = String(mphOf(S.mult, S.stage));
    if (kind === "shatter") return t("share_shatter", { mult: mult, mph: mph, url: url });
    if (kind === "early") return t("share_early", { stage: String(S.stage), mult: mult, mph: mph, url: url });
    return t("share_escape", { stage: String(S.stage), mult: mult, mph: mph, url: url });
  }

  function setShareMsg(ok) {
    elShareMsg.textContent = ok ? t("share_copied") : t("share_fail");
    elShareMsg.classList.toggle("err", !ok);
  }
  function fallbackCopy(txt) {
    try {
      elShareText.focus();
      elShareText.select();
      elShareText.setSelectionRange(0, txt.length);
      var ok = document.execCommand("copy");
      setShareMsg(!!ok);
    } catch (_) { setShareMsg(false); }
  }
  function copyShare() {
    ensureAudio(); audioClick();
    var txt = elShareText.value;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(txt).then(function () { setShareMsg(true); }, function () { fallbackCopy(txt); });
        return;
      }
    } catch (_) {}
    fallbackCopy(txt);
  }

  function applyMuteUi() {
    btnMute.textContent = S.muted ? "🔇" : "🔊";
    btnMute.setAttribute("aria-pressed", S.muted ? "true" : "false");
    btnMute.setAttribute("aria-label", S.muted ? "Unmute sound" : "Mute sound");
    if (master && actx) {
      try { master.gain.setTargetAtTime(S.muted ? 0 : 0.55, actx.currentTime, 0.01); } catch (_) { master.gain.value = S.muted ? 0 : 0.55; }
    }
  }
  function toggleMute() {
    ensureAudio();
    S.muted = !S.muted;
    try { localStorage.setItem(MUTE_KEY, S.muted ? "1" : "0"); } catch (_) {}
    applyMuteUi();
    if (!S.muted) audioClick();
  }

  function applyLang() {
    document.documentElement.lang = S.lang;
    document.querySelectorAll("[data-i18n]").forEach(function (n) {
      n.textContent = t(n.getAttribute("data-i18n"));
    });
    document.querySelectorAll(".lang-switch button").forEach(function (b) {
      var on = b.getAttribute("data-lang") === S.lang;
      b.classList.toggle("active", on);
      b.setAttribute("aria-pressed", on ? "true" : "false");
    });
    var ko = $("logoKo");
    if (ko) ko.hidden = S.lang !== "ko";
    refreshTitleBest();
    if (S.mode === "paused") {
      $("pauseSub").textContent = t("pause_sub", { stage: String(S.stage), mult: "×" + S.mult.toFixed(2), bounces: String(S.bounces) });
    }
    if (S.mode === "result") refreshResultTexts();
    hudCache = {}; goalCache = "";
    syncHud();
    updateVipUi();
  }
  function setLang(lang) {
    if (lang !== "ko" && lang !== "en") return;
    S.lang = lang;
    try { localStorage.setItem(LANG_KEY, lang); } catch (_) {}
    applyLang();
  }
  function detectLang() {
    try {
      var q = new URLSearchParams(location.search).get("lang");
      if (q === "ko" || q === "en") return q;
      var saved = localStorage.getItem(LANG_KEY);
      if (saved === "ko" || saved === "en") return saved;
    } catch (_) {}
    var nav = (navigator.language || navigator.userLanguage || "en").toLowerCase();
    return nav.indexOf("ko") === 0 ? "ko" : "en";
  }

  /* ================================================================ VIP pass (no login, ad-free) */
  var vipMsgCode = "";
  function updateVipUi() {
    var on = document.documentElement.classList.contains("vip-clean");
    var chip = $("vipChip");
    if (chip) {
      chip.hidden = !on;
      if (on) chip.title = t("vip_chip_title");
    }
    var nb = $("vipNotice");
    if (nb && vipMsgCode) {
      nb.textContent = t("vip_msg_" + vipMsgCode);
      nb.hidden = false;
    }
  }
  function initVip() {
    try {
      var p = new URLSearchParams(location.search);
      var code = p.get("vip_msg");
      if (code === "invalid" || code === "used" || code === "expired" || code === "revoked") {
        vipMsgCode = code;
        p.delete("vip_msg");
        var qs = p.toString();
        history.replaceState(history.state, "", location.pathname + (qs ? "?" + qs : "") + location.hash);
      }
    } catch (_) {}
    updateVipUi();
  }

  /* ================================================================ HUD */
  var hudCache = {}, goalCache = "";
  function bumpClass(el, cls) {
    if (!el) return;
    el.classList.remove(cls);
    void el.offsetWidth;
    el.classList.add(cls);
  }
  function syncHud() {
    var multTxt = "×" + S.mult.toFixed(2);
    if (hudCache.stage !== S.stage) {
      elHudStage.textContent = S.stage;
      elHudTargetMark.style.left = Math.min(100, S.target / MAX_BOUNCES * 100) + "%";
      hudCache.stage = S.stage;
    }
    if (hudCache.mult !== multTxt) {
      elHudMult.textContent = multTxt;
      hudCache.mult = multTxt;
    }
    var mphTxt = mphOf(S.mult, S.stage) + " mph";
    if (hudCache.mph !== mphTxt) { elHudMph.textContent = mphTxt; hudCache.mph = mphTxt; }
    if (hudCache.bounces !== S.bounces) {
      elHudBounce.textContent = S.bounces;
      if (S.bounces > (hudCache.bounces || 0)) { bumpClass(elHudBounceCell, "bump"); bumpClass(elHudSpeedCell, "bump"); }
      hudCache.bounces = S.bounces;
    }
    var score = S.runScore + S.stageScore;
    if (hudCache.score !== score) { elHudScore.textContent = fmt(score); hudCache.score = score; }
    var pct = Math.round(Math.min(1, S.bounces / MAX_BOUNCES) * 1000) / 10;
    if (hudCache.pct !== pct) { elHudMeter.style.width = pct + "%"; hudCache.pct = pct; }
    if (hudCache.tier !== S.tier) {
      hudCache.tier = S.tier;
      document.documentElement.style.setProperty("--tier", TIERS[S.tier].c);
    }
    var reached = S.bounces >= S.target;
    var goalTxt;
    if (S.target >= MAX_BOUNCES) goalTxt = t("goal_shatter", { n: String(MAX_BOUNCES) });
    else if (reached) goalTxt = t("goal_open");
    else goalTxt = t("goal_wait", { t: "×" + Math.pow(GROW, S.target).toFixed(2) });
    if (rings.length > 1 && S.mode !== "title") goalTxt = t("ring_badge", { a: String(S.ringIdx + 1), b: String(rings.length) }) + " · " + goalTxt;
    var gkey = goalTxt + "|" + (reached ? 1 : 0) + "|" + S.lang;
    if (goalCache !== gkey) {
      goalCache = gkey;
      elGoal.textContent = goalTxt;
      elGoal.classList.toggle("open", reached && S.mode === "playing");
    }
  }

  /* ================================================================ canvas sizing */
  function buildBg() {
    bgGrad = ctx.createLinearGradient(0, 0, 0, H);
    bgGrad.addColorStop(0, "#0a1124");
    bgGrad.addColorStop(0.55, "#070b18");
    bgGrad.addColorStop(1, "#04060e");
    stars = [];
    for (var i = 0; i < 46; i++) {
      stars.push({ x: Math.random() * W, y: Math.random() * H, r: rand(0.5, 1.7), p: rand(0, TAU), s: rand(0.6, 1.6) });
    }
  }
  var resizeTimer = null;
  function measureAndResize(force) {
    var cw = Math.max(240, stageWrap.clientWidth);
    var ch = Math.max(260, stageWrap.clientHeight);
    if (!force && Math.abs(cw - W) < 2 && Math.abs(ch - H) < 2) return;
    W = cw; H = ch;
    DPR = Math.min(1.75, window.devicePixelRatio || 1);
    canvas.width = Math.round(W * DPR);
    canvas.height = Math.round(H * DPR);
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    CX = W / 2; CY = H / 2;
    SC = Math.min(W, H) * 0.5 * 0.94 / WORLD_R;
    buildBg();
  }
  function onResize() {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(function () { measureAndResize(false); }, 120);
  }

  /* ================================================================ render */
  function drawStars(ts) {
    for (var i = 0; i < stars.length; i++) {
      var st = stars[i];
      var a = 0.10 + 0.22 * (0.5 + 0.5 * Math.sin(ts * st.s + st.p));
      ctx.fillStyle = "rgba(190,215,255," + a.toFixed(3) + ")";
      ctx.beginPath(); ctx.arc(st.x, st.y, st.r, 0, TAU); ctx.fill();
    }
  }

  function drawRing(ring, idx, cx, cy, sc, ts) {
    var isActive = idx === S.ringIdx && !ring.passed && (S.mode === "playing" || S.mode === "title" || S.mode === "paused");
    var passed = ring.passed || idx < S.ringIdx;
    var col = passed ? "#4a5d8a" : (isActive ? TIERS[S.tier].c : "#8ea4d6");
    var R = ring.r * sc;
    var lw = Math.max(5.5, 15 * sc);
    var half = passed ? 0 : ring.gapRad / 2;
    var pulse = isActive ? (0.5 + 0.5 * Math.sin(ts * 6)) : 0;
    var a0 = passed ? 0 : ring.angle + half;
    var a1 = passed ? TAU : ring.angle + TAU - half;

    ctx.save();
    ctx.lineCap = "butt";
    ctx.shadowColor = col;
    ctx.shadowBlur = isActive ? 16 + 8 * pulse + S.tier * 3 : 8;
    ctx.strokeStyle = col;
    ctx.globalAlpha = passed ? 0.5 : (isActive ? 0.96 : 0.6);
    ctx.lineWidth = lw;
    ctx.beginPath(); ctx.arc(cx, cy, R, a0, a1, false); ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.globalAlpha = passed ? 0.22 : 0.55;
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = Math.max(1.2, lw * 0.22);
    ctx.beginPath(); ctx.arc(cx, cy, R, a0, a1, false); ctx.stroke();
    ctx.restore();

    if (passed) return;
    if (ring.gapRad < 0.01) return; /* attract-mode ring has no gap (pure gameit-03 loop) */

    /* gap caps */
    var capR = lw * 0.78;
    for (var s = -1; s <= 1; s += 2) {
      var a = ring.angle + s * half;
      var px = cx + Math.cos(a) * R, py = cy + Math.sin(a) * R;
      ctx.save();
      ctx.fillStyle = col;
      ctx.globalAlpha = isActive ? 1 : 0.7;
      ctx.shadowColor = col; ctx.shadowBlur = 14;
      ctx.beginPath(); ctx.arc(px, py, capR, 0, TAU); ctx.fill();
      ctx.restore();
    }
    if (!isActive) return;

    /* exit arrow at the gap */
    var reached = (S.mode === "playing") && S.bounces >= S.target;
    var ax = cx + Math.cos(ring.angle) * (R + lw * 2.0);
    var ay = cy + Math.sin(ring.angle) * (R + lw * 2.0);
    var as = (0.9 + 0.25 * Math.sin(ts * (reached ? 11 : 5))) * (reached ? 1.25 : 1);
    ctx.save();
    ctx.translate(ax, ay);
    ctx.rotate(ring.angle);
    ctx.fillStyle = reached ? "#c9ff7a" : col;
    ctx.shadowColor = ctx.fillStyle;
    ctx.shadowBlur = reached ? 18 : 10;
    var ar = Math.max(5, lw * 1.05) * as;
    ctx.beginPath();
    ctx.moveTo(ar, 0); ctx.lineTo(-ar * 0.75, -ar * 0.8); ctx.lineTo(-ar * 0.75, ar * 0.8);
    ctx.closePath(); ctx.fill();
    ctx.restore();
  }

  function drawShards(cx, cy, sc) {
    for (var i = 0; i < shards.length; i++) {
      var s = shards[i];
      var k = s.life / s.max;
      var al = k < 0.55 ? 1 : Math.max(0, 1 - (k - 0.55) / 0.45);
      var sx = cx + s.x * sc, sy = cy + s.y * sc;
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(s.rot);
      ctx.globalAlpha = al;
      ctx.strokeStyle = TIERS[s.tier].c;
      ctx.shadowColor = TIERS[s.tier].c; ctx.shadowBlur = 12;
      ctx.lineWidth = Math.max(3.5, s.thick * sc);
      ctx.lineCap = "round";
      ctx.beginPath(); ctx.moveTo(-s.len * sc * 0.5, 0); ctx.lineTo(s.len * sc * 0.5, 0); ctx.stroke();
      ctx.restore();
    }
  }

  function drawBall(cx, cy, sc, ts) {
    var bx = cx + B.x * sc, by = cy + B.y * sc;
    var r = B.r * sc * (1 + 0.22 * S.ballPulse);
    var tier = S.tier;
    var tr = B.tr;
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    for (var i = 0; i < tr.length; i++) {
      var k = (i + 1) / tr.length;
      ctx.fillStyle = rgba(tier, 0.05 + 0.2 * k * k);
      ctx.beginPath(); ctx.arc(cx + tr[i].x * sc, cy + tr[i].y * sc, r * (0.35 + 0.6 * k), 0, TAU); ctx.fill();
    }
    ctx.restore();
    var G = r * 2.6;
    var g = ctx.createRadialGradient(bx, by, 0, bx, by, G);
    g.addColorStop(0, "rgba(255,255,255,1)");
    g.addColorStop(0.14, rgba(tier, 1));
    g.addColorStop(0.33, rgba(tier, 1));
    g.addColorStop(0.40, rgba(tier, 0.85));
    g.addColorStop(0.58, rgba(tier, 0.3));
    g.addColorStop(0.8, rgba(tier, 0.08));
    g.addColorStop(1, rgba(tier, 0));
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(bx, by, G, 0, TAU); ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.92)";
    ctx.beginPath(); ctx.arc(bx, by, r * 0.42, 0, TAU); ctx.fill();
  }

  function drawParticles(cx, cy, sc) {
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    var i;
    for (i = 0; i < shocks.length; i++) {
      var s = shocks[i];
      var k = s.t / s.dur;
      var e = 1 - Math.pow(1 - k, 2.2);
      var rr = (s.r0 + (s.r1 - s.r0) * e) * sc;
      ctx.globalAlpha = Math.max(0, 1 - k);
      ctx.strokeStyle = TIERS[s.tier].c;
      ctx.lineWidth = Math.max(1.5, 3.5 * (1 - k) * Math.max(0.6, sc / 0.45));
      ctx.beginPath(); ctx.arc(cx + s.x * sc, cy + s.y * sc, Math.max(1, rr), 0, TAU); ctx.stroke();
    }
    for (i = 0; i < parts.length; i++) {
      var p = parts[i];
      var a = 1 - p.life / p.max;
      ctx.globalAlpha = Math.max(0, a) * 0.9;
      ctx.fillStyle = TIERS[p.tier].c;
      ctx.beginPath(); ctx.arc(cx + p.x * sc, cy + p.y * sc, Math.max(0.8, p.size * sc * (0.5 + 0.5 * a)), 0, TAU); ctx.fill();
    }
    ctx.restore();
    for (i = 0; i < floats.length; i++) {
      var f = floats[i];
      var fa = 1 - f.t / f.dur;
      ctx.save();
      ctx.globalAlpha = Math.max(0, fa);
      var fs = Math.round(clamp(14 * (sc / 0.45), 12, 19));
      ctx.font = "900 " + fs + "px system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif";
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.lineWidth = 3; ctx.strokeStyle = "rgba(0,0,0,0.65)";
      ctx.strokeText(f.text, cx + f.x * sc, cy + f.y * sc);
      ctx.fillStyle = TIERS[f.tier].c;
      ctx.fillText(f.text, cx + f.x * sc, cy + f.y * sc);
      ctx.restore();
    }
  }

  function render(ts) {
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    var shx = 0, shy = 0;
    if (S.shake > 0.05) { shx = (Math.random() * 2 - 1) * S.shake; shy = (Math.random() * 2 - 1) * S.shake; }
    var cx = CX + shx, cy = CY + shy, sc = SC;
    ctx.fillStyle = bgGrad || "#060913";
    ctx.fillRect(0, 0, W, H);
    drawStars(ts);

    /* arena glow */
    var tier = S.tier;
    var glow = ctx.createRadialGradient(cx, cy, sc * 60, cx, cy, sc * 480);
    glow.addColorStop(0, rgba(tier, 0.05 + 0.015 * tier));
    glow.addColorStop(0.62, rgba(tier, 0.09 + 0.03 * tier));
    glow.addColorStop(1, rgba(tier, 0));
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, W, H);

    for (var i = rings.length - 1; i >= 0; i--) drawRing(rings[i], i, cx, cy, sc, ts);
    drawShards(cx, cy, sc);
    drawBall(cx, cy, sc, ts);
    drawParticles(cx, cy, sc);

    /* danger vignette at high tiers */
    if (tier >= 2) {
      var vg = ctx.createRadialGradient(cx, cy, Math.min(W, H) * 0.32, cx, cy, Math.max(W, H) * 0.72);
      vg.addColorStop(0, rgba(tier, 0));
      vg.addColorStop(1, rgba(tier, 0.10 + 0.05 * tier));
      ctx.fillStyle = vg;
      ctx.fillRect(0, 0, W, H);
    }
    /* white flash */
    if (S.flash > 0.01) {
      ctx.fillStyle = "rgba(255,255,255," + Math.min(0.85, S.flash).toFixed(3) + ")";
      ctx.fillRect(0, 0, W, H);
    }
  }

  /* ================================================================ main loop */
  function pushTrail() {
    var tr = B.tr;
    tr.push({ x: B.x, y: B.y });
    var cap = Math.round(clamp(5 + S.mult * 2.6, 5, 28));
    while (tr.length > cap) tr.shift();
  }

  function demoUpdate(dt) {
    if (S.demoDead) {
      S.demoWait -= dt;
      moveBallFree(dt * 0.45);
      rotateRings(dt);
      updateFx(dt);
      if (S.demoWait <= 0) setupDemo();
      return;
    }
    rotateRings(dt);
    physicsFrame(dt);
    updateFx(dt);
  }

  function step(dt) {
    S.time += dt;
    S.ballPulse = Math.max(0, S.ballPulse - dt * 5);
    if (S.mode === "playing") {
      /* a still finger held on the left/right side = continuous spin */
      if (ptr.mode === "pending" && performance.now() - ptr.t0 > 130) ptr.mode = "hold";
      if (ptr.mode === "hold") rotateActive(ptr.side * SPIN_RATE * dt);
      if (keys.left) rotateActive(-SPIN_RATE * dt);
      if (keys.right) rotateActive(SPIN_RATE * dt);
      rotateRings(dt);
      physicsFrame(dt);
      updateFx(dt);
    } else if (S.mode === "title") {
      demoUpdate(dt);
    } else if (S.mode === "clear" || S.mode === "early") {
      S.clearT += dt;
      if (S.slowT > 0) { S.slowT -= dt; if (S.slowT <= 0) S.timeScale = 1; }
      moveBallFree(dt * S.timeScale);
      rotateRings(dt * 0.4);
      updateFx(dt);
      var wait = S.clearKind === "shatter" ? 1.5 : (S.clearKind === "escape" ? 1.0 : 0.95);
      if (S.clearT >= wait) showResult(S.resultKind);
    } else if (S.mode === "result") {
      updateFx(dt * 0.5);
      moveBallFree(dt * 0.25);
    }
    if (S.mode !== "paused") {
      S.flash = Math.max(0, S.flash - dt * 3.2);
      S.shake = Math.max(0, S.shake - dt * 38);
    }
    pushTrail();
  }

  var lastT = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    if (!lastT) lastT = now;
    var dt = Math.min(0.034, Math.max(0, (now - lastT) / 1000));
    lastT = now;
    step(dt);
    render(now / 1000);
    syncHud();
  }

  /* ================================================================ events */
  $("playBtn").addEventListener("click", function () { startRun(); });
  btnPause.addEventListener("click", function () {
    ensureAudio(); audioClick();
    togglePause();
  });
  $("resumeBtn").addEventListener("click", function () { ensureAudio(); resumeGame(); });
  $("restartBtn").addEventListener("click", function () { startRun(); });
  $("nextBtn").addEventListener("click", function () { nextStage(); });
  $("retryBtn").addEventListener("click", function () { retryStage(); });
  $("againBtn").addEventListener("click", function () { startRun(); });
  $("shareBtn").addEventListener("click", function () { copyShare(); });
  elShareText.addEventListener("focus", function () { try { this.select(); } catch (_) {} });
  btnMute.addEventListener("click", function () { toggleMute(); });
  document.querySelectorAll(".lang-switch button").forEach(function (b) {
    b.addEventListener("click", function () { ensureAudio(); audioClick(); setLang(b.getAttribute("data-lang")); });
  });
  document.addEventListener("visibilitychange", function () {
    if (document.hidden && S.mode === "playing") pauseGame();
  });
  window.addEventListener("resize", onResize);
  window.addEventListener("orientationchange", function () { setTimeout(function () { measureAndResize(true); }, 250); });

  /* ================================================================ boot */
  function boot() {
    loadSaved();
    S.lang = detectLang();
    applyMuteUi();
    measureAndResize(true);
    setupDemo();
    applyLang();
    initVip();
    requestAnimationFrame(frame);
  }

  /* QA / debug hook (read-only state + helpers for automated tests) */
  window.__ring = {
    state: function () {
      var a = rings[S.ringIdx];
      return {
        mode: S.mode, resultKind: S.resultKind, stage: S.stage, ringIdx: S.ringIdx, ringCount: rings.length,
        bounces: S.bounces, mult: S.mult, mph: mphOf(S.mult, S.stage), tier: S.tier,
        target: S.target, targetMult: Math.pow(GROW, S.target),
        runScore: S.runScore, stageScore: S.stageScore, score: S.runScore + S.stageScore,
        ringAngle: a ? a.angle : 0, gapDeg: a ? a.gapRad * 180 / Math.PI : 0,
        ball: { x: B.x, y: B.y, vx: B.vx, vy: B.vy, speed: Math.hypot(B.vx, B.vy), r: B.r },
        lang: S.lang, muted: S.muted, best: S.best,
        shareText: buildShareText(), nextImpact: nextImpactInfo(),
        W: W, H: H, CX: CX, CY: CY, SC: SC
      };
    },
    nextImpact: nextImpactInfo,
    setBounces: function (n) {
      n = Math.max(0, Math.min(MAX_BOUNCES - 1, n | 0));
      S.bounces = n; S.mult = Math.pow(GROW, n); S.tier = tierOf(n);
      var sp = V0 * stageSpeed(S.stage) * S.mult;
      var cur = Math.hypot(B.vx, B.vy) || 1;
      B.vx = B.vx / cur * sp; B.vy = B.vy / cur * sp;
      S.stageScore = 0;
      for (var k = 1; k <= n; k++) S.stageScore += Math.round(10 * Math.pow(GROW, k));
    },
    placeGap: function (ang) { var a = rings[S.ringIdx]; if (a) a.angle = normAng(ang); },
    aimGapAtNextImpact: function () {
      var ni = nextImpactInfo();
      var a = rings[S.ringIdx];
      if (a && ni && ni.kind === "outer") { a.angle = normAng(ni.angle); return true; }
      return false;
    },
    rotateBy: function (rad) { rotateActive(rad); },
    goStage: function (n) {
      buildStage(Math.max(1, n | 0));
      S.mode = "playing";
      setOverlay(null);
      btnPause.disabled = false; btnPause.setAttribute("aria-pressed", "false");
      elHint.hidden = true;
      return S.stage;
    },
    shatterNow: function () {
      if (S.mode !== "playing") return false;
      S.bounces = MAX_BOUNCES - 1; S.mult = Math.pow(GROW, S.bounces);
      shatterAll(Math.atan2(B.y, B.x), rings[S.ringIdx]);
      return true;
    },
    skipClear: function () { if (S.mode === "clear" || S.mode === "early") showResult(S.resultKind); }
  };

  boot();
})();
