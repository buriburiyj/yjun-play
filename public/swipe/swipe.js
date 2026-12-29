/* 스와이프 브릭 브레이커 — 클래식 기본판 (Monthly23 정통 규칙)
 *
 *  - 6열 × 8줄 (+ 위쪽 1줄 헤드룸 = 화면에 9줄) 매트 회색 필드
 *  - 새 줄의 벽돌 HP = 그 턴의 현재점수 (턴 1 → 1, 턴 2 → 2, …)
 *  - 초록 ◎ 를 맞히면 → 초록 점이 바닥으로 떨어져 대기 → 턴 종료 때 발사 위치로 모여 공 +1
 *  - 발사한 공 중 맨 먼저 바닥에 닿은 공이 다음 턴 발사 위치(firstLandX), 나머지는 그리로 미끄러져 모임
 *  - 공이 모두 돌아오면 점수 +1 → 줄 내림 → 새 윗줄(HP=점수) → 바닥 줄에 벽돌이 있으면 GAME OVER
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
  var GREEN = '#86f9b0';
  var GREEN_DOT = '#7dffab';
  var FIELD_BG = '#808080';
  var NUM_INK = '#55555a';

  function $(id) { return document.getElementById(id); }
  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }

  var field = $('field');
  var canvas = $('game');
  var ctx = canvas.getContext('2d');
  var hudBest = $('bestScore');
  var hudScore = $('scoreNow');
  var restartBtn = $('restartBtn');
  var speedBtn = $('speedBtn');
  var flyCtl = $('flyCtl');
  var recallBtn = $('recallBtn');
  var ffBtn = $('ffBtn');
  var overlay = $('overlay');
  var overBest = $('overBest');
  var overScore = $('overScore');
  var againBtn = $('againBtn');

  // ------------------------------------------------------------------ geometry (CSS px)
  var W = 390, H = 389, cellW = 65, cellH = 43.2, DPR = 1;
  var R = 6.5, GAP = 1.2, itemR = 14, dotR = 8;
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
    GAP = Math.max(1, cellW * 0.019);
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
  var store = { best: 0, run: null };
  var FF = 1;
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
      gatherT: 0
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
    speedBtn.textContent = FF + '×';
    ffBtn.textContent = FF + '×';
  }

  function startNew() {
    run = makeRun(null);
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
        var hp = run.rows[hit.r][hit.c] - 1;
        run.rows[hit.r][hit.c] = hp > 0 ? hp : 0;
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

  function drawBrick(x, y, hp) {
    var bx = x + GAP, by = y + GAP, bw = cellW - 2 * GAP, bh = cellH - 2 * GAP;
    ctx.fillStyle = brickColor(hp);
    roundRectPath(bx, by, bw, bh, Math.min(6, bh * 0.14));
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

  function drawBall(x, y) {
    ctx.beginPath();
    ctx.arc(x, y, R, 0, Math.PI * 2);
    ctx.fillStyle = BLUE;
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

    // bricks + green items
    for (var r = 0; r < ROWS; r++) {
      var row = run.rows[r];
      for (var c = 0; c < COLS; c++) {
        var cell = row[c];
        if (!cell) continue;
        var x = c * cellW, y = gridTop + r * cellH + yOff;
        if (cell === -1) drawGreenItem(x + cellW / 2, y + cellH / 2);
        else drawBrick(x, y, cell);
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

    // xN label above the launcher (counts down as balls leave; hidden at 0)
    var labelN = 0;
    if (run.phase === 'aim') labelN = run.balls;
    else if (run.phase === 'firing' && run.queue > 0) labelN = run.queue;
    if (labelN > 0) {
      ctx.font = '800 17px ' + FONT;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = BLUE;
      ctx.fillText('x' + labelN, clamp(run.lr * W, 26, W - 26), floorY - 2 * R - 22);
    }
  }

  // ------------------------------------------------------------------ main loop
  function frame(ts) {
    if (!lastTs) lastTs = ts;
    var raw = Math.min(0.05, Math.max(0, (ts - lastTs) / 1000));
    lastTs = ts;
    var dt = raw * FF;
    if (run) {
      var MAXS = 1 / 240;
      var n = Math.min(40, Math.max(1, Math.ceil(dt / MAXS)));
      var sdt = dt / n;
      for (var i = 0; i < n; i++) step(sdt);
      draw();
    }
    requestAnimationFrame(frame);
  }

  // ------------------------------------------------------------------ events
  function toggleFF() {
    FF = FF === 1 ? 2 : 1;
    updateUi();
  }

  canvas.addEventListener('pointerdown', function (e) {
    if (e.pointerType === 'mouse' && e.button !== 0) return; // right/middle → no aim
    if (run.phase !== 'aim') return;
    e.preventDefault();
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
  speedBtn.addEventListener('click', function () { toggleFF(); });
  ffBtn.addEventListener('click', function () { toggleFF(); });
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
        ff: FF,
        aim: run.aim ? run.aim.ang / DEG : null,
        aiming: run.aiming,
        overlay: !overlay.hidden,
        geom: { W: W, H: H, cellW: cellW, cellH: cellH, gridTop: gridTop, floorY: floorY, R: R, itemR: itemR, dotR: dotR, Ly: Ly }
      };
    }
  };

  loadStore();
  layout();
  run = makeRun(store.run);
  store.run = snapshotRun();
  updateHud();
  updateUi();
  requestAnimationFrame(frame);
})();
