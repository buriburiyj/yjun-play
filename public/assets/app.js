/* Yjun Play — hub, 3 mini-games, challenge links, leaderboard, subscribe, sponsor, PWA */
(function () {
  "use strict";

  var GAME_META = {
    button: { emoji: "🔘", titleKey: "g1_title", descKey: "g1_desc" },
    reflex: { emoji: "⚡", titleKey: "g2_title", descKey: "g2_desc" },
    memory: { emoji: "🧠", titleKey: "g3_title", descKey: "g3_desc" }
  };
  var GAME_ORDER = ["button", "reflex", "memory"];
  var SPONSOR_EMAIL = "yjunclaude@gmail.com";

  var state = {
    lang: "ko",
    view: "hub",
    currentGame: null,
    challenge: null,
    challengeDismissed: false,
    nick: "",
    best: {},
    lb: { button: [], reflex: [], memory: [] },
    lbTab: "button",
    highlight: null,
    lastResult: null,
    pwaMode: null,
    active: null,
    record: { win: 0, lose: 0, tie: 0, byGame: {} },
    auth: { token: null, user: null, profile: null, tab: "login", syncState: "off", syncTimer: null, fromHash: false },
    vip: { active: false, label: "" }
  };

  function $(id) { return document.getElementById(id); }
  function t(key, params) {
    var dict = (window.I18N && window.I18N[state.lang]) || (window.I18N && window.I18N.ko) || {};
    var s = dict[key];
    if (s == null) s = key;
    if (params) {
      Object.keys(params).forEach(function (k) {
        s = s.split("{" + k + "}").join(String(params[k]));
      });
    }
    return s;
  }
  function fmt(n) {
    var v = Number(n) || 0;
    try {
      return v.toLocaleString(state.lang === "ko" ? "ko-KR" : state.lang === "ja" ? "ja-JP" : "en-US");
    } catch (_) { return String(v); }
  }
  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  function loadJSON(key, fallback) {
    try { var v = JSON.parse(localStorage.getItem(key) || "null"); return v == null ? fallback : v; }
    catch (_) { return fallback; }
  }
  function saveJSON(key, val) {
    try { localStorage.setItem(key, JSON.stringify(val)); } catch (_) {}
  }

  /* ================================================================ guest trial gate (첫 1판 무료 → 로그인) */
  var GUEST_KEY = "yp_guest_v1";
  var GUEST_MAX = 1;
  function isAuthed() { return !!(state.auth && (state.auth.user || state.auth.token)); }
  function isVipActive() { return !!(state.vip && state.vip.active); }
  function vipMsgKey(code) {
    return {
      invalid: "vip_notice_invalid",
      used: "vip_notice_used",
      expired: "vip_notice_expired",
      revoked: "vip_notice_revoked"
    }[code] || "vip_notice_invalid";
  }
  var vipNoticeCode = "";
  function applyVipUi() {
    var serverOn = document.documentElement.classList.contains("vip-clean");
    var on = isVipActive() || serverOn;
    if (on) document.documentElement.classList.add("vip-clean");
    var chip = $("vipChip");
    if (chip) {
      chip.hidden = !on;
      if (on) chip.title = t("vip_chip_title", { label: state.vip.label || "VIP" });
    }
    var nb = $("vipNotice");
    if (nb) {
      if (vipNoticeCode) {
        nb.textContent = t(vipMsgKey(vipNoticeCode));
        nb.hidden = false;
      } else if (!on) {
        nb.hidden = true;
      }
    }
    if (on) {
      ["sponsorOverlay", "sponsorOpen"].forEach(function (id) {
        var n = $(id);
        if (n) n.hidden = true;
      });
    }
    updateGateUI();
  }
  function initVip() {
    try {
      var params = new URLSearchParams(window.location.search);
      var code = params.get("vip_msg");
      if (code) {
        vipNoticeCode = code;
        params.delete("vip_msg");
        var qs = params.toString();
        window.history.replaceState(window.history.state, "", window.location.pathname + (qs ? "?" + qs : "") + window.location.hash);
      }
    } catch (_) {}
    fetch("/api/vip/status", { cache: "no-store", credentials: "same-origin" })
      .then(function (r) { return r.json(); })
      .then(function (d) {
        if (d && d.vip) state.vip = { active: true, label: d.label || "VIP" };
        else if (document.documentElement.classList.contains("vip-clean")) state.vip = { active: true, label: "VIP" };
        else state.vip = { active: false, label: "" };
        applyVipUi();
      })
      .catch(function () { applyVipUi(); });
  }
  function guestUsed() {
    var n = 0;
    try { n = parseInt(localStorage.getItem(GUEST_KEY) || "0", 10); } catch (_) {}
    return isFinite(n) && n > 0 ? n : 0;
  }
  function guestLeft() { return Math.max(0, GUEST_MAX - guestUsed()); }
  function bumpGuest() { var n = guestUsed() + 1; try { localStorage.setItem(GUEST_KEY, String(n)); } catch (_) {} return n; }
  function updateGateUI() {
    var el = $("guestBadge");
    if (!el) return;
    if (isAuthed() || isVipActive()) { el.hidden = true; return; }
    var left = guestLeft();
    el.hidden = false;
    el.classList.toggle("is-done", left <= 0);
    el.textContent = left > 0 ? t("gate_left") : t("gate_done");
  }
  function openAuthGate() {
    openAuthDialog("signup");
    var msg = $("authGateMsg");
    if (msg) { msg.textContent = t("gate_login_msg"); msg.hidden = false; }
  }

  /* ================================================================ i18n paint */
  function applyI18n() {
    document.documentElement.lang = state.lang;
    document.querySelectorAll("[data-i18n]").forEach(function (n) {
      n.textContent = t(n.getAttribute("data-i18n"));
    });
    document.querySelectorAll("[data-i18n-ph]").forEach(function (n) {
      n.setAttribute("placeholder", t(n.getAttribute("data-i18n-ph")));
    });
    document.querySelectorAll("[data-i18n-aria]").forEach(function (n) {
      n.setAttribute("aria-label", t(n.getAttribute("data-i18n-aria")));
    });
    document.querySelectorAll(".lang-switch button").forEach(function (b) {
      b.classList.toggle("active", b.getAttribute("data-lang") === state.lang);
    });
    if (state.lastResult && !$("resultOverlay").hidden) renderResult();
    if (state.view === "game" && state.currentGame) paintGameBar();
    if (state.pwaMode && $("pwaBanner") && !$("pwaBanner").hidden) {
      $("pwaAction").textContent = t(state.pwaMode === "ios" ? "pwa_ios" : "pwa_install");
    }
    updateChallengeBanners();
    renderAuthHeader();
    updateAuthDialogView();
    applyVipUi();
  }

  function setLang(lang) {
    if (["ko", "en", "ja"].indexOf(lang) === -1) return;
    state.lang = lang;
    try { localStorage.setItem("yp_lang", lang); } catch (_) {}
    applyI18n();
    renderHub();
  }

  /* ================================================================ hub render */
  function renderHub() {
    renderCards();
    renderLb();
    updateChallengeBanners();
  }

  function renderCards() {
    var grid = $("gamesGrid");
    grid.textContent = "";
    GAME_ORDER.forEach(function (g) {
      var meta = GAME_META[g];
      var card = el("div", "game-card");
      card.setAttribute("data-game", g);
      if (state.challenge && state.challenge.game === g) card.classList.add("is-challenge");

      var top = el("div", "gc-top");
      var emoji = el("div", "gc-emoji", meta.emoji);
      emoji.setAttribute("aria-hidden", "true");
      var head = el("div");
      head.appendChild(el("div", "gc-meta", t("game_meta_line")));
      head.appendChild(el("h3", "gc-title", t(meta.titleKey)));
      top.appendChild(emoji);
      top.appendChild(head);
      card.appendChild(top);
      card.appendChild(el("p", "gc-desc", t(meta.descKey)));

      var foot = el("div", "gc-foot");
      var best = state.best[g];
      var bestEl = el("span", "gc-best" + (best ? "" : " none"),
        best ? t("best_value", { score: fmt(best) }) : t("best_none"));
      var play = el("button", "btn btn-primary btn-sm", t("play_btn"));
      play.type = "button";
      play.setAttribute("data-play", g);
      play.addEventListener("click", function () { startGame(g); });
      foot.appendChild(bestEl);
      foot.appendChild(play);
      card.appendChild(foot);
      grid.appendChild(card);
    });
  }

  function renderLb() {
    var tabs = $("lbTabs");
    tabs.textContent = "";
    GAME_ORDER.forEach(function (g) {
      var b = el("button", state.lbTab === g ? "active" : "", t(GAME_META[g].titleKey));
      b.type = "button";
      b.setAttribute("role", "tab");
      b.setAttribute("aria-selected", state.lbTab === g ? "true" : "false");
      b.addEventListener("click", function () {
        state.lbTab = g;
        renderLb();
      });
      tabs.appendChild(b);
    });
    var list = $("lbList");
    list.textContent = "";
    var rows = state.lb[state.lbTab] || [];
    if (!rows.length) {
      var empty = el("p", "lb-empty", t("lb_empty"));
      var li = el("li");
      li.style.background = "transparent";
      li.style.border = "0";
      li.style.padding = "4px 2px";
      li.appendChild(empty);
      list.appendChild(li);
      return;
    }
    rows.forEach(function (row, i) {
      var li = el("li", i === 0 ? "top1" : "");
      var hl = state.highlight;
      if (hl && hl.game === state.lbTab && hl.name === row.name && hl.score === row.score) {
        li.classList.add("me");
      }
      li.appendChild(el("span", "lb-rank", String(i + 1)));
      li.appendChild(el("span", "lb-name", row.name));
      li.appendChild(el("span", "lb-score", fmt(row.score) + " " + t("score_unit")));
      list.appendChild(li);
    });
  }

  function loadLb() {
    var msg = $("lbMsg");
    fetch("/api/leaderboard", { cache: "no-store" })
      .then(function (r) { return r.json(); })
      .then(function (data) {
        if (data && data.ok && data.boards) {
          state.lb = {
            button: data.boards.button || [],
            reflex: data.boards.reflex || [],
            memory: data.boards.memory || []
          };
          msg.textContent = "";
          msg.className = "form-msg";
          renderLb();
        } else {
          throw new Error("bad response");
        }
      })
      .catch(function () {
        msg.textContent = t("lb_error");
        msg.className = "form-msg err";
      });
  }

  /* ================================================================ challenge banner */
  function updateChallengeBanners() {
    var c = state.challenge;
    var banner = $("challengeBanner");
    var inline = $("challengeInline");
    var showHub = !!(c && !state.challengeDismissed && state.view === "hub");
    if (showHub) {
      $("challengeText").textContent = t("challenge_banner", { name: c.challenger, score: fmt(c.score) });
      $("challengeSub").textContent = t("challenge_sub", { score: fmt(c.score) });
      $("challengeStart").textContent = t("challenge_start");
      banner.hidden = false;
    } else {
      banner.hidden = true;
    }
    if (state.view === "game" && c && c.game === state.currentGame) {
      inline.textContent = t("challenge_inline", { name: c.challenger, score: fmt(c.score) });
      inline.hidden = false;
    } else {
      inline.hidden = true;
    }
  }

  /* ================================================================ view switching */
  function paintGameBar() {
    var g = state.currentGame;
    if (!g) return;
    var meta = GAME_META[g];
    $("gameEmoji").textContent = meta.emoji;
    $("gameTitle").textContent = t(meta.titleKey);
    var best = state.best[g];
    $("gameBest").textContent = best ? t("best_value", { score: fmt(best) }) : "";
  }

  function startGame(g) {
    if (!GAME_META[g]) return;
    if (!isAuthed() && !isVipActive() && guestLeft() <= 0) { openAuthGate(); return; }
    if (state.active && typeof state.active.destroy === "function") {
      try { state.active.destroy(); } catch (_) {}
    }
    state.active = null;
    state.currentGame = g;
    state.view = "game";
    state.lbTab = g;
    $("viewHub").hidden = true;
    $("viewGame").hidden = false;
    $("gameStage").textContent = "";
    paintGameBar();
    renderLb();
    updateChallengeBanners();
    window.scrollTo(0, 0);

    var stage = $("gameStage");
    var onFinish = function (result) { finishGame(result); };
    if (g === "button") state.active = startButtonGame(stage, onFinish);
    else if (g === "reflex") state.active = startReflexGame(stage, onFinish);
    else state.active = startMemoryGame(stage, onFinish);
  }

  function backToHub() {
    if (state.active && typeof state.active.destroy === "function") {
      try { state.active.destroy(); } catch (_) {}
    }
    state.active = null;
    state.currentGame = null;
    state.view = "hub";
    $("viewGame").hidden = true;
    $("viewHub").hidden = false;
    $("gameStage").textContent = "";
    if (state.challenge) state.lbTab = state.challenge.game;
    renderHub();
    window.scrollTo(0, 0);
  }

  function finishGame(result) {
    result.game = state.currentGame;
    var g = result.game;
    if (typeof result.score !== "number" || !isFinite(result.score)) result.score = 0;
    result.score = Math.max(0, Math.round(result.score));
    if (isAuthed()) {
      var cur = state.best[g];
      if (cur == null || result.score > cur) {
        state.best[g] = result.score;
        saveJSON("yp_best", state.best);
      }
      var c = state.challenge;
      if (c && c.game === g) {
        var outcome = result.score > c.score ? "win" : (result.score === c.score ? "tie" : "lose");
        state.record[outcome] = (state.record[outcome] || 0) + 1;
        if (!state.record.byGame) state.record.byGame = {};
        if (!state.record.byGame[g]) state.record.byGame[g] = { win: 0, lose: 0, tie: 0 };
        state.record.byGame[g][outcome] = (state.record.byGame[g][outcome] || 0) + 1;
        saveRecord();
      }
      if (state.auth.token && state.auth.user) scheduleSync();
    } else {
      if (!isVipActive() && guestUsed() < GUEST_MAX) bumpGuest();
      updateGateUI();
    }
    paintGameBar();
    state.lastResult = result;
    state.lastEntry = null;
    renderResult();
    $("resultOverlay").hidden = false;
  }

  /* ================================================================ result overlay */
  function renderResult() {
    var r = state.lastResult;
    if (!r) return;
    var meta = GAME_META[r.game];
    $("resEmoji").textContent = meta.emoji;
    $("resTitle").textContent = r.titleKey ? t(r.titleKey, r.titleParams || {}) : t("rf_title_done");
    $("resScore").textContent = fmt(r.score);

    var verdict = $("resVerdict");
    var c = state.challenge;
    if (c && c.game === r.game) {
      verdict.hidden = false;
      if (r.score > c.score) {
        verdict.className = "res-verdict win";
        verdict.textContent = t("res_win", { name: c.challenger });
      } else if (r.score === c.score) {
        verdict.className = "res-verdict tie";
        verdict.textContent = t("res_tie");
      } else {
        verdict.className = "res-verdict lose";
        verdict.textContent = t("res_lose", { diff: fmt(c.score - r.score) });
      }
    } else {
      verdict.hidden = true;
      verdict.textContent = "";
    }

    var box = $("resDetails");
    box.textContent = "";
    (r.details || []).forEach(function (d) {
      box.appendChild(el("div", "", t(d.key, d.params || {})));
    });

    var guestNote = $("resGuestNote");
    if (guestNote) {
      guestNote.hidden = isAuthed() || isVipActive();
      guestNote.textContent = (isAuthed() || isVipActive()) ? "" : t("guest_result_note");
    }
    var nickInput = $("resNick");
    if (!nickInput.value) nickInput.value = state.nick || "";
    $("resRankMsg").textContent = "";
    $("resRankMsg").className = "form-msg";
    $("resCopyMsg").textContent = t("res_copy_before");
    $("resCopyMsg").className = "form-msg copy-msg";
    $("resCopy").disabled = false;
    var sumEl = $("resShareSummary");
    if (sumEl) sumEl.textContent = t("res_share_summary", { score: fmt(r.score) });
    var shareEl = $("resShare");
    if (shareEl) shareEl.disabled = false;
    var sub = $("resSubmit");
    if (!state.lastEntry) {
      sub.disabled = false;
      sub.textContent = t("res_submit");
    }
  }

  function validateNick(raw) {
    var name = String(raw || "").replace(/\s+/g, " ").trim();
    var chars = Array.from(name);
    if (chars.length < 1 || chars.length > 12) return { ok: false, reason: "length" };
    if (!/[\p{L}\p{N}]/u.test(name)) return { ok: false, reason: "chars" };
    if (/(https?:\/\/|www\.|\.com|\.net|\.kr|\.io|@)/i.test(name)) return { ok: false, reason: "link" };
    return { ok: true, name: name };
  }

  function submitRank() {
    var r = state.lastResult;
    if (!r) return;
    if (!isAuthed()) { openAuthGate(); return; }
    var nickInput = $("resNick");
    var msg = $("resRankMsg");
    var v = validateNick(nickInput.value);
    if (!v.ok) {
      msg.textContent = t("res_nick_needed");
      msg.className = "form-msg err";
      nickInput.focus();
      return;
    }
    state.nick = v.name;
    try { localStorage.setItem("yp_nick", v.name); } catch (_) {}
    var btn = $("resSubmit");
    btn.disabled = true;
    btn.textContent = t("res_submitting");
    msg.textContent = "";
    msg.className = "form-msg";

    fetch("/api/leaderboard", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ game: r.game, name: v.name, score: r.score })
    })
      .then(function (res) {
        return res.json().then(function (data) { return { status: res.status, data: data }; })
          .catch(function () { return { status: res.status, data: {} }; });
      })
      .then(function (out) {
        var data = out.data || {};
        if (out.status === 200 && data.ok) {
          state.lastEntry = { game: r.game, name: v.name, score: r.score };
          state.highlight = { game: r.game, name: v.name, score: r.score };
          if (data.top) state.lb[r.game] = data.top;
          renderLb();
          if (state.auth.token && state.auth.user) scheduleSync();
          msg.textContent = data.in_top ? t("res_rank_ok", { rank: data.rank }) : t("res_rank_out");
          msg.className = "form-msg ok";
          btn.textContent = t("res_registered");
          btn.disabled = true;
        } else {
          var errCode = data.error || "";
          if (errCode === "invalid_name" || errCode === "inappropriate_name") {
            msg.textContent = t("res_nick_bad");
          } else {
            msg.textContent = t("res_rank_err");
          }
          msg.className = "form-msg err";
          btn.disabled = false;
          btn.textContent = t("res_submit");
        }
      })
      .catch(function () {
        msg.textContent = t("res_rank_err");
        msg.className = "form-msg err";
        btn.disabled = false;
        btn.textContent = t("res_submit");
      });
  }

  function challengeUrl(game, name, score) {
    var u = new URL(window.location.href);
    u.search = "";
    u.hash = "";
    u.searchParams.set("game", game);
    u.searchParams.set("challenger", name);
    u.searchParams.set("score", String(score));
    return u.toString();
  }

  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text).then(function () { return true; }).catch(function () { return fallbackCopy(text); });
    }
    return Promise.resolve(fallbackCopy(text));
  }
  function fallbackCopy(text) {
    try {
      var ta = document.createElement("textarea");
      ta.value = text;
      ta.setAttribute("readonly", "");
      ta.style.position = "fixed";
      ta.style.left = "-9999px";
      document.body.appendChild(ta);
      ta.select();
      var ok = document.execCommand("copy");
      document.body.removeChild(ta);
      return !!ok;
    } catch (_) { return false; }
  }

  function prepareChallengeNick() {
    var r = state.lastResult;
    if (!r) return null;
    var nickInput = $("resNick");
    var copyMsg = $("resCopyMsg");
    var v = validateNick(nickInput.value);
    if (!v.ok) {
      copyMsg.textContent = t("res_wait_nick");
      copyMsg.className = "form-msg copy-msg err";
      nickInput.focus();
      return null;
    }
    state.nick = v.name;
    try { localStorage.setItem("yp_nick", v.name); } catch (_) {}
    return v.name;
  }
  function showCopiedLink(copyMsg, ok, url) {
    copyMsg.textContent = "";
    copyMsg.className = "form-msg copy-msg";
    var a = el("a", "", url);
    a.href = url;
    a.target = "_blank";
    a.rel = "noopener";
    copyMsg.appendChild(el("span", "", ok ? t("res_copied_link") + ": " : t("toast_copy_fail") + " "));
    copyMsg.appendChild(a);
  }
  function copyChallenge() {
    var r = state.lastResult;
    if (!r) return;
    if (!isAuthed()) { openAuthGate(); return; }
    var copyMsg = $("resCopyMsg");
    var name = prepareChallengeNick();
    if (!name) return;
    var url = challengeUrl(r.game, name, r.score);
    copyText(url).then(function (ok) {
      if (ok) showToast(t("toast_copied"));
      showCopiedLink(copyMsg, ok, url);
    });
  }
  function shareChallenge() {
    var r = state.lastResult;
    if (!r) return;
    if (!isAuthed()) { openAuthGate(); return; }
    var copyMsg = $("resCopyMsg");
    var name = prepareChallengeNick();
    if (!name) return;
    var url = challengeUrl(r.game, name, r.score);
    var meta = GAME_META[r.game];
    var gameTitle = meta && meta.titleKey ? t(meta.titleKey) : "";
    var msg = t("res_share_text", { game: gameTitle, score: fmt(r.score) }) + " " + url;
    if (navigator.share) {
      // URL은 text 끝에 이미 들어 있으므로 url을 따로 넘기지 않는다(iOS 공유 시트에서 링크가 두 번 붙는 것 방지)
      navigator.share({ title: t("res_share_title"), text: msg }).then(function () {
        showToast(t("res_share_done"));
        showCopiedLink(copyMsg, true, url);
      }).catch(function (err) {
        if (err && err.name === "AbortError") return;
        copyText(msg).then(function (ok) {
          if (ok) showToast(t("toast_copied"));
          showCopiedLink(copyMsg, ok, url);
        });
      });
      return;
    }
    copyText(msg).then(function (ok) {
      if (ok) showToast(t("toast_copied"));
      showCopiedLink(copyMsg, ok, url);
    });
  }

  var toastTimer = null;
  function showToast(text) {
    var toast = $("toast");
    toast.textContent = text;
    toast.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toast.hidden = true; }, 2600);
  }

  /* ================================================================ GAME 1 — Don't Press */
  var DP_STAGES = [
    { n: 1, dodge: 0, size: 108 },
    { n: 2, dodge: 3, size: 102 },
    { n: 3, dodge: 3, size: 108, shrink: true },
    { n: 4, split: 4, size: 88, splitPenalty: 1500 },
    { n: 5, trap: true },
    { n: 6, dodge: 1, size: 100, time: 5000 },
    { n: 7, dodge: 2, size: 100, shrink: true, time: 4500 },
    { n: 8, split: 4, size: 82, time: 4000, splitPenalty: 700 },
    { n: 9, trap: true, time: 3500 },
    { n: 10, dodge: 1, size: 94, shrink: true, split: 4, time: 4000, splitPenalty: 600 }
  ];

  function startButtonGame(stage, onFinish) {
    stage.innerHTML =
      '<div class="dp-hud">' +
        '<span class="dp-stage-pill" id="dpStage"></span>' +
        '<div class="dp-timer-wrap" id="dpTimerWrap" hidden>' +
          '<div class="dp-timer-bar"><div class="dp-timer-fill" id="dpTimerFill"></div></div>' +
          '<div class="dp-timer-text" id="dpTimerText"></div>' +
        '</div>' +
      '</div>' +
      '<p class="dp-tip" id="dpTip"></p>' +
      '<p class="dp-status" id="dpStatus" role="status"></p>' +
      '<div class="dp-arena" id="dpArena">' +
        '<div class="dp-center" id="dpStartWrap">' +
          '<div class="dp-start-card">' +
            '<div class="dp-start-title" id="dpStartTitle"></div>' +
            '<button type="button" class="btn btn-primary" id="dpStartBtn"></button>' +
            '<div class="dp-start-sub" id="dpStartSub"></div>' +
          '</div>' +
        '</div>' +
      '</div>';

    var arena = $("dpArena");
    var tip = $("dpTip");
    var statusEl = $("dpStatus");
    var stagePill = $("dpStage");
    var timerWrap = $("dpTimerWrap");
    var timerFill = $("dpTimerFill");
    var timerText = $("dpTimerText");

    var destroyed = false;
    var cur = -1;
    var cleared = 0;
    var totalElapsed = 0;
    var stageStart = 0;
    var timeLimit = 0;
    var remainMs = 0;
    var timerInt = null;
    var transitionTimer = null;
    var dodgesLeft = 0;
    var btnSize = 100;
    var shrink = false;
    var realBtn = null;
    var splitButtons = [];
    var cfg = null;

    $("dpStartTitle").textContent = t("dp_start_title");
    $("dpStartSub").textContent = t("dp_start_sub");
    $("dpStartBtn").textContent = t("start");
    stagePill.textContent = t("dp_stage_label", { n: 0 });
    tip.textContent = "";
    statusEl.textContent = "";

    function setStatus(text, kind) {
      statusEl.textContent = text || "";
      statusEl.className = "dp-status" + (kind ? " " + kind : "");
    }
    function setTip(i) { tip.textContent = t("dp_tip_" + (i + 1)); }
    function stopTimer() { if (timerInt) { clearInterval(timerInt); timerInt = null; } }

    function arenaSize() {
      return { w: arena.clientWidth || 320, h: arena.clientHeight || 320 };
    }
    function randPos(size) {
      var s = arenaSize();
      var pad = 8;
      var maxX = Math.max(pad, s.w - size - pad);
      var maxY = Math.max(pad, s.h - size - pad);
      return { x: pad + Math.random() * (maxX - pad), y: pad + Math.random() * (maxY - pad) };
    }
    function applyBtnSize(b, size) {
      b.style.width = size + "px";
      b.style.height = size + "px";
      b.style.fontSize = Math.max(10, Math.round(size * 0.19)) + "px";
    }
    function place(b, pos) {
      b.style.left = Math.round(pos.x) + "px";
      b.style.top = Math.round(pos.y) + "px";
    }
    function teleport(b, size) {
      var cur = { x: parseFloat(b.style.left) || 0, y: parseFloat(b.style.top) || 0 };
      var p = randPos(size);
      for (var i = 0; i < 10; i++) {
        p = randPos(size);
        var dx = p.x - cur.x, dy = p.y - cur.y;
        if (dx * dx + dy * dy > 80 * 80) break;
      }
      place(b, p);
    }

    function splitSlots(count, size) {
      var s = arenaSize();
      var cols = 2, rows = Math.ceil(count / cols);
      var cw = s.w / cols, ch = s.h / rows;
      var slots = [];
      for (var i = 0; i < count; i++) {
        var cx = i % cols, cy = Math.floor(i / cols);
        var jx = (Math.random() - 0.5) * Math.max(0, cw - size - 16);
        var jy = (Math.random() - 0.5) * Math.max(0, ch - size - 16);
        var x = cx * cw + (cw - size) / 2 + jx;
        var y = cy * ch + (ch - size) / 2 + jy;
        var pad = 8;
        x = Math.max(pad, Math.min(s.w - size - pad, x));
        y = Math.max(pad, Math.min(s.h - size - pad, y));
        slots.push({ x: x, y: y });
      }
      return slots;
    }
    function layoutSplit() {
      splitButtons.forEach(function (b) { applyBtnSize(b, btnSize); });
      var slots = splitSlots(splitButtons.length, btnSize);
      // shuffle slot assignment
      for (var i = slots.length - 1; i > 0; i--) {
        var j = Math.floor(Math.random() * (i + 1));
        var tmp = slots[i]; slots[i] = slots[j]; slots[j] = tmp;
      }
      splitButtons.forEach(function (b, i) { place(b, slots[i]); });
    }

    function accumulateStage() {
      if (stageStart) {
        totalElapsed += performance.now() - stageStart;
        stageStart = 0;
      }
    }
    function addPenalty(ms) {
      totalElapsed += ms;
      if (timeLimit > 0) remainMs -= ms;
    }
    function formatPenalty(ms) {
      var s = ms / 1000;
      return (Math.round(s * 10) / 10) + "";
    }

    function onRealPress(ev) {
      ev.preventDefault();
      ev.stopPropagation();
      if (destroyed || !cfg) return;
      if (dodgesLeft > 0) {
        dodgesLeft--;
        if (shrink) {
          btnSize = Math.max(40, Math.round(btnSize * 0.78));
        }
        if (splitButtons.length) {
          layoutSplit();
        } else {
          applyBtnSize(realBtn, btnSize);
          teleport(realBtn, btnSize);
        }
        if (dodgesLeft > 0) {
          setStatus(t("dp_dodged", { n: dodgesLeft }), "");
        } else {
          setStatus(t("dp_tired"), "good");
          realBtn.classList.add("tired");
        }
        return;
      }
      clearStageSuccess();
    }

    function makeFakeHandler(b) {
      return function (ev) {
        ev.preventDefault();
        ev.stopPropagation();
        if (destroyed || !cfg) return;
        b.classList.remove("fake-hit");
        void b.offsetWidth;
        b.classList.add("fake-hit");
        var pen = cfg.splitPenalty || 1500;
        addPenalty(pen);
        setStatus(t("dp_fake") + " " + t("dp_penalty", { s: formatPenalty(pen) }), "bad");
        layoutSplit();
        updateTimerUI();
      };
    }

    function clearStageSuccess() {
      stopTimer();
      accumulateStage();
      cleared = cur + 1;
      setStatus(t("dp_stage_clear", { n: cur + 1 }), "good");
      arena.querySelectorAll(".dp-btn").forEach(function (b) { b.style.pointerEvents = "none"; });
      if (cur >= DP_STAGES.length - 1) {
        transitionTimer = setTimeout(function () { if (!destroyed) finish(true); }, 600);
      } else {
        transitionTimer = setTimeout(function () { if (!destroyed) beginStage(cur + 1); }, 600);
      }
    }

    function stageFail() {
      stopTimer();
      accumulateStage();
      setStatus(t("dp_timeout"), "bad");
      arena.querySelectorAll(".dp-btn").forEach(function (b) { b.style.pointerEvents = "none"; });
      transitionTimer = setTimeout(function () { if (!destroyed) finish(false); }, 600);
    }

    function updateTimerUI() {
      if (timeLimit <= 0) return;
      var left = Math.max(0, remainMs);
      var pct = Math.max(0, Math.min(100, (left / timeLimit) * 100));
      timerFill.style.width = pct + "%";
      timerText.textContent = t("dp_time_label", { s: (left / 1000).toFixed(1) });
      timerWrap.classList.toggle("low", left < 1200);
    }

    function startTimer() {
      stopTimer();
      if (timeLimit <= 0) return;
      remainMs = timeLimit;
      var last = performance.now();
      updateTimerUI();
      timerInt = setInterval(function () {
        if (destroyed || timeLimit <= 0) return;
        var now = performance.now();
        remainMs -= now - last;
        last = now;
        if (remainMs <= 0) {
          remainMs = 0;
          updateTimerUI();
          stopTimer();
          stageFail();
          return;
        }
        updateTimerUI();
      }, 50);
    }

    function beginStage(i) {
      if (destroyed) return;
      cur = i;
      cfg = DP_STAGES[i];
      arena.querySelectorAll(".dp-btn, .dp-center").forEach(function (n) { n.remove(); });
      splitButtons = [];
      realBtn = null;
      dodgesLeft = cfg.dodge || 0;
      btnSize = cfg.size || 100;
      shrink = !!cfg.shrink;
      timeLimit = cfg.time || 0;
      stageStart = performance.now();
      setStatus("", "");
      stagePill.textContent = t("dp_stage_label", { n: i + 1 });
      setTip(i);
      timerWrap.hidden = timeLimit <= 0;
      timerWrap.classList.remove("low");
      if (timeLimit > 0) {
        timerFill.style.width = "100%";
        timerText.textContent = t("dp_time_label", { s: (timeLimit / 1000).toFixed(1) });
        startTimer();
      }

      if (cfg.trap) {
        var trap = el("button", "dp-btn trap", t("dp_trap"));
        trap.type = "button";
        trap.setAttribute("data-trap", "1");
        var s = arenaSize();
        var tw = Math.min(176, Math.max(120, s.w - 48));
        var th = 66;
        trap.style.width = tw + "px";
        trap.style.height = th + "px";
        trap.style.borderRadius = "20px";
        trap.style.fontSize = "15px";
        trap.style.left = Math.round((s.w - tw) / 2) + "px";
        trap.style.top = Math.round(s.h * 0.6 - th / 2) + "px";
        trap.addEventListener("pointerdown", function (ev) {
          ev.preventDefault();
          ev.stopPropagation();
          if (destroyed || !cfg) return;
          var pen = timeLimit > 0 ? 1000 : 3000;
          addPenalty(pen);
          trap.classList.remove("fake-hit");
          void trap.offsetWidth;
          trap.classList.add("fake-hit");
          setStatus(t("dp_trap_hit") + " " + t("dp_penalty", { s: formatPenalty(pen) }), "bad");
          if (realBtn) teleport(realBtn, btnSize);
          updateTimerUI();
        });
        arena.appendChild(trap);

        var tinySize = 40;
        btnSize = tinySize;
        var tiny = el("button", "dp-btn real-tiny", t("dp_real"));
        tiny.type = "button";
        tiny.setAttribute("data-real", "1");
        applyBtnSize(tiny, tinySize);
        tiny.style.fontSize = "10px";
        place(tiny, randPos(tinySize));
        tiny.addEventListener("pointerdown", onRealPress);
        arena.appendChild(tiny);
        realBtn = tiny;
        return;
      }

      if (cfg.split) {
        var realIdx = Math.floor(Math.random() * cfg.split);
        for (var k = 0; k < cfg.split; k++) {
          var b = el("button", "dp-btn", t("dp_press"));
          b.type = "button";
          applyBtnSize(b, btnSize);
          if (k === realIdx) {
            b.setAttribute("data-real", "1");
            realBtn = b;
            b.addEventListener("pointerdown", onRealPress);
          } else {
            b.setAttribute("data-fake", "1");
            b.addEventListener("pointerdown", makeFakeHandler(b));
          }
          arena.appendChild(b);
          splitButtons.push(b);
        }
        layoutSplit();
        return;
      }

      var one = el("button", "dp-btn", t("dp_press"));
      one.type = "button";
      one.setAttribute("data-real", "1");
      applyBtnSize(one, btnSize);
      place(one, randPos(btnSize));
      one.addEventListener("pointerdown", onRealPress);
      arena.appendChild(one);
      realBtn = one;
    }

    function finish(clearedAll) {
      if (destroyed) return;
      stopTimer();
      clearTimeout(transitionTimer);
      var clearedCount = clearedAll ? DP_STAGES.length : cur;
      var bonus = clearedCount > 0 ? Math.max(0, Math.min(200, Math.floor((45000 - totalElapsed) / 1000))) : 0;
      var score = Math.max(0, Math.min(1200, clearedCount * 100 + bonus));
      var res = {
        score: score,
        titleKey: clearedAll ? "dp_cleared_all" : "dp_failed_at",
        titleParams: clearedAll ? {} : { n: cur + 1 },
        details: [
          { key: "dp_detail_cleared", params: { n: clearedCount } },
          { key: "dp_detail_time", params: { s: (totalElapsed / 1000).toFixed(1) } }
        ]
      };
      if (clearedAll) res.titleParams = {};
      onFinish(res);
    }

    $("dpStartBtn").addEventListener("click", function () {
      if (destroyed) return;
      var wrap = $("dpStartWrap");
      if (wrap) wrap.remove();
      beginStage(0);
    });

    return {
      destroy: function () {
        destroyed = true;
        stopTimer();
        clearTimeout(transitionTimer);
      }
    };
  }

  /* ================================================================ GAME 2 — Reflex + stop at 5.00s */
  function startReflexGame(stage, onFinish) {
    stage.innerHTML =
      '<div class="rf-area state-idle" id="rfArea" data-phase="idle">' +
        '<div class="rf-meta" id="rfMeta" hidden></div>' +
        '<div class="rf-title" id="rfTitle"></div>' +
        '<div class="rf-sub" id="rfSub"></div>' +
        '<div class="rf-pulse" id="rfPulse" hidden></div>' +
      '</div>';

    var area = $("rfArea");
    var metaEl = $("rfMeta");
    var titleEl = $("rfTitle");
    var subEl = $("rfSub");
    var pulseEl = $("rfPulse");

    var destroyed = false;
    var phase = "idle";
    var times = [];
    var waitTimer = null;
    var greenAt = 0;
    var partA = 0;
    var avgMs = 0;
    var stopStart = 0;
    var earlyFouls = 0;

    function setPhase(p, cssState, title, sub, meta) {
      phase = p;
      area.className = "rf-area state-" + cssState;
      area.setAttribute("data-phase", p);
      titleEl.textContent = title || "";
      subEl.textContent = sub || "";
      if (meta != null) {
        metaEl.hidden = false;
        metaEl.textContent = meta;
      } else {
        metaEl.hidden = true;
        metaEl.textContent = "";
      }
      pulseEl.hidden = !(p === "idle" || p === "stop");
    }

    function beginRound() {
      clearTimeout(waitTimer);
      setPhase("wait", "wait", t("rf_wait"), t("rf_wait_sub"), (times.length + 1) + " / 3");
      waitTimer = setTimeout(function () {
        if (destroyed) return;
        greenAt = performance.now();
        setPhase("go", "go", t("rf_go"), "", (times.length + 1) + " / 3");
      }, 1200 + Math.random() * 2000);
    }

    function showPartA() {
      avgMs = Math.round(times.reduce(function (a, b) { return a + b; }, 0) / times.length);
      partA = Math.max(0, Math.min(1000, Math.round(1000 - avgMs)));
      setPhase("partA", "round", t("rf_partA_done", { ms: avgMs }), t("rf_continue"), t("rf_partA_score", { score: partA }));
    }

    function startStop() {
      stopStart = performance.now();
      setPhase("stop", "stop", t("rf_stop_go"), t("rf_stop_sub"), "②");
    }

    function finishStop() {
      var elapsed = performance.now() - stopStart;
      var err = Math.round(elapsed - 5000);
      var absErr = Math.abs(err);
      var partB = Math.max(0, Math.round(1000 - absErr * 1.25));
      var total = Math.max(0, Math.min(2000, partA + partB));
      var secStr = (elapsed / 1000).toFixed(3);
      var errStr = (err >= 0 ? "+" : "") + err;
      setPhase("done", "round", t("rf_stop_result", { s: secStr, err: errStr }), "", null);
      onFinish({
        score: total,
        titleKey: "rf_title_done",
        titleParams: {},
        details: [
          { key: "rf_detail_avg", params: { ms: avgMs, score: partA } },
          { key: "rf_detail_stop", params: { s: secStr, err: errStr, score: partB } }
        ]
      });
    }

    function onDown(ev) {
      ev.preventDefault();
      if (destroyed) return;
      if (phase === "idle") {
        times = [];
        earlyFouls = 0;
        beginRound();
      } else if (phase === "wait") {
        clearTimeout(waitTimer);
        earlyFouls++;
        setPhase("early", "early", t("rf_early"), t("rf_early_sub"), (times.length + 1) + " / 3");
      } else if (phase === "early") {
        beginRound();
      } else if (phase === "go") {
        var ms = Math.max(1, Math.round(performance.now() - greenAt));
        times.push(ms);
        if (times.length >= 3) {
          showPartA();
        } else {
          setPhase("round", "round", t("rf_round", { i: times.length, ms: ms }), t("rf_round_sub"), times.length + " / 3");
        }
      } else if (phase === "round") {
        beginRound();
      } else if (phase === "partA") {
        startStop();
      } else if (phase === "stop") {
        finishStop();
      }
    }

    area.addEventListener("pointerdown", onDown);
    setPhase("idle", "idle", t("rf_idle_title"), t("rf_idle_sub"), null);

    return {
      destroy: function () {
        destroyed = true;
        clearTimeout(waitTimer);
      }
    };
  }

  /* ================================================================ GAME 3 — Memory grid */
  function startMemoryGame(stage, onFinish) {
    stage.innerHTML =
      '<div class="mg-hud">' +
        '<span class="mg-round" id="mgRound"></span>' +
        '<div class="mg-time" id="mgTimeWrap">' +
          '<div class="mg-time-bar"><div class="mg-time-fill" id="mgTimeFill"></div></div>' +
        '</div>' +
      '</div>' +
      '<p class="mg-hint" id="mgHint"></p>' +
      '<div class="mg-wrap">' +
        '<div class="mg-grid" id="mgGrid"></div>' +
        '<div class="mg-start" id="mgStart">' +
          '<div class="rf-title" id="mgStartTitle"></div>' +
          '<div class="rf-sub" id="mgStartSub"></div>' +
          '<button type="button" class="btn btn-primary" id="mgStartBtn"></button>' +
        '</div>' +
      '</div>';

    var grid = $("mgGrid");
    var hint = $("mgHint");
    var roundEl = $("mgRound");
    var timeWrap = $("mgTimeWrap");
    var timeFill = $("mgTimeFill");

    var TOTAL = 30000;
    var destroyed = false;
    var started = false;
    var phase = "idle";
    var round = 1;
    var clearedRounds = 0;
    var maxN = 0;
    var deadline = 0;
    var tickInt = null;
    var peekTimer = null;
    var nextTimer = null;
    var expected = 0;
    var n = 0;

    $("mgStartTitle").textContent = t("mg_start_title");
    $("mgStartSub").textContent = t("mg_start_sub");
    $("mgStartBtn").textContent = t("start");
    roundEl.textContent = t("mg_round", { r: 1, n: 4 });
    hint.textContent = "";
    hint.className = "mg-hint";

    function setHint(text, cls) {
      hint.textContent = text || "";
      hint.className = "mg-hint" + (cls ? " " + cls : "");
    }

    function tick() {
      if (destroyed || !started) return;
      var left = deadline - performance.now();
      if (left <= 0) {
        timeFill.style.width = "0%";
        finish("timeout");
        return;
      }
      var pct = Math.max(0, Math.min(100, (left / TOTAL) * 100));
      timeFill.style.width = pct + "%";
      timeWrap.classList.toggle("low", left < 8000);
      if (phase === "tap") {
        setHint(t("mg_tap_hint", { s: Math.ceil(left / 1000) }), "tap");
      }
    }

    function buildRound(r) {
      round = r;
      n = Math.min(3 + r, 12);
      maxN = Math.max(maxN, n);
      expected = 0;
      phase = "peek";
      roundEl.textContent = t("mg_round", { r: r, n: n });

      grid.textContent = "";
      var idxs = [];
      for (var i = 0; i < 16; i++) idxs.push(i);
      for (var j = idxs.length - 1; j > 0; j--) {
        var k = Math.floor(Math.random() * (j + 1));
        var tmp = idxs[j]; idxs[j] = idxs[k]; idxs[k] = tmp;
      }
      var pick = idxs.slice(0, n);
      var nums = [];
      for (var v = 1; v <= n; v++) nums.push(v);
      for (var m = nums.length - 1; m > 0; m--) {
        var q = Math.floor(Math.random() * (m + 1));
        var tt = nums[m]; nums[m] = nums[q]; nums[q] = tt;
      }
      var map = {};
      pick.forEach(function (cellIdx, c) { map[cellIdx] = nums[c]; });

      var cells = [];
      for (var ci = 0; ci < 16; ci++) {
        var cell = el("button", "mg-cell");
        cell.type = "button";
        if (map[ci]) {
          cell.textContent = String(map[ci]);
          cell.setAttribute("data-num", String(map[ci]));
          cell.classList.add("num-show");
          cell.addEventListener("pointerdown", onCell);
        } else {
          cell.disabled = true;
          cell.style.cursor = "default";
          cell.style.opacity = "0.35";
        }
        grid.appendChild(cell);
        cells.push(cell);
      }

      var peekMs = Math.max(850, 2350 - r * 140);
      setHint(t("mg_peek_hint", { ms: (peekMs / 1000).toFixed(1) }), "peek");
      clearTimeout(peekTimer);
      peekTimer = setTimeout(function () {
        if (destroyed || phase !== "peek") return;
        Array.prototype.forEach.call(grid.querySelectorAll(".mg-cell"), function (c) {
          if (c.classList.contains("num-show")) {
            c.classList.remove("num-show");
            c.classList.add("num-hide");
          }
        });
        phase = "tap";
        expected = 1;
        tick();
      }, peekMs);
    }

    function onCell(ev) {
      ev.preventDefault();
      if (destroyed || phase !== "tap") return;
      var cell = ev.currentTarget;
      var num = Number(cell.getAttribute("data-num"));
      if (!num) return;
      if (num === expected) {
        cell.classList.remove("num-hide");
        cell.classList.add("done");
        cell.textContent = String(num);
        expected++;
        if (expected > n) {
          clearedRounds++;
          phase = "roundEnd";
          setHint(t("mg_round_clear", { r: round }), "peek");
          nextTimer = setTimeout(function () {
            if (destroyed) return;
            if (deadline - performance.now() <= 0) { finish("timeout"); return; }
            buildRound(round + 1);
          }, 650);
        }
      } else {
        cell.classList.add("wrong");
        finish("wrong");
      }
    }

    function finish(reason) {
      if (destroyed || phase === "done") return;
      phase = "done";
      clearInterval(tickInt);
      clearTimeout(peekTimer);
      clearTimeout(nextTimer);
      var left = Math.max(0, deadline - performance.now());
      var score = clearedRounds * 100 + Math.min(400, Math.floor(left / 1000) * 10);
      score = Math.max(0, Math.min(2000, score));
      setHint(t(reason === "wrong" ? "mg_wrong" : "mg_timeout"), "bad");
      onFinish({
        score: score,
        titleKey: reason === "wrong" ? "mg_wrong" : "mg_timeout",
        titleParams: {},
        details: [
          { key: "mg_detail_rounds", params: { r: clearedRounds } },
          { key: "mg_detail_max", params: { n: maxN } },
          { key: "mg_detail_time", params: { s: (left / 1000).toFixed(1) } }
        ]
      });
    }

    $("mgStartBtn").addEventListener("click", function () {
      if (destroyed || started) return;
      started = true;
      var st = $("mgStart");
      if (st) st.remove();
      deadline = performance.now() + TOTAL;
      tickInt = setInterval(tick, 100);
      tick();
      buildRound(1);
    });

    return {
      destroy: function () {
        destroyed = true;
        clearInterval(tickInt);
        clearTimeout(peekTimer);
        clearTimeout(nextTimer);
      }
    };
  }

  /* ================================================================ subscribe */
  function initSubscribe() {
    var form = $("subForm");
    form.addEventListener("submit", function (ev) {
      ev.preventDefault();
      var input = $("subEmail");
      var btn = $("subBtn");
      var msg = $("subMsg");
      var email = (input.value || "").trim().toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) || email.length > 254) {
        msg.textContent = t("sub_invalid");
        msg.className = "form-msg err";
        input.focus();
        return;
      }
      btn.disabled = true;
      btn.textContent = t("sub_sending");
      msg.textContent = "";
      msg.className = "form-msg";
      fetch("/api/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email, lang: state.lang })
      })
        .then(function (res) {
          return res.json().then(function (d) { return { status: res.status, data: d }; })
            .catch(function () { return { status: res.status, data: {} }; });
        })
        .then(function (out) {
          btn.disabled = false;
          btn.textContent = t("sub_btn");
          if (out.status === 200 && out.data && out.data.ok) {
            msg.textContent = out.data.duplicate ? t("sub_dup") : t("sub_ok");
            msg.className = "form-msg ok";
            input.value = "";
          } else {
            msg.textContent = out.data && out.data.error === "invalid_email" ? t("sub_invalid") : t("sub_err");
            msg.className = "form-msg err";
          }
        })
        .catch(function () {
          btn.disabled = false;
          btn.textContent = t("sub_btn");
          msg.textContent = t("sub_err");
          msg.className = "form-msg err";
        });
    });
  }

  /* ================================================================ sponsor modal */
  function initSponsor() {
    var overlay = $("sponsorOverlay");
    var openBtn = $("sponsorOpen");
    if (!overlay || !openBtn) return; /* VIP ad-free HTML strips sponsor nodes */
    function open() {
      overlay.hidden = false;
      $("spMsg").textContent = "";
      $("spMsg").className = "form-msg";
      updateMailto();
      $("spCompany").focus();
    }
    function close() { overlay.hidden = true; }
    function updateMailto() {
      var company = $("spCompany").value || "";
      var message = $("spMessage").value || "";
      var subject = "[Yjun Play] 스폰서·광고 문의" + (company ? " - " + company : "");
      var body = "회사·브랜드: " + company + "\n회신 이메일: " + ($("spEmail").value || "") + "\n\n" + message;
      $("spMailto").href = "mailto:" + SPONSOR_EMAIL + "?subject=" + encodeURIComponent(subject) + "&body=" + encodeURIComponent(body);
    }
    openBtn.addEventListener("click", open);
    $("sponsorClose").addEventListener("click", close);
    overlay.addEventListener("click", function (ev) { if (ev.target === overlay) close(); });
    ["spCompany", "spEmail", "spMessage"].forEach(function (id) {
      $(id).addEventListener("input", updateMailto);
    });

    $("spForm").addEventListener("submit", function (ev) {
      ev.preventDefault();
      var msg = $("spMsg");
      var btn = $("spSubmit");
      var company = ($("spCompany").value || "").trim();
      var email = ($("spEmail").value || "").trim().toLowerCase();
      var area = $("spArea").value;
      var message = ($("spMessage").value || "").trim();
      if (!company || !email || message.length < 2) {
        msg.textContent = t("sp_required");
        msg.className = "form-msg err";
        return;
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
        msg.textContent = t("sp_email_invalid");
        msg.className = "form-msg err";
        return;
      }
      btn.disabled = true;
      btn.textContent = t("sp_sending");
      msg.textContent = "";
      msg.className = "form-msg";
      fetch("/api/sponsor-inquiry", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ company: company, email: email, area: area, message: message, lang: state.lang })
      })
        .then(function (res) {
          return res.json().then(function (d) { return { status: res.status, data: d }; })
            .catch(function () { return { status: res.status, data: {} }; });
        })
        .then(function (out) {
          btn.disabled = false;
          btn.textContent = t("sp_submit");
          if (out.status === 200 && out.data && out.data.ok) {
            msg.textContent = t("sp_ok");
            msg.className = "form-msg ok";
            $("spForm").reset();
          } else {
            msg.textContent = t("sp_err");
            msg.className = "form-msg err";
          }
        })
        .catch(function () {
          btn.disabled = false;
          btn.textContent = t("sp_submit");
          msg.textContent = t("sp_err");
          msg.className = "form-msg err";
        });
    });
  }

  /* ================================================================ auth + cloud profile */
  function loadRecord() {
    var r = loadJSON("yp_record", null);
    var out = { win: 0, lose: 0, tie: 0, byGame: {} };
    GAME_ORDER.forEach(function (g) { out.byGame[g] = { win: 0, lose: 0, tie: 0 }; });
    if (r && typeof r === "object") {
      ["win", "lose", "tie"].forEach(function (k) { out[k] = Math.max(0, Math.round(Number(r[k]) || 0)); });
      GAME_ORDER.forEach(function (g) {
        var src = r.byGame && r.byGame[g];
        if (src) ["win", "lose", "tie"].forEach(function (k) { out.byGame[g][k] = Math.max(0, Math.round(Number(src[k]) || 0)); });
      });
    }
    return out;
  }
  function saveRecord() { saveJSON("yp_record", state.record); }
  function maxRecord(a, b) {
    var out = { win: 0, lose: 0, tie: 0, byGame: {} };
    ["win", "lose", "tie"].forEach(function (k) { out[k] = Math.max((a && a[k]) || 0, (b && b[k]) || 0); });
    GAME_ORDER.forEach(function (g) {
      out.byGame[g] = {};
      ["win", "lose", "tie"].forEach(function (k) {
        out.byGame[g][k] = Math.max(
          (a && a.byGame && a.byGame[g] && a.byGame[g][k]) || 0,
          (b && b.byGame && b.byGame[g] && b.byGame[g][k]) || 0
        );
      });
    });
    return out;
  }
  function bestTotal() {
    var s = 0;
    GAME_ORDER.forEach(function (g) { s += Number(state.best[g]) || 0; });
    return s;
  }
  function escHtml(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;" }[c];
    });
  }
  function profilePayload() {
    return {
      nick: state.nick || "",
      best: { button: Number(state.best.button) || 0, reflex: Number(state.best.reflex) || 0, memory: Number(state.best.memory) || 0 },
      record: { win: state.record.win || 0, lose: state.record.lose || 0, tie: state.record.tie || 0 },
      byGame: state.record.byGame || {}
    };
  }
  function setSyncLabel() {
    var elSync = $("accountSync");
    if (!elSync) return;
    if (!state.auth.user) { elSync.textContent = ""; return; }
    if (state.auth.syncState === "saving") elSync.textContent = t("auth_sync_saving");
    else if (state.auth.syncState === "error") elSync.textContent = t("auth_sync_off");
    else elSync.textContent = t("auth_sync_ok");
    elSync.style.color = state.auth.syncState === "error" ? "var(--amber)" : "var(--lime)";
  }
  function scheduleSync() {
    if (!state.auth.token || !state.auth.user) return;
    state.auth.syncState = "saving";
    setSyncLabel();
    clearTimeout(state.auth.syncTimer);
    state.auth.syncTimer = setTimeout(syncNow, 600);
  }
  function syncNow() {
    var token = state.auth.token;
    if (!token) return;
    fetch("/api/profile", {
      method: "PUT",
      headers: { "Content-Type": "application/json", "Authorization": "Bearer " + token },
      body: JSON.stringify({ profile: profilePayload() })
    }).then(function (r) {
      return r.json().catch(function () { return { ok: false }; }).then(function (d) { if (d && typeof d === "object") d._status = r.status; return d; });
    }).then(function (data) {
      if (state.auth.token !== token) return;
      if (data && data.ok && data.profile) {
        state.auth.profile = data.profile;
        state.auth.syncState = "ok";
        setSyncLabel();
      } else if (data && data._status === 401) {
        clearAuthLocal();
      } else {
        state.auth.syncState = "error";
        setSyncLabel();
      }
    }).catch(function () {
      if (state.auth.token === token) { state.auth.syncState = "error"; setSyncLabel(); }
    });
  }
  function applyUserData(user, profile) {
    state.auth.user = user || null;
    state.auth.profile = profile || null;
    if (profile) {
      if (typeof profile.nick === "string" && profile.nick) state.nick = profile.nick;
      if (profile.best) {
        GAME_ORDER.forEach(function (g) {
          var v = Number(profile.best[g]) || 0;
          if (v > (Number(state.best[g]) || 0)) state.best[g] = v;
        });
      }
      if (profile.record) state.record = maxRecord(state.record, profile);
    }
    saveJSON("yp_best", state.best);
    saveRecord();
    if (state.nick) { try { localStorage.setItem("yp_nick", state.nick); } catch (_) {} }
    state.auth.syncState = "ok";
    if (state.nick && $("resNick") && !$("resultOverlay").hidden) $("resNick").value = state.nick;
    renderCards();
    if (state.view === "game") paintGameBar();
    renderAuthHeader();
    updateAuthDialogView();
    updateGateUI();
    if (state.lastResult && !$("resultOverlay").hidden) renderResult();
    scheduleSync();
  }
  function clearAuthLocal() {
    state.auth.token = null;
    state.auth.user = null;
    state.auth.profile = null;
    state.auth.syncState = "off";
    clearTimeout(state.auth.syncTimer);
    try { localStorage.removeItem("yp_token"); } catch (_) {}
    renderAuthHeader();
    updateAuthDialogView();
  }
  function avatarHtml(user) {
    var display = state.nick || (user && (user.name || user.email)) || "?";
    var initial = String(display).trim().charAt(0).toUpperCase() || "?";
    if (user && user.picture) return '<img src="' + escHtml(user.picture) + '" alt="" referrerpolicy="no-referrer">';
    return escHtml(initial);
  }
  function bindAvatarFallback(scope, user) {
    if (!scope || !user || !user.picture) return;
    var img = scope.querySelector("img");
    if (!img) return;
    img.addEventListener("error", function () {
      var parent = img.parentNode;
      if (parent) parent.textContent = String(state.nick || user.name || user.email || "?").trim().charAt(0).toUpperCase() || "?";
    });
  }
  function renderAuthHeader() {
    var area = $("authArea");
    if (!area) return;
    updateGateUI();
    var u = state.auth.user;
    if (!u) {
      area.innerHTML = '<button type="button" class="auth-pill" id="authBtn">' + escHtml(t("auth_login")) + "</button>";
      var b = $("authBtn");
      if (b) b.addEventListener("click", function () { openAuthDialog("login"); });
      return;
    }
    var label = state.nick || String(u.email || "").split("@")[0];
    var total = bestTotal();
    area.innerHTML = '<button type="button" class="account-chip" id="accountChip" aria-label="' + escHtml(t("auth_account_aria")) + '">' +
      '<span class="avatar" aria-hidden="true">' + avatarHtml(u) + "</span>" +
      '<span class="auth-nick">' + escHtml(label) + "</span>" +
      (total > 0 ? '<span class="auth-total" aria-hidden="true">🏆 ' + escHtml(fmt(total)) + "</span>" : "") +
      "</button>";
    bindAvatarFallback(area, u);
    var chip = $("accountChip");
    if (chip) chip.addEventListener("click", function () { openAuthDialog(); });
  }
  function renderProfileSummary() {
    var box = $("profileBest");
    if (box) {
      box.textContent = "";
      GAME_ORDER.forEach(function (g) {
        var row = el("div", "profile-row");
        row.appendChild(el("span", "", GAME_META[g].emoji + " " + t(GAME_META[g].titleKey)));
        var v = state.best[g];
        row.appendChild(el("b", "", v ? fmt(v) + " " + t("score_unit") : t("best_none")));
        box.appendChild(row);
      });
    }
    var rb = $("profileRecord");
    if (rb) {
      rb.textContent = "";
      var rec = state.record || { win: 0, lose: 0, tie: 0, byGame: {} };
      rb.appendChild(el("div", "rec-total", t("auth_record_line", { w: rec.win || 0, t: rec.tie || 0, l: rec.lose || 0 })));
      var games = el("div", "rec-games");
      GAME_ORDER.forEach(function (g) {
        var gr = (rec.byGame && rec.byGame[g]) || { win: 0, lose: 0, tie: 0 };
        if ((gr.win || 0) + (gr.lose || 0) + (gr.tie || 0) > 0) {
          games.appendChild(el("span", "", GAME_META[g].emoji + " " + t("auth_record_line", { w: gr.win || 0, t: gr.tie || 0, l: gr.lose || 0 })));
        }
      });
      if (games.childNodes.length) rb.appendChild(games);
    }
  }
  function updateAuthDialogView() {
    var signedIn = !!state.auth.user;
    if (signedIn) { var gm = $("authGateMsg"); if (gm) gm.hidden = true; }
    var so = $("authSignedOut"), si = $("authSignedIn");
    if (so) so.hidden = signedIn;
    if (si) si.hidden = !signedIn;
    var title = $("authTitle");
    if (title) title.textContent = t(signedIn ? "auth_account_title" : "auth_title");
    var sub = $("authSub");
    if (sub) { sub.hidden = signedIn; sub.textContent = t("auth_sub"); }
    document.querySelectorAll(".auth-tab").forEach(function (b) {
      b.classList.toggle("active", b.getAttribute("data-auth-tab") === state.auth.tab);
    });
    var cw = $("authConfirmWrap");
    if (cw) cw.hidden = state.auth.tab !== "signup";
    var submit = $("authSubmit");
    if (submit && !submit.disabled) submit.textContent = t(state.auth.tab === "signup" ? "auth_tab_signup" : "auth_tab_login");
    var pw = $("authPassword");
    if (pw) pw.setAttribute("autocomplete", state.auth.tab === "signup" ? "new-password" : "current-password");
    if (signedIn) {
      var u = state.auth.user;
      var nickEl = $("accountNick"); if (nickEl) nickEl.textContent = state.nick || String(u.email || "").split("@")[0];
      var em = $("accountEmail"); if (em) em.textContent = u.email || "";
      var pr = $("accountProvider"); if (pr) pr.textContent = t(u.provider === "google" ? "auth_provider_google" : "auth_provider_password");
      var av = $("accountAvatar"); if (av) { av.innerHTML = avatarHtml(u); bindAvatarFallback(av, u); }
      var pn = $("profileNick"); if (pn && document.activeElement !== pn) pn.value = state.nick || "";
      renderProfileSummary();
      setSyncLabel();
    }
  }
  function openAuthDialog(tab) {
    if (tab && (tab === "login" || tab === "signup")) state.auth.tab = tab;
    var gm = $("authGateMsg"); if (gm) gm.hidden = true;
    var err = $("authError"); if (err) { err.hidden = true; err.textContent = ""; }
    var pmsg = $("profileMsg"); if (pmsg) { pmsg.textContent = ""; pmsg.className = "form-msg"; }
    updateAuthDialogView();
    var g = $("googleBtn");
    if (g) g.setAttribute("href", "/api/auth/google/start?origin=" + encodeURIComponent(location.origin) + "&path=" + encodeURIComponent(location.pathname + location.search));
    var ov = $("authOverlay");
    if (ov) ov.hidden = false;
    if (!state.auth.user) { var em = $("authEmail"); if (em) em.focus(); }
  }
  function closeAuthDialog() { var ov = $("authOverlay"); if (ov) ov.hidden = true; }
  function showAuthError(key) {
    var err = $("authError");
    if (!err) return;
    err.textContent = key ? t(key) : "";
    err.hidden = !key;
  }
  function authErrKey(code) {
    var map = {
      invalid_email: "auth_err_invalid_email",
      password_too_short: "auth_err_password_too_short",
      password_mismatch: "auth_err_password_mismatch",
      email_taken: "auth_err_email_taken",
      use_google: "auth_err_use_google",
      invalid_credentials: "auth_err_invalid_credentials",
      rate_limited: "auth_err_rate_limited",
      auth_not_configured: "auth_err_not_configured",
      kv_not_bound: "auth_err_not_configured"
    };
    return map[code] || "auth_err_generic";
  }
  function setAuthBusy(busy) {
    var btn = $("authSubmit");
    if (!btn) return;
    btn.disabled = !!busy;
    btn.textContent = busy ? t("auth_working") : t(state.auth.tab === "signup" ? "auth_tab_signup" : "auth_tab_login");
  }
  function submitAuth() {
    var tab = state.auth.tab === "signup" ? "signup" : "login";
    var email = String($("authEmail").value || "").trim().toLowerCase();
    var pw = String($("authPassword").value || "");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) { showAuthError("auth_err_invalid_email"); return; }
    if (pw.length < 6) { showAuthError("auth_err_password_too_short"); return; }
    if (tab === "signup" && pw !== String($("authPassword2").value || "")) { showAuthError("auth_err_password_mismatch"); return; }
    showAuthError("");
    setAuthBusy(true);
    fetch("/api/auth/" + (tab === "signup" ? "register" : "login"), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: email, password: pw })
    }).then(function (r) {
      return r.json().catch(function () { return { ok: false, error: "bad_response" }; }).then(function (d) { if (d && typeof d === "object") d._status = r.status; return d; });
    }).then(function (data) {
      setAuthBusy(false);
      if (data && data.ok && data.token) {
        state.auth.token = data.token;
        try { localStorage.setItem("yp_token", data.token); } catch (_) {}
        $("authPassword").value = "";
        if ($("authPassword2")) $("authPassword2").value = "";
        applyUserData(data.user, data.profile);
        updateAuthDialogView();
        showToast(t(tab === "signup" ? "auth_welcome" : "auth_welcome_back"));
      } else {
        showAuthError(authErrKey(data && data.error));
      }
    }).catch(function () {
      setAuthBusy(false);
      showAuthError("auth_err_generic");
    });
  }
  function doLogout() {
    var token = state.auth.token;
    if (token) {
      fetch("/api/auth/logout", { method: "POST", headers: { "Authorization": "Bearer " + token } }).catch(function () {});
    }
    clearAuthLocal();
    closeAuthDialog();
    showToast(t("auth_logged_out"));
  }
  function saveNick(ev) {
    if (ev) ev.preventDefault();
    var input = $("profileNick");
    var msg = $("profileMsg");
    var v = validateNick(input.value);
    if (!v.ok) {
      msg.textContent = t("res_nick_needed");
      msg.className = "form-msg err";
      input.focus();
      return;
    }
    state.nick = v.name;
    try { localStorage.setItem("yp_nick", state.nick); } catch (_) {}
    if ($("resNick") && !$("resultOverlay").hidden) $("resNick").value = state.nick;
    renderCards();
    renderAuthHeader();
    if (!state.auth.token) {
      updateAuthDialogView();
      msg.textContent = t("auth_nick_saved");
      msg.className = "form-msg ok";
      return;
    }
    var token = state.auth.token;
    state.auth.syncState = "saving";
    setSyncLabel();
    clearTimeout(state.auth.syncTimer);
    fetch("/api/profile", {
      method: "PUT",
      headers: { "Content-Type": "application/json", "Authorization": "Bearer " + token },
      body: JSON.stringify({ profile: profilePayload() })
    }).then(function (r) {
      return r.json().catch(function () { return { ok: false }; }).then(function (d) { if (d && typeof d === "object") d._status = r.status; return d; });
    }).then(function (data) {
      if (state.auth.token !== token) return;
      if (data && data.ok && data.profile) {
        state.auth.profile = data.profile;
        if (data.profile.nick !== state.nick) {
          state.nick = data.profile.nick || "";
          msg.textContent = t("res_nick_bad");
          msg.className = "form-msg err";
        } else {
          msg.textContent = t("auth_nick_saved");
          msg.className = "form-msg ok";
        }
        state.auth.syncState = "ok";
        renderAuthHeader();
        updateAuthDialogView();
      } else if (data && data._status === 401) {
        clearAuthLocal();
      } else {
        state.auth.syncState = "error";
        msg.textContent = t("auth_sync_off");
        msg.className = "form-msg err";
        setSyncLabel();
      }
    }).catch(function () {
      if (state.auth.token === token) {
        state.auth.syncState = "error";
        msg.textContent = t("auth_sync_off");
        msg.className = "form-msg err";
        setSyncLabel();
      }
    });
  }
  function consumeAuthHash() {
    var h = String(location.hash || "").replace(/^#/, "");
    if (!h) return false;
    var parts = h.split("&");
    var token = null, errCode = null;
    parts.forEach(function (p) {
      if (p.indexOf("auth=") === 0) token = decodeURIComponent(p.slice(5));
      else if (p.indexOf("auth_error=") === 0) errCode = decodeURIComponent(p.slice(11));
    });
    if (!token && !errCode) return false;
    if (token) {
      state.auth.token = token;
      try { localStorage.setItem("yp_token", token); } catch (_) {}
    }
    if (errCode) showToast(t("auth_err_google"));
    try { history.replaceState(null, "", location.pathname + location.search); } catch (_) {}
    return !!token;
  }
  function bootstrapAuth() {
    if (!state.auth.token) return;
    var token = state.auth.token;
    fetch("/api/auth/me", { headers: { "Authorization": "Bearer " + token } })
      .then(function (r) { return r.json().catch(function () { return { ok: false }; }).then(function (d) { if (d && typeof d === "object") d._status = r.status; return d; }); })
      .then(function (data) {
        if (state.auth.token !== token) return;
        if (data && data.ok && data.user) {
          applyUserData(data.user, data.profile);
          if (state.auth.fromHash) showToast(t("auth_cloud_restored"));
        } else if (data && data._status === 401) {
          clearAuthLocal();
        }
      })
      .catch(function () {});
  }
  function initAuth() {
    state.record = loadRecord();
    try { state.auth.token = localStorage.getItem("yp_token") || null; } catch (_) { state.auth.token = null; }
    state.auth.fromHash = consumeAuthHash();
    $("authClose").addEventListener("click", closeAuthDialog);
    $("authOverlay").addEventListener("click", function (ev) { if (ev.target === $("authOverlay")) closeAuthDialog(); });
    document.querySelectorAll(".auth-tab").forEach(function (b) {
      b.addEventListener("click", function () {
        state.auth.tab = b.getAttribute("data-auth-tab") === "signup" ? "signup" : "login";
        showAuthError("");
        updateAuthDialogView();
      });
    });
    $("authForm").addEventListener("submit", function (ev) { ev.preventDefault(); submitAuth(); });
    $("nickForm").addEventListener("submit", saveNick);
    $("authLogoutBtn").addEventListener("click", doLogout);
    bootstrapAuth();
  }

  /* ================================================================ PWA */
  var deferredPrompt = null;
  function initPwa() {
    if ("serviceWorker" in navigator) {
      window.addEventListener("load", function () {
        navigator.serviceWorker.register("/sw.js").catch(function () {});
      });
    }
    var banner = $("pwaBanner");
    var action = $("pwaAction");
    var closeBtn = $("pwaClose");
    var isIos = /iphone|ipad|ipod/i.test(navigator.userAgent);
    var standalone = (window.matchMedia && window.matchMedia("(display-mode: standalone)").matches) || navigator.standalone;
    function dismissed() {
      try { return localStorage.getItem("yjunplay_pwa_dismissed") === "1"; } catch (_) { return false; }
    }
    function showBanner(mode) {
      if (dismissed() || standalone) return;
      state.pwaMode = mode;
      if (mode === "ios") {
        action.textContent = t("pwa_ios");
        action.onclick = function () { banner.hidden = true; };
      } else {
        action.textContent = t("pwa_install");
        action.onclick = function () {
          if (!deferredPrompt) { banner.hidden = true; return; }
          deferredPrompt.prompt();
          deferredPrompt.userChoice.then(function () { deferredPrompt = null; banner.hidden = true; }).catch(function () {});
        };
      }
      banner.hidden = false;
    }
    closeBtn.addEventListener("click", function () {
      banner.hidden = true;
      try { localStorage.setItem("yjunplay_pwa_dismissed", "1"); } catch (_) {}
    });
    window.addEventListener("beforeinstallprompt", function (e) {
      e.preventDefault();
      if (isIos) return; // real iOS Safari never fires this; keep the share-sheet hint
      deferredPrompt = e;
      setTimeout(function () { showBanner("prompt"); }, 1500);
    });
    if (isIos) setTimeout(function () { showBanner("ios"); }, 1800);
  }

  /* ================================================================ init */
  function parseChallenge() {
    var params = new URLSearchParams(window.location.search);
    var g = params.get("game");
    var c = params.get("challenger");
    var sc = Number(params.get("score"));
    if (g && GAME_META[g] && c && String(c).trim() && isFinite(sc) && sc >= 0) {
      state.challenge = {
        game: g,
        challenger: String(c).trim().slice(0, 16),
        score: Math.round(sc)
      };
      state.lbTab = g;
    }
    return params;
  }

  function init() {
    state.best = loadJSON("yp_best", {}) || {};
    state.nick = "";
    try { state.nick = localStorage.getItem("yp_nick") || ""; } catch (_) {}

    var params = parseChallenge();
    var savedLang = null;
    try { savedLang = localStorage.getItem("yp_lang"); } catch (_) {}
    var urlLang = params.get("lang");
    var navLang = (navigator.language || "ko").toLowerCase();
    var detected = navLang.indexOf("ja") === 0 ? "ja" : (navLang.indexOf("en") === 0 ? "en" : "ko");
    var lang = (urlLang && ["ko", "en", "ja"].indexOf(urlLang) !== -1) ? urlLang : (savedLang || detected);
    state.lang = lang;

    document.querySelectorAll(".lang-switch button").forEach(function (b) {
      b.addEventListener("click", function () { setLang(b.getAttribute("data-lang")); });
    });
    $("brandHome").addEventListener("click", function () {
      if (state.view !== "hub") backToHub();
      window.scrollTo({ top: 0, behavior: "smooth" });
    });
    $("gameBack").addEventListener("click", backToHub);
    $("challengeStart").addEventListener("click", function () {
      if (state.challenge) startGame(state.challenge.game);
    });
    $("challengeDismiss").addEventListener("click", function () {
      state.challengeDismissed = true;
      updateChallengeBanners();
    });
    $("resSubmit").addEventListener("click", submitRank);
    $("resCopy").addEventListener("click", copyChallenge);
    $("resShare").addEventListener("click", shareChallenge);
    $("resNick").addEventListener("keydown", function (ev) {
      if (ev.key === "Enter") { ev.preventDefault(); submitRank(); }
    });
    $("resRetry").addEventListener("click", function () {
      if (!isAuthed() && !isVipActive() && guestLeft() <= 0) { openAuthGate(); return; }
      $("resultOverlay").hidden = true;
      if (state.currentGame) startGame(state.currentGame);
    });
    $("resHome").addEventListener("click", function () {
      $("resultOverlay").hidden = true;
      backToHub();
    });
    document.addEventListener("keydown", function (ev) {
      if (ev.key === "Escape") {
        var spOv = $("sponsorOverlay");
        if (spOv && !spOv.hidden) spOv.hidden = true;
        var auOv = $("authOverlay");
        if (auOv && !auOv.hidden) closeAuthDialog();
      }
    });

    initSubscribe();
    initSponsor();
    initPwa();
    initAuth();
    initVip();
    applyI18n();
    renderHub();
    loadLb();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
