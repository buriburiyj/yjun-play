/* Split Ball Breaker — standalone arcade game (Yjun Play · gameit-02 "Every Wall Hit Doubles It")
 * 1 ball → every wall hit splits it → 1 → 2 → 4 → … → 2,048 (capped, spatial-grid block physics).
 * No login, no libraries, pure canvas + Web Audio API procedural SFX. */
(function () {
  "use strict";

  /* ================================================================ i18n */
  var STR = {
    en: {
      hub: "Yjun Play",
      kicker: "YJUN PLAY ARCADE",
      tagline: "Every wall hit doubles the ball.",
      title_desc: "Drag and release to launch. Walls double the ball — 1 → 2 → 4 → … → 2,048. Smash every numbered block and the core before time runs out!",
      how1: "👆 Drag & release to aim",
      how2: "💥 Walls double the ball",
      how3: "🎯 Break bricks & core",
      play: "PLAY",
      play_sub: "Free · No sign-up",
      best_none: "BEST — No record yet",
      best_line: "BEST · Stage {stage} · {balls} balls · {score} pts",
      stage: "STAGE", balls: "BALLS", score: "SCORE",
      aim_hint: "Drag & release to launch — or just tap",
      paused: "PAUSED",
      pause_sub: "Stage {stage} · ×{balls} balls · {score} pts",
      resume: "Resume",
      restart: "Restart run",
      hub_btn: "← Yjun Play hub",
      clear_title: "STAGE {n} CLEAR!",
      clear_sub: "Vortex cleared — on to the next stage!",
      over_title: "TIME'S UP!",
      over_sub: "The blocks held on this time — go again!",
      stat_peak: "Peak balls", stat_stage: "Stage reached", stat_time: "Time", stat_score: "Score",
      bonus: "⏱ Time bonus +{b} · 🌀 Clear bonus +{c}",
      next_stage: "Next Stage →",
      play_again: "Play Again",
      new_best: "🎉 New personal best!",
      share_btn: "📋 Copy share text",
      share_copied: "Copied! Paste it to a friend.",
      share_fail: "Copy failed — long-press the text below to copy.",
      share_text: "I hit {balls} balls on Stage {stage} in Split Ball Breaker — beat me! {url}",
      toast_stage: "Stage {n} cleared!",
      foot: "Split Ball Breaker · Yjun Play · gameit-02 “Every Wall Hit Doubles It”",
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
      tagline: "벽에 부딪힐 때마다 공이 2배로.",
      title_desc: "드래그했다 놓아서 발사! 벽에 부딪힐 때마다 공이 1 → 2 → 4 → … → 2,048개로 불어난다. 시간이 다 되기 전에 번호 블록과 코어를 전부 부숴라!",
      how1: "👆 드래그 후 놓아서 조준",
      how2: "💥 벽에 닿으면 공 2배",
      how3: "🎯 블록과 코어 격파",
      play: "PLAY",
      play_sub: "무료 · 가입 없음",
      best_none: "최고 기록 — 아직 없음",
      best_line: "최고 기록 · 스테이지 {stage} · 공 {balls}개 · {score}점",
      stage: "스테이지", balls: "공", score: "점수",
      aim_hint: "드래그 후 놓아서 발사 — 탭만 해도 OK",
      paused: "일시정지",
      pause_sub: "스테이지 {stage} · 공 ×{balls} · {score}점",
      resume: "계속하기",
      restart: "처음부터",
      hub_btn: "← Yjun Play 허브",
      clear_title: "스테이지 {n} 클리어!",
      clear_sub: "소용돌이로 정리 완료 — 다음 스테이지로!",
      over_title: "시간 초과!",
      over_sub: "이번엔 블록이 버텼다 — 한 번 더!",
      stat_peak: "최대 공", stat_stage: "도달 스테이지", stat_time: "시간", stat_score: "점수",
      bonus: "⏱ 시간 보너스 +{b} · 🌀 클리어 보너스 +{c}",
      next_stage: "다음 스테이지 →",
      play_again: "다시 도전",
      new_best: "🎉 개인 최고 기록 갱신!",
      share_btn: "📋 공유 문구 복사",
      share_copied: "복사 완료! 친구한테 붙여넣어 보내.",
      share_fail: "복사 실패 — 아래 문구를 길게 눌러 복사해.",
      share_text: "분열 공 브레이커에서 스테이지 {stage}까지 가서 공 {balls}개를 만들었다 — 이겨봐! {url}",
      toast_stage: "스테이지 {n} 클리어!",
      foot: "분열 공 브레이커 · Yjun Play · gameit-02 “Every Wall Hit Doubles It”",
      yt: "▶ Yjun Lab",
      vip_chip_title: "VIP 모드 · 광고·홍보 숨김",
      vip_msg_invalid: "VIP 링크를 찾을 수 없어요. 일반 모드로 계속 플레이할 수 있어요.",
      vip_msg_used: "이 VIP 링크는 이미 다른 기기에서 사용됐어요. 일반 모드로 계속 플레이할 수 있어요.",
      vip_msg_expired: "VIP 링크가 만료됐어요. 일반 모드로 계속 플레이할 수 있어요.",
      vip_msg_revoked: "이 VIP 링크는 회수됐어요. 일반 모드로 계속 플레이할 수 있어요."
    }
  };

  /* ================================================================ constants */
  var MAX_BALLS = 2048;
  var DEMO_CAP = 36;
  var MAX_GEN = 12;
  var HUES = [188, 300, 88, 45, 265, 340, 160, 210, 15, 120, 320, 55, 75];
  var PENTA = [0, 2, 4, 7, 9];
  var CELL = 64;

  /* ================================================================ state */
  var S = {
    mode: "title",          // title (attract demo) | aim | playing | clear | result | paused
    prevMode: null,
    resultKind: "",
    stage: 1,
    score: 0,
    peak: 1,
    runTime: 0,
    timeLeft: 16,
    stageTime: 16,
    bonusTime: 0,
    bonusClear: 0,
    demoClock: 0,
    clearT: 0,
    hitstop: 0,
    shake: 0,
    flash: 0,
    mile: 1,
    maxFlag: false,
    dragging: false,
    aimX: 0, aimY: 0, hasAim: false,
    lang: "en",
    muted: false,
    newBest: false,
    best: { stage: 0, peak: 0, score: 0, time: 0 }
  };

  /* ================================================================ dom */
  function $(id) { return document.getElementById(id); }
  var canvas = $("game");
  var ctx = canvas.getContext("2d", { alpha: false });
  var stageWrap = $("stageWrap");
  var elTitle = $("titleScreen"), elPause = $("pauseScreen"), elResult = $("resultScreen");
  var elAimHint = $("aimHint"), elToast = $("toast");
  var btnPause = $("pauseBtn"), btnMute = $("muteBtn");

  var W = 390, H = 640, DPR = 1;
  var ballSprites = [];
  var stars = [];
  var bgGrad = null;

  /* world */
  var balls = [];
  var blocks = [];
  var bumpers = [];
  var particles = [];
  var rings = [];
  var floaters = [];
  var cells = [];
  var gridCols = 0, gridRows = 0;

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
  function baseSpeed() { return Math.max(440, Math.min(600, W * 1.28)); }
  function spawnY() { return H - Math.max(40, H * 0.07); }
  function ballRadius(gen) {
    var base = clamp(W / 36, 9, 12.5);
    var minR = W < 420 ? 3.1 : 3.4;
    return Math.max(minR, base * Math.pow(0.8, gen));
  }
  function hueIdx(gen) { return Math.min(gen, HUES.length - 1); }
  function hueOf(gen) { return HUES[hueIdx(gen)]; }

  function showToast(msg) {
    if (!elToast) return;
    elToast.textContent = msg;
    elToast.hidden = false;
    elToast.style.animation = "none";
    void elToast.offsetWidth;
    elToast.style.animation = "";
    clearTimeout(showToast._tm);
    showToast._tm = setTimeout(function () { elToast.hidden = true; }, 1600);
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
  function splitFreq(count) {
    var k = Math.max(0, Math.floor(Math.log(Math.max(1, count)) / Math.LN2));
    var oct = Math.min(4, Math.floor(k / 5));
    var semi = PENTA[k % 5];
    return 261.63 * Math.pow(2, (semi + oct * 12) / 12);
  }
  function audioSplit(count) {
    if (!sfxOk("split", 48)) return;
    var f = splitFreq(count);
    tone(f, 0.10, "sine", 0.16);
    tone(f * 2, 0.055, "triangle", 0.05);
    noise(0.03, 2400, 900, 0.022, 2);
  }
  function audioWall() { if (sfxOk("wall", 70) && balls.length <= 4) tone(150, 0.04, "triangle", 0.06); }
  function audioBrickHit() { if (sfxOk("bhit", 40)) { tone(190 + Math.random() * 60, 0.05, "triangle", 0.085, 120); noise(0.03, 1200, 500, 0.035, 1.5); } }
  function audioShatter() { if (sfxOk("shat", 42)) { noise(0.16, 1400, 180, 0.2, 0.9); tone(92, 0.12, "sine", 0.11, 50); } }
  function audioShield() { if (sfxOk("shield", 42)) { tone(980, 0.09, "sine", 0.1, 1480); noise(0.04, 3200, 1600, 0.035, 3); } }
  function audioCoreBreak() { if (!actx) return; noise(0.42, 900, 70, 0.28, 0.8); tone(64, 0.38, "sine", 0.24, 38); tone(240, 0.2, "sawtooth", 0.05, 80, 0.02); }
  function audioGold() { if (!actx) return; [1046.5, 1318.5, 1568].forEach(function (f, i) { tone(f, 0.16, "triangle", 0.13, null, i * 0.06); }); }
  function audioLaunch() { if (sfxOk("launch", 80)) { tone(220, 0.14, "sine", 0.14, 540); noise(0.08, 800, 2600, 0.045, 2); } }
  function audioClear() { if (!actx) return; [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach(function (f, i) { tone(f, 0.24, "triangle", 0.14, null, i * 0.075); tone(f * 2, 0.12, "sine", 0.045, null, i * 0.075); }); }
  function audioOver() { if (!actx) return; [392, 329.63, 261.63, 196].forEach(function (f, i) { tone(f, 0.3, "triangle", 0.15, null, i * 0.13); }); }
  function audioClick() { if (sfxOk("click", 40)) tone(620, 0.035, "square", 0.045); }

  /* ================================================================ sprites / canvas sizing */
  function buildSprites() {
    ballSprites = HUES.map(function (h) {
      var c = document.createElement("canvas");
      c.width = 64; c.height = 64;
      var g = c.getContext("2d");
      var gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
      gr.addColorStop(0, "rgba(255,255,255,1)");
      gr.addColorStop(0.14, "hsla(" + h + ",100%,88%,1)");
      gr.addColorStop(0.30, "hsla(" + h + ",100%,62%,0.95)");
      gr.addColorStop(0.55, "hsla(" + h + ",100%,58%,0.38)");
      gr.addColorStop(1, "hsla(" + h + ",100%,55%,0)");
      g.fillStyle = gr;
      g.fillRect(0, 0, 64, 64);
      return c;
    });
  }
  function buildStars() {
    stars = [];
    for (var i = 0; i < 44; i++) {
      stars.push({ x: Math.random() * W, y: Math.random() * H, r: rand(0.6, 1.9), p: Math.random() * 6.28, s: rand(0.5, 1.4) });
    }
  }
  function buildBgGrad() {
    bgGrad = ctx.createLinearGradient(0, 0, 0, H);
    bgGrad.addColorStop(0, "#0a1124");
    bgGrad.addColorStop(0.55, "#070b18");
    bgGrad.addColorStop(1, "#04060e");
  }

  var resizeTimer = null;
  function measureAndResize(forceLayout) {
    var cw = Math.max(220, stageWrap.clientWidth);
    var ch = Math.max(260, stageWrap.clientHeight);
    var dw = Math.abs(cw - W), dh = Math.abs(ch - H);
    if (!forceLayout && dw < 2 && dh < 90) return;
    var oldW = W;
    W = cw; H = ch;
    DPR = Math.min(1.5, window.devicePixelRatio || 1);
    canvas.width = Math.round(W * DPR);
    canvas.height = Math.round(H * DPR);
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    buildBgGrad();
    buildStars();
    if (!ballSprites.length) buildSprites();
    if (forceLayout || Math.abs(oldW - W) >= 2) layoutWorld();
  }
  function onResize() {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(function () { measureAndResize(false); }, 120);
  }

  /* ================================================================ world building */
  function newBall(x, y, vx, vy, gen) {
    return { x: x, y: y, vx: vx, vy: vy, gen: gen, r: ballRadius(gen), tr: [x, y, x, y, x, y] };
  }

  function buildGrid() {
    gridCols = Math.max(1, Math.ceil(W / CELL));
    gridRows = Math.max(1, Math.ceil(H / CELL));
    cells = new Array(gridCols * gridRows);
    for (var i = 0; i < cells.length; i++) cells[i] = [];
    var pad = 16;
    for (var bi = 0; bi < blocks.length; bi++) {
      var bl = blocks[bi];
      var x0 = clamp(Math.floor((bl.x - pad) / CELL), 0, gridCols - 1);
      var x1 = clamp(Math.floor((bl.x + bl.w + pad) / CELL), 0, gridCols - 1);
      var y0 = clamp(Math.floor((bl.y - pad) / CELL), 0, gridRows - 1);
      var y1 = clamp(Math.floor((bl.y + bl.h + pad) / CELL), 0, gridRows - 1);
      for (var gy = y0; gy <= y1; gy++) {
        for (var gx = x0; gx <= x1; gx++) cells[gy * gridCols + gx].push(bi);
      }
    }
  }

  function buildStage(n) {
    S.stage = n;
    S.stageTime = Math.max(8, 16 - (n - 1) * 0.45);
    S.timeLeft = S.stageTime;
    S.demoClock = 0;
    S.clearT = 0;
    S.hitstop = 0;
    S.shake = 0;
    S.flash = 0;
    S.dragging = false;
    S.hasAim = false;
    S.mile = 1;
    S.maxFlag = false;
    balls.length = 0;
    blocks.length = 0;
    bumpers.length = 0;
    particles.length = 0;
    rings.length = 0;
    floaters.length = 0;

    var padX = 12;
    var cols = W < 400 ? 4 : 5;
    var gap = W < 400 ? 7 : 8;
    var brickW = (W - padX * 2 - gap * (cols - 1)) / cols;
    var brickH = clamp(H * 0.05, 22, 30);
    var rows = Math.min(5, 2 + Math.floor(n / 2));
    var gridTop = Math.max(16, H * 0.055);

    function cellRect(r, c) {
      return { x: padX + c * (brickW + gap), y: gridTop + r * (brickH + gap), w: brickW, h: brickH };
    }

    /* --- core (always present, center of the top row) --- */
    var coreCols = cols % 2 === 0 ? 2 : 3;
    var coreColStart = cols % 2 === 0 ? (cols - coreCols) / 2 : 1;
    var coreW = coreCols * brickW + (coreCols - 1) * gap;
    var coreH = brickH * 1.25;
    var coreX = padX + coreColStart * (brickW + gap);
    /* --- difficulty budget: HP budget grows ~ n^1.3 so the exponential swarm is outpaced --- */
    var totalHp;
    if (n === 1) totalHp = 16;
    else if (n === 2) totalHp = 42;
    else totalHp = Math.round(100 * n * n * rand(0.92, 1.08));
    var coreHp = n === 1 ? 6 : Math.max(8, Math.round(totalHp * 0.22));
    var coreShield = n >= 3 ? Math.max(4, Math.round(totalHp * 0.08)) : 0;
    blocks.push({
      type: "core", x: coreX, y: gridTop, w: coreW, h: coreH,
      hp: coreHp, maxHp: coreHp, shield: coreShield, maxShield: coreShield,
      hue: 45, alive: true, flash: 0
    });

    /* --- bricks --- */
    var corePad = { x: coreX - 3, y: gridTop - 3, w: coreW + 6, h: coreH + 6 };
    var placedGold = false;
    var brickCells = [];
    for (var r = 0; r < rows; r++) {
      for (var c = 0; c < cols; c++) {
        var cr = cellRect(r, c);
        var hitCore = !(cr.x + cr.w <= corePad.x || cr.x >= corePad.x + corePad.w || cr.y + cr.h <= corePad.y || cr.y >= corePad.y + corePad.h);
        if (hitCore) continue;
        if (Math.random() > 0.9) continue;
        brickCells.push({ r: r, c: c, rect: cr });
      }
    }
    if (brickCells.length < 4) {
      /* guarantee a minimum layout */
      for (var r2 = 0; r2 < rows && brickCells.length < 6; r2++) {
        for (var c2 = 0; c2 < cols && brickCells.length < 6; c2++) {
          var cr2 = cellRect(r2, c2);
          var dup = brickCells.some(function (o) { return o.r === r2 && o.c === c2; });
          var hitCore2 = !(cr2.x + cr2.w <= corePad.x || cr2.x >= corePad.x + corePad.w || cr2.y + cr2.h <= corePad.y || cr2.y >= corePad.y + corePad.h);
          if (!dup && !hitCore2) brickCells.push({ r: r2, c: c2, rect: cr2 });
        }
      }
    }
    /* gold bonus core (stage 2+): replaces one brick in a lower row */
    if (n >= 2 && brickCells.length) {
      var goldCands = brickCells.filter(function (o) { return o.r >= Math.min(1, rows - 1); });
      if (!goldCands.length) goldCands = brickCells;
      var gi = goldCands[Math.floor(Math.random() * goldCands.length)];
      gi.gold = true;
      placedGold = true;
    }
    var brickBudget = Math.max(4, totalHp - coreHp - coreShield);
    var perHp = Math.max(1, Math.round(brickBudget / Math.max(1, brickCells.length)));
    for (var k = 0; k < brickCells.length; k++) {
      var cell = brickCells[k];
      var bx = cell.rect.x, by = cell.rect.y;
      if (cell.gold) {
        blocks.push({ type: "gold", x: bx, y: by, w: brickW, h: brickH, hp: 1, maxHp: 1, shield: 0, maxShield: 0, hue: 45, alive: true, flash: 0 });
        continue;
      }
      var hp = perHp + (Math.random() < 0.22 ? 1 : 0);
      var hue = [188, 262, 310, 345, 45, 88][Math.min(cell.r, 5)];
      blocks.push({ type: "brick", x: bx, y: by, w: brickW, h: brickH, hp: hp, maxHp: hp, shield: 0, maxShield: 0, hue: hue, alive: true, flash: 0 });
    }

    /* --- moving bumpers (stage 2+) --- */
    if (n >= 2) {
      var gridBottom = gridTop + rows * (brickH + gap);
      var zoneTop = gridBottom + 24;
      var zoneBot = H - 130;
      if (zoneBot - zoneTop < 30) zoneBot = zoneTop + 30;
      var bcount = Math.min(3, Math.floor(n / 2));
      var fracs = bcount === 1 ? [0.5] : (bcount === 2 ? [0.3, 0.7] : [0.22, 0.5, 0.78]);
      var br = clamp(W * 0.05, 15, 22);
      for (var bi2 = 0; bi2 < bcount; bi2++) {
        var baseX = W * fracs[bi2];
        var range = Math.min(W * 0.16, baseX - br - 6, W - baseX - br - 6);
        if (range < 4) range = 4;
        var by2 = zoneTop + (zoneBot - zoneTop) * (bcount === 1 ? 0.5 : (bi2 % 2 === 0 ? 0.32 : 0.68));
        bumpers.push({
          baseX: baseX, x: baseX, y: by2, r: br, range: range,
          speed: 0.9 + n * 0.07 + bi2 * 0.13, phase: Math.random() * 6.28, flash: 0
        });
      }
    }

    buildGrid();

    /* --- player ball at spawn (waiting for aim) --- */
    balls.push(newBall(W / 2, spawnY(), 0, 0, 0));
    S.peak = Math.max(S.peak, 1);
  }

  function setupDemo() {
    S.mode = "title";
    S.stage = 2;
    buildStage(2);
    /* demo tuning: lighter targets, quick churn behind the title card */
    for (var i = 0; i < blocks.length; i++) {
      blocks[i].hp = Math.min(blocks[i].hp, 2);
      blocks[i].maxHp = blocks[i].hp;
      blocks[i].shield = 0;
      blocks[i].flash = 0;
    }
    S.stage = 1; /* HUD shows stage 1 during attract */
    var sp = baseSpeed() * 0.92;
    var ang = -Math.PI / 2 + rand(-0.35, 0.35);
    var b = balls[0];
    b.vx = Math.cos(ang) * sp;
    b.vy = Math.sin(ang) * sp;
    S.demoClock = 0;
    S.peak = 1;
    S.score = 0;
    S.runTime = 0;
    S.timeLeft = 16;
    S.stageTime = 16;
  }

  /* ================================================================ fx spawners */
  function burst(x, y, hue, count, power, size) {
    if (particles.length > 900) return;
    for (var i = 0; i < count; i++) {
      var a = Math.random() * 6.2832;
      var sp = rand(0.25, 1) * power;
      particles.push({
        x: x, y: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - power * 0.25,
        life: 0, max: rand(0.35, 0.75), size: size * rand(0.5, 1.25), hue: hue + rand(-14, 14)
      });
    }
  }
  function shockRing(x, y, maxR, hue) {
    if (rings.length > 24) rings.shift();
    rings.push({ x: x, y: y, r: 4, maxR: maxR, life: 0, dur: 0.38, hue: hue });
  }
  function floatText(x, y, text, hue, size) {
    if (floaters.length > 40) floaters.shift();
    floaters.push({ x: x, y: y, text: text, hue: hue, size: size || 14, life: 0, dur: 0.85 });
  }

  /* ================================================================ scoring / best */
  function addScore(v) {
    if (S.mode === "title" || S.mode === "result") return;
    S.score += v;
  }
  function updatePeak() {
    if ((S.mode === "playing" || S.mode === "clear") && balls.length > S.peak) S.peak = balls.length;
  }
  function bestText() {
    if (!S.best.stage) return t("best_none");
    return t("best_line", { stage: S.best.stage, balls: fmt(S.best.peak), score: fmt(S.best.score) });
  }
  function refreshTitleBest() {
    var el = $("titleBest");
    if (el) el.textContent = bestText();
  }
  function updateBest() {
    var nb = false;
    if (S.stage > S.best.stage) nb = true;
    if (S.peak > S.best.peak) nb = true;
    if (S.score > S.best.score) nb = true;
    if (nb) {
      S.best = {
        stage: Math.max(S.best.stage, S.stage),
        peak: Math.max(S.best.peak, S.peak),
        score: Math.max(S.best.score, S.score),
        time: Math.max(S.best.time, Math.round(S.runTime * 10) / 10)
      };
      try { localStorage.setItem("sbb_best_v1", JSON.stringify(S.best)); } catch (_) {}
      refreshTitleBest();
    }
    S.newBest = nb;
  }

  /* ================================================================ splits */
  function milestoneCheck(x, y) {
    var n = balls.length;
    while (S.mile * 2 <= n && S.mile < MAX_BALLS) {
      S.mile *= 2;
      if (S.mode === "playing" || S.mode === "clear") {
        floatText(x, y - 8, "×" + fmt(S.mile), 48, S.mile >= 1024 ? 20 : 16);
        if (S.mile === MAX_BALLS && !S.maxFlag) {
          S.maxFlag = true;
          floatText(W / 2, H * 0.34, "MAX ×2,048!", 300, 24);
          S.shake = Math.max(S.shake, 8);
        }
      }
    }
  }

  function wallSplit(b) {
    if (S.mode === "paused" || S.mode === "result") return;
    var cap = S.mode === "title" ? DEMO_CAP : MAX_BALLS;
    if (balls.length >= cap) return;

    var ng = Math.min(MAX_GEN, b.gen + 1);
    var sp = Math.hypot(b.vx, b.vy) || baseSpeed();
    sp *= rand(0.98, 1.09);
    sp = Math.min(sp, baseSpeed() * 1.32);

    /* keep the original, normalized to sp */
    var ol = Math.hypot(b.vx, b.vy) || 1;
    b.vx = b.vx / ol * sp;
    b.vy = b.vy / ol * sp;

    var ang = (Math.random() < 0.5 ? -1 : 1) * rand(0.14, 0.34);
    var cs = Math.cos(ang), sn = Math.sin(ang);
    var nvx = b.vx * cs - b.vy * sn;
    var nvy = b.vx * sn + b.vy * cs;
    var nl = Math.hypot(nvx, nvy) || 1;
    nvx = nvx / nl * sp; nvy = nvy / nl * sp;

    var child = newBall(b.x + nvx / sp * 1.2, b.y + nvy / sp * 1.2, nvx, nvy, ng);
    b.gen = ng; b.r = ballRadius(ng);
    balls.push(child);

    if (S.mode === "playing" || S.mode === "clear" || S.mode === "title") {
      shockRing(b.x, b.y, 20, hueOf(ng));
      burst(b.x, b.y, hueOf(ng), S.mode === "title" ? 2 : 4, 90, 2.2);
    }
    if (S.mode === "playing") {
      audioSplit(balls.length);
      milestoneCheck(b.x, b.y);
      updatePeak();
    } else if (S.mode === "title") {
      if (sfxOk("demoSplit", 120)) tone(splitFreq(balls.length), 0.07, "sine", 0.035);
      milestoneCheck(b.x, b.y);
    }
  }

  function goldTriple(x, y) {
    var cap = S.mode === "title" ? DEMO_CAP : MAX_BALLS;
    var snapshot = balls.length;
    for (var i = 0; i < snapshot && balls.length < cap; i++) {
      var b = balls[i];
      for (var k = 0; k < 2 && balls.length < cap; k++) {
        var ang = (Math.random() < 0.5 ? -1 : 1) * rand(0.28, 0.85);
        var cs = Math.cos(ang), sn = Math.sin(ang);
        var nvx = b.vx * cs - b.vy * sn, nvy = b.vx * sn + b.vy * cs;
        balls.push(newBall(b.x + rand(-2, 2), b.y + rand(-2, 2), nvx, nvy, Math.min(MAX_GEN, b.gen + 1)));
      }
    }
    if (S.mode === "playing") {
      addScore(150);
      audioGold();
      S.flash = Math.max(S.flash, 0.4);
      S.shake = Math.max(S.shake, 7);
      floatText(x, y - 6, "GOLD ×3!", 48, 20);
      shockRing(x, y, 90, 48);
      burst(x, y, 48, 18, 260, 3);
      milestoneCheck(x, y);
      updatePeak();
    }
  }

  /* ================================================================ block damage */
  function destroyBlock(bl) {
    if (!bl.alive) return;
    bl.alive = false;
    bl.flash = 1;
    var cx = bl.x + bl.w / 2, cy = bl.y + bl.h / 2;
    if (bl.type === "core") {
      burst(cx, cy, bl.hue, 26, 320, 3.6);
      shockRing(cx, cy, 120, bl.hue);
      if (S.mode === "playing") {
        var pts = 120 + S.stage * 30 + bl.maxHp * 3;
        addScore(pts);
        floatText(cx, cy, "CORE DOWN! +" + fmt(pts), 45, 18);
        S.hitstop = 0.07;
        S.shake = Math.max(S.shake, 13);
        S.flash = Math.max(S.flash, 0.32);
        audioCoreBreak();
      }
    } else if (bl.type === "gold") {
      burst(cx, cy, 48, 16, 240, 3);
      if (S.mode === "playing" || S.mode === "title") goldTriple(cx, cy);
      else burst(cx, cy, 48, 10, 200, 2.5);
    } else {
      burst(cx, cy, bl.hue, 12 + Math.min(10, bl.maxHp * 2), 220, 2.8);
      shockRing(cx, cy, 46 + bl.maxHp * 4, bl.hue);
      if (S.mode === "playing") {
        addScore(20 + bl.maxHp * 5 + S.stage * 2);
        audioShatter();
        S.shake = Math.max(S.shake, 3.4);
        if (bl.maxHp >= 4) { S.hitstop = Math.max(S.hitstop, 0.028); S.flash = Math.max(S.flash, 0.12); }
      }
    }
  }

  function hitBlock(bl, b, nx, ny) {
    if (!bl.alive) return;
    var cx = b.x - nx * b.r, cy = b.y - ny * b.r;
    if (bl.type === "gold") {
      destroyBlock(bl);
      return;
    }
    if (bl.shield > 0) {
      bl.shield -= 1;
      bl.flash = 1;
      if (S.mode === "playing") {
        addScore(5);
        audioShield();
        burst(cx, cy, 190, 4, 140, 2);
        if (bl.shield === 0) {
          shockRing(bl.x + bl.w / 2, bl.y + bl.h / 2, 100, 190);
          burst(bl.x + bl.w / 2, bl.y + bl.h / 2, 190, 16, 220, 2.6);
          floatText(bl.x + bl.w / 2, bl.y + bl.h / 2 - 6, "SHIELD DOWN", 190, 15);
          S.shake = Math.max(S.shake, 6);
          S.hitstop = Math.max(S.hitstop, 0.03);
        }
      }
      return;
    }
    bl.hp -= 1;
    bl.flash = 1;
    if (bl.hp <= 0) {
      destroyBlock(bl);
    } else if (S.mode === "playing") {
      addScore(6);
      audioBrickHit();
      burst(cx, cy, bl.hue, 3, 120, 2);
    } else if (S.mode === "title") {
      if (sfxOk("demoHit", 90)) tone(260, 0.03, "triangle", 0.03, 180);
    }
    if (S.mode === "playing") checkClear();
  }

  function checkClear() {
    if (S.mode !== "playing") return;
    for (var i = 0; i < blocks.length; i++) {
      if (blocks[i].alive) return;
    }
    stageClear();
  }

  /* ================================================================ collisions */
  function collideRect(b, bl) {
    var r = b.r;
    var nX = b.x < bl.x ? bl.x : (b.x > bl.x + bl.w ? bl.x + bl.w : b.x);
    var nY = b.y < bl.y ? bl.y : (b.y > bl.y + bl.h ? bl.y + bl.h : b.y);
    var dx = b.x - nX, dy = b.y - nY;
    var d2 = dx * dx + dy * dy;
    if (d2 >= r * r) return;
    var nx = 0, ny = 0;
    if (d2 > 0.0001) {
      var d = Math.sqrt(d2);
      nx = dx / d; ny = dy / d;
      b.x = nX + nx * (r + 0.05);
      b.y = nY + ny * (r + 0.05);
    } else {
      var left = b.x - bl.x, right = bl.x + bl.w - b.x;
      var top = b.y - bl.y, bottom = bl.y + bl.h - b.y;
      var m = Math.min(left, right, top, bottom);
      if (m === left) { nx = -1; b.x = bl.x - r - 0.05; }
      else if (m === right) { nx = 1; b.x = bl.x + bl.w + r + 0.05; }
      else if (m === top) { ny = -1; b.y = bl.y - r - 0.05; }
      else { ny = 1; b.y = bl.y + bl.h + r + 0.05; }
    }
    var vn = b.vx * nx + b.vy * ny;
    if (vn < 0) { b.vx -= 2 * vn * nx; b.vy -= 2 * vn * ny; }
    hitBlock(bl, b, nx, ny);
  }

  function checkBlocks(b) {
    if (!gridCols) return;
    var gx = clamp(Math.floor(b.x / CELL), 0, gridCols - 1);
    var gy = clamp(Math.floor(b.y / CELL), 0, gridRows - 1);
    var list = cells[gy * gridCols + gx];
    if (!list) return;
    for (var i = 0; i < list.length; i++) {
      var bl = blocks[list[i]];
      if (bl && bl.alive) collideRect(b, bl);
    }
  }

  function checkBumpers(b) {
    for (var i = 0; i < bumpers.length; i++) {
      var bm = bumpers[i];
      var dx = b.x - bm.x, dy = b.y - bm.y;
      var rr = bm.r + b.r;
      var d2 = dx * dx + dy * dy;
      if (d2 >= rr * rr) continue;
      var d = Math.sqrt(d2);
      var nx = d > 0.01 ? dx / d : 0, ny = d > 0.01 ? dy / d : -1;
      b.x = bm.x + nx * (rr + 0.05);
      b.y = bm.y + ny * (rr + 0.05);
      var vn = b.vx * nx + b.vy * ny;
      if (vn < 0) {
        b.vx -= 2 * vn * nx;
        b.vy -= 2 * vn * ny;
        /* add a kick from the moving bumper */
        b.vx += 40 * Math.cos(bm.phase) * 0.4;
      }
      bm.flash = 1;
      if (S.mode === "playing") {
        addScore(2);
        if (sfxOk("bump", 46)) tone(300, 0.05, "sine", 0.07, 420);
        burst(bm.x + nx * bm.r, bm.y + ny * bm.r, 188, 2, 110, 2);
      }
    }
  }

  function updateBumpers(dt) {
    for (var i = 0; i < bumpers.length; i++) {
      var bm = bumpers[i];
      bm.phase += bm.speed * dt;
      bm.x = bm.baseX + Math.sin(bm.phase) * bm.range;
      if (bm.flash > 0) bm.flash = Math.max(0, bm.flash - dt * 5);
    }
  }

  function stepPhysics(dt) {
    var count = balls.length;
    var vortex = S.mode === "clear";
    var cx = W / 2, cy = H * 0.42;

    for (var i = 0; i < count; i++) {
      var b = balls[i];
      /* trail shift */
      b.tr[4] = b.tr[2]; b.tr[5] = b.tr[3];
      b.tr[2] = b.tr[0]; b.tr[3] = b.tr[1];
      b.tr[0] = b.x; b.tr[1] = b.y;

      if (vortex) {
        var dx = cx - b.x, dy = cy - b.y;
        var d = Math.hypot(dx, dy) || 1;
        var nx = dx / d, ny = dy / d;
        b.vx += (nx * 1700 - ny * 1150) * dt;
        b.vy += (ny * 1700 + nx * 1150) * dt;
        var sp = Math.hypot(b.vx, b.vy);
        var maxSp = baseSpeed() * 2.4;
        if (sp > maxSp) { b.vx = b.vx / sp * maxSp; b.vy = b.vy / sp * maxSp; }
        b.x += b.vx * dt; b.y += b.vy * dt;
        continue;
      }

      b.x += b.vx * dt;
      b.y += b.vy * dt;

      var hitWall = false;
      if (b.x - b.r < 0) { b.x = b.r; if (b.vx < 0) b.vx = -b.vx; hitWall = true; }
      else if (b.x + b.r > W) { b.x = W - b.r; if (b.vx > 0) b.vx = -b.vx; hitWall = true; }
      if (b.y - b.r < 0) { b.y = b.r; if (b.vy < 0) b.vy = -b.vy; hitWall = true; }
      else if (b.y + b.r > H) { b.y = H - b.r; if (b.vy > 0) b.vy = -b.vy; hitWall = true; }
      if (hitWall) {
        if (S.mode === "playing" || S.mode === "title") wallSplit(b);
        else if (S.mode === "clear") { /* n/a */ }
      }

      checkBlocks(b);
      checkBumpers(b);
    }
  }

  /* ================================================================ flow */
  function resetHudCache() {
    hud.stage = null; hud.balls = null; hud.score = null; hud.time = null; hud.pct = -1; hud.low = null; hud.running = null;
  }

  function setOverlay(which) {
    elTitle.hidden = which !== "title";
    elPause.hidden = which !== "pause";
    elResult.hidden = which !== "result";
  }

  function startRun() {
    ensureAudio();
    audioClick();
    S.score = 0;
    S.peak = 1;
    S.runTime = 0;
    S.newBest = false;
    S.resultKind = "";
    buildStage(1);
    S.mode = "aim";
    setOverlay(null);
    elAimHint.hidden = false;
    btnPause.disabled = false;
    btnPause.setAttribute("aria-pressed", "false");
    resetHudCache();
  }

  function launchDir(dx, dy) {
    if (S.mode !== "aim" || !balls.length) return;
    var len = Math.hypot(dx, dy);
    if (len < 0.0001) { dx = 0; dy = -1; len = 1; }
    dx /= len; dy /= len;
    var sp = baseSpeed();
    var b = balls[0];
    b.vx = dx * sp; b.vy = dy * sp;
    S.mode = "playing";
    S.dragging = false;
    elAimHint.hidden = true;
    audioLaunch();
    S.shake = Math.max(S.shake, 2);
    floatText(b.x, b.y - 18, "GO!", 190, 15);
  }

  function stageClear() {
    if (S.mode !== "playing") return;
    S.mode = "clear";
    S.clearT = 0;
    S.bonusTime = Math.round(S.timeLeft * 10 * S.stage);
    S.bonusClear = 100 * S.stage;
    S.score += S.bonusTime + S.bonusClear;
    audioClear();
    S.shake = Math.max(S.shake, 9);
    S.flash = Math.max(S.flash, 0.25);
    updatePeak();
    updateBest();
  }

  function gameOver() {
    if (S.mode !== "playing") return;
    S.timeLeft = 0;
    updatePeak();
    updateBest();
    audioOver();
    S.shake = Math.max(S.shake, 10);
    showResult("over");
  }

  function buildShareText() {
    var url = location.origin + "/split/";
    return t("share_text", { balls: String(S.peak), stage: String(S.stage), url: url });
  }

  function showResult(kind) {
    S.mode = "result";
    S.resultKind = kind;
    var isClear = kind === "clear";
    $("resEmoji").textContent = isClear ? "🌀" : "⏱️";
    var rt = $("resTitle");
    rt.textContent = isClear ? t("clear_title", { n: String(S.stage) }) : t("over_title");
    rt.classList.toggle("over", !isClear);
    $("resSub").textContent = isClear ? t("clear_sub") : t("over_sub");
    $("statPeak").textContent = "×" + fmt(S.peak);
    $("statStage").textContent = String(S.stage);
    $("statTime").textContent = S.runTime.toFixed(1) + "s";
    $("statScore").textContent = fmt(S.score);
    var rb = $("resBonus");
    if (isClear) {
      rb.hidden = false;
      rb.textContent = t("bonus", { b: fmt(S.bonusTime), c: fmt(S.bonusClear) });
    } else {
      rb.hidden = true;
    }
    $("resBest").textContent = (S.newBest ? t("new_best") + " · " : "") + bestText();
    $("shareText").value = buildShareText();
    $("shareMsg").textContent = "";
    $("shareMsg").classList.remove("err");
    $("nextBtn").hidden = !isClear;
    $("againBtn").hidden = isClear;
    setOverlay("result");
    elAimHint.hidden = true;
    btnPause.disabled = true;
    resetHudCache();
    if (isClear && kind === "clear") showToast(t("toast_stage", { n: String(S.stage) }));
  }

  function nextStage() {
    ensureAudio();
    audioClick();
    buildStage(S.stage + 1);
    S.mode = "aim";
    S.resultKind = "";
    setOverlay(null);
    elAimHint.hidden = false;
    btnPause.disabled = false;
    btnPause.setAttribute("aria-pressed", "false");
    resetHudCache();
  }

  function pauseGame() {
    if (S.mode !== "aim" && S.mode !== "playing") return;
    S.prevMode = S.mode;
    S.mode = "paused";
    S.dragging = false;
    $("pauseSub").textContent = t("pause_sub", { stage: String(S.stage), balls: fmt(balls.length), score: fmt(S.score) });
    setOverlay("pause");
    elAimHint.hidden = true;
    btnPause.setAttribute("aria-pressed", "true");
  }
  function resumeGame() {
    if (S.mode !== "paused") return;
    audioClick();
    S.mode = S.prevMode || "playing";
    if (S.mode === "aim") elAimHint.hidden = false;
    setOverlay(null);
    btnPause.setAttribute("aria-pressed", "false");
  }

  /* ================================================================ particles / floaters */
  function updateFx(dt) {
    var i;
    for (i = particles.length - 1; i >= 0; i--) {
      var p = particles[i];
      p.life += dt;
      if (p.life >= p.max) { particles[i] = particles[particles.length - 1]; particles.pop(); continue; }
      var dr = Math.exp(-2.8 * dt);
      p.vx *= dr; p.vy *= dr;
      p.x += p.vx * dt; p.y += p.vy * dt;
    }
    for (i = rings.length - 1; i >= 0; i--) {
      var rg = rings[i];
      rg.life += dt;
      if (rg.life >= rg.dur) { rings.splice(i, 1); continue; }
      var k = rg.life / rg.dur;
      rg.r = 4 + (rg.maxR - 4) * (1 - Math.pow(1 - k, 2));
    }
    for (i = floaters.length - 1; i >= 0; i--) {
      var f = floaters[i];
      f.life += dt;
      if (f.life >= f.dur) { floaters.splice(i, 1); continue; }
      f.y -= 30 * dt;
    }
    for (i = 0; i < blocks.length; i++) {
      if (blocks[i].flash > 0) blocks[i].flash = Math.max(0, blocks[i].flash - dt * 5);
    }
  }

  /* ================================================================ update */
  function update(dt) {
    if (S.flash > 0) S.flash = Math.max(0, S.flash - dt * 1.6);
    if (S.shake > 0) S.shake = Math.max(0, S.shake - (28 + S.shake * 2.2) * dt);

    if (S.mode === "paused" || S.mode === "result") return;

    updateFx(dt);

    if (S.hitstop > 0) { S.hitstop -= dt; return; }

    if (S.mode === "title") {
      S.demoClock += dt;
      var alive = 0;
      for (var i = 0; i < blocks.length; i++) if (blocks[i].alive) alive++;
      if (alive === 0 || S.demoClock > 11) { setupDemo(); return; }
      updateBumpers(dt);
      stepPhysics(dt);
      return;
    }

    if (S.mode === "aim") return;

    if (S.mode === "playing") {
      S.timeLeft -= dt;
      S.runTime += dt;
      if (S.timeLeft <= 0) { gameOver(); return; }
      updateBumpers(dt);
      if (dt > 0.021) { stepPhysics(dt / 2); stepPhysics(dt / 2); }
      else stepPhysics(dt);
      updatePeak();
      return;
    }

    if (S.mode === "clear") {
      S.clearT += dt;
      if (dt > 0.021) { stepPhysics(dt / 2); stepPhysics(dt / 2); }
      else stepPhysics(dt);
      if (S.clearT >= 0.95) showResult("clear");
      return;
    }
  }

  /* ================================================================ render */
  function roundRect(c, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    c.beginPath();
    c.moveTo(x + r, y);
    c.arcTo(x + w, y, x + w, y + h, r);
    c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r);
    c.arcTo(x, y, x + w, y, r);
    c.closePath();
  }

  function drawBackground(time) {
    ctx.fillStyle = bgGrad || "#060913";
    ctx.fillRect(-24, -24, W + 48, H + 48);

    /* soft moving glow */
    var gx = W * (0.5 + 0.18 * Math.sin(time * 0.45));
    var gy = H * (0.28 + 0.08 * Math.cos(time * 0.37));
    var g = ctx.createRadialGradient(gx, gy, 0, gx, gy, Math.max(W, H) * 0.55);
    g.addColorStop(0, S.mode === "clear" ? "rgba(157,123,255,0.22)" : "rgba(56,225,255,0.10)");
    g.addColorStop(1, "rgba(56,225,255,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);

    /* faint grid */
    ctx.strokeStyle = "rgba(56,225,255,0.035)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (var x = 0; x <= W; x += 48) { ctx.moveTo(x + 0.5, 0); ctx.lineTo(x + 0.5, H); }
    for (var y = 0; y <= H; y += 48) { ctx.moveTo(0, y + 0.5); ctx.lineTo(W, y + 0.5); }
    ctx.stroke();

    /* twinkling stars */
    for (var i = 0; i < stars.length; i++) {
      var s = stars[i];
      var a = 0.14 + 0.22 * (0.5 + 0.5 * Math.sin(time * s.s + s.p));
      ctx.fillStyle = "rgba(190,225,255," + a.toFixed(3) + ")";
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, 6.2832);
      ctx.fill();
    }

    /* arena wall glow */
    ctx.strokeStyle = "rgba(56,225,255,0.22)";
    ctx.lineWidth = 2;
    roundRect(ctx, 2, 2, W - 4, H - 4, 18);
    ctx.stroke();
  }

  function drawBlocks(time) {
    for (var i = 0; i < blocks.length; i++) {
      var bl = blocks[i];
      if (!bl.alive) continue;
      var fl = bl.flash;
      var hue = bl.hue;
      var rad = Math.min(9, bl.h * 0.3);
      var x = bl.x, y = bl.y, w = bl.w, h = bl.h;

      /* body */
      roundRect(ctx, x, y, w, h, rad);
      if (bl.type === "gold") {
        var gg = ctx.createLinearGradient(x, y, x + w, y + h);
        gg.addColorStop(0, "rgba(255,214,84," + (0.34 + fl * 0.5) + ")");
        gg.addColorStop(1, "rgba(255,140,40," + (0.22 + fl * 0.5) + ")");
        ctx.fillStyle = gg;
      } else if (bl.type === "core") {
        ctx.fillStyle = "hsla(" + hue + ",90%," + (15 + fl * 40) + "%,0.95)";
      } else {
        ctx.fillStyle = "hsla(" + hue + ",78%," + (13 + fl * 42) + "%,0.94)";
      }
      ctx.fill();
      ctx.strokeStyle = "hsla(" + hue + ",100%," + Math.min(92, 64 + fl * 28) + "%,0.95)";
      ctx.lineWidth = bl.type === "core" ? 2.4 : 1.8;
      ctx.stroke();

      /* inner highlight */
      if (bl.type === "core") {
        roundRect(ctx, x + 3, y + 3, w - 6, h - 6, Math.max(2, rad - 2));
        ctx.strokeStyle = "hsla(" + hue + ",100%,78%,0.35)";
        ctx.lineWidth = 1;
        ctx.stroke();
      }

      /* label */
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      if (bl.type === "gold") {
        ctx.font = "900 " + Math.round(Math.min(h * 0.56, 16)) + "px system-ui, -apple-system, sans-serif";
        ctx.fillStyle = fl > 0.4 ? "#fff" : "#ffe27a";
        ctx.fillText("×3", x + w / 2, y + h / 2 + 1);
      } else {
        var fsz = bl.type === "core" ? Math.round(h * 0.52) : Math.round(Math.min(h * 0.52, 16));
        if (bl.hp >= 100) fsz = Math.round(fsz * 0.74);
        else if (bl.hp >= 10) fsz = Math.round(fsz * 0.88);
        ctx.font = "900 " + fsz + "px system-ui, -apple-system, sans-serif";
        ctx.fillStyle = fl > 0.45 ? "#ffffff" : "hsla(" + hue + ",100%,84%,1)";
        ctx.fillText(String(bl.hp), x + w / 2, y + h / 2 + (bl.shield > 0 ? -2 : 1));
        if (bl.shield > 0) {
          ctx.font = "800 " + Math.round(fsz * 0.5) + "px system-ui, -apple-system, sans-serif";
          ctx.fillStyle = "rgba(140,235,255,0.95)";
          ctx.fillText("🛡" + bl.shield, x + w / 2, y + h - Math.max(7, h * 0.22));
        }
      }

      /* shield ring */
      if (bl.type === "core" && bl.shield > 0) {
        ctx.save();
        ctx.setLineDash([7, 6]);
        ctx.lineDashOffset = -time * 26;
        ctx.strokeStyle = "rgba(120,230,255," + (0.65 + 0.25 * Math.sin(time * 5)) + ")";
        ctx.lineWidth = 2.6;
        roundRect(ctx, x - 8, y - 7, w + 16, h + 14, rad + 6);
        ctx.stroke();
        ctx.restore();
      }
    }
  }

  function drawBumpers(time) {
    for (var i = 0; i < bumpers.length; i++) {
      var bm = bumpers[i];
      var fl = bm.flash;
      /* glow */
      var gr = ctx.createRadialGradient(bm.x, bm.y, bm.r * 0.4, bm.x, bm.y, bm.r * 1.9);
      gr.addColorStop(0, "rgba(255,201,77," + (0.28 + fl * 0.4) + ")");
      gr.addColorStop(1, "rgba(255,201,77,0)");
      ctx.fillStyle = gr;
      ctx.beginPath(); ctx.arc(bm.x, bm.y, bm.r * 1.9, 0, 6.2832); ctx.fill();
      /* body */
      ctx.beginPath(); ctx.arc(bm.x, bm.y, bm.r, 0, 6.2832);
      ctx.fillStyle = "rgba(26,20,10,0.92)";
      ctx.fill();
      ctx.strokeStyle = "hsla(42,100%," + (66 + fl * 26) + "%,0.96)";
      ctx.lineWidth = 3;
      ctx.stroke();
      /* rotating dashes */
      ctx.save();
      ctx.setLineDash([4, 8]);
      ctx.lineDashOffset = time * 30 * (i % 2 ? -1 : 1);
      ctx.beginPath(); ctx.arc(bm.x, bm.y, bm.r * 0.62, 0, 6.2832);
      ctx.strokeStyle = "hsla(42,100%,78%,0.65)";
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();
      /* hub dot */
      ctx.beginPath(); ctx.arc(bm.x, bm.y, bm.r * 0.18, 0, 6.2832);
      ctx.fillStyle = "#ffd766";
      ctx.fill();
    }
  }

  function drawAim(time) {
    if (S.mode !== "aim" || !balls.length) return;
    var b = balls[0];
    var pulse = 1 + Math.sin(time * 6) * 0.08;
    ctx.save();
    ctx.beginPath(); ctx.arc(b.x, b.y, b.r * 1.9 * pulse, 0, 6.2832);
    ctx.strokeStyle = "rgba(56,225,255,0.9)"; ctx.lineWidth = 2.2; ctx.stroke();
    ctx.beginPath(); ctx.arc(b.x, b.y, b.r * 2.7 * pulse, 0, 6.2832);
    ctx.strokeStyle = "rgba(56,225,255,0.24)"; ctx.lineWidth = 1.5; ctx.stroke();

    var has = S.hasAim;
    var dx = has ? S.aimX - b.x : 0;
    var dy = has ? S.aimY - b.y : -1;
    var len = Math.hypot(dx, dy);
    if (has && len > 6) { dx /= len; dy /= len; } else { dx = 0; dy = -1; len = 0; }
    var gl = has ? clamp(len, 46, 150) : 74;
    var tipX = b.x + dx * gl, tipY = b.y + dy * gl;

    ctx.setLineDash([6, 7]);
    ctx.lineDashOffset = -time * 34;
    ctx.beginPath();
    ctx.moveTo(b.x + dx * (b.r + 5), b.y + dy * (b.r + 5));
    ctx.lineTo(tipX, tipY);
    ctx.strokeStyle = has ? "rgba(56,225,255,0.92)" : "rgba(56,225,255,0.5)";
    ctx.lineWidth = 3; ctx.lineCap = "round";
    ctx.stroke();
    ctx.setLineDash([]);

    var a = Math.atan2(dy, dx);
    ctx.beginPath();
    ctx.moveTo(tipX + Math.cos(a) * 11, tipY + Math.sin(a) * 11);
    ctx.lineTo(tipX + Math.cos(a + 2.5) * 9.5, tipY + Math.sin(a + 2.5) * 9.5);
    ctx.lineTo(tipX + Math.cos(a - 2.5) * 9.5, tipY + Math.sin(a - 2.5) * 9.5);
    ctx.closePath();
    ctx.fillStyle = has ? "#38e1ff" : "rgba(56,225,255,0.55)";
    ctx.fill();
    ctx.restore();
  }

  function drawBalls() {
    var n = balls.length;
    if (!n) return;
    var trailMode = n <= 300 ? 3 : (n <= 800 ? 1 : 0);
    var shrink = S.mode === "clear" ? Math.max(0.25, 1 - S.clearT * 0.75) : 1;

    ctx.globalCompositeOperation = "lighter";

    if (trailMode) {
      ctx.lineCap = "round";
      for (var i = 0; i < n; i++) {
        var b = balls[i];
        var hue = hueOf(b.gen);
        ctx.beginPath();
        ctx.moveTo(b.x, b.y);
        ctx.lineTo(b.tr[0], b.tr[1]);
        if (trailMode === 3) {
          ctx.lineTo(b.tr[2], b.tr[3]);
          ctx.lineTo(b.tr[4], b.tr[5]);
        }
        ctx.strokeStyle = "hsla(" + hue + ",100%,64%," + (trailMode === 3 ? 0.42 : 0.26) + ")";
        ctx.lineWidth = Math.max(1, b.r * (trailMode === 3 ? 0.72 : 1.05) * shrink);
        ctx.stroke();
      }
    }

    for (var k = 0; k < n; k++) {
      var bb = balls[k];
      var sp = ballSprites[hueIdx(bb.gen)];
      if (!sp) continue;
      var size = bb.r * 6.0 * shrink;
      ctx.drawImage(sp, bb.x - size / 2, bb.y - size / 2, size, size);
    }
    ctx.globalCompositeOperation = "source-over";
  }

  function drawFx() {
    var i;
    ctx.globalCompositeOperation = "lighter";
    for (i = 0; i < rings.length; i++) {
      var rg = rings[i];
      var a = 1 - rg.life / rg.dur;
      ctx.beginPath();
      ctx.arc(rg.x, rg.y, rg.r, 0, 6.2832);
      ctx.strokeStyle = "hsla(" + rg.hue + ",100%,70%," + (a * 0.6).toFixed(3) + ")";
      ctx.lineWidth = 1.5 + a * 2;
      ctx.stroke();
    }
    for (i = 0; i < particles.length; i++) {
      var p = particles[i];
      var pa = 1 - p.life / p.max;
      ctx.fillStyle = "hsla(" + p.hue + ",100%,68%," + (pa * 0.9).toFixed(3) + ")";
      ctx.beginPath();
      ctx.arc(p.x, p.y, Math.max(0.6, p.size * (0.5 + pa * 0.6)), 0, 6.2832);
      ctx.fill();
    }
    ctx.globalCompositeOperation = "source-over";

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    for (i = 0; i < floaters.length; i++) {
      var f = floaters[i];
      var fa = 1 - f.life / f.dur;
      ctx.font = "900 " + f.size + "px system-ui, -apple-system, sans-serif";
      ctx.fillStyle = "hsla(" + f.hue + ",100%," + (f.hue === 45 ? 70 : 78) + "%," + Math.min(1, fa * 1.5).toFixed(3) + ")";
      ctx.strokeStyle = "rgba(4,8,18," + (fa * 0.7).toFixed(3) + ")";
      ctx.lineWidth = 4;
      ctx.strokeText(f.text, f.x, f.y);
      ctx.fillText(f.text, f.x, f.y);
    }
  }

  function drawVortex(time) {
    if (S.mode !== "clear") return;
    var cx = W / 2, cy = H * 0.42;
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    var k = Math.min(1, S.clearT / 0.95);
    for (var i = 0; i < 4; i++) {
      var rr = 28 + i * 54 + k * 110;
      ctx.beginPath();
      ctx.arc(cx, cy, rr, k * 9 + i * 1.7, k * 9 + i * 1.7 + 1.5 + k * 0.9);
      ctx.strokeStyle = "hsla(" + (200 + i * 30) + ",100%,72%," + (0.55 * (1 - k * 0.4)).toFixed(3) + ")";
      ctx.lineWidth = 3;
      ctx.lineCap = "round";
      ctx.stroke();
    }
    var g = ctx.createRadialGradient(cx, cy, 0, cx, cy, 150 + k * 120);
    g.addColorStop(0, "rgba(255,255,255," + (0.4 * (1 - k * 0.7)).toFixed(3) + ")");
    g.addColorStop(0.5, "rgba(157,123,255," + (0.28 * (1 - k)).toFixed(3) + ")");
    g.addColorStop(1, "rgba(157,123,255,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    ctx.restore();
  }

  function render(time) {
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    var shx = 0, shy = 0;
    if (S.shake > 0.1 && S.mode !== "paused") {
      shx = rand(-1, 1) * S.shake;
      shy = rand(-1, 1) * S.shake;
    }
    ctx.setTransform(DPR, 0, 0, DPR, shx * DPR, shy * DPR);

    drawBackground(time);
    drawBlocks(time);
    drawBumpers(time);
    drawAim(time);
    drawBalls();
    drawVortex(time);
    drawFx();

    if (S.flash > 0.01) {
      ctx.fillStyle = "rgba(255,255,255," + (S.flash * 0.32).toFixed(3) + ")";
      ctx.fillRect(-24, -24, W + 48, H + 48);
    }
  }

  /* ================================================================ HUD */
  var hud = { stage: null, balls: null, score: null, time: null, pct: -1, low: null, running: null };
  function syncHud() {
    var eStage = $("hudStage"), eBalls = $("hudBalls"), eScore = $("hudScore"), eTime = $("hudTime");
    if (hud.stage !== S.stage) { eStage.textContent = String(S.stage); hud.stage = S.stage; }
    var n = balls.length;
    if (hud.balls !== n) {
      eBalls.textContent = "×" + fmt(n);
      if (hud.balls !== null && n > hud.balls) {
        var cell = $("hudBallsCell");
        cell.classList.remove("bump");
        void cell.offsetWidth;
        cell.classList.add("bump");
      }
      hud.balls = n;
    }
    if (hud.score !== S.score) { eScore.textContent = fmt(S.score); hud.score = S.score; }

    var showCountdown = (S.mode === "playing" || S.mode === "clear" || S.mode === "result");
    var tv = showCountdown ? Math.max(0, S.timeLeft) : S.stageTime;
    var pct = S.stageTime > 0 ? clamp(tv / S.stageTime, 0, 1) : 1;
    var ts = tv.toFixed(1);
    if (hud.time !== ts) { eTime.textContent = ts; hud.time = ts; }
    if (Math.abs(hud.pct - pct) > 0.002) {
      $("timerFill").style.transform = "scaleX(" + pct.toFixed(3) + ")";
      hud.pct = pct;
    }
    var timerCell = eTime.parentElement;
    var low = S.mode === "playing" && tv <= 4;
    if (hud.low !== low) { timerCell.classList.toggle("low", low); hud.low = low; }
    var running = S.mode === "playing";
    if (hud.running !== running) { timerCell.classList.toggle("running", running); hud.running = running; }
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

  /* ================================================================ language */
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
      $("pauseSub").textContent = t("pause_sub", { stage: String(S.stage), balls: fmt(balls.length), score: fmt(S.score) });
    }
    if (S.mode === "result") {
      $("shareText").value = buildShareText();
      refreshResultTexts();
    }
    syncHud();
    updateVipUi();
  }
  function refreshResultTexts() {
    var isClear = S.resultKind === "clear";
    $("resTitle").textContent = isClear ? t("clear_title", { n: String(S.stage) }) : t("over_title");
    $("resSub").textContent = isClear ? t("clear_sub") : t("over_sub");
    if (isClear) $("resBonus").textContent = t("bonus", { b: fmt(S.bonusTime), c: fmt(S.bonusClear) });
    $("resBest").textContent = (S.newBest ? t("new_best") + " · " : "") + bestText();
  }
  function setLang(lang) {
    if (lang !== "ko" && lang !== "en") return;
    S.lang = lang;
    try { localStorage.setItem("sbb_lang", lang); } catch (_) {}
    applyLang();
  }

  /* ================================================================ share / mute / controls */
  function setShareMsg(ok) {
    var m = $("shareMsg");
    m.textContent = ok ? t("share_copied") : t("share_fail");
    m.classList.toggle("err", !ok);
  }
  function fallbackCopy(txt) {
    try {
      var ta = $("shareText");
      ta.focus();
      ta.select();
      ta.setSelectionRange(0, txt.length);
      var ok = document.execCommand("copy");
      setShareMsg(!!ok);
    } catch (_) { setShareMsg(false); }
  }
  function copyShare() {
    ensureAudio(); audioClick();
    var txt = $("shareText").value;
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
    try { localStorage.setItem("sbb_mute_v1", S.muted ? "1" : "0"); } catch (_) {}
    applyMuteUi();
    if (!S.muted) audioClick();
  }

  /* ================================================================ pointer input */
  function canvasPos(e) {
    var r = canvas.getBoundingClientRect();
    return { x: (e.clientX - r.left) * (W / r.width), y: (e.clientY - r.top) * (H / r.height) };
  }
  canvas.addEventListener("pointerdown", function (e) {
    e.preventDefault();
    ensureAudio();
    if (S.mode !== "aim") return;
    var p = canvasPos(e);
    S.dragging = true;
    S.aimX = p.x; S.aimY = p.y; S.hasAim = true;
    try { canvas.setPointerCapture(e.pointerId); } catch (_) {}
  }, { passive: false });
  canvas.addEventListener("pointermove", function (e) {
    if (!S.dragging || S.mode !== "aim") return;
    e.preventDefault();
    var p = canvasPos(e);
    S.aimX = p.x; S.aimY = p.y; S.hasAim = true;
  }, { passive: false });
  function endPointer(e) {
    if (S.mode !== "aim" || !S.dragging) return;
    if (e) { var p = canvasPos(e); S.aimX = p.x; S.aimY = p.y; S.hasAim = true; }
    S.dragging = false;
    var b = balls[0];
    if (!b) return;
    launchDir(S.aimX - b.x, S.aimY - b.y);
  }
  canvas.addEventListener("pointerup", function (e) { e.preventDefault(); endPointer(e); }, { passive: false });
  canvas.addEventListener("pointercancel", function () { if (S.mode === "aim") S.dragging = false; });
  canvas.addEventListener("contextmenu", function (e) { e.preventDefault(); });

  /* ================================================================ buttons */
  $("playBtn").addEventListener("click", function () { startRun(); });
  $("pauseBtn").addEventListener("click", function () {
    ensureAudio(); audioClick();
    if (S.mode === "paused") resumeGame(); else pauseGame();
  });
  $("resumeBtn").addEventListener("click", function () { resumeGame(); });
  $("restartBtn").addEventListener("click", function () { startRun(); });
  $("nextBtn").addEventListener("click", function () { nextStage(); });
  $("againBtn").addEventListener("click", function () { startRun(); });
  $("shareBtn").addEventListener("click", function () { copyShare(); });
  $("shareText").addEventListener("focus", function () { try { this.select(); } catch (_) {} });
  btnMute.addEventListener("click", function () { toggleMute(); });
  document.querySelectorAll(".lang-switch button").forEach(function (b) {
    b.addEventListener("click", function () { ensureAudio(); audioClick(); setLang(b.getAttribute("data-lang")); });
  });

  document.addEventListener("visibilitychange", function () {
    if (document.hidden && S.mode === "playing") pauseGame();
  });

  /* ================================================================ boot */
  function loadSaved() {
    try {
      var b = JSON.parse(localStorage.getItem("sbb_best_v1") || "null");
      if (b && typeof b === "object") {
        S.best = {
          stage: Math.max(0, parseInt(b.stage, 10) || 0),
          peak: Math.max(0, parseInt(b.peak, 10) || 0),
          score: Math.max(0, parseInt(b.score, 10) || 0),
          time: Math.max(0, Number(b.time) || 0)
        };
      }
    } catch (_) {}
    try { S.muted = localStorage.getItem("sbb_mute_v1") === "1"; } catch (_) {}
  }

  function detectLang() {
    try {
      var q = new URLSearchParams(location.search).get("lang");
      if (q === "ko" || q === "en") return q;
      var saved = localStorage.getItem("sbb_lang");
      if (saved === "ko" || saved === "en") return saved;
    } catch (_) {}
    var nav = (navigator.language || navigator.userLanguage || "en").toLowerCase();
    return nav.indexOf("ko") === 0 ? "ko" : "en";
  }

  function boot() {
    loadSaved();
    S.lang = detectLang();
    applyMuteUi();
    buildSprites();
    measureAndResize(true); /* builds bg, stars, and calls layoutWorld → setupDemo */
    applyLang();
    initVip();
    requestAnimationFrame(frame);
  }

  function layoutWorld() {
    if (S.mode === "title") { setupDemo(); return; }
    if (S.mode === "aim" || S.mode === "playing" || S.mode === "paused" || S.mode === "clear") {
      var stage = S.stage;
      buildStage(stage);
      S.mode = "aim";
      setOverlay(null);
      elAimHint.hidden = false;
      btnPause.disabled = false;
      btnPause.setAttribute("aria-pressed", "false");
    } else if (S.mode === "result") {
      var rs = S.stage;
      buildStage(rs);
      S.mode = "result";
    }
  }

  var lastT = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    if (!lastT) lastT = now;
    var dt = Math.min(0.033, Math.max(0, (now - lastT) / 1000));
    lastT = now;
    update(dt);
    render(now / 1000);
    syncHud();
  }

  window.addEventListener("resize", onResize);
  window.addEventListener("orientationchange", function () { setTimeout(function () { measureAndResize(true); }, 250); });

  /* QA / debug hook (read-only state + time/clear helper for tests) */
  window.__sbb = {
    state: function () {
      var alive = 0, golds = 0;
      for (var i = 0; i < blocks.length; i++) { if (blocks[i].alive) { alive++; if (blocks[i].type === "gold") golds++; } }
      return {
        mode: S.mode, resultKind: S.resultKind, stage: S.stage, score: S.score, peak: S.peak,
        balls: balls.length, blocksTotal: blocks.length, blocksAlive: alive, golds: golds, bumpers: bumpers.length,
        timeLeft: S.timeLeft, stageTime: S.stageTime, runTime: S.runTime,
        lang: S.lang, muted: S.muted, best: S.best, shareText: buildShareText()
      };
    },
    setTime: function (sec) { S.timeLeft = sec; },
    killAll: function () {
      for (var i = 0; i < blocks.length; i++) {
        if (blocks[i].alive) { blocks[i].shield = 0; destroyBlock(blocks[i]); }
      }
      checkClear();
    },
    launchAt: function (dx, dy) { if (S.mode === "aim") launchDir(dx, dy); }
  };

  boot();
})();
