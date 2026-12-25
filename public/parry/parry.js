/* SHRINK PARRY — standalone arcade (Yjun Play · one-tap timing parry)
 * A glowing ball zips wall to wall inside a dark neon square that shrinks as you go.
 * A closing timing ring converges on the impact point (wall highlight + ring turns
 * lime in the GOOD window, white-gold in the PERFECT window) so every parry is readable.
 *   PERFECT (0 .. 0.115s before impact): 70ms hitstop, gold shockwave, sword clang, walls push BACK OUT
 *   GOOD    (0 .. 0.235s before impact, plus a 0.05s post-impact grace while the ball kisses the wall):
 *                                     green sparks, small chime, walls shrink slightly
 *   MISS    (too early / more than 0.05s late): shatter + crimson flash + bass thud, 0.25s instant retry
 * Every 5 parries: speed up, shrink the minimum room, mood cyan → lime → gold → orange → crimson-white.
 * Streak 15+: occasional glowing speed-up feint (the telegraph still reads live time-to-impact).
 * No login, no libraries, pure canvas + Web Audio procedural SFX. */
(function () {
  "use strict";

  /* ================================================================ i18n */
  var STR = {
    en: {
      hub: "Yjun Play",
      kicker: "YJUN PLAY ARCADE",
      tagline: "One tap. Perfect timing. Don't blink.",
      title_desc: "The ball zips to the wall — tap the instant the closing ring lands on the target. PERFECT pushes the walls back out. One miss and you're instantly in again.",
      how1: "👆 Tap right before impact",
      how2: "✨ PERFECT pushes walls back",
      how3: "💥 MISS → instant retry",
      play: "PLAY",
      play_sub: "Free · No sign-up",
      best_none: "BEST — No record yet",
      best_line: "BEST · {score} pts · {streak} streak · {perfects} PERFECT",
      score: "SCORE", streak: "STREAK", speed: "SPEED", best: "BEST",
      hint: "Tap right before impact",
      pill: "⚡ {n} more → {name} tier",
      pill_max: "🔥 MAX TIER · {name}",
      tier_0: "CYAN", tier_1: "LIME", tier_2: "GOLD", tier_3: "ORANGE", tier_4: "CRIMSON",
      tier_up: "{name} TIER!",
      miss_big: "MISS",
      miss_early: "TOO EARLY!",
      miss_late: "TOO LATE!",
      miss_score: "{score} pts · BEST {best}",
      new_best: "NEW BEST!",
      share_copied: "Score copied! Paste it to a friend.",
      share_fail: "Copy failed — try the button again.",
      share_text: "SHRINK PARRY: {score} pts · {streak} streak · {perfects} PERFECT parries. Beat me → {url}",
      foot: "SHRINK PARRY · Yjun Play",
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
      tagline: "단 한 번의 탭, 0.115초의 완벽한 타이밍.",
      title_desc: "공이 벽으로 날아온다 — 다가오는 링이 목표 링에 닿는 순간 탭! PERFECT는 벽을 바깥으로 밀어내고, 한 번 놓치면 즉시 다시 시작된다.",
      how1: "👆 부딪히기 직전에 탭",
      how2: "✨ PERFECT는 벽을 바깥으로",
      how3: "💥 MISS → 즉시 재시작",
      play: "PLAY",
      play_sub: "무료 · 가입 없음",
      best_none: "최고 기록 — 아직 없음",
      best_line: "최고 · {score}점 · {streak}연속 · PERFECT {perfects}",
      score: "점수", streak: "연속", speed: "속도", best: "최고",
      hint: "부딪히기 직전에 탭!",
      pill: "⚡ {n}번 더 → {name} 등급",
      pill_max: "🔥 최고 등급 · {name}",
      tier_0: "청록", tier_1: "라임", tier_2: "골드", tier_3: "오렌지", tier_4: "크림슨",
      tier_up: "{name} 등급!",
      miss_big: "MISS",
      miss_early: "너무 빨리!",
      miss_late: "놓쳤다!",
      miss_score: "{score}점 · 최고 {best}",
      new_best: "신기록!",
      share_copied: "점수 복사 완료! 친구한테 붙여넣어 보내.",
      share_fail: "복사 실패 — 버튼을 한 번 더 눌러줘.",
      share_text: "SHRINK PARRY에서 {score}점 · {streak}연속 · PERFECT {perfects}회! 이겨봐 → {url}",
      foot: "SHRINK PARRY · Yjun Play",
      yt: "▶ Yjun Lab",
      vip_chip_title: "VIP 모드 · 광고·홍보 숨김",
      vip_msg_invalid: "VIP 링크를 찾을 수 없어요. 일반 모드로 계속 플레이할 수 있어요.",
      vip_msg_used: "이 VIP 링크는 이미 다른 기기에서 사용됐어요. 일반 모드로 계속 플레이할 수 있어요.",
      vip_msg_expired: "VIP 링크가 만료됐어요. 일반 모드로 계속 플레이할 수 있어요.",
      vip_msg_revoked: "이 VIP 링크는 회수됐어요. 일반 모드로 계속 플레이할 수 있어요."
    }
  };

  /* ================================================================ constants */
  var PERFECT_W = 0.115;          // perfect window (s before impact)
  var GOOD_W = 0.235;             // good window (s before impact)
  var POST_GRACE = 0.05;          // forgiving grace (s) after the ball kisses the wall → still GOOD
  var COOLDOWN_MS = 150;          // double-tap guard right after a parry
  var HITSTOP = 0.070;            // 70ms freeze on PERFECT
  var RETRY_DELAY = 0.25;         // instant zero-lag retry after MISS
  var A_MAX = 170;                // max arena half-size (world units)
  var BALL_R = 11;                // ball radius (world units)
  var BASE_SPEED = 156;           // world units / s at tier 0 (≈ -20% vs the first release's 195: readable opening)
  var SPEED_STEP = 0.08;          // +8% per 5 parries
  var SPEED_CAP = 2.4;
  var PARRIES_PER_TIER = 5;
  var FEINT_MIN_STREAK = 15;
  var FEINT_CHANCE = 0.30;
  var FEINT_MULT = 1.38;
  var TELE_V = 340;               // closing-ring convergence speed (screen px / s)
  var TAU = Math.PI * 2;
  var TIERS = [
    { c: "#38e1ff", rgb: [56, 225, 255], hi: "#eaffff" },   // cyan
    { c: "#b6f35c", rgb: [182, 243, 92], hi: "#f4ffe0" },   // lime
    { c: "#ffd24d", rgb: [255, 210, 77], hi: "#fff6d8" },   // gold
    { c: "#ff8a3d", rgb: [255, 138, 61], hi: "#ffe9d6" },   // orange
    { c: "#ff4d6a", rgb: [255, 77, 106], hi: "#ffffff" }    // crimson-white
  ];
  var COL = {
    white: [255, 255, 255], gold: [255, 232, 150], lime: [182, 243, 92],
    crimson: [255, 70, 100], cyan: [56, 225, 255], violet: [157, 123, 255]
  };
  var BEST_KEY = "parry_best_v1", LANG_KEY = "parry_lang", MUTE_KEY = "parry_mute_v1";

  /* ================================================================ state */
  var S = {
    mode: "title",           // title (attract) | playing | miss
    score: 0, streak: 0, parries: 0, perfects: 0, goods: 0,
    tier: 0, speed: BASE_SPEED, A: A_MAX * 0.9,
    hitstop: 0, hitstopFx: 0, lastImpact: { x: 0, y: 0 },
    flashGold: 0, flashCrimson: 0, flashGreen: 0,
    shake: 0, wallPulse: 0, tierPulse: 0, ballPulse: 0, feintPulse: 0,
    missT: 0, missKind: "", lastParryReal: -1e9, postT: 0,
    lastGrade: "", lastPts: 0,
    runBeatBest: false, newBest: false,
    time: 0, lang: "en", muted: false, hintSeen: false,
    best: { score: 0, streak: 0, perfects: 0 }
  };

  /* ================================================================ dom */
  function $(id) { return document.getElementById(id); }
  var canvas = $("game");
  var ctx = canvas.getContext("2d", { alpha: false });
  var stageWrap = $("stageWrap");
  var elTitle = $("titleScreen"), elHint = $("hintPill"), elPill = $("tierPill"), elToast = $("toast");
  var btnMute = $("muteBtn"), btnShare = $("shareBtn"), btnPlay = $("playBtn");
  var elHudScore = $("hudScore"), elHudStreak = $("hudStreak"), elHudMult = $("hudMult");
  var elHudSpeed = $("hudSpeed"), elHudTier = $("hudTier"), elHudBest = $("hudBest");
  var elHudStreakCell = document.querySelector(".hud-streak");

  var W = 390, H = 640, DPR = 1, CX = 195, CY = 320, SC = 0.94;
  var bgGrad = null, stars = [];

  /* world */
  var ball = { x: 0, y: 0, r: BALL_R, tr: [] };
  var tgt = { x: 0, y: 0, wall: "right" };
  var vel = { x: 0, y: 0 };
  var approachStart = 0, approachDur = 1;
  var feint = null;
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
  function rgba(rgb, a) { return "rgba(" + rgb[0] + "," + rgb[1] + "," + rgb[2] + "," + a + ")"; }
  function tierOf(n) { return Math.min(4, Math.floor(n / PARRIES_PER_TIER)); }
  function speedOf(n) { return BASE_SPEED * Math.min(SPEED_CAP, 1 + SPEED_STEP * Math.floor(n / PARRIES_PER_TIER)); }
  function aminOf(tier) { return A_MAX * Math.max(0.62, 0.90 - 0.06 * tier); }
  function comboMult(streak) { return 1 + 0.1 * Math.min(Math.max(streak - 1, 0), 30); }
  function tierName(i) { return t("tier_" + clamp(i | 0, 0, 4)); }
  function oppositeWall(w) { return w === "left" ? "right" : w === "right" ? "left" : w === "top" ? "bottom" : "top"; }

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
        master.gain.value = S.muted ? 0 : 0.5;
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
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t0 + 0.006);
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

  /* metallic sword clang — inharmonic bell partials + bright shing, pitch rises with streak */
  function audioPerfect(streak) {
    if (!actx || !master) return;
    var k = 1 + Math.min(streak, 40) * 0.022;
    var base = 640 * k;
    var ratios = [1, 2.32, 3.76, 5.91, 8.4];
    var vols = [0.22, 0.13, 0.085, 0.05, 0.03];
    var durs = [0.5, 0.34, 0.24, 0.16, 0.1];
    for (var i = 0; i < ratios.length; i++) tone(base * ratios[i], durs[i], i === 0 ? "triangle" : "sine", vols[i]);
    tone(base * 0.25, 0.15, "sine", 0.16, base * 0.18);          // body thump
    noise(0.045, 5600, 2400, 0.14, 1.5);                        // blade shing
    tone(base * 4.1, 0.09, "triangle", 0.045, null, 0.008);
  }
  function audioGood(streak) {
    if (!actx || !master) return;
    var k = 1 + Math.min(streak, 40) * 0.02;
    tone(460 * k, 0.13, "triangle", 0.15);
    tone(690 * k, 0.09, "sine", 0.1);
    tone(276 * k, 0.1, "sine", 0.06);
    noise(0.03, 3200, 1600, 0.045, 2.0);
  }
  function audioMiss() {
    if (!actx || !master) return;
    noise(0.3, 1300, 90, 0.3, 0.8);
    tone(74, 0.34, "sine", 0.32, 34);
    tone(170, 0.2, "sawtooth", 0.09, 50, 0.012);
    noise(0.06, 4200, 900, 0.13, 1.3);
  }
  function audioTier(tier) {
    if (!actx || !master) return;
    var k = 1 + tier * 0.1;
    [523.25, 659.25, 783.99, 1046.5].forEach(function (f, i) { tone(f * k, 0.13, "triangle", 0.085, null, i * 0.045); });
  }
  function audioFeint() { if (sfxOk("feint", 120)) { tone(300, 0.12, "sawtooth", 0.05, 950); noise(0.1, 800, 3400, 0.05, 1.2); } }
  function audioStart() { if (!actx || !master) return; [392, 523.25, 659.25].forEach(function (f, i) { tone(f, 0.11, "triangle", 0.1, null, i * 0.05); }); }
  function audioClick() { if (sfxOk("click", 40)) tone(620, 0.035, "square", 0.045); }

  /* ================================================================ arena geometry / targeting */
  function randomWallPoint(w, A) {
    var span = A * 0.66;   // keep impact points away from the corners
    var a = rand(-span, span);
    if (w === "left") return { x: -A, y: a };
    if (w === "right") return { x: A, y: a };
    if (w === "top") return { x: a, y: -A };
    return { x: a, y: A };
  }

  /* Pick the next wall to hit: never the wall we just rebounded from; the opposite wall
   * (>= 2A away) is always a candidate, adjacent walls only when >= 1.25A away so the ball
   * always has enough flight time to read the telegraph. */
  function pickNextTarget(fromWall) {
    var A = S.A;
    var walls = ["left", "right", "top", "bottom"];
    var cands = [];
    for (var i = 0; i < walls.length; i++) {
      var w = walls[i];
      if (w === fromWall) continue;
      var p = randomWallPoint(w, A);
      cands.push({ x: p.x, y: p.y, wall: w, d: Math.hypot(p.x - ball.x, p.y - ball.y) });
    }
    var ok = [];
    for (var j = 0; j < cands.length; j++) if (cands[j].d >= 1.25 * A) ok.push(cands[j]);
    if (!ok.length) {
      ok = [cands[0]];
      for (var k = 1; k < cands.length; k++) if (cands[k].d > ok[0].d) ok[0] = cands[k];
    }
    ok.sort(function (a, b) { return b.d - a.d; });
    var pick = (ok.length > 1 && Math.random() < 0.3) ? ok[1] : ok[0];
    tgt.x = pick.x; tgt.y = pick.y; tgt.wall = pick.wall;
  }

  function launchToTarget() {
    var dx = tgt.x - ball.x, dy = tgt.y - ball.y;
    var d = Math.hypot(dx, dy) || 1e-6;
    vel.x = dx / d * S.speed; vel.y = dy / d * S.speed;
    approachDur = d / S.speed;
    approachStart = S.time;
    S.postT = 0;
    feint = null;
    if (S.mode === "playing" && S.streak >= FEINT_MIN_STREAK && Math.random() < FEINT_CHANCE) {
      feint = { at: approachDur * rand(0.42, 0.62), done: false };
    }
  }

  /* signed time to impact: the remaining distance measured along the velocity direction,
   * so it goes negative the moment the ball passes its target (the 0.05s post-impact grace). */
  function timeToImpact() {
    if (S.postT > 0) return -S.postT;   // past impact: the ball is held on the wall for the short grace
    var dx = tgt.x - ball.x, dy = tgt.y - ball.y;
    var sp = Math.hypot(vel.x, vel.y) || 1;
    return (dx * vel.x + dy * vel.y) / (sp * sp);
  }

  /* which telegraph colour the signed tip reads as (post-impact grace counts as GOOD) */
  function telePhase(tip) {
    if (tip < 0) return "good";
    if (tip <= PERFECT_W) return "perfect";
    if (tip <= GOOD_W) return "good";
    return "wait";
  }

  function placeOnWall(wall, along, A) {
    var lim = Math.max(0, A - BALL_R);
    var a = clamp(along, -lim, lim);
    if (wall === "left") { ball.x = -A; ball.y = a; }
    else if (wall === "right") { ball.x = A; ball.y = a; }
    else if (wall === "top") { ball.x = a; ball.y = -A; }
    else { ball.x = a; ball.y = A; }
  }

  function pushTrail() {
    var tr = ball.tr;
    tr.push({ x: ball.x, y: ball.y });
    while (tr.length > 18) tr.shift();
  }

  function triggerFeint() {
    if (!feint || feint.done) return;
    feint.done = true;
    var sp = Math.hypot(vel.x, vel.y) || 1;
    var ns = sp * FEINT_MULT;
    vel.x = vel.x / sp * ns; vel.y = vel.y / sp * ns;
    S.feintPulse = 1;
    S.shake = Math.max(S.shake, 3);
    shock(ball.x, ball.y, 4, 46, 0.24, COL.white);
    audioFeint();
  }

  /* ================================================================ effects */
  function burst(x, y, rgb, count, power, size) {
    for (var i = 0; i < count; i++) {
      var a = rand(0, TAU), sp = rand(0.25, 1) * power;
      parts.push({ x: x, y: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0, max: rand(0.24, 0.6), size: size * rand(0.6, 1.5), rgb: rgb });
    }
    if (parts.length > 280) parts.splice(0, parts.length - 280);
  }
  function shock(x, y, r0, r1, dur, rgb, lw) { shocks.push({ x: x, y: y, r0: r0, r1: r1, t: 0, dur: dur, rgb: rgb, lw: lw || 3.5 }); }
  function floatText(x, y, text, rgb, big) { floats.push({ x: x, y: y, text: text, rgb: rgb, t: 0, dur: big ? 0.85 : 0.65, big: !!big }); }
  function shatterAt(x, y) {
    var n = 26;
    for (var k = 0; k < n; k++) {
      var a = (k / n) * TAU + rand(-0.1, 0.1);
      var sp = rand(90, 420);
      shards.push({
        x: x, y: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
        rot: rand(0, TAU), rotV: rand(-9, 9), len: rand(8, 20), thick: rand(3, 6),
        life: 0, max: rand(0.3, 0.6), rgb: rand(0, 1) < 0.5 ? COL.crimson : COL.white
      });
    }
  }
  function updateFx(dt) {
    var i;
    for (i = parts.length - 1; i >= 0; i--) {
      var p = parts[i]; p.life += dt;
      if (p.life >= p.max) { parts.splice(i, 1); continue; }
      p.x += p.vx * dt; p.y += p.vy * dt;
      p.vx *= (1 - 2.4 * dt); p.vy *= (1 - 2.4 * dt);
    }
    for (i = shocks.length - 1; i >= 0; i--) { var s = shocks[i]; s.t += dt; if (s.t >= s.dur) shocks.splice(i, 1); }
    for (i = floats.length - 1; i >= 0; i--) { var f = floats[i]; f.t += dt; f.y -= 44 * dt; if (f.t >= f.dur) floats.splice(i, 1); }
    for (i = shards.length - 1; i >= 0; i--) {
      var sh = shards[i]; sh.life += dt;
      if (sh.life >= sh.max) { shards.splice(i, 1); continue; }
      sh.x += sh.vx * dt; sh.y += sh.vy * dt;
      sh.vx *= (1 - 2.0 * dt); sh.vy *= (1 - 2.0 * dt);
      sh.rot += sh.rotV * dt;
    }
  }
  function decayFlash(dt) {
    S.flashGold = Math.max(0, S.flashGold - dt * 3.8);
    S.flashCrimson = Math.max(0, S.flashCrimson - dt * 3.0);
    S.flashGreen = Math.max(0, S.flashGreen - dt * 5.0);
  }

  /* ================================================================ best / records / share */
  function saveBest() { try { localStorage.setItem(BEST_KEY, JSON.stringify(S.best)); } catch (_) {} }
  function loadSaved() {
    try {
      var b = JSON.parse(localStorage.getItem(BEST_KEY) || "null");
      if (b && typeof b === "object") {
        S.best = {
          score: Math.max(0, parseInt(b.score, 10) || 0),
          streak: Math.max(0, parseInt(b.streak, 10) || 0),
          perfects: Math.max(0, parseInt(b.perfects, 10) || 0)
        };
      }
    } catch (_) {}
    try { S.muted = localStorage.getItem(MUTE_KEY) === "1"; } catch (_) {}
  }
  function bestText() {
    if (!S.best.score && !S.best.streak && !S.best.perfects) return t("best_none");
    return t("best_line", { score: fmt(S.best.score), streak: fmt(S.best.streak), perfects: fmt(S.best.perfects) });
  }
  function refreshTitleBest() { var el = $("titleBest"); if (el) el.textContent = bestText(); }
  function commitScore() {
    if (S.score > S.best.score) S.best.score = S.score;
    if (S.streak > S.best.streak) S.best.streak = S.streak;
    if (S.perfects > S.best.perfects) S.best.perfects = S.perfects;
    saveBest();
  }
  function buildShareText() {
    var url = "https://yjun-play.pages.dev/parry/";
    try { if (location.protocol.indexOf("http") === 0) url = location.origin + "/parry/"; } catch (_) {}
    var sc = Math.max(S.score, S.best.score);
    var st = Math.max(S.streak, S.best.streak);
    var pf = Math.max(S.perfects, S.best.perfects);
    return t("share_text", { score: fmt(sc), streak: fmt(st), perfects: fmt(pf), url: url });
  }
  function copyShare() {
    ensureAudio(); audioClick();
    var txt = buildShareText();
    function done(ok) { showToast(ok ? t("share_copied") : t("share_fail")); }
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(txt).then(function () { done(true); }, function () { fallbackCopy(txt, done); });
        return;
      }
    } catch (_) {}
    fallbackCopy(txt, done);
  }
  function fallbackCopy(txt, done) {
    try {
      var ta = document.createElement("textarea");
      ta.value = txt; ta.style.position = "fixed"; ta.style.opacity = "0";
      document.body.appendChild(ta); ta.focus(); ta.select();
      var ok = document.execCommand("copy");
      document.body.removeChild(ta);
      done(!!ok);
    } catch (_) { done(false); }
  }

  /* ================================================================ run control */
  function startRun() {
    ensureAudio(); audioStart();
    try { if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); } catch (_) {}
    S.mode = "playing";
    S.score = 0; S.streak = 0; S.parries = 0; S.perfects = 0; S.goods = 0;
    S.tier = 0; S.speed = BASE_SPEED; S.A = A_MAX * 0.90;
    S.hitstop = 0; S.hitstopFx = 0; S.flashGold = 0; S.flashCrimson = 0; S.flashGreen = 0;
    S.shake = 0; S.wallPulse = 0; S.tierPulse = 0; S.ballPulse = 0; S.feintPulse = 0;
    S.missT = 0; S.missKind = ""; S.runBeatBest = false; S.newBest = false;
    S.lastGrade = ""; S.lastPts = 0; S.lastParryReal = -1e9;
    parts.length = 0; shocks.length = 0; floats.length = 0; shards.length = 0;
    var w = ["left", "right", "top", "bottom"][Math.floor(Math.random() * 4)];
    var p = randomWallPoint(w, S.A);
    ball.x = p.x; ball.y = p.y; ball.tr.length = 0;
    pickNextTarget(w);
    launchToTarget();
    elTitle.hidden = true;
    elHint.hidden = !!S.hintSeen;
    hudCache = {}; pillCache = "";
    syncHud();
  }

  function setupDemo() {
    S.mode = "title";
    S.tier = 0; S.parries = 0; S.streak = 0;
    S.A = A_MAX * 0.90; S.speed = BASE_SPEED;
    S.hitstop = 0; S.flashGold = 0; S.flashCrimson = 0; S.flashGreen = 0; S.shake = 0;
    S.feintPulse = 0; S.ballPulse = 0; S.wallPulse = 0; S.tierPulse = 0;
    parts.length = 0; shocks.length = 0; floats.length = 0; shards.length = 0;
    var w = ["left", "right", "top", "bottom"][Math.floor(Math.random() * 4)];
    var p = randomWallPoint(w, S.A);
    ball.x = p.x; ball.y = p.y; ball.tr.length = 0;
    pickNextTarget(w);
    launchToTarget();
    hudCache = {}; pillCache = "";
    syncHud();
  }

  function demoParry() {
    var ix = tgt.x, iy = tgt.y, wall = tgt.wall;
    S.hitstop = 0.05; S.hitstopFx = 1; S.lastImpact.x = ix; S.lastImpact.y = iy;
    S.flashGold = Math.max(S.flashGold, 0.55); S.shake = Math.max(S.shake, 7);
    burst(ix, iy, COL.gold, 16, 240, 3.6);
    shock(ix, iy, 0, 130, 0.4, COL.gold, 3.5);
    shock(ix, iy, 0, 70, 0.26, COL.white, 2.2);
    S.parries++;
    var nt = tierOf(S.parries % 25);
    var A0 = S.A;
    S.tier = nt;
    S.A = aminOf(nt);
    var f = A0 > 0 ? S.A / A0 : 1;
    var along = (wall === "left" || wall === "right") ? iy * f : ix * f;
    placeOnWall(wall, along, S.A);
    pickNextTarget(wall);
    launchToTarget();
  }

  /* ================================================================ parry / miss */
  function parry(grade) {
    S.lastParryReal = performance.now();
    S.parries++; S.streak++;
    if (grade === "perfect") S.perfects++; else S.goods++;
    var mult = comboMult(S.streak);
    var pts = Math.round((grade === "perfect" ? 120 : 45) * mult);
    S.score += pts;
    S.lastGrade = grade; S.lastPts = pts;
    if (S.score > S.best.score) S.runBeatBest = true;

    var ix = tgt.x, iy = tgt.y, wall = tgt.wall;
    S.lastImpact.x = ix; S.lastImpact.y = iy;
    S.ballPulse = 1;

    if (grade === "perfect") {
      S.hitstop = HITSTOP; S.hitstopFx = 1;
      S.flashGold = 1; S.shake = Math.max(S.shake, 13);
      burst(ix, iy, COL.gold, 28, 330, 4.4);
      burst(ix, iy, COL.white, 10, 200, 3.0);
      shock(ix, iy, 0, 175, 0.44, COL.gold, 4.5);
      shock(ix, iy, 0, 92, 0.3, COL.white, 2.4);
      floatText(ix, iy, "PERFECT +" + pts, COL.gold, true);
      audioPerfect(S.streak);
    } else {
      S.shake = Math.max(S.shake, 5);
      S.flashGreen = 0.5;
      burst(ix, iy, COL.lime, 15, 210, 3.4);
      shock(ix, iy, 0, 100, 0.3, COL.lime, 3);
      floatText(ix, iy, "GOOD +" + pts, COL.lime, false);
      audioGood(S.streak);
    }

    /* --- arena resize: PERFECT pushes the walls out, GOOD lets them creep in --- */
    var A0 = S.A;
    if (grade === "perfect") { S.A = Math.min(A_MAX * 1.04, S.A + 0.05 * A_MAX); S.wallPulse = 1; }
    else { S.A = Math.max(aminOf(S.tier), S.A - 0.028 * A_MAX); }

    var tier = tierOf(S.parries);
    if (tier !== S.tier) {
      S.tier = tier;
      var newMin = aminOf(tier);
      if (S.A > newMin) S.A = Math.max(newMin, S.A * 0.94);
      S.tierPulse = 1;
      floatText(0, -S.A * 0.42, t("tier_up", { name: tierName(tier) }), TIERS[tier].rgb, true);
      shock(0, 0, S.A * 0.2, S.A * 1.5, 0.55, TIERS[tier].rgb, 4.5);
      audioTier(tier);
    }
    S.speed = speedOf(S.parries);

    /* keep the ball on the wall after the arena resized */
    var f = A0 > 0 ? S.A / A0 : 1;
    var along = (wall === "left" || wall === "right") ? iy * f : ix * f;
    placeOnWall(wall, along, S.A);
    ball.tr.length = 0;

    pickNextTarget(wall);
    launchToTarget();
    commitScore();
  }

  function miss(kind) {
    if (S.mode !== "playing") return;
    S.mode = "miss"; S.missKind = kind; S.missT = 0;
    S.hitstop = 0; S.hitstopFx = 0;
    S.flashCrimson = 1; S.shake = Math.max(S.shake, 17);
    S.newBest = S.runBeatBest;
    if (kind === "late") {
      ball.x = tgt.x; ball.y = tgt.y;
      burst(tgt.x, tgt.y, COL.crimson, 24, 300, 4.2);
      shock(tgt.x, tgt.y, 0, 150, 0.36, COL.crimson, 4);
    } else {
      burst(ball.x, ball.y, COL.crimson, 18, 260, 3.8);
      shock(ball.x, ball.y, 0, 120, 0.32, COL.crimson, 3.5);
    }
    shatterAt(ball.x, ball.y);
    audioMiss();
    commitScore();
  }

  function onTap() {
    ensureAudio();
    if (S.mode === "title") { startRun(); return; }
    if (S.mode === "miss") { if (S.missT > 0.03) startRun(); return; }
    if (S.mode !== "playing") return;
    if (!S.hintSeen) { S.hintSeen = true; elHint.hidden = true; }
    if (S.hitstop > 0) return;
    var now = performance.now();
    if (now - S.lastParryReal < COOLDOWN_MS) return;   // accidental double-tap guard
    var tip = timeToImpact();
    if (tip > GOOD_W) miss("early");
    else if (tip >= 0 && tip <= PERFECT_W) parry("perfect");
    else parry("good");   // GOOD window before impact, or the 0.05s post-impact grace
  }

  /* ================================================================ step */
  function step(dt) {
    if (S.mode === "miss") {
      S.missT += dt;
      S.shake = Math.max(0, S.shake - dt * 44);
      updateFx(dt);
      decayFlash(dt);
      if (S.missT >= RETRY_DELAY) startRun();
      return;
    }
    if (S.hitstop > 0) {
      S.hitstop = Math.max(0, S.hitstop - dt);
      S.shake = Math.max(0, S.shake - dt * 30);
      updateFx(dt * 0.12);
      decayFlash(dt);
      return;
    }
    S.time += dt;
    S.feintPulse = Math.max(0, S.feintPulse - dt * 3.2);
    S.ballPulse = Math.max(0, S.ballPulse - dt * 5);
    S.wallPulse = Math.max(0, S.wallPulse - dt * 3.4);
    S.tierPulse = Math.max(0, S.tierPulse - dt * 2.6);

    if (S.mode === "playing") {
      if (!(S.postT > 0) && feint && !feint.done && S.time - approachStart >= feint.at) triggerFeint();
      if (S.postT > 0) {
        /* ball kissed the wall: hold it there and let the 0.05s grace tick down */
        S.postT += dt;
        if (S.postT > POST_GRACE) { miss("late"); return; }
      } else {
        ball.x += vel.x * dt; ball.y += vel.y * dt;
        var tipNow = timeToImpact();
        if (tipNow <= 0) {
          S.postT = Math.max(0.0001, -tipNow);
          ball.x = tgt.x; ball.y = tgt.y;
          if (S.postT > POST_GRACE) { miss("late"); return; }
        }
      }
      pushTrail();
    } else if (S.mode === "title") {
      ball.x += vel.x * dt; ball.y += vel.y * dt;
      if (timeToImpact() <= 0.055) { demoParry(); }
      pushTrail();
    }
    S.shake = Math.max(0, S.shake - dt * 44);
    updateFx(dt);
    decayFlash(dt);
  }

  /* ================================================================ HUD */
  var hudCache = {}, pillCache = "";
  function bumpClass(el, cls) {
    if (!el) return;
    el.classList.remove(cls);
    void el.offsetWidth;
    el.classList.add(cls);
  }
  function updatePill() {
    if (!elPill) return;
    if (S.mode === "title") { elPill.hidden = true; return; }
    elPill.hidden = false;
    var txt;
    if (S.tier >= 4) txt = t("pill_max", { name: tierName(4) });
    else {
      var remain = (S.tier + 1) * PARRIES_PER_TIER - S.parries;
      txt = t("pill", { n: String(Math.max(1, remain)), name: tierName(S.tier + 1) });
    }
    var key = txt + "|" + S.lang;
    if (pillCache === key) return;
    pillCache = key;
    elPill.textContent = txt;
  }
  function syncHud() {
    var sc = fmt(S.score);
    if (hudCache.score !== sc) { elHudScore.textContent = sc; hudCache.score = sc; }
    var st = String(S.streak);
    if (hudCache.streak !== st) {
      if (S.streak > (hudCache.streakN || 0)) bumpClass(elHudStreakCell, "bump");
      elHudStreak.textContent = st;
      hudCache.streak = st; hudCache.streakN = S.streak;
    }
    var mt = "×" + comboMult(S.streak).toFixed(1);
    if (hudCache.mult !== mt) { elHudMult.textContent = mt; hudCache.mult = mt; }
    var sp = "×" + (S.speed / BASE_SPEED).toFixed(2);
    if (hudCache.speed !== sp) { elHudSpeed.textContent = sp; hudCache.speed = sp; }
    var tn = tierName(S.tier);
    if (hudCache.tierName !== tn) { elHudTier.textContent = tn; hudCache.tierName = tn; }
    var bs = fmt(Math.max(S.best.score, S.score));
    if (hudCache.best !== bs) { elHudBest.textContent = bs; hudCache.best = bs; }
    if (hudCache.tier !== S.tier) {
      hudCache.tier = S.tier;
      document.documentElement.style.setProperty("--tier", TIERS[S.tier].c);
      document.documentElement.style.setProperty("--tier-hi", TIERS[S.tier].hi);
      document.documentElement.style.setProperty("--tier-rgb", TIERS[S.tier].rgb.join(", "));
    }
    updatePill();
  }

  /* ================================================================ canvas sizing */
  function buildBg() {
    bgGrad = ctx.createLinearGradient(0, 0, 0, H);
    bgGrad.addColorStop(0, "#0a1026");
    bgGrad.addColorStop(0.55, "#060a17");
    bgGrad.addColorStop(1, "#03050c");
    stars = [];
    for (var i = 0; i < 44; i++) {
      stars.push({ x: Math.random() * W, y: Math.random() * H, r: rand(0.5, 1.6), p: rand(0, TAU), s: rand(0.6, 1.6) });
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
    SC = Math.min(W, H) * 0.5 * 0.86 / A_MAX;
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
      var a = 0.09 + 0.2 * (0.5 + 0.5 * Math.sin(ts * st.s + st.p));
      ctx.fillStyle = "rgba(190,215,255," + a.toFixed(3) + ")";
      ctx.beginPath(); ctx.arc(st.x, st.y, st.r, 0, TAU); ctx.fill();
    }
  }

  function drawArena(cx, cy, A, tier, ts) {
    var x0 = cx - A, y0 = cy - A, size = A * 2;
    var g = ctx.createLinearGradient(x0, y0, x0 + size, y0 + size);
    g.addColorStop(0, rgba(tier.rgb, 0.08 + 0.012 * S.tier));
    g.addColorStop(1, rgba(tier.rgb, 0.02));
    ctx.fillStyle = g;
    ctx.fillRect(x0, y0, size, size);

    /* faint 4x4 grid */
    ctx.save();
    ctx.strokeStyle = rgba(tier.rgb, 0.09);
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (var i = 1; i < 4; i++) {
      var o = (size * i) / 4;
      ctx.moveTo(x0 + o, y0); ctx.lineTo(x0 + o, y0 + size);
      ctx.moveTo(x0, y0 + o); ctx.lineTo(x0 + size, y0 + o);
    }
    ctx.stroke();
    ctx.restore();

    /* border glow */
    ctx.save();
    var boost = S.wallPulse;
    ctx.shadowColor = tier.c;
    ctx.shadowBlur = 16 + 5 * Math.sin(ts * 3) + 26 * boost + 18 * S.tierPulse;
    ctx.strokeStyle = boost > 0.05 ? tier.hi : tier.c;
    ctx.lineWidth = 3.2 + 2.4 * boost + 1.6 * S.tierPulse;
    ctx.globalAlpha = 0.94;
    ctx.strokeRect(x0, y0, size, size);
    ctx.shadowBlur = 0;
    ctx.globalAlpha = 0.5;
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 1;
    ctx.strokeRect(x0, y0, size, size);
    ctx.restore();

    /* corner ticks */
    ctx.save();
    var tl = Math.max(10, A * 0.11);
    ctx.strokeStyle = tier.hi;
    ctx.globalAlpha = 0.85;
    ctx.lineWidth = 2.2;
    ctx.lineCap = "round";
    var cs = [[x0, y0, 1, 1], [x0 + size, y0, -1, 1], [x0, y0 + size, 1, -1], [x0 + size, y0 + size, -1, -1]];
    ctx.beginPath();
    for (var c = 0; c < cs.length; c++) {
      var p = cs[c];
      ctx.moveTo(p[0] + p[2] * tl, p[1]); ctx.lineTo(p[0], p[1]); ctx.lineTo(p[0], p[1] + p[3] * tl);
    }
    ctx.stroke();
    ctx.restore();
  }

  /* closing timing ring + wall highlight — the fair, readable telegraph */
  function drawTelegraph(cx, cy, sc, ts) {
    if (S.mode !== "playing" && S.mode !== "title") return;
    var tip = timeToImpact();
    if (tip < -POST_GRACE || tip > 0.5) return;
    var fade = clamp((0.5 - tip) / 0.11, 0, 1);
    var tx = cx + tgt.x * sc, ty = cy + tgt.y * sc;
    var rb = BALL_R * sc;
    var rT = Math.max(15, rb * 2.1);
    var phase = telePhase(tip);
    var rgb = phase === "perfect" ? [255, 241, 189] : (phase === "good" ? COL.lime : TIERS[S.tier].rgb);
    var pulse = 0.5 + 0.5 * Math.sin(ts * (phase === "perfect" || tip < 0 ? 26 : 12));

    ctx.save();
    ctx.lineCap = "round";
    /* wall highlight segment centred on the impact point */
    var half = rT * 2.1 + 12;
    ctx.globalAlpha = fade * (phase === "wait" ? 0.5 : 0.95);
    ctx.strokeStyle = rgba(rgb, 1);
    ctx.shadowColor = rgba(rgb, 1);
    ctx.shadowBlur = phase === "wait" ? 12 : 24 + 8 * pulse;
    ctx.lineWidth = phase === "wait" ? 5 : 9;
    ctx.beginPath();
    if (tgt.wall === "left" || tgt.wall === "right") { ctx.moveTo(tx, ty - half); ctx.lineTo(tx, ty + half); }
    else { ctx.moveTo(tx - half, ty); ctx.lineTo(tx + half, ty); }
    ctx.stroke();

    /* fixed target ring at the impact point */
    ctx.globalAlpha = fade * 0.95;
    ctx.shadowBlur = 10;
    ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.arc(tx, ty, rT, 0, TAU); ctx.stroke();

    /* closing ring converging onto the target ring (radius = rT at impact, held there during the grace) */
    var rC = rT + TELE_V * Math.max(0, tip);
    ctx.globalAlpha = fade * (phase === "wait" ? 0.7 : 1);
    ctx.lineWidth = phase === "perfect" ? 5 : (phase === "good" ? 3.6 : 2.6);
    ctx.shadowBlur = phase === "wait" ? 8 : 22 + 6 * pulse;
    ctx.beginPath(); ctx.arc(tx, ty, Math.max(1.5, rC), 0, TAU); ctx.stroke();

    /* impact dot */
    ctx.shadowBlur = 0;
    ctx.fillStyle = rgba(rgb, 0.95);
    ctx.beginPath(); ctx.arc(tx, ty, 2.6, 0, TAU); ctx.fill();
    ctx.restore();
  }

  function drawShards(cx, cy, sc) {
    for (var i = 0; i < shards.length; i++) {
      var s = shards[i];
      var k = s.life / s.max;
      var al = k < 0.55 ? 1 : Math.max(0, 1 - (k - 0.55) / 0.45);
      ctx.save();
      ctx.translate(cx + s.x * sc, cy + s.y * sc);
      ctx.rotate(s.rot);
      ctx.globalAlpha = al;
      ctx.strokeStyle = rgba(s.rgb, 1);
      ctx.shadowColor = rgba(s.rgb, 1); ctx.shadowBlur = 10;
      ctx.lineWidth = Math.max(2.2, s.thick * sc);
      ctx.lineCap = "round";
      ctx.beginPath(); ctx.moveTo(-s.len * sc * 0.5, 0); ctx.lineTo(s.len * sc * 0.5, 0); ctx.stroke();
      ctx.restore();
    }
  }

  function drawBall(cx, cy, sc, ts) {
    var bx = cx + ball.x * sc, by = cy + ball.y * sc;
    var r = BALL_R * sc * (1 + 0.2 * S.ballPulse);
    var rgb = S.hitstop > 0 ? [255, 240, 186] : (S.feintPulse > 0.02 ? [255, 255, 255] : TIERS[S.tier].rgb);
    var tr = ball.tr;
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    for (var i = 0; i < tr.length; i++) {
      var k = (i + 1) / tr.length;
      ctx.fillStyle = rgba(rgb, 0.04 + 0.2 * k * k);
      ctx.beginPath(); ctx.arc(cx + tr[i].x * sc, cy + tr[i].y * sc, r * (0.3 + 0.55 * k), 0, TAU); ctx.fill();
    }
    ctx.restore();
    var G = r * 2.9;
    var g = ctx.createRadialGradient(bx, by, 0, bx, by, G);
    g.addColorStop(0, "rgba(255,255,255,1)");
    g.addColorStop(0.16, rgba(rgb, 1));
    g.addColorStop(0.36, rgba(rgb, 0.9));
    g.addColorStop(0.58, rgba(rgb, 0.3));
    g.addColorStop(0.82, rgba(rgb, 0.07));
    g.addColorStop(1, rgba(rgb, 0));
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(bx, by, G, 0, TAU); ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.95)";
    ctx.beginPath(); ctx.arc(bx, by, r * 0.44, 0, TAU); ctx.fill();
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
      ctx.strokeStyle = rgba(s.rgb, 1);
      ctx.lineWidth = Math.max(1.4, s.lw * (1 - k) * Math.max(0.55, sc / 0.94));
      ctx.beginPath(); ctx.arc(cx + s.x * sc, cy + s.y * sc, Math.max(1, rr), 0, TAU); ctx.stroke();
    }
    for (i = 0; i < parts.length; i++) {
      var p = parts[i];
      var a = 1 - p.life / p.max;
      ctx.globalAlpha = Math.max(0, a) * 0.92;
      ctx.fillStyle = rgba(p.rgb, 1);
      ctx.beginPath(); ctx.arc(cx + p.x * sc, cy + p.y * sc, Math.max(0.8, p.size * sc * (0.5 + 0.5 * a)), 0, TAU); ctx.fill();
    }
    ctx.restore();
    for (i = 0; i < floats.length; i++) {
      var f = floats[i];
      var fa = 1 - f.t / f.dur;
      ctx.save();
      ctx.globalAlpha = Math.max(0, fa);
      var fs = Math.round(clamp((f.big ? 19 : 14) * (sc / 0.94), 12, 26));
      ctx.font = "900 " + fs + "px system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif";
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.lineWidth = 3.5; ctx.strokeStyle = "rgba(0,0,0,0.65)";
      ctx.strokeText(f.text, cx + f.x * sc, cy + f.y * sc);
      ctx.fillStyle = rgba(f.rgb, 1);
      ctx.fillText(f.text, cx + f.x * sc, cy + f.y * sc);
      ctx.restore();
    }
  }

  /* white-gold burst glow at the impact point while the hitstop holds (under the sparks) */
  function drawHitGlow(cx, cy, sc) {
    if (!(S.hitstop > 0 && S.hitstopFx > 0.01)) return;
    var k = 1 - S.hitstop / HITSTOP;
    var ix = cx + S.lastImpact.x * sc, iy = cy + S.lastImpact.y * sc;
    var rr = Math.min(W, H) * (0.11 + 0.34 * k);
    var gg = ctx.createRadialGradient(ix, iy, 0, ix, iy, rr);
    gg.addColorStop(0, "rgba(255,248,214," + (0.72 * (1 - k * 0.55)).toFixed(3) + ")");
    gg.addColorStop(0.26, "rgba(255,226,130," + (0.34 * (1 - k * 0.55)).toFixed(3) + ")");
    gg.addColorStop(0.62, "rgba(255,206,80," + (0.1 * (1 - k * 0.55)).toFixed(3) + ")");
    gg.addColorStop(1, "rgba(255,210,77,0)");
    ctx.fillStyle = gg;
    ctx.fillRect(0, 0, W, H);
    /* frozen white-gold shockwave rings during the hitstop */
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    var r1 = Math.min(W, H) * (0.055 + 0.3 * k);
    ctx.strokeStyle = "rgba(255,232,150," + (0.95 * (1 - k * 0.55)).toFixed(3) + ")";
    ctx.lineWidth = 7 * (1 - k * 0.5) + 1.5;
    ctx.shadowColor = "#ffe9a0"; ctx.shadowBlur = 26;
    ctx.beginPath(); ctx.arc(ix, iy, r1, 0, TAU); ctx.stroke();
    ctx.strokeStyle = "rgba(255,255,255," + (0.85 * (1 - k * 0.75)).toFixed(3) + ")";
    ctx.lineWidth = 3.5 * (1 - k * 0.4) + 1;
    ctx.shadowBlur = 14;
    ctx.beginPath(); ctx.arc(ix, iy, r1 * 0.62, 0, TAU); ctx.stroke();
    ctx.restore();
  }

  function drawMissBanner(cx, cy) {
    /* MISS banner */
    if (S.mode === "miss") {
      var m = clamp(S.missT / RETRY_DELAY, 0, 1);
      ctx.save();
      ctx.globalAlpha = 1 - Math.pow(m, 3) * 0.65;
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      var fs = Math.round(clamp(Math.min(W, H) * 0.14, 36, 68));
      ctx.font = "900 " + fs + "px system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif";
      ctx.lineWidth = 7; ctx.strokeStyle = "rgba(0,0,0,0.6)";
      ctx.strokeText(t("miss_big"), cx, cy - fs * 0.38);
      ctx.fillStyle = "#ff4d6a"; ctx.shadowColor = "#ff4d6a"; ctx.shadowBlur = 28;
      ctx.fillText(t("miss_big"), cx, cy - fs * 0.38);
      ctx.shadowBlur = 0;
      ctx.font = "800 " + Math.round(fs * 0.3) + "px system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif";
      ctx.fillStyle = "#ffd9de";
      ctx.fillText(t(S.missKind === "early" ? "miss_early" : "miss_late"), cx, cy + fs * 0.28);
      ctx.font = "700 " + Math.round(fs * 0.24) + "px system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif";
      ctx.fillStyle = "#c9d4ea";
      ctx.fillText(t("miss_score", { score: fmt(S.score), best: fmt(Math.max(S.best.score, S.score)) }), cx, cy + fs * 0.58);
      if (S.newBest) {
        ctx.font = "900 " + Math.round(fs * 0.26) + "px system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif";
        ctx.fillStyle = "#ffd24d";
        ctx.fillText(t("new_best"), cx, cy + fs * 0.86);
      }
      ctx.restore();
    }
  }

  function render(ts) {
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    var shx = 0, shy = 0;
    if (S.shake > 0.05) { shx = (Math.random() * 2 - 1) * S.shake; shy = (Math.random() * 2 - 1) * S.shake; }
    var cx = CX + shx, cy = CY + shy, sc = SC;
    var tier = TIERS[S.tier];
    ctx.fillStyle = bgGrad || "#04060d";
    ctx.fillRect(0, 0, W, H);
    drawStars(ts);

    var glow = ctx.createRadialGradient(cx, cy, sc * 30, cx, cy, sc * 560);
    glow.addColorStop(0, rgba(tier.rgb, 0.06 + 0.02 * S.tier));
    glow.addColorStop(0.6, rgba(tier.rgb, 0.05 + 0.02 * S.tier));
    glow.addColorStop(1, rgba(tier.rgb, 0));
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, W, H);

    var A = S.A * sc;
    drawArena(cx, cy, A, tier, ts);
    drawTelegraph(cx, cy, sc, ts);
    drawHitGlow(cx, cy, sc);

    drawShards(cx, cy, sc);
    if (S.mode !== "miss") drawBall(cx, cy, sc, ts);
    drawParticles(cx, cy, sc);
    if (S.mode === "miss") drawMissBanner(cx, cy);

    /* flashes */
    if (S.flashGold > 0.01) {
      ctx.fillStyle = "rgba(255,224,130," + Math.min(0.09, S.flashGold * 0.09).toFixed(3) + ")";
      ctx.fillRect(0, 0, W, H);
    }
    if (S.flashGreen > 0.01) {
      ctx.fillStyle = "rgba(182,243,92," + Math.min(0.16, S.flashGreen * 0.16).toFixed(3) + ")";
      ctx.fillRect(0, 0, W, H);
    }
    if (S.flashCrimson > 0.01) {
      ctx.fillStyle = "rgba(255,40,72," + Math.min(0.46, S.flashCrimson * 0.44).toFixed(3) + ")";
      ctx.fillRect(0, 0, W, H);
    }
    if (tier && S.tier >= 2) {
      var vg = ctx.createRadialGradient(cx, cy, Math.min(W, H) * 0.3, cx, cy, Math.max(W, H) * 0.74);
      vg.addColorStop(0, rgba(tier.rgb, 0));
      vg.addColorStop(1, rgba(tier.rgb, 0.08 + 0.04 * S.tier));
      ctx.fillStyle = vg;
      ctx.fillRect(0, 0, W, H);
    }
  }

  /* ================================================================ main loop */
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

  /* ================================================================ input */
  function isUiTarget(e) {
    var tg = e.target;
    return !!(tg && tg.closest && tg.closest("button, a"));
  }
  stageWrap.addEventListener("pointerdown", function (e) {
    if (isUiTarget(e)) return;
    e.preventDefault();
    onTap();
  }, { passive: false });
  stageWrap.addEventListener("contextmenu", function (e) { e.preventDefault(); });

  window.addEventListener("keydown", function (e) {
    if (e.repeat) return;
    var k = e.key;
    if (k === " " || k === "Spacebar" || k === "Enter" || e.code === "Space" || e.code === "Enter") {
      if (e.target && e.target.closest && e.target.closest("button, a")) return;   // focused UI buttons keep their click
      e.preventDefault();
      onTap();
    }
  });

  btnPlay.addEventListener("click", function () { ensureAudio(); startRun(); });
  btnShare.addEventListener("click", function () { copyShare(); });
  btnMute.addEventListener("click", function () { toggleMute(); });
  document.querySelectorAll(".lang-switch button").forEach(function (b) {
    b.addEventListener("click", function () { ensureAudio(); audioClick(); setLang(b.getAttribute("data-lang")); });
  });
  window.addEventListener("resize", onResize);
  window.addEventListener("orientationchange", function () { setTimeout(function () { measureAndResize(true); }, 250); });

  /* ================================================================ mute / lang / VIP */
  function applyMuteUi() {
    btnMute.textContent = S.muted ? "🔇" : "🔊";
    btnMute.setAttribute("aria-pressed", S.muted ? "true" : "false");
    btnMute.setAttribute("aria-label", S.muted ? "Unmute sound" : "Mute sound");
    if (master && actx) {
      try { master.gain.setTargetAtTime(S.muted ? 0 : 0.5, actx.currentTime, 0.01); } catch (_) { master.gain.value = S.muted ? 0 : 0.5; }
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
    hudCache = {}; pillCache = "";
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
  window.__parry = {
    state: function () {
      var tip = timeToImpact();
      return {
        mode: S.mode, score: S.score, streak: S.streak, parries: S.parries, perfects: S.perfects, goods: S.goods,
        tier: S.tier, tierColor: TIERS[S.tier].c, tierName: tierName(S.tier),
        speed: S.speed, speedMult: S.speed / BASE_SPEED,
        A: S.A, amin: aminOf(S.tier), hitstop: S.hitstop, missT: S.missT, missKind: S.missKind,
        lastGrade: S.lastGrade, lastPts: S.lastPts, newBest: S.newBest,
        ball: { x: ball.x, y: ball.y, r: BALL_R, speed: Math.hypot(vel.x, vel.y) },
        target: { x: tgt.x, y: tgt.y, wall: tgt.wall },
        tip: tip,
        postGrace: tip < 0,
        windows: { perfect: PERFECT_W, good: GOOD_W, grace: POST_GRACE },
        tele: { visible: tip >= -POST_GRACE && tip <= 0.5, phase: telePhase(tip) },
        feintActive: !!(feint && !feint.done), feintDone: !!(feint && feint.done),
        lang: S.lang, muted: S.muted, best: S.best, shareText: buildShareText(),
        W: W, H: H, CX: CX, CY: CY, SC: SC
      };
    },
    timeToImpact: timeToImpact,
    start: startRun,
    tap: onTap,
    /* move the ball along its flight line so time-to-impact equals t seconds
     * (t < 0: park it on the wall with |t| seconds of post-impact grace already elapsed) */
    setTimeToImpact: function (t) {
      if (S.mode !== "playing") return -1;
      var tt = Number(t);
      if (tt < 0) {
        S.postT = clamp(-tt, 0.0001, POST_GRACE);
        ball.x = tgt.x; ball.y = tgt.y;
        ball.tr.length = 0;
        return timeToImpact();
      }
      var sp = Math.hypot(vel.x, vel.y) || 1;
      var ux = vel.x / sp, uy = vel.y / sp;
      var want = Math.max(0.001, tt * sp);
      S.postT = 0;
      ball.x = clamp(tgt.x - ux * want, -(S.A - BALL_R), S.A - BALL_R);
      ball.y = clamp(tgt.y - uy * want, -(S.A - BALL_R), S.A - BALL_R);
      ball.tr.length = 0;
      approachStart = S.time - (approachDur - timeToImpact());
      return timeToImpact();
    },
    /* resolve a parry directly (bypasses the timing window) */
    forceParry: function (grade) {
      if (S.mode !== "playing") return false;
      parry(grade === "good" ? "good" : "perfect");
      return true;
    },
    /* jump to a streak/tier state (same arena bound as that tier) */
    setStreak: function (n) {
      n = Math.max(0, n | 0);
      if (S.mode !== "playing") startRun();
      S.parries = n; S.streak = n; S.perfects = n; S.goods = 0;
      S.tier = tierOf(n); S.speed = speedOf(n); S.A = aminOf(S.tier);
      S.score = 120 * n;
      S.hitstop = 0; S.missT = 0; feint = null;
      var w = tgt.wall || "left";
      placeOnWall(w, 0, S.A);
      ball.tr.length = 0;
      pickNextTarget(w);
      launchToTarget();
      commitScore();
      hudCache = {}; pillCache = "";
      syncHud();
      return n;
    },
    armFeint: function (ratio) {
      if (S.mode !== "playing") return false;
      feint = { at: Math.max(0.01, approachDur * (ratio == null ? 0.25 : ratio)), done: false };
      return true;
    },
    skipMiss: function () { if (S.mode === "miss") { startRun(); return true; } return false; },
    clearFx: function () { parts.length = 0; shocks.length = 0; floats.length = 0; shards.length = 0; S.flashGold = 0; S.flashGreen = 0; S.flashCrimson = 0; S.shake = 0; return true; },
    goTitle: function () { setupDemo(); elTitle.hidden = false; elHint.hidden = true; }
  };

  boot();
})();
