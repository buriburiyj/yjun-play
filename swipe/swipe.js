/* 스와이프 브릭 브레이커 — Swipe Brick Breaker (Yjun Play)
 * Flat matte gray, 6-column grid, number bricks, sky-blue ball stream.
 * 3 modes (classic / blitz / 10 challenge stages), 4 in-grid items + coin pickup, coin shop.
 * No ads, no payments, no login. localStorage only.
 */
(function () {
  'use strict';

  // ------------------------------------------------------------------ helpers
  function $(id) { return document.getElementById(id); }
  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function rand(n) { return Math.floor(Math.random() * n); }
  function padNum(n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ','); }

  var COLS = 6;
  var GAP = 2;
  var BALL_R_BASE = 7;
  var MAX_ITEMS_AGE = 8;

  var SKINS = [
    { id: 'blue',  name: '클래식 블루', color: '#5aa9ff', trail: 'rgba(90,169,255,0.28)', price: 0 },
    { id: 'mint',  name: '민트',        color: '#4fd8a8', trail: 'rgba(79,216,168,0.28)', price: 80 },
    { id: 'coral', name: '코랄',        color: '#ff7d6e', trail: 'rgba(255,125,110,0.28)', price: 120 },
    { id: 'gold',  name: '골드',        color: '#ffc83c', trail: 'rgba(255,200,60,0.28)', price: 200 },
    { id: 'onyx',  name: '오닉스',      color: '#2b2b30', trail: 'rgba(43,43,48,0.30)',   price: 350 }
  ];
  function skinById(id) {
    for (var i = 0; i < SKINS.length; i++) if (SKINS[i].id === id) return SKINS[i];
    return SKINS[0];
  }

  var ITEM_DEFS = {
    plus5:    { name: '다음 턴 +5공',   price: 60,  desc: '공 5개를 바로 더해요' },
    clearRow: { name: '맨 아래 줄 제거', price: 100, desc: '가장 아래 벽돌 줄을 지워요' },
    revive:   { name: '1회 부활',        price: 150, desc: '게임오버에서 한 번 더' }
  };

  var ITEM_COLORS = { g: '#86ffaf', l: '#ffd23f', c: '#7fd4ff', p: '#ffae5c' };

  // stage: digits 1-9 = base*mult brick, b = boss (base*6), g/l/c/p = item cell, o = coin, . = empty
  var STAGES = [
    { base: 1, balls: 3, turns: 3, rows: ['111111', '111111'] },
    { base: 1, balls: 3, turns: 3, rows: ['111111', '1.11.1', '111111'] },
    { base: 1, balls: 3, turns: 4, rows: ['222222', '2.2g22', '222222'] },
    { base: 1, balls: 4, turns: 4, rows: ['3.3.3.', '333333', '.3l3.3', '333333'] },
    { base: 1, balls: 4, turns: 5, rows: ['44b444', '4....4', '4.44.4', '4....4', '44b444'] },
    { base: 1, balls: 5, turns: 5, rows: ['555555', '.c55c.', '55..55', '555555'] },
    { base: 1, balls: 5, turns: 5, rows: ['4p4444', '444444', '.4bb4.', '444444', '44..44'] },
    { base: 1, balls: 6, turns: 7, rows: ['b8b8b8', '888888', '8.ll.8', '888888', '8b88b8'] },
    { base: 1, balls: 6, turns: 7, rows: ['55b55b', '555555', '5c55c5', '555555', 'b55b55', '555555'] },
    { base: 1, balls: 7, turns: 7, rows: ['bb77bb', '777777', '7p77p7', '777777', 'bb77bb', '777777'] }
  ];

  // ------------------------------------------------------------------ save
  var SAVE_KEY = 'yjun_swipe_v1';
  function freshSave() {
    return {
      coins: 0,
      best: { classic: 0, blitz: 0, stage: 0 },
      skin: 'blue',
      skins: ['blue'],
      items: { plus5: 0, clearRow: 0, revive: 0 },
      stage: { unlocked: 1, cleared: [] },
      stats: { games: 0, bricks: 0, coinsEarned: 0, items: 0, bestCombo: 0, turns: 0, playSec: 0, stageClears: 0 },
      sound: true,
      hintSeen: false
    };
  }
  function loadSave() {
    var d = freshSave();
    try {
      var raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return d;
      var o = JSON.parse(raw);
      if (!o || typeof o !== 'object') return d;
      if (typeof o.coins === 'number' && isFinite(o.coins)) d.coins = Math.max(0, Math.floor(o.coins));
      if (o.best && typeof o.best === 'object') {
        ['classic', 'blitz', 'stage'].forEach(function (k) {
          if (typeof o.best[k] === 'number' && isFinite(o.best[k])) d.best[k] = Math.max(0, Math.floor(o.best[k]));
        });
      }
      if (typeof o.skin === 'string' && skinById(o.skin).id === o.skin) d.skin = o.skin;
      if (Array.isArray(o.skins)) {
        o.skins.forEach(function (s) { if (typeof s === 'string' && skinById(s).id === s && d.skins.indexOf(s) < 0) d.skins.push(s); });
      }
      if (d.skins.indexOf(d.skin) < 0) d.skins.push(d.skin);
      if (o.items && typeof o.items === 'object') {
        ['plus5', 'clearRow', 'revive'].forEach(function (k) {
          if (typeof o.items[k] === 'number' && isFinite(o.items[k])) d.items[k] = clamp(Math.floor(o.items[k]), 0, 99);
        });
      }
      if (o.stage && typeof o.stage === 'object') {
        if (typeof o.stage.unlocked === 'number') d.stage.unlocked = clamp(Math.floor(o.stage.unlocked), 1, STAGES.length);
        if (Array.isArray(o.stage.cleared)) d.stage.cleared = o.stage.cleared.filter(function (n) { return typeof n === 'number' && n >= 1 && n <= STAGES.length; });
      }
      if (o.stats && typeof o.stats === 'object') {
        Object.keys(d.stats).forEach(function (k) {
          if (typeof o.stats[k] === 'number' && isFinite(o.stats[k])) d.stats[k] = Math.max(0, o.stats[k]);
        });
      }
      if (typeof o.sound === 'boolean') d.sound = o.sound;
      if (typeof o.hintSeen === 'boolean') d.hintSeen = o.hintSeen;
    } catch (e) { /* ignore corrupted save */ }
    return d;
  }
  var save = loadSave();
  var saveTimer = 0;
  function saveNow() {
    if (saveTimer) { clearTimeout(saveTimer); saveTimer = 0; }
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) { /* quota / private mode */ }
  }
  function saveSoon() {
    if (saveTimer) return;
    saveTimer = setTimeout(function () { saveTimer = 0; try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) {} }, 350);
  }

  // ------------------------------------------------------------------ DOM
  var canvas = $('game');
  var ctx = canvas.getContext('2d');
  var field = $('field');
  var overlay = $('overlay');
  var goalChip = $('goalChip');
  var hintPill = $('hintPill');
  var itemBar = $('itemBar');
  var flyCtl = $('flyCtl');
  var ffBtn = $('ffBtn');
  var recallBtn = $('recallBtn');
  var coinCountEl = $('coinCount');
  var bestEl = $('bestScore');
  var scoreEl = $('scoreNow');
  var cntPlus5 = $('cntPlus5');
  var cntClearRow = $('cntClearRow');

  // ------------------------------------------------------------------ layout
  var W = 390, H = 700, DPR = 1;
  var cellW = 65, cellH = 42, R = 7, gridTop = 6, ROWS = 16, Lx = 162, Ly = 680, itemRad = 14;

  function computeLayout(keepRows) {
    var rect = field.getBoundingClientRect();
    W = Math.max(200, Math.round(rect.width));
    H = Math.max(200, Math.round(rect.height));
    DPR = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(W * DPR);
    canvas.height = Math.round(H * DPR);
    cellW = W / COLS;
    cellH = Math.round(cellW * 0.66);
    R = Math.max(5.5, Math.min(9, W * 0.0185));
    gridTop = 24;
    var newRows = Math.floor((H - gridTop - 6) / cellH);
    Lx = 2.5 * cellW;
    Ly = H - 20;
    itemRad = cellH * 0.33;
    if (newRows !== ROWS) {
      var old = run ? run.rows : null;
      var oldRows = ROWS;
      ROWS = newRows;
      if (run) {
        var arr = emptyRows();
        if (old) {
          for (var i = 1; i <= Math.min(oldRows, ROWS); i++) {
            arr[ROWS - i] = old[oldRows - i];
          }
        }
        run.rows = arr;
      }
    }
  }

  var run = null;
  var FF = 1;
  var sheetMode = null;
  var resetArmed = false;
  var HP_SCALE = 0.85;

  function emptyRow() { var r = new Array(COLS); for (var c = 0; c < COLS; c++) r[c] = null; return r; }
  function emptyRows() { var a = new Array(ROWS); for (var r = 0; r < ROWS; r++) a[r] = emptyRow(); return a; }

  // ------------------------------------------------------------------ audio
  var AC = null;
  var lastTickSound = 0, lastBreakSound = 0;
  function initAudio() {
    if (AC) { if (AC.state === 'suspended' && AC.resume) { try { AC.resume(); } catch (e) {} } return; }
    try { var C = window.AudioContext || window.webkitAudioContext; if (C) AC = new C(); } catch (e) { AC = null; }
  }
  function beep(freq, dur, type, vol, slideTo, delay) {
    if (!save.sound || !AC) return;
    try {
      var t0 = AC.currentTime + (delay || 0);
      var o = AC.createOscillator(), g = AC.createGain();
      o.type = type || 'triangle';
      o.frequency.setValueAtTime(freq, t0);
      if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t0 + dur);
      g.gain.setValueAtTime(vol || 0.04, t0);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      o.connect(g); g.connect(AC.destination);
      o.start(t0); o.stop(t0 + dur + 0.02);
    } catch (e) {}
  }
  function sound(kind) {
    if (!save.sound || !AC) return;
    var now = performance.now();
    if (kind === 'tick') {
      if (now - lastTickSound < 30) return;
      lastTickSound = now;
      beep(280 + rand(70), 0.03, 'square', 0.016);
    } else if (kind === 'break') {
      if (now - lastBreakSound < 26) return;
      lastBreakSound = now;
      beep(520, 0.055, 'triangle', 0.045, 780);
    } else if (kind === 'launch') {
      beep(440, 0.05, 'sine', 0.04, 620);
    } else if (kind === 'item') {
      beep(660, 0.06, 'triangle', 0.05); beep(990, 0.07, 'triangle', 0.05, 0, 0.055);
    } else if (kind === 'coin') {
      beep(1180, 0.06, 'square', 0.03); beep(1560, 0.08, 'square', 0.03, 0, 0.05);
    } else if (kind === 'laser') {
      beep(900, 0.22, 'sawtooth', 0.035, 180);
    } else if (kind === 'power') {
      beep(300, 0.08, 'square', 0.04, 620); beep(620, 0.1, 'square', 0.04, 900, 0.07);
    } else if (kind === 'over') {
      beep(300, 0.14, 'triangle', 0.05, 240); beep(220, 0.16, 'triangle', 0.05, 170, 0.13); beep(150, 0.24, 'triangle', 0.05, 90, 0.27);
    } else if (kind === 'clear') {
      beep(523, 0.09, 'triangle', 0.05); beep(659, 0.09, 'triangle', 0.05, 0, 0.09); beep(784, 0.14, 'triangle', 0.055, 0, 0.18);
    } else if (kind === 'deny') {
      beep(150, 0.08, 'square', 0.03);
    } else if (kind === 'buy') {
      beep(700, 0.06, 'triangle', 0.045); beep(1050, 0.08, 'triangle', 0.045, 0, 0.055);
    }
  }

  // ------------------------------------------------------------------ run state
  function newRun(mode, stageIdx) {
    var sr = save.skin ? skinById(save.skin) : SKINS[0];
    run = {
      mode: mode,
      stage: mode === 'stage' ? clamp(stageIdx || 1, 1, STAGES.length) : 0,
      stageDef: null,
      phase: 'aim',
      score: 0,
      turn: 0,
      ballCount: 1,
      queue: 0,
      balls: [],
      rows: emptyRows(),
      particles: [],
      texts: [],
      beams: [],
      aim: null,
      aiming: false,
      aimValid: false,
      lastAim: { dx: 0, dy: -1 },
      landingX: null,
      streamT: 0,
      combo: 0,
      powerT: 0,
      turnPending: 0,
      dropAnim: 0,
      turnsLeft: 0,
      runCoins: 0,
      startedAt: performance.now(),
      idleTimer: 0,
      skin: sr,
      lastLandingCalc: 0
    };
    FF = 1;
    if (mode === 'stage') {
      run.stageDef = STAGES[run.stage - 1];
      run.ballCount = run.stageDef.balls;
      run.turnsLeft = run.stageDef.turns;
      loadStagePattern(run.stageDef);
    } else {
      run.ballCount = 1;
      spawnRow(0, 1, 0, true);
    }
    closeOverlay();
    hintPill.classList.toggle('gone', !!save.hintSeen);
    beginAim();
  }

  function loadStagePattern(def) {
    run.rows = emptyRows();
    var n = Math.min(def.rows.length, ROWS);
    for (var r = 0; r < n; r++) {
      var s = def.rows[r] || '';
      for (var c = 0; c < COLS; c++) {
        var ch = s.charAt(c) || '.';
        if (ch === '.') continue;
        if (ch >= '1' && ch <= '9') {
          var hp = def.base * parseInt(ch, 10);
          run.rows[r][c] = { hp: hp, maxHp: hp, boss: false, hitAt: 0 };
        } else if (ch === 'b') {
          var bh = def.base * 6;
          run.rows[r][c] = { hp: bh, maxHp: bh, boss: true, hitAt: 0 };
        } else if ('glcpo'.indexOf(ch) >= 0) {
          run.rows[r][c] = { hp: 0, item: ch, age: 0 };
        }
      }
    }
  }

  function spawnRow(r, hpBase, turn, initial) {
    var row = emptyRow();
    for (var c = 0; c < COLS; c++) {
      row[c] = { hp: hpBase, maxHp: hpBase, boss: false, hitAt: 0 };
    }
    var itemChance = run.mode === 'blitz' ? 0.30 : 0.16;
    if (initial) itemChance = 0;
    if (Math.random() < itemChance) {
      var ic = rand(COLS);
      row[ic] = { hp: 0, item: rollItemType(), age: 0 };
    }
    // gaps grow slowly over turns
    if (!initial && turn >= 2) {
      var gapCount = 0;
      if (Math.random() < Math.min(0.55, turn * 0.035)) gapCount = 1;
      if (turn > 14 && Math.random() < 0.30) gapCount = Math.min(2, gapCount + 1);
      for (var g = 0; g < gapCount; g++) {
        var gc = rand(COLS);
        if (row[gc] && !row[gc].item) row[gc] = null;
      }
    }
    // guarantee at least 4 bricks
    var cnt = 0;
    for (var k = 0; k < COLS; k++) if (row[k] && row[k].hp > 0) cnt++;
    for (var f = 0; f < COLS && cnt < 4; f++) {
      if (!row[f] || row[f].hp <= 0) { row[f] = { hp: hpBase, maxHp: hpBase, boss: false, hitAt: 0 }; cnt++; }
    }
    run.rows[r] = row;
  }

  function rollItemType() {
    var x = Math.random();
    if (x < 0.40) return 'g';
    if (x < 0.60) return 'l';
    if (x < 0.80) return 'c';
    if (x < 0.94) return 'p';
    return 'o';
  }

  function countBricks() {
    var n = 0;
    if (!run) return 0;
    for (var r = 0; r < ROWS; r++) {
      var row = run.rows[r];
      for (var c = 0; c < COLS; c++) { var cell = row[c]; if (cell && cell.hp > 0) n++; }
    }
    return n;
  }
  function countItems() {
    var n = 0;
    if (!run) return 0;
    for (var r = 0; r < ROWS; r++) {
      var row = run.rows[r];
      for (var c = 0; c < COLS; c++) { var cell = row[c]; if (cell && cell.item) n++; }
    }
    return n;
  }
  function rowHasBrick(r) {
    var row = run.rows[r];
    for (var c = 0; c < COLS; c++) { var cell = row[c]; if (cell && cell.hp > 0) return true; }
    return false;
  }
  function maxBrickHpOnField() {
    var m = 0;
    for (var r = 0; r < ROWS; r++) {
      var row = run.rows[r];
      for (var c = 0; c < COLS; c++) { var cell = row[c]; if (cell && cell.hp > m) m = cell.hp; }
    }
    return m;
  }

  // ------------------------------------------------------------------ turns
  function beginAim() {
    if (!run) return;
    run.phase = 'aim';
    run.queue = 0;
    run.combo = 0;
    run.powerT = 0;
    run.aim = null;
    run.aiming = false;
    run.aimValid = false;
    run.turnPending = 0;
    run.streamT = 0;
    run.balls.length = 0;
    run.landingX = null;
    updateLandingPreview();
    updateUi();
  }

  function ballSpeed() {
    var base = W * 1.55;
    if (run && run.mode === 'blitz') base *= 1.28;
    return base;
  }
  function streamInterval() {
    var blitz = run.mode === 'blitz';
    var base = blitz ? 34 : 46;
    var minIv = blitz ? 22 : 30;
    var cut = blitz ? 12 : 16;
    return Math.max(minIv, base - Math.min(cut, run.ballCount * 0.025)) / 1000;
  }

  function spawnBall() {
    var dx = run.lastAim.dx, dy = run.lastAim.dy;
    var sp = ballSpeed();
    run.balls.push({
      x: Lx, y: Ly, vx: dx * sp, vy: dy * sp,
      lowVy: 0, flight: 0
    });
  }

  function fire() {
    if (!run || run.phase !== 'aim' || !run.aim) return;
    if (!overlay.hidden) return;
    run.phase = 'firing';
    run.lastAim = { dx: run.aim.dx, dy: run.aim.dy };
    run.queue = Math.max(0, run.ballCount - 1);
    run.combo = 0;
    run.streamT = streamInterval();
    run.powerT = 0;
    run.turnPending = 0;
    run.aim = null;
    run.aiming = false;
    run.aimValid = false;
    spawnBall();
    sound('launch');
    if (!save.hintSeen) { save.hintSeen = true; hintPill.classList.add('gone'); saveSoon(); }
    computeLanding();
    updateUi();
  }

  function recall() {
    if (!run || run.phase !== 'firing') return;
    run.queue = 0;
    for (var i = 0; i < run.balls.length; i++) {
      var b = run.balls[i];
      splash(b.x, b.y);
    }
    run.balls.length = 0;
    run.turnPending = 0.06;
  }

  function doTurnEnd() {
    run.turnPending = 0;
    if (run.mode === 'stage') {
      if (countBricks() === 0) { stageClear(); return; }
      run.turnsLeft--;
      if (run.turnsLeft <= 0) { stageFail(); return; }
      beginAim();
      return;
    }
    run.turn++;
    save.stats.turns++;
    if (!dropAndSpawn()) return;
    beginAim();
  }

  function dropAndSpawn() {
    for (var r = ROWS - 1; r >= 1; r--) run.rows[r] = run.rows[r - 1];
    run.rows[0] = emptyRow();
    // age items, drop expired
    for (var rr = 1; rr < ROWS; rr++) {
      var row = run.rows[rr];
      for (var c = 0; c < COLS; c++) {
        var cell = row[c];
        if (cell && cell.item) {
          cell.age++;
          if (cell.age >= MAX_ITEMS_AGE) row[c] = null;
        }
      }
    }
    run.dropAnim = 1;
    if (rowHasBrick(ROWS - 1)) { gameOver(); return false; }
    spawnRow(0, Math.max(1, Math.round(run.score * HP_SCALE)), run.turn, false);
    return true;
  }

  // ------------------------------------------------------------------ simulation
  function simulate(simDt) {
    if (!run) return;
    if (run.phase !== 'firing') return;
    if (run.turnPending > 0) {
      run.turnPending -= simDt;
      if (run.turnPending <= 0) doTurnEnd();
      return;
    }
    var MAXSLICE = 0.0055;
    var n = Math.ceil(simDt / MAXSLICE);
    if (n < 1) n = 1;
    if (n > 24) n = 24;
    var sdt = simDt / n;
    for (var i = 0; i < n; i++) {
      if (run.phase !== 'firing') break;
      if (run.queue > 0) {
        run.streamT += sdt;
        var iv = streamInterval();
        while (run.queue > 0 && run.streamT >= iv) {
          run.streamT -= iv;
          spawnBall();
          run.queue--;
        }
      }
      if (run.powerT > 0) run.powerT = Math.max(0, run.powerT - sdt);
      var balls = run.balls;
      for (var j = balls.length - 1; j >= 0; j--) {
        var b = balls[j];
        stepBall(b, sdt);
        if (b.dead) { balls[j] = balls[balls.length - 1]; balls.pop(); }
      }
      if (run.queue === 0 && run.balls.length === 0 && run.turnPending <= 0) {
        run.turnPending = 0.12;
      }
      if (run.turnPending > 0) {
        run.turnPending -= sdt;
        if (run.turnPending <= 0) { doTurnEnd(); break; }
      }
    }
  }

  function cellAtPoint(x, y) {
    if (y < gridTop) return null;
    var r = Math.floor((y - gridTop) / cellH);
    var c = Math.floor(x / cellW);
    if (r < 0 || r >= ROWS || c < 0 || c >= COLS) return null;
    var cell = run.rows[r][c];
    if (cell && cell.hp > 0) return { cell: cell, r: r, c: c };
    return null;
  }

  function stepBall(b, dt) {
    var sp = Math.sqrt(b.vx * b.vx + b.vy * b.vy) || 1;
    b.flight += dt;
    // anti-infinite-horizontal-bounce: nudge vertical velocity if trapped sideways
    if (Math.abs(b.vy) < sp * 0.07) {
      b.lowVy += dt;
      if (b.lowVy > 0.9) {
        var sgn = b.vy >= 0 ? 1 : -1;
        b.vy = sgn * sp * 0.36;
        var k = sp / Math.sqrt(b.vx * b.vx + b.vy * b.vy);
        b.vx *= k; b.vy *= k;
        b.lowVy = 0;
      }
    } else {
      b.lowVy = 0;
    }
    b.x += b.vx * dt;
    b.y += b.vy * dt;

    // walls
    if (b.x < R) { b.x = R; b.vx = Math.abs(b.vx); }
    else if (b.x > W - R) { b.x = W - R; b.vx = -Math.abs(b.vx); }
    if (b.y < R) { b.y = R; b.vy = Math.abs(b.vy); }

    // bottom return
    if (b.y > H - 5) {
      b.y = H - 5;
      if (b.vy > 0) {
        b.dead = true;
        splash(b.x, b.y);
        return;
      }
    }

    // bricks (check cells overlapped by the ball radius)
    var c0 = clamp(Math.floor((b.x - R) / cellW), 0, COLS - 1);
    var c1 = clamp(Math.floor((b.x + R) / cellW), 0, COLS - 1);
    var r0 = clamp(Math.floor((b.y - R - gridTop) / cellH), 0, ROWS - 1);
    var r1 = clamp(Math.floor((b.y + R - gridTop) / cellH), 0, ROWS - 1);
    for (var r = r0; r <= r1; r++) {
      for (var c = c0; c <= c1; c++) {
        var cell = run.rows[r][c];
        if (!cell) continue;
        if (cell.hp > 0) {
          if (collideBrick(b, r, c, cell)) return;
        } else if (cell.item) {
          var cx = c * cellW + cellW / 2, cy = gridTop + r * cellH + cellH / 2;
          var ddx = b.x - cx, ddy = b.y - cy;
          if (ddx * ddx + ddy * ddy < (itemRad + R * 0.4) * (itemRad + R * 0.4)) {
            collectItem(r, c, cell);
          }
        }
      }
    }
  }

  function collideBrick(b, r, c, cell) {
    var rx = c * cellW + GAP, ry = gridTop + r * cellH + GAP;
    var rw = cellW - 2 * GAP, rh = cellH - 2 * GAP;
    var qx = clamp(b.x, rx, rx + rw), qy = clamp(b.y, ry, ry + rh);
    var dx = b.x - qx, dy = b.y - qy;
    var d2 = dx * dx + dy * dy;
    if (d2 >= R * R) return false;
    if (d2 > 0.0001) {
      var d = Math.sqrt(d2);
      var nx = dx / d, ny = dy / d;
      b.x = qx + nx * (R + 0.01);
      b.y = qy + ny * (R + 0.01);
      var dot = b.vx * nx + b.vy * ny;
      if (dot < 0) { b.vx -= 2 * dot * nx; b.vy -= 2 * dot * ny; }
    } else {
      // center inside the brick: push out along the shallowest side
      var pl = (b.x - rx) + R, pr = (rx + rw - b.x) + R, pt = (b.y - ry) + R, pb = (ry + rh - b.y) + R;
      var m = Math.min(pl, pr, pt, pb);
      if (m === pl) { b.x = rx - R; b.vx = -Math.abs(b.vx); }
      else if (m === pr) { b.x = rx + rw + R; b.vx = Math.abs(b.vx); }
      else if (m === pt) { b.y = ry - R; b.vy = -Math.abs(b.vy); }
      else { b.y = ry + rh + R; b.vy = Math.abs(b.vy); }
    }
    var dmg = run.powerT > 0 ? 2 : 1;
    damageCell(r, c, cell, dmg);
    return true;
  }

  function damageCell(r, c, cell, dmg) {
    if (!cell || cell.hp <= 0) return;
    cell.hp -= dmg;
    cell.hitAt = performance.now();
    if (cell.hp <= 0) {
      destroyCell(r, c, cell);
    } else {
      sound('tick');
    }
  }

  function destroyCell(r, c, cell) {
    run.rows[r][c] = null;
    run.score++;
    run.ballCount++;
    run.combo++;
    if (run.combo > save.stats.bestCombo) save.stats.bestCombo = run.combo;
    var gain = 1;
    if (run.mode === 'blitz' && run.combo % 5 === 0) gain += 2;
    addCoins(gain);
    save.stats.bricks++;
    brickParticles(r, c, cell);
    sound('break');
    var bestKey = run.mode;
    if (run.score > save.best[bestKey]) save.best[bestKey] = run.score;
    saveSoon();
    updateScoreUi();
    if (run.mode === 'stage') updateGoalUi();
  }

  function collectItem(r, c, cell) {
    var t = cell.item;
    run.rows[r][c] = null;
    save.stats.items++;
    var cx = c * cellW + cellW / 2, cy = gridTop + r * cellH + cellH / 2;
    if (t === 'g') {
      run.ballCount++;
      floatText(cx, cy, '+1 공', ITEM_COLORS.g);
      sound('item');
    } else if (t === 'o') {
      addCoins(5);
      floatText(cx, cy, '+5 코인', '#ffc83c');
      sound('coin');
    } else if (t === 'l') {
      fireBeam(r, c, false);
      sound('laser');
    } else if (t === 'c') {
      fireBeam(r, c, true);
      sound('laser');
    } else if (t === 'p') {
      run.powerT = 4.0;
      floatText(cx, cy, '파워볼 2×', '#ffb347');
      sound('power');
    }
    updateScoreUi();
    updateGoalUi();
    saveSoon();
  }

  function fireBeam(r, c, cross) {
    var dmg = Math.max(1, Math.floor(run.ballCount * 0.4));
    var i;
    for (i = 0; i < COLS; i++) damageCell(r, i, run.rows[r][i], dmg);
    run.beams.push({ kind: cross ? 'both' : 'row', r: r, c: c, life: 0.34, max: 0.34 });
    if (cross) {
      for (i = 0; i < ROWS; i++) {
        if (i === r) continue;
        damageCell(i, c, run.rows[i][c], dmg);
      }
    }
  }

  function addCoins(n) {
    if (n <= 0) return;
    save.coins += n;
    save.stats.coinsEarned += n;
    if (run) run.runCoins += n;
    if (coinCountEl) coinCountEl.textContent = padNum(save.coins);
    saveSoon();
  }

  // ------------------------------------------------------------------ effects (visual only)
  function brickParticles(r, c, cell) {
    var cx = c * cellW + cellW / 2, cy = gridTop + r * cellH + cellH / 2;
    var col = brickColor(cell.maxHp || 1, cell);
    for (var i = 0; i < 5; i++) {
      var a = Math.random() * Math.PI * 2;
      var sp = 40 + Math.random() * 110;
      run.particles.push({
        x: cx + (Math.random() - 0.5) * cellW * 0.5, y: cy + (Math.random() - 0.5) * cellH * 0.5,
        vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 40,
        life: 0.28 + Math.random() * 0.16, max: 0.44,
        size: 3 + Math.random() * 3.5, color: col
      });
    }
    if (run.particles.length > 220) run.particles.splice(0, run.particles.length - 220);
  }
  function splash(x, y) {
    run.particles.push({ x: x, y: y, vx: 0, vy: -20, life: 0.16, max: 0.16, size: 3.5, color: '#ffffff' });
  }
  function floatText(x, y, str, color) {
    run.texts.push({ x: x, y: y, str: str, color: color, life: 0.9, max: 0.9 });
    if (run.texts.length > 14) run.texts.shift();
  }

  function updateFx(dt) {
    if (!run) return;
    if (run.dropAnim > 0) run.dropAnim = Math.max(0, run.dropAnim - dt / 0.13);
    var i;
    for (i = run.particles.length - 1; i >= 0; i--) {
      var p = run.particles[i];
      p.life -= dt;
      if (p.life <= 0) { run.particles.splice(i, 1); continue; }
      p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 420 * dt; p.vx *= 0.985;
    }
    for (i = run.texts.length - 1; i >= 0; i--) {
      var t = run.texts[i];
      t.life -= dt; t.y -= 34 * dt;
      if (t.life <= 0) run.texts.splice(i, 1);
    }
    for (i = run.beams.length - 1; i >= 0; i--) {
      run.beams[i].life -= dt;
      if (run.beams[i].life <= 0) run.beams.splice(i, 1);
    }
    if (run.phase === 'firing' || run.phase === 'aim') {
      save.stats.playSec += dt;
    }
  }

  // ------------------------------------------------------------------ aim prediction
  function traceAim(dx, dy) {
    // dotted preview: up to 1 wall bounce, stops at first brick
    var pts = [{ x: Lx, y: Ly }];
    var x = Lx, y = Ly, vx = dx, vy = dy, step = 5, bounces = 0, accent = 0;
    for (var i = 0; i < 900; i++) {
      x += vx * step; y += vy * step;
      accent++;
      if (x < R) { x = R; vx = -vx; bounces++; } else if (x > W - R) { x = W - R; vx = -vx; bounces++; }
      if (y < R) { y = R; vy = -vy; bounces++; }
      if (y > H - 6) { pts.push({ x: x, y: y }); break; }
      var hit = cellAtPoint(x, y);
      if (hit) { pts.push({ x: x, y: y }); break; }
      if (bounces > 1) break;
      if (accent >= 2) { accent = 0; pts.push({ x: x, y: y }); }
    }
    return pts;
  }

  function predictLandingX(dx, dy) {
    var x = Lx, y = Ly, vx = dx, vy = dy, step = 5, spins = 0;
    for (var i = 0; i < 1400; i++) {
      var px = x, py = y;
      x += vx * step; y += vy * step;
      if (x < R) { x = R; vx = -vx; } else if (x > W - R) { x = W - R; vx = -vx; }
      if (y < R) { y = R; vy = -vy; }
      if (y > H - 6) return clamp(x, 8, W - 8);
      if (y > gridTop) {
        var r = Math.floor((y - gridTop) / cellH);
        var c = Math.floor(x / cellW);
        if (r >= 0 && r < ROWS && c >= 0 && c < COLS) {
          var cell = run.rows[r][c];
          if (cell && cell.hp > 0) {
            var rx = c * cellW + GAP, ry = gridTop + r * cellH + GAP;
            var rw = cellW - 2 * GAP, rh = cellH - 2 * GAP;
            if (px <= rx || px >= rx + rw) vx = -vx;
            else if (py <= ry || py >= ry + rh) vy = -vy;
            else { vx = -vx; vy = -vy; }
            x = px; y = py;
            spins++;
            if (spins > 60) return null;
          }
        }
      }
    }
    return null;
  }

  function updateLandingPreview() {
    if (!run) return;
    if (run.aim) run.landingX = predictLandingX(run.aim.dx, run.aim.dy);
    else run.landingX = null;
  }
  function computeLanding() {
    if (!run || !run.lastAim) return;
    run.landingX = predictLandingX(run.lastAim.dx, run.lastAim.dy);
  }

  // ------------------------------------------------------------------ colours
  function lerp(a, b, t) { return Math.round(a + (b - a) * t); }
  var COLOR_STOPS = [
    { r: 1.00, c: [255, 141, 158] },
    { r: 0.78, c: [255, 154, 149] },
    { r: 0.55, c: [255, 170, 155] },
    { r: 0.30, c: [255, 190, 158] },
    { r: 0.00, c: [255, 212, 170] }
  ];
  var stageRefHp = 1;
  function brickColor(hp, cell) {
    var ref = Math.max(1, stageRefHp);
    var ratio = clamp(hp / ref, 0, 1);
    for (var i = 0; i < COLOR_STOPS.length - 1; i++) {
      var a = COLOR_STOPS[i], b = COLOR_STOPS[i + 1];
      if (ratio <= a.r && ratio >= b.r) {
        var t = (a.r - ratio) / (a.r - b.r || 1);
        return 'rgb(' + lerp(a.c[0], b.c[0], t) + ',' + lerp(a.c[1], b.c[1], t) + ',' + lerp(a.c[2], b.c[2], t) + ')';
      }
    }
    var last = COLOR_STOPS[COLOR_STOPS.length - 1].c;
    return 'rgb(' + last[0] + ',' + last[1] + ',' + last[2] + ')';
  }

  // ------------------------------------------------------------------ drawing
  function rr(x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function drawItemGlyph(type, cx, cy, rad) {
    var col = ITEM_COLORS[type];
    if (type === 'o') {
      ctx.fillStyle = '#ffc83c';
      ctx.beginPath(); ctx.arc(cx, cy, rad * 0.72, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#1b1b1b'; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.arc(cx, cy, rad * 0.72, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = '#1b1b1b';
      ctx.font = '900 ' + Math.round(rad * 0.82) + 'px -apple-system, Arial, sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('S', cx, cy + 0.5);
      return;
    }
    // ring
    ctx.strokeStyle = col;
    ctx.lineWidth = Math.max(3.4, rad * 0.27);
    ctx.beginPath(); ctx.arc(cx, cy, rad, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = col;
    if (type === 'g') {
      ctx.beginPath(); ctx.arc(cx, cy, rad * 0.36, 0, Math.PI * 2); ctx.fill();
    } else if (type === 'l') {
      var s = rad * 0.58;
      ctx.beginPath();
      ctx.moveTo(cx + s * 0.15, cy - s);
      ctx.lineTo(cx + s * 0.55, cy - s);
      ctx.lineTo(cx + s * 0.08, cy - s * 0.10);
      ctx.lineTo(cx + s * 0.52, cy - s * 0.10);
      ctx.lineTo(cx - s * 0.35, cy + s);
      ctx.lineTo(cx - s * 0.02, cy + s * 0.12);
      ctx.lineTo(cx - s * 0.46, cy + s * 0.12);
      ctx.closePath(); ctx.fill();
    } else if (type === 'c') {
      var a = rad * 0.16, l = rad * 0.52;
      ctx.fillRect(cx - a, cy - l, a * 2, l * 2);
      ctx.fillRect(cx - l, cy - a, l * 2, a * 2);
    } else if (type === 'p') {
      ctx.fillStyle = '#b8631c';
      ctx.font = '900 ' + Math.round(rad * 0.86) + 'px -apple-system, Arial, sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('2×', cx, cy + 0.5);
    }
  }

  function draw(ts) {
    if (!run) return;
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, W, H);
    var oy = -cellH * run.dropAnim;
    stageRefHp = Math.max(1, maxBrickHpOnField());

    // bricks & items
    var nowMs = ts || performance.now();
    for (var r = 0; r < ROWS; r++) {
      var row = run.rows[r];
      if (!row) continue;
      for (var c = 0; c < COLS; c++) {
        var cell = row[c];
        if (!cell) continue;
        var x = c * cellW + GAP, y = gridTop + r * cellH + GAP + oy, w = cellW - 2 * GAP, h = cellH - 2 * GAP;
        if (cell.hp > 0) {
          ctx.fillStyle = brickColor(cell.hp, cell);
          rr(x, y, w, h, 4); ctx.fill();
          if (cell.boss) {
            ctx.strokeStyle = 'rgba(110,35,50,0.45)';
            ctx.lineWidth = 2;
            rr(x + 3, y + 3, w - 6, h - 6, 3); ctx.stroke();
          }
          var flash = nowMs - cell.hitAt;
          if (flash >= 0 && flash < 120) {
            ctx.fillStyle = 'rgba(255,255,255,' + (0.38 * (1 - flash / 120)).toFixed(3) + ')';
            rr(x, y, w, h, 4); ctx.fill();
          }
          var label = String(cell.hp);
          var fs = Math.min(cellH * 0.44, (w - 8) / (label.length * 0.60));
          fs = Math.max(9, Math.round(fs * 10) / 10);
          ctx.fillStyle = '#5b5b5d';
          ctx.font = '800 ' + fs + 'px -apple-system, "Helvetica Neue", Arial, sans-serif';
          ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.fillText(label, x + w / 2, y + h / 2 + 0.5);
        } else if (cell.item) {
          var alpha = cell.age >= MAX_ITEMS_AGE - 2 ? 0.55 : 1;
          ctx.save();
          ctx.globalAlpha = alpha;
          drawItemGlyph(cell.item, c * cellW + cellW / 2, gridTop + r * cellH + cellH / 2 + oy, itemRad);
          ctx.restore();
        }
      }
    }

    // beams (laser / cross)
    for (var bi = 0; bi < run.beams.length; bi++) {
      var bm = run.beams[bi];
      var ba = bm.life / bm.max;
      ctx.fillStyle = 'rgba(255,214,90,' + (0.55 * ba).toFixed(3) + ')';
      if (bm.kind === 'row' || bm.kind === 'both') {
        ctx.fillRect(0, gridTop + bm.r * cellH + GAP, W, cellH - 2 * GAP);
      }
      if (bm.kind === 'both') {
        ctx.fillRect(bm.c * cellW + GAP, gridTop, cellW - 2 * GAP, H - gridTop);
      }
    }

    // particles
    for (var pi = 0; pi < run.particles.length; pi++) {
      var p = run.particles[pi];
      ctx.globalAlpha = clamp(p.life / p.max, 0, 1);
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    }
    ctx.globalAlpha = 1;

    var skin = run.skin;
    var ballCol = run.powerT > 0 ? '#ffb347' : skin.color;
    var trailCol = run.powerT > 0 ? 'rgba(255,179,71,0.30)' : skin.trail;

    // aim preview (dotted line + landing ring)
    if (run.phase === 'aim' && run.aim) {
      var pts = traceAim(run.aim.dx, run.aim.dy);
      ctx.fillStyle = skin.color;
      for (var qi = 1; qi < pts.length; qi++) {
        ctx.globalAlpha = clamp(1 - qi / (pts.length + 6), 0.3, 1);
        ctx.beginPath(); ctx.arc(pts[qi].x, pts[qi].y, 2.7, 0, Math.PI * 2); ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
    if (run.landingX != null && (run.phase === 'aim' || run.phase === 'firing')) {
      var lx = run.landingX, ly = H - 4;
      ctx.strokeStyle = '#86ffaf';
      ctx.lineWidth = 4.2;
      ctx.beginPath(); ctx.arc(lx, ly, 8.5, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = '#86ffaf';
      ctx.beginPath(); ctx.arc(lx, ly, 3.2, 0, Math.PI * 2); ctx.fill();
    }

    // balls
    var balls = run.balls;
    for (var k = 0; k < balls.length; k++) {
      var b = balls[k];
      ctx.strokeStyle = trailCol;
      ctx.lineWidth = R * 1.55;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(b.x - b.vx * 0.018, b.y - b.vy * 0.018);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
      ctx.fillStyle = ballCol;
      ctx.beginPath(); ctx.arc(b.x, b.y, R, 0, Math.PI * 2); ctx.fill();
    }
    // resting ball at launcher while aiming
    if (run.phase === 'aim') {
      ctx.fillStyle = ballCol;
      ctx.beginPath(); ctx.arc(Lx, Ly, R, 0, Math.PI * 2); ctx.fill();
    }
    ctx.lineCap = 'butt';

    // counter xN
    var counter = run.phase === 'firing' ? run.queue : run.ballCount;
    ctx.fillStyle = skin.color;
    ctx.font = '800 18px -apple-system, "Helvetica Neue", Arial, sans-serif';
    ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
    ctx.fillText('x' + counter, Lx + 8, H - 52);
    if (run.phase === 'firing' && run.powerT > 0) {
      ctx.fillStyle = '#b8631c';
      ctx.font = '900 12px -apple-system, Arial, sans-serif';
      ctx.fillText('2× 파워 ' + run.powerT.toFixed(1) + 's', Lx + 8, H - 70);
    }

    // floating texts
    for (var ti = 0; ti < run.texts.length; ti++) {
      var tx = run.texts[ti];
      ctx.globalAlpha = clamp(tx.life / tx.max, 0, 1);
      ctx.fillStyle = tx.color;
      ctx.font = '900 14px -apple-system, "Apple SD Gothic Neo", Arial, sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(tx.str, tx.x, tx.y);
    }
    ctx.globalAlpha = 1;
  }

  // ------------------------------------------------------------------ HUD / UI
  function canvasVisible() { return true; }

  function updateScoreUi() {
    if (!run) return;
    scoreEl.textContent = padNum(run.score);
    bestEl.textContent = padNum(save.best[run.mode] || 0);
    coinCountEl.textContent = padNum(save.coins);
  }
  function updateGoalUi() {
    if (!run) return;
    var txt = '';
    if (run.mode === 'classic') txt = '클래식 무한 · 턴 ' + (run.turn + 1);
    else if (run.mode === 'blitz') txt = '스피드 블리츠 · 턴 ' + (run.turn + 1) + (run.combo >= 5 ? ' · 콤보 ' + run.combo : '');
    else txt = '스테이지 ' + run.stage + ' · 남은 턴 ' + Math.max(0, run.turnsLeft) + ' · 벽돌 ' + countBricks();
    goalChip.textContent = txt;
    goalChip.hidden = false;
  }
  function updateItemBar() {
    var showPlus = save.items.plus5 > 0;
    var showClear = save.items.clearRow > 0;
    var alive = run && run.phase !== 'over';
    itemBar.hidden = !(alive && (showPlus || showClear));
    cntPlus5.textContent = save.items.plus5;
    cntClearRow.textContent = save.items.clearRow;
  }
  function updateUi() {
    if (!run) return;
    updateScoreUi();
    updateGoalUi();
    updateItemBar();
    var firing = run.phase === 'firing';
    flyCtl.hidden = !firing;
    ffBtn.textContent = FF + '×';
  }

  // ------------------------------------------------------------------ sheet rendering
  function esc(s) { return String(s).replace(/[&<>"]/g, function (ch) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[ch]; }); }

  function openSheet(kind) {
    sheetMode = kind;
    resetArmed = false;
    renderSheet();
    overlay.hidden = false;
    updateItemBar();
  }
  function closeOverlay() {
    sheetMode = null;
    resetArmed = false;
    overlay.hidden = true;
    overlay.innerHTML = '';
    if (run) updateItemBar();
  }

  function sheetHead(title) {
    return '<div class="sheet-head"><h2>' + esc(title) + '</h2><button type="button" class="sq-btn sm" data-act="close" aria-label="닫기">✕</button></div>';
  }

  function renderSheet() {
    var html = '';
    if (sheetMode === 'mode') html = sheetModeHtml();
    else if (sheetMode === 'shop') html = sheetShopHtml();
    else if (sheetMode === 'stats') html = sheetStatsHtml();
    else if (sheetMode === 'menu') html = sheetMenuHtml();
    else if (sheetMode === 'over') html = sheetOverHtml();
    else if (sheetMode === 'clear') html = sheetClearHtml();
    else if (sheetMode === 'fail') html = sheetFailHtml();
    overlay.innerHTML = html ? '<div class="sheet">' + html + '</div>' : '';
  }

  function sheetModeHtml() {
    var cleared = save.stage.cleared;
    var h = sheetHead('모드');
    h += '<button type="button" class="mode-card' + (run.mode === 'classic' ? ' active' : '') + '" data-act="start-mode" data-mode="classic">' +
      '<b>클래식 무한</b><span>오리지널 스와이프 벽돌깨기. 한 줄씩 내려오고, 벽돌을 부술수록 공이 늘어난다.</span><i>최고기록 ' + padNum(save.best.classic) + '</i></button>';
    h += '<button type="button" class="mode-card' + (run.mode === 'blitz' ? ' active' : '') + '" data-act="start-mode" data-mode="blitz">' +
      '<b>스피드 블리츠</b><span>공이 더 빠르고 아이템이 2배! 콤보 5개마다 코인 +2 보너스.</span><i>최고기록 ' + padNum(save.best.blitz) + '</i></button>';
    h += '<button type="button" class="mode-card' + (run.mode === 'stage' ? ' active' : '') + '" data-act="start-mode" data-mode="stage">' +
      '<b>챌린지 스테이지</b><span>1~10 스테이지 퍼즐. 제한 턴 안에 벽돌을 모두 부수면 클리어 — 보스 벽돌과 아이템, 코인 보상.</span><i>최고기록 ' + padNum(save.best.stage) + ' · 클리어 ' + cleared.length + '/' + STAGES.length + '</i></button>';
    h += '<div class="stage-grid">';
    for (var i = 1; i <= STAGES.length; i++) {
      var locked = i > save.stage.unlocked;
      var isCleared = cleared.indexOf(i) >= 0;
      h += '<button type="button" class="stage-btn' + (isCleared ? ' cleared' : '') + (locked ? ' locked' : '') + '" data-act="start-stage" data-stage="' + i + '"' + (locked ? ' disabled' : '') + ' aria-label="스테이지 ' + i + '">' + i + '</button>';
    }
    h += '</div><p class="note">모드를 고르면 새 게임이 시작돼요.</p>';
    return h;
  }

  function sheetShopHtml() {
    var h = sheetHead('상점');
    h += '<div class="shop-coins"><span class="coin-ico">S</span><b id="shopCoins">' + padNum(save.coins) + '</b></div>';
    h += '<h3 class="sec">볼 스킨</h3><div class="row-list">';
    SKINS.forEach(function (s) {
      var owned = save.skins.indexOf(s.id) >= 0;
      var active = save.skin === s.id;
      var btn;
      if (active) btn = '<span class="tag">사용 중</span>';
      else if (owned) btn = '<button type="button" class="btn sm ghost" data-act="use-skin" data-skin="' + s.id + '">선택</button>';
      else btn = '<button type="button" class="btn sm" data-act="buy-skin" data-skin="' + s.id + '"' + (save.coins < s.price ? ' disabled' : '') + '>' + padNum(s.price) + ' 코인</button>';
      h += '<div class="row-item"><span class="swatch" style="background:' + s.color + '"></span>' +
        '<div class="row-copy"><b>' + esc(s.name) + '</b><span>' + (s.price === 0 ? '기본 무료' : padNum(s.price) + ' 코인') + '</span></div>' + btn + '</div>';
    });
    h += '</div><h3 class="sec">아이템</h3><div class="row-list">';
    ['plus5', 'clearRow', 'revive'].forEach(function (k) {
      var it = ITEM_DEFS[k];
      var have = save.items[k] || 0;
      h += '<div class="row-item"><div class="row-copy"><b>' + esc(it.name) + (have > 0 ? ' ×' + have : '') + '</b><span>' + esc(it.desc) + '</span></div>' +
        '<button type="button" class="btn sm" data-act="buy-item" data-item="' + k + '"' + (save.coins < it.price ? ' disabled' : '') + '>' + padNum(it.price) + ' 코인</button></div>';
    });
    h += '</div><p class="note">코인은 플레이로만 모아요 · 광고·결제 없음</p>';
    return h;
  }

  function fmtTime(sec) {
    sec = Math.floor(sec);
    var m = Math.floor(sec / 60);
    if (m < 60) return m + '분 ' + (sec % 60) + '초';
    return Math.floor(m / 60) + '시간 ' + (m % 60) + '분';
  }
  function sheetStatsHtml() {
    var st = save.stats;
    var h = sheetHead('통계');
    h += '<div class="row-list">';
    h += '<div class="stat-row"><span>플레이 횟수</span><b>' + padNum(st.games) + '</b></div>';
    h += '<div class="stat-row"><span>부순 벽돌</span><b>' + padNum(st.bricks) + '</b></div>';
    h += '<div class="stat-row"><span>모은 코인 (누적)</span><b>' + padNum(st.coinsEarned) + '</b></div>';
    h += '<div class="stat-row"><span>획득한 아이템</span><b>' + padNum(st.items) + '</b></div>';
    h += '<div class="stat-row"><span>최고 콤보</span><b>' + padNum(st.bestCombo) + '</b></div>';
    h += '<div class="stat-row"><span>스테이지 클리어</span><b>' + save.stage.cleared.length + ' / ' + STAGES.length + '</b></div>';
    h += '<div class="stat-row"><span>플레이 시간</span><b>' + fmtTime(st.playSec) + '</b></div>';
    h += '<div class="stat-row"><span>클래식 최고</span><b>' + padNum(save.best.classic) + '</b></div>';
    h += '<div class="stat-row"><span>블리츠 최고</span><b>' + padNum(save.best.blitz) + '</b></div>';
    h += '<div class="stat-row"><span>스테이지 최고 점수</span><b>' + padNum(save.best.stage) + '</b></div>';
    h += '</div>';
    return h;
  }

  function sheetMenuHtml() {
    var h = sheetHead('메뉴');
    h += '<div class="menu-row"><span>사운드</span><button type="button" class="btn sm' + (save.sound ? '' : ' ghost') + '" data-act="toggle-sound">' + (save.sound ? '켜짐' : '꺼짐') + '</button></div>';
    h += '<h3 class="sec">게임 방법</h3><ul class="howto">' +
      '<li>화면 아무 곳이나 끌어서 조준하고, 놓으면 발사!</li>' +
      '<li>공은 벽과 벽돌에 튕기며 숫자를 1씩 깎아요(파워볼은 2).</li>' +
      '<li>벽돌을 부수면 공이 1개씩 늘어나요.</li>' +
      '<li>턴이 끝나면 새 줄이 내려와요 — 맨 아래 줄까지 오면 게임오버.</li>' +
      '<li>◎ +1공 · ⚡ 가로 레이저 · ＋ 십자 폭탄 · 2× 파워볼.</li></ul>';
    if (resetArmed) {
      h += '<div class="menu-row"><span>정말 기록을 지울까요?</span><span><button type="button" class="btn sm" data-act="reset-save">확인</button> <button type="button" class="btn sm ghost" data-act="reset-cancel">취소</button></span></div>';
    } else {
      h += '<div class="menu-row"><span>기록·코인 초기화</span><button type="button" class="btn sm ghost" data-act="reset-ask">초기화</button></div>';
    }
    h += '<a class="btn ghost full" href="../">Yjun Play 홈으로</a>';
    h += '<p class="note">스와이프 브릭 브레이커 · Yjun Play · 기록은 이 기기에만 저장돼요.</p>';
    return h;
  }

  function sheetOverHtml() {
    var modeName = run.mode === 'classic' ? '클래식 무한' : (run.mode === 'blitz' ? '스피드 블리츠' : '스테이지 ' + run.stage);
    var h = '<h2>게임 오버</h2>';
    h += '<div class="over-score">' + esc(modeName) + '<br>현재점수 <b>' + padNum(run.score) + '</b><br>최고기록 <b>' + padNum(save.best[run.mode]) + '</b></div>';
    h += '<div class="over-coins">이번 판 획득 +' + padNum(run.runCoins) + ' 코인 · 보유 ' + padNum(save.coins) + '</div>';
    h += '<div class="over-btns">';
    if (save.items.revive > 0) {
      h += '<button type="button" class="btn" data-act="revive">부활하기 (보유 ' + save.items.revive + ')</button>';
    }
    h += '<button type="button" class="btn ghost" data-act="retry">다시 하기</button>';
    h += '<button type="button" class="btn ghost" data-act="open-mode">모드 바꾸기</button>';
    h += '</div>';
    return h;
  }

  function sheetClearHtml() {
    var reward = run.lastReward || 0;
    var hasNext = run.stage < STAGES.length;
    var h = '<h2>스테이지 ' + run.stage + ' 클리어!</h2>';
    h += '<div class="over-score">점수 <b>' + padNum(run.score) + '</b> · 남은 턴 <b>' + Math.max(0, run.turnsLeft - 1) + '</b></div>';
    h += '<div class="over-coins">보상 +' + padNum(reward) + ' 코인 · 보유 ' + padNum(save.coins) + '</div>';
    h += '<div class="over-btns">';
    if (hasNext) h += '<button type="button" class="btn" data-act="next-stage">다음 스테이지 (' + (run.stage + 1) + ')</button>';
    else h += '<div class="over-coins">전체 스테이지 클리어! 최종 보스 격파</div>';
    h += '<button type="button" class="btn ghost" data-act="retry">이 스테이지 다시 하기</button>';
    h += '<button type="button" class="btn ghost" data-act="open-mode">모드 바꾸기</button>';
    h += '</div>';
    return h;
  }

  function sheetFailHtml() {
    var h = '<h2>스테이지 ' + run.stage + ' 실패</h2>';
    h += '<div class="over-score">남은 벽돌 <b>' + countBricks() + '</b>개<br>점수 <b>' + padNum(run.score) + '</b></div>';
    h += '<div class="over-coins">턴을 다 썼어요</div>';
    h += '<div class="over-btns">';
    if (save.items.revive > 0) {
      h += '<button type="button" class="btn" data-act="revive">부활하기 · 턴 +2 (보유 ' + save.items.revive + ')</button>';
    }
    h += '<button type="button" class="btn ghost" data-act="retry">다시 도전</button>';
    h += '<button type="button" class="btn ghost" data-act="open-mode">모드 바꾸기</button>';
    h += '</div>';
    return h;
  }

  // ------------------------------------------------------------------ end states
  function finishRunStats() {
    save.stats.games++;
    if (run.score > save.best[run.mode]) save.best[run.mode] = run.score;
    saveNow();
  }

  function gameOver() {
    if (!run || run.phase === 'over') return;
    run.phase = 'over';
    finishRunStats();
    sound('over');
    openSheet('over');
    updateUi();
  }

  function stageClear() {
    run.phase = 'over';
    var idx = run.stage;
    var reward = 30 + idx * 25 + Math.max(0, run.turnsLeft - 1) * 5;
    run.lastReward = reward;
    if (save.stage.cleared.indexOf(idx) < 0) save.stage.cleared.push(idx);
    if (idx >= save.stage.unlocked && idx < STAGES.length) save.stage.unlocked = idx + 1;
    save.stats.stageClears++;
    addCoins(reward);
    finishRunStats();
    sound('clear');
    openSheet('clear');
    updateUi();
  }

  function stageFail() {
    run.phase = 'over';
    finishRunStats();
    sound('over');
    openSheet('fail');
    updateUi();
  }

  function useRevive() {
    if (!run || save.items.revive <= 0) return;
    save.items.revive--;
    if (run.mode === 'stage') {
      run.turnsLeft += 2;
    } else {
      var removed = 0;
      for (var r = ROWS - 1; r >= 0 && removed < 2; r--) {
        if (rowHasBrick(r)) { run.rows[r] = emptyRow(); removed++; }
      }
      if (removed === 0) { /* nothing to clear (should not happen) */ }
      run.turn = Math.max(0, run.turn - 0);
    }
    saveNow();
    closeOverlay();
    beginAim();
    sound('item');
  }

  function retry() {
    if (!run) { newRun('classic'); return; }
    newRun(run.mode, run.stage);
  }

  function nextStage() {
    if (!run) return;
    var n = Math.min(STAGES.length, run.stage + 1);
    newRun('stage', n);
  }

  function buySkin(id) {
    var s = skinById(id);
    if (save.skins.indexOf(id) >= 0) { save.skin = id; saveNow(); renderSheet(); updateSkin(); return; }
    if (save.coins < s.price) { sound('deny'); return; }
    save.coins -= s.price;
    save.skins.push(id);
    save.skin = id;
    saveNow();
    sound('buy');
    updateSkin();
    updateScoreUi();
    renderSheet();
  }
  function useSkin(id) {
    if (save.skins.indexOf(id) < 0) return;
    save.skin = id;
    saveNow();
    updateSkin();
    renderSheet();
  }
  function updateSkin() {
    if (run) run.skin = skinById(save.skin);
  }
  function buyItem(key) {
    var it = ITEM_DEFS[key];
    if (!it) return;
    if (save.coins < it.price) { sound('deny'); return; }
    save.coins -= it.price;
    save.items[key] = Math.min(99, (save.items[key] || 0) + 1);
    saveNow();
    sound('buy');
    updateScoreUi();
    updateItemBar();
    renderSheet();
  }

  function useItem(key) {
    if (!run || run.phase === 'over') return;
    if ((save.items[key] || 0) <= 0) return;
    if (key === 'plus5') {
      save.items.plus5--;
      run.ballCount += 5;
      floatText(Lx + 40, H - 90, '+5 공', '#86ffaf');
      sound('item');
    } else if (key === 'clearRow') {
      var removed = false;
      for (var r = ROWS - 1; r >= 0; r--) {
        if (rowHasBrick(r)) { run.rows[r] = emptyRow(); removed = true; break; }
      }
      if (!removed) { sound('deny'); return; }
      save.items.clearRow--;
      sound('laser');
    }
    saveNow();
    updateUi();
    updateLandingPreview();
  }

  function toggleSound() {
    save.sound = !save.sound;
    saveNow();
    if (save.sound) initAudio();
    renderSheet();
  }

  function resetSave() {
    var keepSound = save.sound;
    save = freshSave();
    save.sound = keepSound;
    saveNow();
    resetArmed = false;
    overlay.hidden = true;
    overlay.innerHTML = '';
    sheetMode = null;
    newRun('classic');
    updateUi();
  }

  // ------------------------------------------------------------------ overlay click handling
  overlay.addEventListener('click', function (ev) {
    var el = ev.target;
    if (el === overlay) {
      if (sheetMode === 'mode' || sheetMode === 'shop' || sheetMode === 'stats' || sheetMode === 'menu') closeOverlay();
      return;
    }
    var node = el;
    while (node && node !== overlay && !(node.getAttribute && node.getAttribute('data-act'))) node = node.parentNode;
    if (!node || node === overlay) return;
    var act = node.getAttribute('data-act');
    initAudio();
    if (act === 'close') { closeOverlay(); return; }
    if (act === 'start-mode') {
      var m = node.getAttribute('data-mode');
      if (m === 'stage') newRun('stage', Math.min(save.stage.unlocked, STAGES.length));
      else newRun(m);
      closeOverlay();
      return;
    }
    if (act === 'start-stage') {
      var sn = parseInt(node.getAttribute('data-stage'), 10) || 1;
      if (sn <= save.stage.unlocked) { newRun('stage', sn); closeOverlay(); }
      return;
    }
    if (act === 'buy-skin') { buySkin(node.getAttribute('data-skin')); return; }
    if (act === 'use-skin') { useSkin(node.getAttribute('data-skin')); return; }
    if (act === 'buy-item') { buyItem(node.getAttribute('data-item')); return; }
    if (act === 'retry') { retry(); return; }
    if (act === 'next-stage') { nextStage(); return; }
    if (act === 'revive') { useRevive(); return; }
    if (act === 'open-mode') { openSheet('mode'); return; }
    if (act === 'toggle-sound') { toggleSound(); return; }
    if (act === 'reset-ask') { resetArmed = true; renderSheet(); return; }
    if (act === 'reset-cancel') { resetArmed = false; renderSheet(); return; }
    if (act === 'reset-save') { resetSave(); return; }
  });

  // ------------------------------------------------------------------ top HUD buttons
  var sheetButtons = document.querySelectorAll('[data-sheet]');
  for (var sb = 0; sb < sheetButtons.length; sb++) {
    sheetButtons[sb].addEventListener('click', function (ev) {
      var kind = ev.currentTarget.getAttribute('data-sheet');
      initAudio();
      if (kind === 'stats') { renderSheet(); }
      openSheet(kind);
      sound('tick');
    });
  }

  // item bar
  var useButtons = document.querySelectorAll('[data-use]');
  for (var ub = 0; ub < useButtons.length; ub++) {
    useButtons[ub].addEventListener('click', function (ev) {
      initAudio();
      useItem(ev.currentTarget.getAttribute('data-use'));
    });
  }

  ffBtn.addEventListener('click', function () {
    FF = FF === 1 ? 2 : (FF === 2 ? 4 : 1);
    ffBtn.textContent = FF + '×';
  });
  recallBtn.addEventListener('click', function () { recall(); });

  // ------------------------------------------------------------------ pointer aiming
  function fieldPoint(ev) {
    var rect = canvas.getBoundingClientRect();
    return { x: ev.clientX - rect.left, y: ev.clientY - rect.top };
  }
  function updateAim(ev) {
    if (!run || run.phase !== 'aim') return;
    var p = fieldPoint(ev);
    var dx = p.x - Lx, dy = p.y - Ly;
    var horiz = Math.sqrt(dx * dx + dy * dy);
    if (horiz < 8) return;
    var minUp = Math.max(34, H * 0.05);
    if (dy > -minUp) {
      // dragged back below horizontal threshold → cancel aim
      run.aim = null;
      run.aimValid = false;
      run.landingX = null;
      return;
    }
    // clamp to ±80° from vertical
    var maxTan = 5.6;
    if (-dx / -dy > maxTan) dx = maxTan * dy; // dy negative → dx negative large
    if (dx / -dy > maxTan) dx = -maxTan * dy;
    var len = Math.sqrt(dx * dx + dy * dy) || 1;
    run.aim = { dx: dx / len, dy: dy / len };
    run.aimValid = true;
    run.landingX = predictLandingX(run.aim.dx, run.aim.dy);
  }
  function pointerDown(ev) {
    if (!run || run.phase !== 'aim' || !overlay.hidden) return;
    initAudio();
    ev.preventDefault();
    run.aiming = true;
    try { canvas.setPointerCapture(ev.pointerId); } catch (e) {}
    updateAim(ev);
  }
  function pointerMove(ev) {
    if (!run) return;
    if (run.phase !== 'aim' || !overlay.hidden) return;
    if (run.aiming || ev.pointerType === 'mouse') {
      ev.preventDefault();
      updateAim(ev);
    }
  }
  function pointerUp(ev) {
    if (!run || run.phase !== 'aim') return;
    if (!run.aiming) return;
    ev.preventDefault();
    run.aiming = false;
    try { canvas.releasePointerCapture(ev.pointerId); } catch (e) {}
    if (run.aim && run.aimValid) fire();
    else { run.aim = null; run.landingX = null; updateLandingPreview(); }
  }
  canvas.addEventListener('pointerdown', pointerDown);
  canvas.addEventListener('pointermove', pointerMove);
  canvas.addEventListener('pointerup', pointerUp);
  canvas.addEventListener('pointercancel', function (ev) {
    if (run && run.aiming) { run.aiming = false; run.aim = null; run.aimValid = false; run.landingX = null; updateLandingPreview(); }
  });
  canvas.addEventListener('contextmenu', function (ev) { ev.preventDefault(); });

  document.addEventListener('keydown', function (ev) {
    if (ev.key === 'Escape' && !overlay.hidden && sheetMode !== 'over' && sheetMode !== 'clear' && sheetMode !== 'fail') closeOverlay();
    if (ev.key === ' ' && run && run.phase === 'firing') { ev.preventDefault(); FF = FF === 1 ? 2 : (FF === 2 ? 4 : 1); ffBtn.textContent = FF + '×'; }
  });

  // ------------------------------------------------------------------ main loop
  var lastTs = 0;
  var landingTick = 0;
  function paused() { return !overlay.hidden || document.hidden; }

  function frame(ts) {
    requestAnimationFrame(frame);
    if (!lastTs) lastTs = ts;
    var dt = Math.min(0.05, Math.max(0, (ts - lastTs) / 1000));
    lastTs = ts;
    if (!run) return;
    if (!paused()) {
      if (run.phase === 'firing') {
        simulate(dt * FF);
        landingTick += dt;
        if (landingTick > 0.25 && run.phase === 'firing') {
          landingTick = 0;
          computeLanding();
        }
      }
      updateFx(dt);
    }
    draw(ts);
  }

  function onResize() {
    computeLayout(true);
    if (run) { updateLandingPreview(); }
    draw(performance.now());
  }
  window.addEventListener('resize', onResize);
  window.addEventListener('orientationchange', function () { setTimeout(onResize, 120); });
  document.addEventListener('visibilitychange', function () { if (document.hidden) saveNow(); lastTs = 0; });
  window.addEventListener('pagehide', saveNow);
  window.addEventListener('blur', saveNow);

  // ------------------------------------------------------------------ init
  computeLayout(false);
  newRun('classic');
  updateUi();
  requestAnimationFrame(frame);

  // ------------------------------------------------------------------ test / debug API
  window.__swipe = {
    version: '1.0',
    state: function () {
      if (!run) return null;
      var rowHps = [];
      for (var r = 0; r < ROWS; r++) {
        var row = run.rows[r], arr = [];
        for (var c = 0; c < COLS; c++) { var cell = row[c]; arr.push(cell ? (cell.hp > 0 ? cell.hp : cell.item) : 0); }
        rowHps.push(arr);
      }
      return {
        mode: run.mode, stage: run.stage, phase: run.phase, score: run.score, best: save.best[run.mode],
        coins: save.coins, ballCount: run.ballCount, queue: run.queue, balls: run.balls.length,
        bricks: countBricks(), items: countItems(), turn: run.turn, turnsLeft: run.turnsLeft,
        powerT: run.powerT, combo: run.combo, ff: FF, aiming: run.aiming, aimValid: run.aimValid,
        hasAim: !!run.aim, landingX: run.landingX, skin: save.skin, owned: save.skins.slice(),
        itemsOwned: { plus5: save.items.plus5, clearRow: save.items.clearRow, revive: save.items.revive },
        unlocked: save.stage.unlocked, cleared: save.stage.cleared.slice(),
        overlay: overlay.hidden ? null : sheetMode, sound: save.sound, hintSeen: save.hintSeen,
        W: W, H: H, ROWS: ROWS, cellW: cellW, cellH: cellH, Lx: Lx, Ly: Ly, R: R, gridTop: gridTop,
        rows: rowHps, runCoins: run.runCoins, hpScale: HP_SCALE
      };
    },
    debug: {
      setCoins: function (n) { save.coins = Math.max(0, n | 0); saveNow(); updateScoreUi(); if (sheetMode === 'shop') renderSheet(); },
      addCoins: function (n) { addCoins(n | 0); updateScoreUi(); },
      setScore: function (n) { run.score = Math.max(0, n | 0); updateScoreUi(); },
      setBallCount: function (n) { run.ballCount = Math.max(1, n | 0); updateUi(); },
      setTurnsLeft: function (n) { run.turnsLeft = n; updateGoalUi(); },
      addItem: function (k, n) { save.items[k] = Math.max(0, (save.items[k] || 0) + (n == null ? 1 : n)); saveNow(); updateItemBar(); },
      newRun: function (mode, stage) { newRun(mode || 'classic', stage || 1); updateUi(); },
      addBrick: function (r, c, hp, boss) { run.rows[r][c] = { hp: hp, maxHp: hp, boss: !!boss, hitAt: 0 }; updateGoalUi(); },
      clearBricks: function () { for (var r = 0; r < ROWS; r++) for (var c = 0; c < COLS; c++) { var cell = run.rows[r][c]; if (cell && cell.hp > 0) run.rows[r][c] = null; } updateGoalUi(); },
      clearAll: function () { run.rows = emptyRows(); updateGoalUi(); },
      placeItem: function (r, c, type) { run.rows[r][c] = { hp: 0, item: type, age: 0 }; updateGoalUi(); },
      fireAt: function (deg) {
        var rad = (deg || 0) * Math.PI / 180;
        run.aim = { dx: Math.sin(rad), dy: -Math.cos(rad) };
        run.aimValid = true;
        fire();
      },
      fireTo: function (x, y) {
        var dx = x - Lx, dy = y - Ly, len = Math.sqrt(dx * dx + dy * dy) || 1;
        run.aim = { dx: dx / len, dy: dy / len };
        run.aimValid = true;
        fire();
      },
      setFf: function (n) { FF = n; ffBtn.textContent = FF + '×'; },
      setHpScale: function (v) { HP_SCALE = v; },
      sim: function (sec) {
        var t = 0;
        while (t < sec && run && run.phase === 'firing') { simulate(0.05); t += 0.05; }
        return t;
      },
      recall: function () { recall(); },
      forceGameOver: function () { gameOver(); },
      setPowerT: function (sec) { run.powerT = sec; },
      pushBall: function (vx, vy, lowVy) {
        run.balls.push({ x: W / 2, y: gridTop + cellH * 2, vx: vx, vy: vy, lowVy: lowVy || 0, flight: 0 });
      },
      stepBallOnce: function (dt) { if (run.balls.length) stepBall(run.balls[0], dt); },
      ballInfo: function () { return run.balls.map(function (b) { return { x: b.x, y: b.y, vx: b.vx, vy: b.vy, lowVy: b.lowVy }; }); },
      bumpItemAge: function (r, c, age) { var cell = run.rows[r][c]; if (cell) cell.age = age; },
      saveNow: saveNow
    }
  };
})();
