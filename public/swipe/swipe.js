/* 스와이프 브릭 브레이커 — 클래식 기본판 (Monthly23 정통 규칙) + 무료 SPEED·POWER 업그레이드
 *
 *  - 6열 × 8줄 (+ 위쪽 1줄 헤드룸 = 화면에 9줄) 매트 회색 필드
 *  - 새 줄의 벽돌 HP = 그 턴의 현재점수 (턴 1 → 1, 턴 2 → 2, …)
 *  - 초록 ◎ 를 맞히면 → 초록 점이 바닥으로 떨어져 대기 → 턴 종료 때 발사 위치로 모여 공 +1
 *  - 발사한 공 중 맨 먼저 바닥에 닿은 공이 다음 턴 발사 위치(firstLandX), 나머지는 그리로 미끄러져 모임
 *  - 공이 모두 돌아오면 점수 +1 → 줄 내림 → 새 윗줄(HP=점수) → 바닥 줄에 벽돌이 있으면 GAME OVER
 *  - 광고 없는 무료 토글 (localStorage에 저장, 턴·재시작·새로고침 넘어 유지):
 *      SPEED 1× / 2× / 3×  … 공 속도 + 발사 간격 + 시뮬레이션을 함께 가속 (240Hz 서브스텝 → 3×에서도 터널링 없음)
 *      POWER 공×2          … 한 대에 2뎀 (벽돌 HP -2, 0 아래로는 안 내려감), 공 색이 주황 #ff7043
 *  - 타격감: 각진 벽돌(모서리 2.5px, 벽돌 사이 4px), 70ms 히트 플래시 + 0.94 스케일 펀치,
 *            부서질 때 6~8개 사각 조각 파편(260ms), Web Audio 틱/팝/크런치 (🔊/🔇)
 */
(function () {
  'use strict';

  var COLS = 6;
  var ROWS = 8;            // playable rows (row 7 = danger row, touches the bottom line)
  var TOTAL = 9;           // 1 headroom row + 8 playable rows = field height
  var CELL_ASPECT = 0.665; // cellH / cellW (measured from the real game screenshots)
  var SAVE_KEY = 'yjun_swipe_basic_v1';
  var DEG = Math.PI / 180;
  var MIN_ANG = 10 * DEG;
  var MAX_ANG = 170 * DEG;
  var FONT = '-apple-system, BlinkMacSystemFont, "Apple SD Gothic Neo", "Malgun Gothic", "Noto Sans KR", "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif';
  var BLUE = '#5aa9ff';
  var POWER_BALL = '#ff7043';
  var GREEN = '#86f9b0';
  var GREEN_DOT = '#7dffab';
  var FIELD_BG = '#808080';
  var NUM_INK = '#3f3f44';
  var BRICK_R = 2.5;       // crisp sharp tile corner radius (was a puffy pill)
  var GAP = 2;             // 2px inset each side → 4px tight gap between neighbouring bricks
  var FLASH_MS = 70;       // crisp white/cream hit flash
  var PUNCH_MS = 120;      // scale punch 1.0 → 0.94 → 1.0
  var SHARD_MS = 260;      // break shard lifetime

  function $(id) { return document.getElementById(id); }
  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function nowMs() { return (window.performance && performance.now) ? performance.now() : Date.now(); }

  var field = $('field');
  var canvas = $('game');
  var ctx = canvas.getContext('2d');
  var hudBest = $('bestScore');
  var hudScore = $('scoreNow');
  var restartBtn = $('restartBtn');
  var speedBtn = $('speedBtn');
  var powerBtn = $('powerBtn');
  var muteBtn = $('muteBtn');
  var flyCtl = $('flyCtl');
  var recallBtn = $('recallBtn');
  var ffBtn = $('ffBtn');
  var overlay = $('overlay');
  var overBest = $('overBest');
  var overScore = $('overScore');
  var againBtn = $('againBtn');

  // ------------------------------------------------------------------ geometry (CSS px)
  var W = 390, H = 389, cellW = 65, cellH = 43.2, DPR = 1;
  var R = 6.5, itemR = 14, dotR = 8;
  var gridTop = 43.2, floorY = 389, Ly = 382.5;

  function layout() {
    var oldW = W;
    var rect = field.getBoundingClientRect();
    W = Math.max(200, Math.round(rect.width));
    cellW = W / COLS;
    cellH = cellW * CELL_ASPECT;
    H = cellH * TOTAL;
    DPR = Math.min(2, window.devicePixelRatio || 1);
    gridTop = cellH;
    floorY = H;
    R = Math.max(5, Math.min(8, W * 0.0167));
    GAP = 2;
    itemR = cellH * 0.33;
    dotR = R * 1.23;
    Ly = floorY - R;
    field.style.height = H + 'px';
    canvas.style.width = W + 'px';
    canvas.style.height = H + 'px';
    canvas.width = Math.round(W * DPR);
    canvas.height = Math.round(H * DPR);
    if (run && oldW !== W) {
      var k = W / oldW;
      if (run.firstLandX != null) run.firstLandX = clamp(run.firstLandX * k, R, W - R);
      for (var i = 0; i < run.landed.length; i++) { run.landed[i].x *= k; run.landed[i].tx = clamp(run.landed[i].tx * k, R, W - R); }
      for (var j = 0; j < run.drops.length; j++) { run.drops[j].x *= k; run.drops[j].fromX *= k; }
      for (var m = 0; m < run.flying.length; m++) { run.flying[m].x *= k; }
    }
  }

  // ------------------------------------------------------------------ state
  // rows[r][c] : 0 = empty, -1 = green +1 ball item, >0 = brick HP
  // store.run : snapshot persisted in localStorage (only between turns)
  var run = null;
  var store = { best: 0, run: null, speed: 1, power: false, muted: false };
  var SPEED = 1;              // 1× / 2× / 3× (free, persisted)
  var POWER = false;          // 2 damage per hit, orange balls (free, persisted)
  var MUTED = false;          // sound off (persisted)
  var pointerId = null;
  var lastTs = 0;

  function emptyRow() {
    var a = new Array(COLS);
    for (var i = 0; i < COLS; i++) a[i] = 0;
    return a;
  }

  function rowHasBrick(row) {
    for (var c = 0; c < COLS; c++) if (row[c] > 0) return true;
    return false;
  }

  // Monthly23 spawn balance: score<100 → 1~4 (usually 2~3) / 100~300 → 2~4 / >300 → 2~5
  // Always leaves ≥1 empty column, and puts one green ◎ (+1 ball) on the row.
  function makeRow(hp) {
    var row = emptyRow();
    var n;
    if (hp < 100) {
      var roll = Math.random();
      n = roll < 0.15 ? 1 : roll < 0.50 ? 2 : roll < 0.85 ? 3 : 4;
    } else if (hp <= 300) {
      n = 2 + Math.floor(Math.random() * 3); // 2..4
    } else {
      n = 2 + Math.floor(Math.random() * 4); // 2..5
    }
    if (n > COLS - 1) n = COLS - 1;
    var cols = [];
    for (var i = 0; i < COLS; i++) cols.push(i);
    for (var k = cols.length - 1; k > 0; k--) {
      var j = Math.floor(Math.random() * (k + 1));
      var t = cols[k]; cols[k] = cols[j]; cols[j] = t;
    }
    for (var b = 0; b < n; b++) row[cols[b]] = hp;
    // green +1 ball item in one of the empty columns
    var empties = cols.slice(n);
    if (empties.length) row[empties[Math.floor(Math.random() * empties.length)]] = -1;
    return row;
  }

  function makeRun(saved) {
    var r = {
      phase: 'aim',           // 'aim' | 'firing' | 'gather' | 'over'
      score: 1,
      rows: [],
      balls: 1,               // xN for this turn
      lr: 0.5,                // launcher X as a fraction of field width
      aim: null,              // { ang } while aiming
      aiming: false,
      dir: null,              // unit direction of the current volley
      queue: 0,               // balls not yet left the launcher
      streamT: 0,
      speed: 0,
      flying: [],             // { x, y, vx, vy, lowVy }
      landed: [],             // { x, tx } sliding along the floor to firstLandX
      drops: [],              // { x, y, vy, landed, fromX } collected green dots
      firstLandX: null,
      gathered: 0,
      slide: 0,               // 1 → 0 row-drop animation
      gatherT: 0,
      hits: [],               // { r, c, dmg, before, after } — brick hits of this volley
      streak: 0,              // consecutive brick hits in this volley → tick pitch climbs
      substeps: 0,            // physics substeps in the last frame
      subPx: 0                // largest single-substep travel (px) this volley → no-tunneling proof
    };
    if (saved) {
      r.score = saved.score;
      r.balls = saved.balls;
      r.lr = saved.lr;
      r.rows = saved.rows;
    } else {
      for (var i = 0; i < ROWS; i++) r.rows.push(emptyRow());
      r.rows[0] = makeRow(1); // turn 1 → HP 1
    }
    return r;
  }

  function snapshotRun() {
    return {
      score: run.score,
      balls: run.balls,
      lr: run.lr,
      rows: run.rows.map(function (row) { return row.slice(); })
    };
  }

  function loadStore() {
    try {
      var raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return;
      var o = JSON.parse(raw);
      if (!o || typeof o !== 'object') return;
      store.best = Math.max(0, Math.round(Number(o.best) || 0));
      store.speed = (o.speed === 2 || o.speed === 3) ? o.speed : 1;
      store.power = o.power === true;
      store.muted = o.muted === true;
      var r = o.run;
      if (r && typeof r.score === 'number' && r.score >= 1 && Array.isArray(r.rows) && r.rows.length === ROWS) {
        var rows = [];
        for (var i = 0; i < ROWS; i++) {
          var src = r.rows[i];
          var row = emptyRow();
          if (Array.isArray(src)) {
            for (var c = 0; c < COLS; c++) {
              var v = src[c];
              if (typeof v !== 'number' || !isFinite(v)) continue;
              if (v === -1) row[c] = -1;
              else if (v > 0) row[c] = Math.max(1, Math.round(v));
            }
          }
          rows.push(row);
        }
        if (!rowHasBrick(rows[ROWS - 1])) {
          store.run = {
            score: Math.max(1, Math.round(r.score)),
            balls: Math.max(1, Math.round(Number(r.balls) || 1)),
            lr: typeof r.lr === 'number' ? clamp(r.lr, 0.02, 0.98) : 0.5,
            rows: rows
          };
        }
      }
    } catch (e) { /* private mode / bad json */ }
  }

  function saveStore() {
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(store)); } catch (e) {}
  }

  function updateHud() {
    hudBest.textContent = String(Math.max(store.best, run.score));
    hudScore.textContent = String(run.score);
  }

  function updateUi() {
    flyCtl.hidden = run.phase !== 'firing';
    speedBtn.textContent = SPEED + '×';
    ffBtn.textContent = SPEED + '×';
    speedBtn.setAttribute('aria-label', '속도 ' + SPEED + '배속 (누르면 다음 배속)');
    ffBtn.setAttribute('aria-label', '속도 ' + SPEED + '배속 (누르면 다음 배속)');
    powerBtn.textContent = POWER ? '공×2' : 'PWR';
    powerBtn.classList.toggle('on', POWER);
    powerBtn.setAttribute('aria-pressed', POWER ? 'true' : 'false');
    powerBtn.setAttribute('aria-label', POWER ? '파워 켜짐 — 한 대에 2뎀' : '파워 꺼짐 — 누르면 2뎀');
    muteBtn.textContent = MUTED ? '🔇' : '🔊';
    muteBtn.classList.toggle('on', MUTED);
    muteBtn.setAttribute('aria-pressed', MUTED ? 'true' : 'false');
    muteBtn.setAttribute('aria-label', MUTED ? '소리 켜기' : '소리 끄기');
  }

  function startNew() {
    run = makeRun(null);
    flashes.length = 0;
    shards.length = 0;
    store.run = snapshotRun();
    saveStore();
    overlay.hidden = true;
    updateHud();
    updateUi();
  }

  // ------------------------------------------------------------------ aiming
  function aimFromPoint(px, py) {
    var x = run.lr * W, y = Ly;
    var dx = px - x, dy = py - y;
    if (dy > -6) { run.aim = null; return; }   // dragged back to/below the floor → cancel
    var ang = Math.atan2(-dy, dx);             // 0 .. PI (straight up = 90°)
    run.aim = { ang: clamp(ang, MIN_ANG, MAX_ANG) };
  }

  function canvasPoint(e) {
    var r = canvas.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  }

  function endAim(doFire) {
    if (!run.aiming) return;
    run.aiming = false;
    if (pointerId != null) {
      try { canvas.releasePointerCapture(pointerId); } catch (e) {}
      pointerId = null;
    }
    if (doFire && run.aim && run.phase === 'aim') fire();
    run.aim = null;
  }

  // ------------------------------------------------------------------ sound (Web Audio · only after a user gesture)
  var AC = null, master = null, noiseBuf = null;
  var lastTick = 0, lastPop = 0, lastBreak = 0;

  function audio() {
    if (MUTED) return null;
    try {
      if (!AC) {
        var Ctx = window.AudioContext || window.webkitAudioContext;
        if (!Ctx) return null;
        AC = new Ctx();
        master = AC.createGain();
        master.gain.value = 0.32;
        master.connect(AC.destination);
        var len = Math.floor(AC.sampleRate * 0.08);
        noiseBuf = AC.createBuffer(1, len, AC.sampleRate);
        var d = noiseBuf.getChannelData(0);
        for (var i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.4);
      }
      if (AC.state === 'suspended') { try { AC.resume(); } catch (e2) {} }
      return AC;
    } catch (e) { return null; }
  }

  function sfx(kind, step) {
    if (MUTED) return;
    try {
      var ac = audio(); if (!ac) return;
      var t = ac.currentTime;
      if (kind === 'hit') {
        // light dry wooden / marimba tick — pitch climbs slightly with the hit streak
        if (t - lastTick < 0.015) return;
        lastTick = t;
        var f = 523.25 * Math.pow(2, Math.min(step || 0, 14) / 24);
        var o = ac.createOscillator(), g = ac.createGain();
        o.type = 'triangle';
        o.frequency.setValueAtTime(f, t);
        o.frequency.exponentialRampToValueAtTime(f * 0.72, t + 0.055);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(0.5, t + 0.004);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.075);
        o.connect(g); g.connect(master);
        o.start(t); o.stop(t + 0.09);
      } else if (kind === 'break') {
        // tiny crunch — short band-passed noise burst + low thump
        if (t - lastBreak < 0.02) return;
        lastBreak = t;
        if (noiseBuf) {
          var src = ac.createBufferSource(); src.buffer = noiseBuf;
          var bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1500; bp.Q.value = 0.9;
          var ng = ac.createGain(); ng.gain.value = 0.42;
          src.connect(bp); bp.connect(ng); ng.connect(master);
          src.start(t);
        }
        var o2 = ac.createOscillator(), g2 = ac.createGain();
        o2.type = 'sine';
        o2.frequency.setValueAtTime(210, t);
        o2.frequency.exponentialRampToValueAtTime(118, t + 0.06);
        g2.gain.setValueAtTime(0.36, t);
        g2.gain.exponentialRampToValueAtTime(0.0001, t + 0.075);
        o2.connect(g2); g2.connect(master);
        o2.start(t); o2.stop(t + 0.085);
      } else if (kind === 'pop') {
        // soft pop on green ◎ pickup
        if (t - lastPop < 0.04) return;
        lastPop = t;
        var o3 = ac.createOscillator(), g3 = ac.createGain();
        o3.type = 'sine';
        o3.frequency.setValueAtTime(440, t);
        o3.frequency.exponentialRampToValueAtTime(880, t + 0.07);
        g3.gain.setValueAtTime(0.0001, t);
        g3.gain.exponentialRampToValueAtTime(0.35, t + 0.006);
        g3.gain.exponentialRampToValueAtTime(0.0001, t + 0.11);
        o3.connect(g3); g3.connect(master);
        o3.start(t); o3.stop(t + 0.13);
      }
    } catch (e) {}
  }

  // ------------------------------------------------------------------ impact FX (wall-clock, independent of SPEED)
  var flashes = [];   // { r, c, t0 } — hit flash + scale punch on a surviving brick
  var shards = [];    // { x, y, vx, vy, s, color, life, max, rot, vr } — flat square break burst

  function spawnFlash(r, c) {
    flashes.push({ r: r, c: c, t0: nowMs() });
    if (flashes.length > 48) flashes.shift();
  }

  function spawnShards(r, c, color) {
    var cx = c * cellW + cellW / 2;
    var cy = gridTop + r * cellH + cellH / 2;
    var n = 6 + Math.floor(Math.random() * 3); // 6–8 tiny flat squares in the brick's exact colour
    for (var i = 0; i < n; i++) {
      var ang = (i / n) * Math.PI * 2 + Math.random() * 0.7;
      var sp = 70 + Math.random() * 150;
      var max = SHARD_MS / 1000 * (0.8 + Math.random() * 0.2);
      shards.push({
        x: cx + (Math.random() - 0.5) * cellW * 0.5,
        y: cy + (Math.random() - 0.5) * cellH * 0.4,
        vx: Math.cos(ang) * sp,
        vy: Math.sin(ang) * sp - 50,
        s: 3.5 + Math.random() * 4,
        color: color,
        life: max, max: max,
        rot: Math.random() * Math.PI,
        vr: (Math.random() - 0.5) * 16
      });
    }
    if (shards.length > 240) shards.splice(0, shards.length - 240);
    return n;
  }

  function updateFx(dt) {
    for (var i = shards.length - 1; i >= 0; i--) {
      var p = shards[i];
      p.life -= dt;
      if (p.life <= 0) { shards.splice(i, 1); continue; }
      p.vy += 980 * dt;   // light gravity
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.vr * dt;
    }
  }

  // ------------------------------------------------------------------ firing
  function interval() {
    // seconds between balls leaving the launcher: shrinks as the volley grows
    return Math.max(0.008, Math.min(0.06, 0.055 / (1 + run.balls / 140)));
  }

  function spawnBall() {
    var sp = run.speed;
    run.flying.push({ x: run.lr * W, y: Ly, vx: run.dir.x * sp, vy: run.dir.y * sp, lowVy: 0 });
  }

  function fire() {
    if (run.phase !== 'aim' || !run.aim) return;
    var ang = run.aim.ang;
    run.dir = { x: Math.cos(ang), y: -Math.sin(ang) };
    run.phase = 'firing';
    run.flying.length = 0;
    run.landed.length = 0;
    run.drops.length = 0;
    run.firstLandX = null;
    run.gathered = 0;
    run.streamT = 0;
    run.speed = W * 1.3;
    run.aim = null;
    run.aiming = false;
    run.hits.length = 0;
    run.streak = 0;
    run.substeps = 0;
    run.subPx = 0;
    flashes.length = 0;
    spawnBall();
    run.queue = Math.max(0, run.balls - 1);
    updateUi();
  }

  function recall() {
    if (run.phase !== 'firing') return;
    run.queue = 0;
    run.flying.length = 0;
    run.landed.length = 0;
    if (run.firstLandX == null) run.firstLandX = run.lr * W;
    for (var i = 0; i < run.drops.length; i++) {
      var d = run.drops[i];
      d.y = floorY - dotR;
      d.landed = true;
    }
    beginGather();
  }

  function collectGreen(r, c) {
    run.rows[r][c] = 0;
    run.drops.push({
      x: c * cellW + cellW / 2,
      y: gridTop + r * cellH + cellH / 2,
      vy: 0,
      landed: false,
      fromX: 0
    });
    sfx('pop');
  }

  function allDropsLanded() {
    for (var i = 0; i < run.drops.length; i++) if (!run.drops[i].landed) return false;
    return true;
  }

  function beginGather() {
    run.phase = 'gather';
    run.gatherT = 0;
    for (var i = 0; i < run.drops.length; i++) run.drops[i].fromX = run.drops[i].x;
    updateUi();
  }

  // ------------------------------------------------------------------ physics
  function collideGrid(b, touched) {
    for (var iter = 0; iter < 3; iter++) {
      var r0 = Math.max(0, Math.floor((b.y - R - gridTop) / cellH));
      var r1 = Math.min(ROWS - 1, Math.floor((b.y + R - gridTop) / cellH));
      var c0 = Math.max(0, Math.floor((b.x - R) / cellW));
      var c1 = Math.min(COLS - 1, Math.floor((b.x + R) / cellW));
      var hit = null;
      for (var r = r0; r <= r1; r++) {
        for (var c = c0; c <= c1; c++) {
          var cell = run.rows[r][c];
          if (!cell) continue;
          if (cell === -1) {
            var ix = c * cellW + cellW / 2, iy = gridTop + r * cellH + cellH / 2;
            var gx = b.x - ix, gy = b.y - iy;
            var pick = itemR + R * 0.5;
            if (gx * gx + gy * gy < pick * pick) collectGreen(r, c);
            continue;
          }
          var rx = c * cellW + GAP, ry = gridTop + r * cellH + GAP;
          var rw = cellW - 2 * GAP, rh = cellH - 2 * GAP;
          var qx = clamp(b.x, rx, rx + rw), qy = clamp(b.y, ry, ry + rh);
          var dx = b.x - qx, dy = b.y - qy;
          var d2 = dx * dx + dy * dy;
          if (d2 < R * R) {
            var pen = R - Math.sqrt(d2);
            if (!hit || pen > hit.pen) {
              hit = { r: r, c: c, pen: pen, rx: rx, ry: ry, rw: rw, rh: rh, qx: qx, qy: qy, dx: dx, dy: dy, d2: d2 };
            }
          }
        }
      }
      if (!hit) return;
      if (hit.d2 > 0.0001) {
        var dist = Math.sqrt(hit.d2), nx = hit.dx / dist, ny = hit.dy / dist;
        b.x = hit.qx + nx * (R + 0.02);
        b.y = hit.qy + ny * (R + 0.02);
        var dot = b.vx * nx + b.vy * ny;
        if (dot < 0) { b.vx -= 2 * dot * nx; b.vy -= 2 * dot * ny; }
      } else {
        // ball centre ended up inside the brick → leave through the shallowest side
        var pl = (b.x - hit.rx) + R, pr = (hit.rx + hit.rw - b.x) + R;
        var pt = (b.y - hit.ry) + R, pb = (hit.ry + hit.rh - b.y) + R;
        var mn = Math.min(pl, pr, pt, pb);
        if (mn === pl) { b.x = hit.rx - R - 0.02; b.vx = -Math.abs(b.vx); }
        else if (mn === pr) { b.x = hit.rx + hit.rw + R + 0.02; b.vx = Math.abs(b.vx); }
        else if (mn === pt) { b.y = hit.ry - R - 0.02; b.vy = -Math.abs(b.vy); }
        else { b.y = hit.ry + hit.rh + R + 0.02; b.vy = Math.abs(b.vy); }
      }
      var key = hit.r * COLS + hit.c;
      if (!touched[key]) {
        touched[key] = 1;
        var before = run.rows[hit.r][hit.c];
        var dmg = POWER ? 2 : 1;   // POWER = 2 damage per hit, 100% free
        var after = before - dmg;
        if (after < 0) after = 0;
        run.rows[hit.r][hit.c] = after;
        var burst = 0;
        if (after > 0) {
          spawnFlash(hit.r, hit.c);
          sfx('hit', run.streak);
        } else {
          burst = spawnShards(hit.r, hit.c, brickColor(before));
          sfx('break');
        }
        run.hits.push({ r: hit.r, c: hit.c, dmg: dmg, before: before, after: after, shards: burst });
        if (run.hits.length > 64) run.hits.shift();
        run.streak += 1;
      }
    }
  }

  // returns false when the ball has landed on the floor (caller removes it from flying)
  function stepBall(b, dt) {
    var sp = run.speed;
    // anti-stuck: nearly horizontal for >1s → deterministic vertical nudge
    if (Math.abs(b.vy) < sp * 0.08) {
      b.lowVy += dt;
      if (b.lowVy > 1.0) {
        var sgn = b.vy >= 0 ? 1 : -1;
        b.vy = sgn * sp * 0.36;
        var k = sp / Math.sqrt(b.vx * b.vx + b.vy * b.vy);
        b.vx *= k; b.vy *= k; b.lowVy = 0;
      }
    } else {
      b.lowVy = 0;
    }

    b.x += b.vx * dt;
    b.y += b.vy * dt;

    if (b.x < R) { b.x = R; b.vx = Math.abs(b.vx); }
    else if (b.x > W - R) { b.x = W - R; b.vx = -Math.abs(b.vx); }
    if (b.y < R) { b.y = R; b.vy = Math.abs(b.vy); }

    collideGrid(b, {});

    if (b.y + R >= floorY && b.vy > 0) {
      b.y = floorY - R;
      if (run.firstLandX == null) {
        // FIRST ball home sets the next launcher X and rests there
        run.firstLandX = clamp(b.x, R, W - R);
        b.x = run.firstLandX;
        run.gathered += 1;
      } else {
        // every following ball lands, then slides along the floor to firstLandX
        run.landed.push({ x: b.x, tx: run.firstLandX });
      }
      return false;
    }
    return true;
  }

  // ------------------------------------------------------------------ turn flow
  function finishTurn() {
    var greens = run.drops.length;
    run.balls = Math.min(99999, run.balls + greens);
    run.drops.length = 0;
    run.gathered = 0;
    var nx = run.firstLandX != null ? run.firstLandX : run.lr * W;
    run.lr = clamp(nx / W, 0.02, 0.98);
    run.firstLandX = null;
    run.score += 1;
    if (run.score > store.best) store.best = run.score;
    // shift every row down one; new top row HP = 현재점수
    for (var r = ROWS - 1; r >= 1; r--) run.rows[r] = run.rows[r - 1];
    run.rows[0] = makeRow(run.score);
    run.slide = 1;
    run.streak = 0;
    flashes.length = 0;
    updateHud();
    if (rowHasBrick(run.rows[ROWS - 1])) { gameOver(); return; }
    run.phase = 'aim';
    run.aim = null;
    run.aiming = false;
    store.run = snapshotRun();
    saveStore();
    updateUi();
  }

  function gameOver() {
    run.phase = 'over';
    if (run.score > store.best) store.best = run.score;
    store.run = null;
    saveStore();
    updateHud();
    updateUi();
    overBest.textContent = String(store.best);
    overScore.textContent = String(run.score);
    overlay.hidden = false;
  }

  // ------------------------------------------------------------------ simulation step
  function step(dt) {
    if (!run) return;
    if (run.phase === 'aim') {
      if (run.slide > 0) run.slide = Math.max(0, run.slide - dt / 0.13);
      return;
    }
    if (run.phase === 'over') {
      if (run.slide > 0) run.slide = Math.max(0, run.slide - dt / 0.13);
      return;
    }
    if (run.phase === 'firing') {
      if (run.queue > 0) {
        run.streamT += dt;
        var iv = interval();
        while (run.queue > 0 && run.streamT >= iv) {
          spawnBall();
          run.queue -= 1;
          run.streamT -= iv;
        }
      }
      for (var i = run.flying.length - 1; i >= 0; i--) {
        if (!stepBall(run.flying[i], dt)) run.flying.splice(i, 1);
      }
      var slideSp = Math.max(W * 1.6, 520);
      for (var j = run.landed.length - 1; j >= 0; j--) {
        var lb = run.landed[j];
        var dx = lb.tx - lb.x;
        var mv = slideSp * dt;
        if (Math.abs(dx) <= mv) { lb.x = lb.tx; run.landed.splice(j, 1); run.gathered += 1; }
        else lb.x += dx > 0 ? mv : -mv;
      }
      for (var k = 0; k < run.drops.length; k++) {
        var d = run.drops[k];
        if (d.landed) continue;
        d.vy += 2200 * dt;
        d.y += d.vy * dt;
        if (d.y + dotR >= floorY) { d.y = floorY - dotR; d.landed = true; }
      }
      if (run.queue === 0 && run.flying.length === 0 && run.landed.length === 0 && allDropsLanded()) {
        if (run.firstLandX == null) run.firstLandX = run.lr * W;
        beginGather();
      }
      return;
    }
    if (run.phase === 'gather') {
      run.gatherT += dt;
      var T = 0.16;
      var p = clamp(run.gatherT / T, 0, 1);
      var e = p * p * (3 - 2 * p);
      var tx = run.firstLandX != null ? run.firstLandX : run.lr * W;
      for (var q = 0; q < run.drops.length; q++) {
        var dd = run.drops[q];
        dd.x = dd.fromX + (tx - dd.fromX) * e;
      }
      if (run.gatherT >= T + 0.04) finishTurn();
    }
  }

  // ------------------------------------------------------------------ drawing
  function brickColor(hp) {
    var t = run.score > 0 ? clamp(hp / run.score, 0, 1) : 1; // 1 = fresh top row
    var stops = [
      [0.00, 255, 210, 167], // #ffd2a7 low
      [0.30, 255, 190, 158], // #ffbe9e
      [0.60, 255, 169, 153], // #ffa999
      [0.83, 255, 151, 152], // #ff9798
      [1.00, 255, 141, 158]  // #ff8d9e high
    ];
    var a = stops[0], b = stops[stops.length - 1];
    for (var i = 0; i < stops.length - 1; i++) {
      if (t >= stops[i][0] && t <= stops[i + 1][0]) { a = stops[i]; b = stops[i + 1]; break; }
    }
    var f = b[0] === a[0] ? 0 : (t - a[0]) / (b[0] - a[0]);
    return 'rgb(' + Math.round(a[1] + (b[1] - a[1]) * f) + ',' + Math.round(a[2] + (b[2] - a[2]) * f) + ',' + Math.round(a[3] + (b[3] - a[3]) * f) + ')';
  }

  function roundRectPath(x, y, w, h, r) {
    ctx.beginPath();
    if (ctx.roundRect) { ctx.roundRect(x, y, w, h, r); return; }
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function drawBrick(x, y, hp, flash, punch) {
    var bx = x + GAP, by = y + GAP, bw = cellW - 2 * GAP, bh = cellH - 2 * GAP;
    ctx.save();
    if (punch < 1) {
      var cx = bx + bw / 2, cy = by + bh / 2;
      ctx.translate(cx, cy); ctx.scale(punch, punch); ctx.translate(-cx, -cy);
    }
    ctx.fillStyle = brickColor(hp);
    roundRectPath(bx, by, bw, bh, BRICK_R);
    ctx.fill();
    if (flash > 0) {
      // bright crisp white/cream hit flash (~70ms)
      ctx.fillStyle = 'rgba(255, 246, 232, ' + (0.92 * flash).toFixed(3) + ')';
      roundRectPath(bx, by, bw, bh, BRICK_R);
      ctx.fill();
    }
    // crisp inner bottom shade — tactile, still 100% flat matte
    ctx.fillStyle = 'rgba(0, 0, 0, 0.12)';
    roundRectPath(bx + 1.5, by + bh - 3.6, bw - 3, 2.2, 1);
    ctx.fill();
    var txt = String(hp);
    var fs = Math.max(10, bh * 0.62);
    ctx.font = '800 ' + fs + 'px ' + FONT;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    var tw = ctx.measureText(txt).width;
    var maxW = bw * 0.86;
    if (tw > maxW) {
      fs = fs * maxW / tw;
      ctx.font = '800 ' + fs + 'px ' + FONT;
    }
    ctx.fillStyle = NUM_INK;
    ctx.fillText(txt, bx + bw / 2, by + bh / 2 + fs * 0.04);
    ctx.restore();
  }

  function drawGreenItem(cx, cy) {
    var lw = Math.max(2.4, itemR * 0.22);
    ctx.beginPath();
    ctx.arc(cx, cy, itemR - lw / 2, 0, Math.PI * 2);
    ctx.lineWidth = lw;
    ctx.strokeStyle = GREEN;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, cy, itemR * 0.34, 0, Math.PI * 2);
    ctx.fillStyle = GREEN;
    ctx.fill();
  }

  function ballColor() { return POWER ? POWER_BALL : BLUE; }

  function drawBall(x, y) {
    ctx.beginPath();
    ctx.arc(x, y, R, 0, Math.PI * 2);
    ctx.fillStyle = ballColor();
    ctx.fill();
  }

  function aimMaxDist(x0, y0, dx, dy) {
    for (var d = R; d < 2400; d += 3) {
      var px = x0 + dx * d, py = y0 + dy * d;
      if (py <= R) return d;
      if (px <= R || px >= W - R) return d;
      var r = Math.floor((py - gridTop) / cellH);
      var c = Math.floor(px / cellW);
      if (r >= 0 && r < ROWS && c >= 0 && c < COLS && run.rows[r][c] > 0) return d;
    }
    return 2400;
  }

  // small gathered pile of balls resting at the launcher
  function drawPile(gx, n) {
    var spots = [[0, 0], [-1.5, 0], [1.5, 0], [-0.75, -1.7], [0.75, -1.7], [0, -3.2]];
    var k = Math.min(spots.length, n);
    for (var i = 0; i < k; i++) {
      drawBall(gx + spots[i][0] * R * 0.98, floorY - R + spots[i][1] * R * 0.98);
    }
  }

  function draw() {
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    ctx.fillStyle = FIELD_BG;
    ctx.fillRect(0, 0, W, H);

    var yOff = -run.slide * cellH;
    var fxNow = nowMs();

    // active hit flashes → map cellKey → age (ms)
    var flashMap = {};
    for (var fi = flashes.length - 1; fi >= 0; fi--) {
      var f = flashes[fi];
      var age = fxNow - f.t0;
      if (age >= PUNCH_MS) { flashes.splice(fi, 1); continue; }
      flashMap[f.r * COLS + f.c] = age;
    }

    // bricks + green items
    for (var r = 0; r < ROWS; r++) {
      var row = run.rows[r];
      for (var c = 0; c < COLS; c++) {
        var cell = row[c];
        if (!cell) continue;
        var x = c * cellW, y = gridTop + r * cellH + yOff;
        if (cell === -1) { drawGreenItem(x + cellW / 2, y + cellH / 2); continue; }
        var fa = flashMap[r * COLS + c];
        var fFade = 0, punch = 1;
        if (fa !== undefined) {
          fFade = fa < FLASH_MS ? 1 - fa / FLASH_MS : 0;
          punch = 1 - 0.06 * Math.sin(clamp(fa / PUNCH_MS, 0, 1) * Math.PI); // 1.0 → 0.94 → 1.0
        }
        drawBrick(x, y, cell, fFade, punch);
      }
    }

    // collected green dots (falling / resting on the floor)
    for (var k = 0; k < run.drops.length; k++) {
      var d = run.drops[k];
      ctx.beginPath();
      ctx.arc(d.x, d.y, dotR, 0, Math.PI * 2);
      ctx.fillStyle = GREEN_DOT;
      ctx.fill();
    }

    // aim dotted line (straight, 10°–170°)
    if (run.phase === 'aim' && run.aim) {
      var ax = run.lr * W, ay = Ly;
      var adx = Math.cos(run.aim.ang), ady = -Math.sin(run.aim.ang);
      var maxD = aimMaxDist(ax, ay, adx, ady);
      ctx.fillStyle = 'rgba(255,255,255,0.94)';
      for (var t = R + 7; t < maxD - 2; t += 13) {
        ctx.beginPath();
        ctx.arc(ax + adx * t, ay + ady * t, 2.1, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    var gx = run.firstLandX != null ? run.firstLandX : run.lr * W;

    if (run.phase === 'aim') {
      drawBall(run.lr * W, Ly);
    } else if (run.phase === 'firing') {
      if (run.gathered > 0) drawPile(gx, run.gathered);
      for (var j = 0; j < run.landed.length; j++) drawBall(run.landed[j].x, Ly);
      for (var i = 0; i < run.flying.length; i++) drawBall(run.flying[i].x, run.flying[i].y);
      if (run.queue > 0) drawBall(run.lr * W, Ly);
    } else if (run.phase === 'gather') {
      if (run.gathered > 0) drawPile(gx, run.gathered);
    }

    // break shards — tiny flat squares in the brick's exact colour
    for (var si = 0; si < shards.length; si++) {
      var sh = shards[si];
      ctx.save();
      ctx.globalAlpha = clamp(sh.life / sh.max, 0, 1);
      ctx.translate(sh.x, sh.y);
      ctx.rotate(sh.rot);
      ctx.fillStyle = sh.color;
      ctx.fillRect(-sh.s / 2, -sh.s / 2, sh.s, sh.s);
      ctx.restore();
    }
    ctx.globalAlpha = 1;

    // xN label above the launcher (counts down as balls leave; hidden at 0)
    var labelN = 0;
    if (run.phase === 'aim') labelN = run.balls;
    else if (run.phase === 'firing' && run.queue > 0) labelN = run.queue;
    if (labelN > 0) {
      ctx.font = '800 17px ' + FONT;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = ballColor();
      ctx.fillText('x' + labelN, clamp(run.lr * W, 26, W - 26), floorY - 2 * R - 22);
    }
  }

  // ------------------------------------------------------------------ main loop
  function frame(ts) {
    if (!lastTs) lastTs = ts;
    var raw = Math.min(0.05, Math.max(0, (ts - lastTs) / 1000));
    lastTs = ts;
    var dt = raw * SPEED;              // SPEED scales ball speed, stream cadence and turn flow together
    if (run) {
      var MAXS = 1 / 240;              // crisp 240Hz substeps → no tunnelling even at 3×
      var n = Math.min(60, Math.max(1, Math.ceil(dt / MAXS)));
      var sdt = dt / n;
      for (var i = 0; i < n; i++) step(sdt);
      if (run.phase === 'firing') {
        run.substeps = n;
        var px = run.speed * sdt;
        if (px > run.subPx) run.subPx = px;
      }
      updateFx(raw);
      draw();
    }
    requestAnimationFrame(frame);
  }

  // ------------------------------------------------------------------ events
  function cycleSpeed() {
    SPEED = SPEED === 1 ? 2 : (SPEED === 2 ? 3 : 1);
    store.speed = SPEED;
    saveStore();
    updateUi();
  }

  function togglePower() {
    POWER = !POWER;
    store.power = POWER;
    saveStore();
    updateUi();
  }

  function toggleMute() {
    MUTED = !MUTED;
    store.muted = MUTED;
    saveStore();
    updateUi();
    if (!MUTED) sfx('pop');
  }

  canvas.addEventListener('pointerdown', function (e) {
    if (e.pointerType === 'mouse' && e.button !== 0) return; // right/middle → no aim
    if (run.phase !== 'aim') return;
    e.preventDefault();
    if (!MUTED) audio();   // prime Web Audio on the first user gesture
    pointerId = e.pointerId;
    try { canvas.setPointerCapture(e.pointerId); } catch (err) {}
    run.aiming = true;
    var p = canvasPoint(e);
    aimFromPoint(p.x, p.y);
  });
  canvas.addEventListener('pointermove', function (e) {
    if (!run.aiming || e.pointerId !== pointerId) return;
    var p = canvasPoint(e);
    aimFromPoint(p.x, p.y);
  });
  canvas.addEventListener('pointerup', function (e) {
    if (e.pointerId !== pointerId) return;
    endAim(true);
  });
  canvas.addEventListener('pointercancel', function (e) {
    if (e.pointerId !== pointerId) return;
    endAim(false);
  });
  canvas.addEventListener('contextmenu', function (e) {
    e.preventDefault();
    if (run.aiming) endAim(false);
  });

  restartBtn.addEventListener('click', function () { startNew(); });
  againBtn.addEventListener('click', function () { startNew(); });
  speedBtn.addEventListener('click', function () { if (!MUTED) audio(); cycleSpeed(); });
  ffBtn.addEventListener('click', function () { if (!MUTED) audio(); cycleSpeed(); });
  powerBtn.addEventListener('click', function () { if (!MUTED) audio(); togglePower(); });
  muteBtn.addEventListener('click', function () { toggleMute(); });
  recallBtn.addEventListener('click', function () { recall(); });

  window.addEventListener('resize', function () {
    layout();
  });
  window.addEventListener('pagehide', function () { saveStore(); });
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) saveStore();
  });

  // ------------------------------------------------------------------ boot + QA hook
  window.__swipe = {
    state: function () {
      return {
        phase: run.phase,
        score: run.score,
        best: store.best,
        balls: run.balls,
        launcherX: run.lr * W,
        lr: run.lr,
        firstLandX: run.firstLandX,
        rows: run.rows.map(function (row) { return row.slice(); }),
        flying: run.flying.length,
        landed: run.landed.length,
        gathered: run.gathered,
        drops: run.drops.map(function (d) { return { x: d.x, y: d.y, landed: d.landed }; }),
        queue: run.queue,
        slide: run.slide,
        ff: SPEED,
        speed: SPEED,
        power: POWER,
        muted: MUTED,
        ballColor: ballColor(),
        hits: run.hits.slice(-40),
        streak: run.streak,
        shards: shards.length,
        flashes: flashes.length,
        substeps: run.substeps,
        subPx: run.subPx,
        audio: AC ? AC.state : null,
        aim: run.aim ? run.aim.ang / DEG : null,
        aiming: run.aiming,
        overlay: !overlay.hidden,
        geom: { W: W, H: H, cellW: cellW, cellH: cellH, gridTop: gridTop, floorY: floorY, R: R, itemR: itemR, dotR: dotR, Ly: Ly, gap: GAP, brickR: BRICK_R }
      };
    }
  };

  loadStore();
  SPEED = store.speed;
  POWER = store.power;
  MUTED = store.muted;
  layout();
  run = makeRun(store.run);
  store.run = snapshotRun();
  updateHud();
  updateUi();
  requestAnimationFrame(frame);
})();
