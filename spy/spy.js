/* Albion House: Spymaster — the core game and Day 1. Everything is fictional: the state, the agencies,
   the companies and the people are invented; only the map is real. No real tradecraft.
   Files: data.js (all content) · feel.js (haptics, stamps, tear-away) · audio.js (sound)
          spy.js (this: state, shared screens, Day 1) · day2.js (Day 2: evidence board, interrogation). */
(function () {
  "use strict";
  const D = window.AH_DATA, FEEL = window.FEEL;
  const $ = function (id) { return document.getElementById(id); };
  const esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); };
  const pic = function (n) { return "img/" + n + ".jpg"; };
  const seedM = /[?&]seed=(\d+)/.exec(location.search);
  let seed = seedM ? +seedM[1] : (Date.now() % 1e9);
  const rnd = function () { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const LH = '<div class="lh">HIS MAJESTY\u2019S GOVERNMENT \u00b7 TOP SECRET \u00b7 UK EYES ONLY</div>';

  // ---------- state, save and time ----------
  // one tested text size for everyone; clear the old Normal/Large setting from earlier builds
  try { localStorage.removeItem("albion-textsize"); } catch (e) {}
  const DAY1 = "albion-day1-start", SAVE = "albion-save-v1", DAY2 = "albion-day2-start", DAY3 = "albion-day3-start", DAYK = { 1: DAY1, 2: DAY2, 3: DAY3, 4: "albion-day4-start", 5: "albion-day5-start", 6: "albion-day6-start" }, TIPS_DONE = "albion-tips-done";
  const FAST = /[?&]fast=1/.test(location.search);
  const HRS = { low: 4, med: 3, high: 2 }; // a plan's pace is its style: slow 4h, steady 3h, quick 2h
  const PLAN_FIT = 5;
  const EXPIRE = 3; // hours after the deadline before a case is lost for good
  const PENALTY = { defector: { capital: -8, secrecy: -4 }, mole: { secrecy: -12 }, leak: { trust: -10, safety: -8 }, sabotage: { trust: -14, safety: -6 },
    courier: { secrecy: -6 }, safehouse: { safety: -8 }, mole2: { secrecy: -8 }, exit: { trust: -14, capital: -10 },
    bath: { secrecy: -6 }, york: { safety: -6 }, tail: { secrecy: -8 }, cable: { capital: -6 }, exfil: { trust: -12, capital: -10 } };
  const store = { get: function (k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: function (k, v) { try { localStorage.setItem(k, v); } catch (e) {} }, del: function (k) { try { localStorage.removeItem(k); } catch (e) {} } };
  let S;

  function fresh(diff, tips) {
    const keys = Object.keys(D.AGENTS);
    S = { day: 1, diff: diff || "standard", tips: tips !== false, tipSeen: {}, hour: 8,
      meters: { capital: D.DIFFICULTY[diff || "standard"].start.capital, service: D.DIFFICULTY[diff || "standard"].start.service, mood: 55 }, order: ["leak", "defector", "mole"], done: {}, used: {}, stress: {}, loyal: {},
      roster: keys.slice(), lost: {}, pendingRecruit: 0, kit: Object.assign({}, D.DIFFICULTY[diff || "standard"].kit),
      heads: ["Rain over London as the Commons returns"], log: [], belief: null, flashShown: false, defector: false,
      mole: keys[Math.floor(rnd() * keys.length)], accused: null, call: null, porter: false, ended: false, screen: "briefing", chimed: false };
    if (window.__SPY_MOLE__) S.mole = window.__SPY_MOLE__;
    keys.forEach(function (k) { S.stress[k] = D.AGENTS[k].stress; S.loyal[k] = D.AGENTS[k].loyalty; });
    S.dayStart = dayStartOf(S); S.vseed = (seed >>> 0) % 9973; S.sab = window.__SPY_SAB__ || pickSab(S.vseed); applySab();
  }
  // batch 2: the top bar and the team as the day began, so the report can show what the day cost
  function dayStartOf(st) {
    const r = st.roster || [], mor = r.reduce(function (a, k) { return a + ((st.loyal[k] == null ? 3 : st.loyal[k]) - 3) * 2 - Math.max(0, (st.stress[k] || 0) - 3) * 2; }, 0);
    return { t: score(st.meters.capital), v: Math.max(0, Math.min(100, Math.round(st.meters.service + mor))), loyal: Object.assign({}, st.loyal) };
  }
  function save(screen) { S.screen = screen; store.set(SAVE, JSON.stringify({ v: 1, seed: seed, S: S })); }
  // Legacy save tokens only. Earlier casts used these ids and names inside albion-save-v1.
  // They are rewritten before the save is parsed, so they never reach the screen.
  // Storage keys stay albion-*; do not rename them.
  const OLD_IDS = { lena: "macrae", mira: "pryce", ren: "hartley", kite: "ash", nadia: "macrae", priya: "pryce", toby: "hartley" };
  function migrate(t) { return t ? t.replace(/"(lena|mira|ren|kite|nadia|priya|toby)"/g, function (m, k) { return '"' + OLD_IDS[k] + '"'; }).replace(/\b(Lena Novak|Mira Sol|Ren Okafor|Nadia Kowalczyk|Priya Lockwood|Tobias Adeyemi|Lena|Mira|Ren|Kite|Nadia|Priya|Toby)\b/g, function (m) { return OLD_NAMES[m]; }) : t; }
  const OLD_NAMES = { "Lena Novak": "Fiona Macrae", "Mira Sol": "Gareth Pryce", "Ren Okafor": "Tom Hartley", "Nadia Kowalczyk": "Fiona Macrae", "Priya Lockwood": "Gareth Pryce", "Tobias Adeyemi": "Tom Hartley", Lena: "Fiona", Mira: "Gareth", Ren: "Tom", Kite: "Ash", Nadia: "Fiona", Priya: "Gareth", Toby: "Tom" };
  function readJ(key) { try { return JSON.parse(store.get(key) || "null"); } catch (e) { return null; } }
  // GT-B008: a save is used only if its shape is sane (a valid-JSON save with a bad state used to show "Day x NaN:00" and soft-lock Continue)
  function sane(x) { const num = function (v) { return typeof v === "number" && isFinite(v); }, obj = function (v) { return v && typeof v === "object" && !Array.isArray(v); };
    return !!x && obj(x) && num(x.day) && x.day >= 1 && x.day <= 9 && Math.floor(x.day) === x.day && num(x.hour) && x.hour >= 0 && x.hour <= 24 &&
      obj(x.meters) && num(x.meters.capital) && num(x.meters.service) && obj(x.stress) && obj(x.loyal) && obj(x.done) && Array.isArray(x.roster); }
  function loadJSON(key) { try { const d = JSON.parse(migrate(store.get(key)) || "null"); return d && d.v === 1 && d.S && sane(d.S) ? d : null; } catch (e) { return null; } }
  function restore(d) { if (!d || !d.S) return; seed = d.seed; S = d.S; S.chimed = true; twoMeters(S); applySab(); }
  // old saves had four gauges: secrecy and safety fold into Service, public trust becomes the hidden mood
  function twoMeters(st) { const m = st.meters; if (m && m.service == null) { m.service = Math.round(((m.safety || 55) + (m.secrecy || 55)) / 2); m.mood = m.trust == null ? 55 : m.trust; delete m.safety; delete m.secrecy; delete m.trust; } }
  const hh = function (h) { h = h % 24; return (h < 10 ? "0" : "") + h + ":00"; };
  const CASES = function () { return S.day >= 4 ? window.AH4.cases(S.day) : S.day === 3 ? D.SITS3 : S.day === 2 ? D.SITS2 : D.SITS1; };
  const diff = function () { return D.DIFFICULTY[S.diff] || D.DIFFICULTY.standard; };
  const dueOf = function (id) { return CASES()[id].due + diff().due; };
  const AG = function (k) { return D.AGENTS[k] || D.RECRUITS[k]; };
  const first = function (k) { if (AG(k).short) return AG(k).short; const n = AG(k).name.split(" "); return n[0] === "Major" ? n[2] : n[0]; };
  function advance(h) { S.hour = Math.min(24, S.hour + h); if (window.SFX) SFX.tick(Math.min(6, h * 2)); }
  function late(id) { return Math.max(0, S.hour - dueOf(id)); }
  const clamp5 = function (v) { return Math.max(0, Math.min(5, v)); };

  // ---------- chrome ----------
  const score = function (v) { return Math.max(0, Math.min(100, Math.round(v == null ? 55 : v))); };
  function scores() { return "No.10 trust " + score(S.meters.capital) + "/100 \u00b7 Service " + svc() + "/100"; }
  const shownM = {};
  function meters(changes) {
    ["capital", "service", "mood"].forEach(function (m) { if (S.meters[m] != null) S.meters[m] = score(S.meters[m]); });
    $("meters").innerHTML = D.METERS.map(function (m) {
      let v = m.id === "service" ? svc() : S.meters[m.id], d = changes && changes[m.id];
      // GT-B016: the change label is the bar's own move (Service includes stress and loyalty), never the case's raw figure
      if (changes && shownM[m.id] != null && (m.id === "capital" || m.id === "service")) d = v - shownM[m.id];
      shownM[m.id] = v;
      return '<div class="meter' + (v < 35 ? " low" : m.id === "service" && v < 50 ? " amber" : "") + (m.id === "service" && v < 10 ? " crit" : "") + (m.id === "capital" ? " pm" : "") + '" aria-label="' + m.name + " " + v + ' out of 100"><div class="row"><span>' + (m.id === "capital" ? '<i class="lamp" style="opacity:' + (0.3 + v / 140).toFixed(2) + '" aria-hidden="true"></i>' : '<svg class="mgauge" viewBox="0 0 24 14" aria-hidden="true"><path d="M2 13a10 10 0 0 1 20 0" /><line x1="12" y1="13" x2="12" y2="4" transform="rotate(' + (-90 + v * 1.8) + ' 12 13)"/></svg>') + '<span class="mfull">' + m.name + '</span><span class="mshort" aria-hidden="true">' + (m.id === "capital" ? "No.10" : m.name) + '</span></span></div><div class="mval"><b>' + v + "</b><small>/100</small>" + (d ? ' <span class="delta ' + (d > 0 ? "up" : "down") + '">' + (d > 0 ? "+" : "") + d + "</span>" : "") + '</div><div class="bar"><div class="fill" style="width:' + v + '%"></div></div></div>';
    }).join("");
    nights10();
    if (window.FUN) FUN.track(S);
    $("clock").textContent = hh(S.hour); LOOK.night(S.hour);
    const open = remaining().map(function (id) { return dueOf(id) - S.hour; });
    const soon = open.length ? Math.min.apply(null, open) : 99, box = $("clock").parentNode;
    const ended = !!S.ended, urgent = !ended && (soon < 0 || soon <= 2 || S.hour >= 21);
    box.classList.toggle("warn", !ended && soon <= 2 && soon >= 0); box.classList.toggle("late", !ended && (soon < 0 || S.hour >= 21));
    const lab = box.querySelector("#daylabel") || box.querySelector("small");
    if (lab) lab.textContent = dayText();
    let urg = $("clockurg");
    if (!urg) { urg = document.createElement("span"); urg.id = "clockurg"; box.appendChild(urg); }
    if (urgent) { urg.hidden = false; urg.textContent = soon < 0 ? "Overdue" : soon <= 2 ? soon + "h left" : "Late"; }
    else { urg.hidden = true; urg.textContent = ""; }
  }
  // Day N of 6 always stays visible in the clock (urgency is a separate line, and never replaces the day)
  function dayText() {
    const w = ($("hud") && $("hud").clientWidth) || window.innerWidth || 390;
    return w <= 480 ? ("Day " + S.day + "/6") : ("Day " + S.day + " of 6");
  }
  // panel 6 item 12: on Days 1-5, while No.10 trust is under 10 or a night under 10 has been counted, the top bar says how
  // many nights in a row it has been, out of how many mean the sack (Easy 3, otherwise 2)
  function nights10() {
    const hud = $("hud"); if (!hud) return; let el = $("n10");
    const n = S.under10 || 0, on = !S.ended && S.day <= 5 && !window.__SPY_NOSACK__ && (n > 0 || score(S.meters.capital) < SACK_LOW);
    if (!on) { if (el) el.remove(); hud.classList.remove("danger10"); return; }
    if (!el) { el = document.createElement("div"); el.id = "n10"; el.className = "n10"; el.setAttribute("role", "status"); hud.appendChild(el); }
    hud.classList.add("danger10"); el.textContent = "\u26a0 Nights under " + SACK_LOW + ": " + n + " of " + sackNights() + " (" + sackNights() + " = sacked)";
  }
  // Service = the stored field record plus how the officers feel (loyalty and strain fold in here)
  function svcMor() { const r = S.roster || []; return r.reduce(function (a, k) { return a + ((S.loyal[k] == null ? 3 : S.loyal[k]) - 3) * 2 - Math.max(0, (S.stress[k] || 0) - 3) * 2; }, 0); } // officers' loyalty and stress, folded into the top-bar Service
  function svc() { return Math.max(0, Math.min(100, Math.round(S.meters.service + svcMor()))); }
  // batch G: what the meters do at the ends. Service under 30: officers refuse bold plans until rested.
  // Service 80+: the first plan you send each day gets +5% ("the team's flying"). No.10 trust under 20 at the end
  // of Days 1-5: Hale rings at midnight, and next morning No.10 takes one side file off the desk (a lost case).
  const SVC_LOW = 30, SVC_HIGH = 80, NO10_LOW = 20;
  function svcLow() { return svc() < SVC_LOW; }
  function flyOn() { return svc() >= SVC_HIGH && S.flyDay !== S.day; }
  const REFUSE = "Not the loud way, C. We\u2019re running on empty. Rest us first.";
  // files No.10 may take, in order of preference: side cases only, never a day's story case
  const NO10_TAKE = { 2: ["safehouse", "courier"], 3: ["tail", "york"], 4: ["manchester", "watch"], 5: ["press", "recon"], 6: ["find"] };
  function no10Due() { return S.day <= 5 && score(S.meters.capital) < NO10_LOW; }
  function no10Flag(n) { if (no10Due()) n.no10 = { take: true, day: n.day }; else delete n.no10; n.dayStart = dayStartOf(n); n.eodSeen = null; if (S && S.vseed >= 0) n.vseed = S.vseed; return n; }
  function no10Take() {
    const t = S.no10; if (!t || !t.take || t.day !== S.day || t.took) return;
    const id = (NO10_TAKE[S.day] || []).filter(function (x) { return S.order.indexOf(x) >= 0 && !S.done[x]; })[0];
    if (!id) { t.took = "none"; return; }
    const c = CASES()[id]; t.took = id; S.done[id] = "loss";
    const head = c.head && c.head.loss; S.log.push({ id: id, k: null, res: "loss", appr: "Taken by No.10", head: head || "" }); if (head) S.heads.push(head);
  }
  function no10Took() { const t = S.no10; return t && t.day === S.day && t.took && t.took !== "none" ? t.took : null; }
  function no10Note() {
    const id = no10Took(); if (!id) return "";
    return '<div class="no10take" id="no10take"><span class="stamp">NO.10 IS HANDLING IT</span><p>At seven, a man from No.10 took <b>' + esc(S.day === 2 ? window.AH2.titleOf(id) : CASES()[id].title) + "</b> off your desk. It counts as a lost case. Win back her trust.</p></div>";
  }
  // midnight, at the end of a day with No.10 trust under 20: Hale's final warning, then the next day
  function no10Night(go) {
    // op-balance v2: under 10 at midnight (Days 1-5). The count was taken in summary(), before tomorrow's start was saved.
    if (S.day <= 5 && S.under10 >= sackNights()) return sacked();
    if (S.day <= 5 && S.under10 > 0 && S.sackCalled !== S.day) { S.sackCalled = S.day; S.no10Called = S.day; save("summary"); return window.DESK.sackWarn(go, S.under10, sackNights()); }
    if (!no10Due() || S.no10Called === S.day) return go(); S.no10Called = S.day; save("summary"); window.DESK.no10Warn(go);
  }
  function moodHead() { const m = S.meters.mood == null ? 55 : S.meters.mood; return m >= 65 ? "Poll: public warms to the government on security" : m >= 45 ? "Poll: voters shrug at Whitehall spy rows" : m >= 30 ? "Poll: public faith in the secret services slips" : "Poll: voters lose faith in Whitehall\u2019s spies"; }
  // round 5 (Wayne: "the late edition banner cuts words off"): a new headline waits for the end of the loop, when the old text has
  // fully scrolled off, instead of swapping in mid-scroll (that jumped the line sideways); every loop runs at one reading speed.
  const TK_PX_S = 45;
  function tkSet(run, html) {
    if (run.dataset.html !== html) { run.innerHTML = html; run.dataset.html = html; }
    run.tkNext = null; const w = run.offsetWidth; if (!w) return;
    run.style.animation = "none"; void run.offsetWidth; run.style.animation = ""; run.style.animationDuration = Math.max(12, w / TK_PX_S).toFixed(2) + "s";
  }
  // hotfix 2: S.heads is frozen when each case closes. Once the dawn swap has freed the Briton, the ticker
  // (and "Also inside") reprint the same re-dated lines the paper uses, and the morning "detained" line is brought up to date.
  function liveHead(h) {
    if (S.day === 5 && (S.done.swap === "win" || S.done.swap === "mixed")) {
      if (h === "Briton \u2018detained\u2019 at Kessgrad airport") return "Briton released on Varenian border";
      const C = CASES();
      for (let i = 0; i < (S.log || []).length; i++) {
        const l = S.log[i], hf = (C[l.id] || {}).headFreed;
        if (l.head === h && hf && l.res in hf) return hf[l.res];
      }
    }
    return h;
  }
  function ticker() {
    const run = $("tk-run"), html = S.heads.slice().reverse().map(liveHead).concat([moodHead()]).map(function (h) { return "<b>\u25c6</b>" + esc(h); }).join("");
    if (!run.tkHooked) { run.tkHooked = true; run.addEventListener("animationiteration", function () { if (run.tkNext != null || run.tkW !== run.offsetWidth) { tkSet(run, run.tkNext != null ? run.tkNext : run.dataset.html); run.tkW = run.offsetWidth; } }); }
    if (html === (run.tkNext != null ? run.tkNext : run.dataset.html)) return;
    if (!run.dataset.html || !run.offsetWidth) { tkSet(run, html); run.tkW = run.offsetWidth; } else run.tkNext = html;
  }
  // panel 6 v8: the page leaves room under it for the fixed tip bar at its real height (.view padding uses --hb)
  (function () { const h = document.getElementById("hintbar"); if (!h) return; const set = function () { document.documentElement.style.setProperty("--hb", h.offsetHeight + "px"); }; set(); if (window.ResizeObserver) new ResizeObserver(set).observe(h); })();
  function chrome(on) { ["hud", "ticker", "hintbar"].forEach(function (id) { $(id).classList.toggle("hidden", !on); }); document.body.classList.toggle("on-title", !on); }
  // Batch N: every result card shows how the top bar moved since you left the desk (the same numbers the bar shows)
  function markBar() { S.bar0 = { t: score(S.meters.capital), v: svc(), m: Math.round(S.meters.service) }; }
  // Batch O: the top-bar Service counts officer stress and loyalty as well as the Service meter, so when the two moved
  // differently the line says so (otherwise "+2 Service" beside "Service 62\u219262" looks like a mistake)
  const SVC_NOTE = " The top-bar Service includes officer stress and loyalty.";
  const LOW_ALERT = function (t) { return "No.10 trust has just dropped under 20 (now " + t + "). " + (S.day === 6 ? "Under 15 at the end of today means resigning." : "Under 15 at the end of Day 6 means resigning, and under 20 at midnight No.10 takes a file. " + sackRule()) + (S.day >= 4 ? " Each case you close wins back +3." : ""); };
  // round 5: what low Service does, in the game's own numbers: under 30 officers refuse bold plans; every plan's chance moves
  // 1 point per 4 Service from 50 (oddsFor: (svc - 50) / 4), so at 0 it is 12 or 13 points lower. Service alone never ends the game.
  const SVC_WARN = [30, 10];
  const SVC_FACTS = "Under 30, officers refuse the highest-risk plans until they\u2019re rested. Every plan\u2019s chance it works also moves with Service: the lower it is, the less likely every plan is to work. Service on its own can\u2019t get you sacked or end the game; successes and a rested team bring it back.";
  const SVC_ALERT = function (x, v) { return "Service has just dropped under " + x + " (now " + v + "). " + SVC_FACTS; };
  const SACK_ALERT = function (t) { return "No.10 trust has just dropped under " + SACK_LOW + " (now " + t + "). " + sackRule(); };
  function barText() {
    const b = S && S.bar0; if (!b) return "";
    const t1 = score(S.meters.capital), v1 = svc(), mood = b.m != null && (v1 - b.v) !== (Math.round(S.meters.service) - b.m);
    if (t1 === b.t && v1 === b.v) return "Top bar unchanged: No.10 trust " + t1 + " \u00b7 Service " + v1 + "." + (mood ? SVC_NOTE : "");
    return "Top bar since you left the desk: No.10 trust " + b.t + "\u2192" + t1 + " (" + sgn(t1 - b.t) + ") \u00b7 Service " + b.v + "\u2192" + v1 + " (" + sgn(v1 - b.v) + ")." + (mood ? SVC_NOTE : "");
  }
  // Batch O: VoiceOver / TalkBack hear the top-bar line when a result card opens (a polite live region, read after the stamp)
  function announce(tx) {
    let r = $("sr-live"); if (!r) { r = document.createElement("div"); r.id = "sr-live"; r.className = "sr-only"; r.setAttribute("role", "status"); r.setAttribute("aria-live", "polite"); document.body.appendChild(r); }
    r.textContent = ""; setTimeout(function () { r.textContent = tx; }, 250);
  }
  function barMark(vw) {
    const oc = vw.querySelector('.card.outcome:not([data-screen="no10warn"])'); if (!oc || oc.querySelector(".barline")) return;
    const tx = barText(); if (!tx) return;
    // panel 6 v14: a live-op result card already says the top-bar totals once (.oresult); no second box
    const own = oc.querySelector(".oresult");
    const pEl = own || document.createElement("p"); if (!own) { pEl.className = "barline"; pEl.textContent = tx; }
    // Batch P: the Service note links to the Help entry that explains it
    if (!own && tx.indexOf(SVC_NOTE.trim()) >= 0) { const hb = document.createElement("button"); hb.type = "button"; hb.className = "linkbtn svchelp"; hb.textContent = "How Service works"; hb.onclick = function (e) { e.stopPropagation(); MENU.help(null, "service"); }; pEl.appendChild(document.createTextNode(" ")); pEl.appendChild(hb); }
    const after = oc.querySelector(".no10back") || oc.querySelector(".sums") || oc.querySelector(".deltas:not(.officer)") || oc.querySelector(".opcall");
    if (own) { /* already in place */ } else if (after) after.insertAdjacentElement("afterend", pEl); else { const hd = oc.querySelector(".headline"); if (hd) oc.insertBefore(pEl, hd); else oc.appendChild(pEl); }
    // Batch P: the moment No.10 trust drops under 20 in Act 2, the result card says so (once a day), as an alert
    let alertTx = ""; const t1 = score(S.meters.capital);
    const sackX = S.day <= 5 && S.bar0 && S.bar0.t >= SACK_LOW && t1 < SACK_LOW && S.sackAlerted !== S.day;
    if (sackX || (S.day >= 4 && S.bar0 && S.bar0.t >= NO10_LOW && t1 < NO10_LOW && S.lowAlerted !== S.day)) { if (sackX) S.sackAlerted = S.day; S.lowAlerted = S.day; alertTx = sackX ? SACK_ALERT(t1) : LOW_ALERT(t1); const al = document.createElement("p"); al.className = "lowalert"; al.setAttribute("role", "alert"); al.textContent = alertTx; pEl.insertAdjacentElement("beforebegin", al); }
    // round 5 (Wayne: "Service dropped to 0 and I didn't get any warnings"): the moment the top-bar Service drops under 30, and
    // again under 10, the result card says plainly what that means (once a day for each)
    const v1 = svc(), svX = S.bar0 ? SVC_WARN.filter(function (x) { return S.bar0.v >= x && v1 < x && !((S.svcAlerted || {})[x] === S.day); }).pop() : null;
    if (svX) { S.svcAlerted = S.svcAlerted || {}; SVC_WARN.forEach(function (x) { if (S.bar0.v >= x && v1 < x) S.svcAlerted[x] = S.day; }); const sx = SVC_ALERT(svX, v1), al = document.createElement("p"); al.className = "lowalert svcalert"; al.setAttribute("role", "alert"); al.textContent = sx; pEl.insertAdjacentElement("beforebegin", al); alertTx = (alertTx ? alertTx + " " : "") + sx; }
    // Batch P: screen readers hear the stamp first (CLOSED, PARTIAL, FAILED...), then the top bar
    const st = oc.querySelector(".stamp"), stTx = st ? st.textContent.trim() : "";
    announce((stTx ? stTx.charAt(0) + stTx.slice(1).toLowerCase() + ". " : "") + (own ? own.getAttribute("aria-label") + "." : tx) + (alertTx ? " " + alertTx : ""));
  }
  // the top-bar clock always shows the game's real hour on every screen, so a call card or live op stamped 14:00
  // never sits under a stale 08:00 (the clock used to change only when the meters were redrawn)
  function syncClock() { const c = $("clock"); if (c && S && S.hour != null) { const t = hh(S.hour); if (c.textContent !== t) c.textContent = t; } }
  function render(html, h, keep) {
    LOOK.rain(false); if (!keep) LOOK.fade();
    const vw = $("view"), y = vw.scrollTop;
    vw.innerHTML = relabel(html);
    syncClock();
    barMark(vw);
    if (!keep && !FEEL.reduce) { vw.classList.remove("xf"); void vw.offsetWidth; vw.classList.add("xf"); }
    const mm = /data-music="(\w+)"/.exec(html);
    if (window.SFX && SFX.day) SFX.day(S && S.day ? S.day : 1);
    LOOK.day(S && S.day ? S.day : 1);
    if (window.SFX) SFX.music(mm ? mm[1] : /data-screen="(officer-pick|approach)"|tailgame|class="card report|data-car=|data-pod|data-m=/.test(html) ? "tense" : "jazz");
    vw.scrollTop = keep ? y : 0; window.scrollTo(0, 0); $("hint").textContent = h || ""; // a new screen no longer cuts off whoever is speaking; the line finishes
    typeAll(); reveal(); LOOK.seals($("view"));
    document.querySelectorAll("[data-file]").forEach(function (b) { b.onclick = function (e) { e.stopPropagation(); officerFile(b.getAttribute("data-file")); }; });
    document.querySelectorAll("[data-case-file]").forEach(function (b) { b.onclick = function () { caseFile(b.getAttribute("data-case-file")); }; });
    const od = $("dossier"); if (od) od.remove();
    if ($("replay-ok")) $("replay-ok").onclick = function (e) { e.stopPropagation(); S.replayOf = null; const c = this.closest(".replaynote"); if (c) c.remove(); save(S.screen); };
    document.querySelectorAll("[data-tipx]").forEach(function (b) { b.onclick = function (e) { e.stopPropagation(); S.tipSeen[b.getAttribute("data-tipx")] = true; b.parentNode.remove(); save(S.screen); }; });
  }
  // the stamp reveal: half a second of silence, then the stamp lands with a thud and a heavy buzz
  function reveal() {
    const v = $("view"), st = v.querySelector(".stamp.thud"), card = v.querySelector(".card.outcome");
    if (!st) return;
    if (!card || FAST || window.__SPY_FAST__) { FEEL.thud(v); if (window.SFX && SFX.stamp) SFX.stamp(); return; }
    card.classList.add("hold"); if (window.SFX && SFX.duck) SFX.duck(0.9);
    // half a beat of silence, then the big stamp slams down over the screen; the card's own stamp is there when it lifts
    setTimeout(function () { FEEL.slam(st.textContent, function () { card.classList.remove("hold"); card.classList.add("landing"); FEEL.thud(v); }); }, 400);
    // the star prompt now waits for the end of Act 1 (fun.js askReview)
  }
  // chips written in the old four-gauge words read as the two meters
  function svcShown(v) { let d = Math.round(v); if (d < 0) { d = Math.round(d * 0.65); const lx = diff().lossX == null ? 1 : diff().lossX; if (lx !== 1) d = Math.round(d * lx); } return d || (v > 0 ? 1 : -1); } // the same two steps as shape()
  function relabel(h) {
    // Batch N: old Secrecy/Officer safety numbers are shown as the Service change apply() really makes (x0.7, and setbacks x0.65)
    return String(h).replace(/([+\u2212-])(\d+) (Officer safety|Secrecy)/g, function (m, sg, n) { return sg + Math.abs(svcShown((sg === "+" ? 1 : -1) * n * 0.7)) + " Service"; })
      .replace(/([+\u2212-])\d+ Public trust/g, function (m, sg) { return sg === "+" ? "Public mood up" : "Public mood down"; });
  }
  function ash(text, worried) {
    return '<div class="ash-note card"><img class="portrait" src="' + pic(worried ? "ash-worried" : "ash") + '" alt="Margaret Ashby, Chief of Staff"><div class="note"><div class="who">Ash \u00b7 Chief of Staff</div><span class="tx">' + text + "</span></div></div>";
  }
  // a first-run tip card; gone once dismissed, and switched off after Day 1
  // Batch L: a tip card shows once per game. It stays while you are on the screen where it first appeared
  // (same day and hour), then never again in this game, whether or not you pressed Got it.
  function tipFresh(key) { const at = S.day + ":" + S.hour; S.tipSeen = S.tipSeen || {}; if (S.tipSeen[key] === true) return false; if (!S.tipSeen[key]) S.tipSeen[key] = at; return S.tipSeen[key] === at; }
  function tip(key) { return S.day > 1 && S.tips && PREFS.get("tips") && !S.replayFirst && tipFresh(key) ? '<div class="tip" data-tip="' + key + '"><b>Tip</b><span>' + D.TIPS[key] + '</span><button class="tipx" data-tipx="' + key + '">Got it</button></div>' : ""; }
  function pips(n, cls, label) { let s = ""; for (let i = 1; i <= 5; i++) s += '<i class="' + (i <= n ? "on" : "") + '"></i>'; return '<div class="tr ' + cls + '">' + label + '<div class="pips">' + s + "</div></div>"; }
  const mname = function (m) { return D.METERS.filter(function (x) { return x.id === m; })[0].name; };
  // QA round 4: a meter that ended where it started is not listed (no "+0"), and losses use a real minus sign like the rest of the card
  function deltas(ch) { return '<div class="deltas">' + Object.keys(ch).filter(function (m) { return ch[m]; }).map(function (m) { return '<span class="' + (ch[m] > 0 ? "up" : "down") + '">' + sgn(ch[m]) + " " + mname(m) + "</span>"; }).join("") + "</div>"; }
  function headline(h) { return '<div class="headline"><small>The London Evening Bugle \u00b7 late edition</small><div>' + esc(h) + "</div></div>"; }
  // portrait follows the officer's state: strained when stress is high
  // how an officer looks today: fresh, tired, injured, or proud after a win. The painted face follows it.
  const CONDW = { fresh: "Fresh", tired: "Tired", injured: "Injured", proud: "Proud" };
  function condOf(k) {
    const st = (S.status || {})[k];
    if (st === "wounded" || st === "burned") return "injured";
    if (st === "tired" || S.stress[k] >= 4) return "tired";
    const mine = (S.log || []).filter(function (l) { return l.k === k; }), last = mine[mine.length - 1];
    return last && last.res === "win" ? "proud" : "fresh";
  }
  // GT-B006: one test for "tired", used by the face, the chip and the Push warning: Tired status, or stress 4 and up
  function isTired(k) { const st = (S.status || {})[k]; return st === "tired" || st === "wounded" || st === "burned" || S.stress[k] >= 4; }
  function faceSrc(k, c) { const a = AG(k), f = a.faces || {}; return pic(f[c] || ((c === "tired" || c === "injured") && a.tense) || (c === "proud" && a.happy) || a.img); }
  // GT-B038: Ada, Hollis and Sam have no tired or injured portraits, so a hurt or tired recruit gets a stronger tint and a badge
  // (a plaster cross for wounded, Zz for tired) on the picture itself, plus words in the alt text. Officers with art are unchanged.
  const HURTW = { injured: "wounded", tired: "tired" };
  function hurtNoArt(k, c) { const a = AG(k); return (c === "injured" || c === "tired") && !(a.faces && a.faces[c]) && !a.tense; }
  function badged(k, c, img) {
    return '<span class="pbw c-' + c + '" data-badge="' + (c === "injured" ? "\u271a" : "Zz") + '" role="img" aria-label="' + esc(first(k)) + " is " + HURTW[c] + '">' + img + "</span>";
  }
  function face(k, mood) {
    const a = AG(k), c = condOf(k);
    if (mood === "happy" && c !== "injured" && c !== "tired") return '<img class="portrait c-proud" src="' + faceSrc(k, "proud") + '" alt="">';
    if (hurtNoArt(k, c)) return badged(k, c, '<img class="portrait strained tint hurt-' + c + '" src="' + pic(a.img) + '" alt="">');
    if (mood === "tense") return a.tense ? '<img class="portrait strained" src="' + pic(a.tense) + '" alt="">' : '<img class="portrait strained tint" src="' + pic(a.img) + '" alt="">';
    return '<img class="portrait c-' + c + (c !== "fresh" && c !== "proud" && !(a.faces && a.faces[c]) && !a.tense ? " strained tint" : "") + '" src="' + faceSrc(k, c) + '" alt="">';
  }
  function condChip(k, cls) { const c = condOf(k); return '<span class="ocond c-' + c + (cls ? " " + cls : "") + '">' + CONDW[c] + "</span>"; }


  // typewriter effect for Ash's notes and telegrams; tap to finish. Off with reduced motion.
  let typing = [];
  function typeAll() {
    typing.forEach(clearInterval); typing = [];
    if (FAST || window.__SPY_FAST__ || FEEL.reduce) return;
    document.querySelectorAll("#view .tx, #view .tele").forEach(function (el) {
      if (el.closest(".eodlast")) return; // batch 2: the report's FLASH is the written record; it lands whole, with the teleprinter sound
      const nodes = [], w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      while (w.nextNode()) nodes.push({ n: w.currentNode, t: w.currentNode.nodeValue });
      nodes.forEach(function (o) { o.n.nodeValue = ""; });
      let i = 0, j = 0, c = 0;
      const done = function () { nodes.forEach(function (o) { o.n.nodeValue = o.t; }); clearInterval(id); };
      const id = setInterval(function () {
        for (let s = 0; s < 2; s++) {
          if (i >= nodes.length) return done();
          const o = nodes[i]; j++; o.n.nodeValue = o.t.slice(0, j); if (j >= o.t.length) { i++; j = 0; }
        }
        if (++c % 2 === 0 && window.SFX) SFX.type();
      }, 22);
      typing.push(id);
      el.addEventListener("click", done, { once: true });
    });
  }

  // ---------- title, day select, difficulty, intro ----------
  function title() {
    if (window.VOICE && VOICE.hush) VOICE.hush(); // a line from the game doesn't carry on over the title screen
    chrome(false);
    const saved = loadJSON(SAVE), day2 = loadJSON(DAY2);
    render(LOOK.living() + '<div class="title"><div>' + D.EMBLEM + '<h1>Albion House</h1><div class="sub">Spymaster \u00b7 London</div><div class="flagband" aria-hidden="true"></div></div>' +
      '<div><p class="tag">London. Rain on the river, the office clock striking eight. Six days, one spymaster, and a lot of problems before midnight.</p>' +
      (saved ? '<button class="btn primary" id="continue">Continue \u00b7 Day ' + (saved.S.day || 1) + " \u00b7 " + hh(saved.S.hour) + (saved.S.ended ? " \u00b7 day over" : "") + "</button>" : "") +
      '<button class="btn ' + (saved ? "ghost" : "primary") + '" id="go">' + (saved ? "New game" : "Take the chair") + "</button>" +
      (window.FUN ? '<button class="btn primary" id="tach">\u2605 Achievements' + (FUN.count ? " \u00b7 " + FUN.count() + " of " + FUN.total : "") + "</button>" : "") +
      (window.REVIEW && REVIEW.played() && REVIEW.canRate() ? '<button type="button" class="btn primary" id="trate">\u2b50 Rate this game</button>' : "") +
      '<div class="cinerow"><button class="btn ghost" id="opening">\u25b6 Watch the opening</button><button class="btn ghost" id="cinema">Settings</button></div>' + (window.REPLAY ? REPLAY.titleHTML() : "") + '<button class="linkbtn" id="helpbtn">Help &amp; FAQ</button>' +
      '<div class="fine">A work of fiction. Albion House and every state, firm and person in it are invented.</div></div></div>');
    LOOK.place(); LOOK.rain(true); LOOK.night(8); if (window.REPLAY) REPLAY.bindTitle();
    $("go").onclick = saved ? function () { MENU.confirm("Start a new game?", "Your saved game (Day " + (saved.S.day || 1) + ") will be replaced.", "Start again", newGame); } : newGame;
    $("helpbtn").onclick = function () { MENU.help(); };
    if (saved) $("continue").onclick = function () { restore(saved); resume(); };
    $("opening").onclick = function () { CINE.play("open", title); };
    $("cinema").onclick = function () { MENU.settings(); };
    // sound lives in Settings (sliders); Replay a day lives there too
    if ($("tach")) $("tach").onclick = function () { FUN.open(); };
    if (window.REVIEW && REVIEW.bindRate) REVIEW.bindRate("trate");
  }
  // Restart day: back to 08:00 of the day you are on, from the snapshot taken when it began
  function restartDay() {
    const d = S.day, snap = loadJSON(DAYK[d] || DAY1);
    if (!snap) { fresh(S.diff); } else restore(snap);
    S.seenIntro = true; save("briefing"); chrome(true); meters(); ticker(); briefing();
  }
  function resume() { $("view").innerHTML = ""; chrome(true); // S1: the title (and its Continue) is gone before any cutscene starts
    meters(); ticker(); S.screen === "sacked" ? sacked() : S.screen === "summary" ? summary() : briefing(); }
  // Batch M: after Replay a day, one card says what stands from the days before and what starts again, read from the
  // restored state itself (so it is always true). It stays until the first case of the replayed day is closed, or Got it.
  function markReplay() { S.replayOf = S.day; S.replayFirst = true; staleAfter(S.day); }
  function replayShowing() { return !!(S.replayOf && S.replayOf === S.day && !Object.keys(S.done || {}).length); }
  // Batch N: after replaying Day d, the saved starts of later days still hold the old run's choices. They are marked
  // old (still playable, labelled), until the replay reaches them and writes a fresh start.
  function staleAfter(d) { for (let n = d + 1; n <= 6; n++) { const k = DAYK[n], snap = loadJSON(k); if (snap && !snap.stale) { snap.stale = d; store.set(k, JSON.stringify(snap)); } } }
  const DAYWORDS = {
    1: function (r) { return r.caught ? "the mole caught" : "the mole still free"; },
    2: function (r) { return { win: "the Bath team stopped at Harwich", mixed: "the Bath team only partly stopped", loss: "the Bath team got away" }[r.exit] || ""; },
    3: function (r) { return { win: "the woman in green home safe", mixed: "the woman in green expelled, alive", loss: "the woman in green on state TV", traded: "the woman in green traded" }[r.end] || ""; },
    4: function (r) { return r.leak === "win" ? "the leak found and closed" : "the leak still open"; },
    5: function (r) { return { win: "the bridge swap done", mixed: "an untidy swap on the bridge", loss: "the bridge swap lost" }[r.swap] || ""; }
  };
  function replayFacts() {
    const st = [], days = S.days || {};
    for (let n = 1; n < S.day; n++) { const r = days[n]; if (!r) continue; const w = DAYWORDS[n] ? DAYWORDS[n](r) : ""; st.push("Day " + n + (r.grade ? " (grade " + r.grade + ")" : "") + (w ? ": " + w : "")); }
    const lost = Object.keys(S.lost || {}).map(function (k) { return first(k) + " is gone (" + S.lost[k] + ")"; });
    const hurt = S.roster.filter(function (k) { return S.status && (S.status[k] === "wounded" || S.status[k] === "burned"); }).map(function (k) { return first(k) + " is " + statusName(k).toLowerCase(); });
    return { stands: st, people: lost.concat(hurt), trust: score(S.meters.capital), service: svc(), cases: S.order.length, next: S.day < 6 ? S.day + 1 : 0 };
  }
  function replayCard() {
    if (!S.replayOf || S.replayOf !== S.day || Object.keys(S.done || {}).length) return "";
    const f = replayFacts();
    return '<div class="card replaynote" data-screen-note="replay"><div class="kicker">Replaying Day ' + S.day + '</div>' +
      "<p><b>What stands:</b> " + (f.stands.length ? "your earlier days count as you played them. " + esc(f.stands.join("; ")) + "." : "nothing before today.") +
      (f.people.length ? " " + esc(f.people.join("; ")) + "." : "") + " You start on No.10 trust " + f.trust + " and Service " + f.service + ", as you did first time.</p>" +
      "<p><b>What starts again:</b> today\u2019s " + f.cases + " cases, from 08:00, with a fresh kit." + (f.next ? " When you finish, Day " + f.next + " picks up from the new result." : "") + "</p>" +
      '<button class="btn ghost" id="replay-ok">Got it</button></div>';
  }
  function daySelect() {
    const day2 = loadJSON(DAY2), day3 = loadJSON(DAY3);
    // Replay a day (Settings, from the title): only the days you have unlocked
    const tile = function (d, t, sub, tag) { const sn = d > 1 ? loadJSON(DAYK[d]) : null, old = sn && sn.stale; return '<button class="card dossier sit' + (old ? " stale" : "") + '" id="d' + d + '"><span class="num">' + d + '</span><span><div class="t">' + t + '</div><div class="s">' + sub + (old ? '<br><b class="oldnote">Saved before you replayed Day ' + old + ": it still has your earlier choices.</b>" : "") + '</div></span><span class="dl">' + (old ? "OLD" : tag) + "</span></button>"; };
    render('<div class="card dossier" data-screen="replayday">' + LH + '<div class="kicker" style="margin-top:8px">Case files</div><h2>Replay a day</h2>' +
      tile(1, "The Long Day", "A defector, a mole, a leak, a cable. Ends in Bath. Starts a new game: your saved days are cleared.", "NEW") +
      (day2 ? tile(2, "Pale Hour", "Hunt the Bath team before they leave Britain.", "OPEN") : "") +
      (day3 ? tile(3, "The Green Coat", "Bring the woman in green home before midnight.", "OPEN") : "") +
      [4, 5, 6].map(function (d) { return loadJSON(DAYK[d]) ? tile(d, window.AH4.NAMEOF[d], { 4: "Act 2. Kesk writes to Albion House itself.", 5: "One of ours is held. A bridge at dawn.", 6: "Kesk in London. Everyone, everywhere." }[d], "OPEN") : ""; }).join("") +
      (function () { const old = [4, 5, 6].filter(function (d) { const sn = loadJSON(DAYK[d]); return sn && sn.stale; }); return old.length ? '<button class="btn ghost" id="clearold">Clear old saves (Day' + (old.length > 1 ? "s " : " ") + old.join(", ") + ")</button>" : ""; })() +
      backups().map(function (bk, i) { return '<button class="btn ghost restorebk" id="restorebk' + i + '" data-bk="' + i + '" aria-label="Bring back your backup from Day ' + bk.day + ", saved " + esc(bk.when) + '">Restore Day ' + bk.day + " \u00b7 " + esc(bk.when) + "</button>"; }).join("") +
      '<button class="btn ghost" id="back">Back</button></div>');
    [4, 5, 6].forEach(function (d) { if (loadJSON(DAYK[d])) $("d" + d).onclick = function () { playDay(d); }; });
    // Batch N: Day 1 starts a new game, so ask first when there are saved days to lose
    $("d1").onclick = function () { const have = [2, 3, 4, 5, 6].filter(function (d) { return loadJSON(DAYK[d]); }); if (!have.length && !loadJSON(SAVE)) return coldOpen();
      // Batch O: offer to keep a copy first; one backup slot, restored from this screen
      MENU.confirm("Start a new game from Day 1?", (have.length ? "Your saved game and the saved starts of Day" + (have.length > 1 ? "s " : " ") + have.join(", ") + " will be cleared." : "Your saved game will be cleared.") + " Back it up first and you can bring it back from Replay a day.", "Start again", coldOpen, null, { t: "Back up, then start again", go: function () { backup(); coldOpen(); } }); };
    if ($("clearold")) $("clearold").onclick = function () { [4, 5, 6].forEach(function (d) { const sn = loadJSON(DAYK[d]); if (sn && sn.stale) store.del(DAYK[d]); }); daySelect(); };
    document.querySelectorAll("[data-bk]").forEach(function (b) { b.onclick = function () { const i = +b.getAttribute("data-bk"), bk = backups()[i]; if (!bk) return; MENU.confirm("Bring back your backup?", "Day " + bk.day + ", backed up " + bk.when + ". It replaces the game you have now, and you carry on where it was saved.", "Bring it back", function () { restoreBackup(i); }, daySelect); }; });
    if (day3) $("d3").onclick = function () { playDay(3); };
    if (day2) $("d2").onclick = function () { playDay(2); };
    $("back").onclick = title;
  }
  // Batch P: replay one day straight from its saved start (Replay a day, and the achievements screen). Day 1 is a new
  // game, so it goes through Replay a day and its confirm.
  function playDay(d) {
    if (d === 1) { daySelect(); const b = $("d1"); if (b) b.click(); return; }
    const snap = loadJSON(DAYK[d]); if (!snap) return daySelect();
    restore(snap); markReplay(); save("briefing"); chrome(true); meters(); ticker();
    (d === 2 ? window.AH2 : d === 3 ? window.AH3 : window.AH4).briefingIntro();
  }
  // Batch O: one backup slot: the saved game and every saved day start, kept when you restart from Day 1
  const BACKUP = "albion-backup-v1";
  function backup() {
    const sv = loadJSON(SAVE), keys = {}; [DAY1, DAY2, DAY3, DAYK[4], DAYK[5], DAYK[6], SAVE].forEach(function (k) { if (k && store.get(k)) keys[k] = store.get(k); });
    const d = new Date(), when = d.getDate() + " " + ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][d.getMonth()] + ", " + String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0");
    // Batch P: two slots, newest first
    store.set(BACKUP, JSON.stringify([{ day: sv && sv.S ? sv.S.day || 1 : 1, when: when, keys: keys }].concat(backups()).slice(0, 2)));
  }
  function backups() { const b = readJ(BACKUP); return Array.isArray(b) ? b : b && b.keys ? [b] : []; }
  // Batch P: bringing a backup back drops you straight into that game where it was saved (no extra Continue)
  function restoreBackup(i) {
    const list = backups(), bk = list[i]; if (!bk) return;
    [SAVE, DAY2, DAY3, DAYK[4], DAYK[5], DAYK[6]].forEach(function (k) { store.del(k); }); Object.keys(bk.keys).forEach(function (k) { store.set(k, bk.keys[k]); });
    list.splice(i, 1); if (list.length) store.set(BACKUP, JSON.stringify(list)); else store.del(BACKUP);
    const sv = loadJSON(SAVE); if (sv) { restore(sv); resume(); } else daySelect();
  }
  // ---------- the cold open: Standard, straight in; the Prime Minister rings within the minute ----------
  // panel 6 item 19: a first game goes straight in on Standard; a returning player (Day 1 finished before, or any ending
  // found) picks the difficulty first, Hard included once it is unlocked, then gets the same opening as everyone
  function returning() { return !!store.get(TIPS_DONE) || pastGames().length > 0 || (window.REPLAY && REPLAY.unlocked()); } // a sacked week counts (recordEnding)
  function newGame() { if (returning()) difficulty(); else coldOpen(); }
  function coldOpen(diff, tips) {
    store.del(SAVE); [2, 3, 4, 5, 6].forEach(function (d) { store.del(DAYK[d]); });
    // QA round 3: a new game started without the picker (Replay a day > Day 1) keeps the last difficulty and Tips choice
    const remDiff = PREFS.get("diff"), useDiff = diff || (D.DIFFICULTY[remDiff] && !(remDiff === "hard" && window.REPLAY && !REPLAY.hardUnlocked()) ? remDiff : "standard");
    // GT-B037: a remembered Hard that is still locked says so, instead of quietly starting Standard
    if (!diff && remDiff === "hard" && window.REPLAY && !REPLAY.hardUnlocked()) { PREFS.set("diff", "standard"); if (window.FUN && FUN.toast) FUN.toast("Hard is locked. Reach the end of Day 3 on Standard to unlock it. This week starts on Standard."); }
    tips = tips == null ? PREFS.get("tips") !== false : tips !== false; PREFS.set("tips", tips); if (diff) PREFS.set("diff", diff); fresh(useDiff, tips); if (diff) S.diffAsked = true; store.set(DAY1, JSON.stringify({ v: 1, seed: seed, S: S }));
    // the opening film first (if cutscenes are on), then the How it works cards once, then Downing Street and the phone
    const day1 = function () { if (!CINE.maybe("day1", pm0)) pm0(); };
    const howto = function () { if (window.HOWTO && HOWTO.due()) HOWTO.show(day1, true); else day1(); };
    if (CINE.auto()) CINE.play("open", howto); else howto();
  }
  function pm0() {
    chrome(true); meters(); ticker();
    const done = function () { save("briefing"); intro(); };
    const settle = function (k) {
      S.pm0 = k; const ch = apply(k === "yes" ? { capital: 4 } : { capital: -3 });
      if (window.VOICE) VOICE.play("react_pm0_" + k);
      window.DESK.after(k === "yes" ? "PROMISED" : "FREE HAND", k === "yes" ? "win" : "mixed", "The No.10 line",
        k === "yes" ? "\u201cGood. Don\u2019t make me ring twice.\u201d She has hung up before you put the receiver down. The leak is now a promise." : "\u201cYou\u2019ll have it. Until lunch.\u201d No.10 is cooler for it, but your people have room to work the leak.", ch, null, null);
      $("go").textContent = "Open your file"; $("go").onclick = done;
    };
    window.DESK.call({ id: "pm0", voice: "call_pm0", line: "NO.10 \u00b7 SECURE LINE", img: "pm-calm", ring: "The Prime Minister, C. Your first morning.", who: "Eleanor Hale \u00b7 Prime Minister", say: "Tell her",
      text: "C, it\u2019s Eleanor Hale. Welcome to the chair. <b>We have a leak.</b> One of your secret reports has reached the Morning Courier. It goes to print at three in the morning. I will not read it over breakfast.",
      opts: [{ k: "yes", t: "\u201cI\u2019ll stop the leak before it prints, Prime Minister.\u201d", chips: '<span class="chip risk-low">+4 No.10 trust</span><span class="chip">She will hold you to it</span>' },
        { k: "free", t: "\u201cI\u2019ll deal with the leak, but my way. I need a free hand.\u201d", chips: '<span class="chip risk-high">\u22123 No.10 trust</span><span class="chip risk-low">Better odds on the leak</span>' }],
      def: "yes", answer: function (k) { settle(k); },
      miss: function () { S.pm0 = "missed"; const ch = apply({ capital: -5 }); window.DESK.after("MISSED", "loss", "The No.10 line", "Your first call as C, and nobody answered. Hale\u2019s private secretary rings Ash instead. It will be remembered.", ch, null, null); $("go").textContent = "Open your file"; $("go").onclick = done; } });
  }
  // after Day 1: settle how hard the rest of the week is (Standard unless you change it)
  function diffAfterDay1(next) {
    let pick = S.diff || "standard";
    const draw = function () {
      meters(); // QA round 3: the top bar shows the new morning (no "Late" chip, today's Service), not last night's
      render('<div class="card dossier" data-screen="diff1">' + LH + '<div class="kicker" style="margin-top:8px">Day 1 is done \u00b7 the rest of the week</div><h2>How hard from here?</h2><p>You played Day 1 on <b>' + esc(D.DIFFICULTY[S.diff || "standard"].name) + "</b>. Keep it, or change it for Days 2 to 6.</p>" +
        Object.keys(D.DIFFICULTY).map(function (k) { const d = D.DIFFICULTY[k], lock = k === "hard" && window.REPLAY && !REPLAY.hardUnlocked(); return '<button class="card appr' + (pick === k ? " sel" : "") + '" data-d="' + k + '"' + (lock ? " disabled" : "") + '><div class="t">' + d.name + (k === "standard" ? " \u00b7 recommended" : "") + (lock ? " \ud83d\udd12 reach the end of Day 3 on Standard to unlock" : "") + '</div><p style="margin:0">' + d.txt + "</p></button>"; }).join("") +
        '</div><div class="sticky-go"><button class="btn primary" id="go">Carry on \u00b7 ' + D.DIFFICULTY[pick].name + "</button></div>", "You can change it again from a new game.");
      document.querySelectorAll("[data-d]").forEach(function (b) { b.onclick = function () { pick = b.getAttribute("data-d"); draw(); }; });
      $("go").onclick = function () { S.diffAsked = true; PREFS.set("diff", pick); if (pick !== S.diff) { shiftStart(S.diff, pick); S.diff = pick; S.kit = Object.assign({}, D.DIFFICULTY[pick].kit); } save("briefing"); next(); };
    };
    draw();
  }
  // op-balance v4: each difficulty starts the week at its own meters (Easy 55/58, Standard 50/50, Hard 40/45). Changing it
  // after Day 1 moves both meters by the gap between the two starts, so the rest of the week plays as if begun there.
  function shiftStart(from, to) {
    const a = D.DIFFICULTY[from || "standard"].start, b = D.DIFFICULTY[to].start;
    S.meters.capital = score(S.meters.capital + b.capital - a.capital); S.meters.service = score(S.meters.service + b.service - a.service);
  }
  function difficulty() {
    // QA round 1 (N2): the picker starts on the last difficulty played (if it is still open) and the last Tips choice
    let pick = PREFS.get("diff") || "standard", tips = PREFS.get("tips") !== false;
    if (!D.DIFFICULTY[pick] || (pick === "hard" && window.REPLAY && !REPLAY.hardUnlocked())) pick = "standard";
    const draw = function () {
      render('<div class="card dossier" data-screen="diff0">' + LH + '<div class="kicker" style="margin-top:8px">Before Day 1 \u00b7 welcome back</div><h2>How hard a week?</h2><p>This sets all six days. You can still change it after Day 1.</p>' +
        Object.keys(D.DIFFICULTY).map(function (k) { const d = D.DIFFICULTY[k], lock = k === "hard" && window.REPLAY && !REPLAY.hardUnlocked(); return '<button class="card appr' + (pick === k ? " sel" : "") + '" data-d="' + k + '"' + (lock ? " disabled" : "") + '><div class="t">' + d.name + (k === "standard" ? " \u00b7 recommended" : "") + (lock ? " \ud83d\udd12 reach the end of Day 3 on Standard to unlock" : k === "hard" ? " \u00b7 unlocked" : "") + '</div><p style="margin:0">' + d.txt + "</p></button>"; }).join("") +
        '<label class="tipsopt"><input type="checkbox" id="tips"' + (tips ? " checked" : "") + "> Show tips (you can switch them off in Settings)</label>" + "</div>" +
        '<div class="sticky-go"><button class="btn primary" id="go">Begin \u00b7 ' + D.DIFFICULTY[pick].name + '</button></div><button class="btn ghost" id="back">Back</button>', "You can change this next time you start a new game.");
      document.querySelectorAll("[data-d]").forEach(function (b) { b.onclick = function () { pick = b.getAttribute("data-d"); draw(); }; });
      $("tips").onchange = function () { tips = $("tips").checked; };
      $("go").onclick = function () { coldOpen(pick, tips); };
      $("back").onclick = title;
    };
    draw();
  }
  function intro() {
    chrome(false);
    render('<figure class="no10" id="no10"><img src="' + pic("desk-hub") + '" alt="Your desk at Albion House: the green phone, a stack of files and a cup of tea"><figcaption>Albion House \u00b7 your desk. ' + (S.pm0 === "missed" ? "You missed her call, so No.10 sent this over by secure box." : "After her call, No.10 sent this over by secure box.") + '</figcaption></figure>' +
      '<div class="card dossier">' + LH + '<span class="stamp corner">SECRET</span><div class="kicker">Personal file \u00b7 For C only</div><h2 style="margin-top:10px">You are \u2018C\u2019.</h2>' +
      '<p>You run <strong>Albion House</strong>, Britain\u2019s foreign intelligence service. You answer to the Prime Minister, <strong>Eleanor Hale</strong>.</p>' +
      '<p>' + (S.pm0 === "missed" ? "Her note, left with the file:" : "") + ' \u201cKeep Britain safe, C. And keep it out of the papers.\u201d</p>' +
      '<p>Three officers. Cases until midnight. <strong>One of your officers is working for the other side.</strong></p>' +
      '<button class="linkbtn" id="more">Read the full file</button>' +
      '<button class="btn primary" id="go">Read the morning brief</button></div>');
    $("go").onclick = function () { chrome(true); meters(); ticker(); briefing(); };
    $("more").onclick = function () { dossier({ tab: "PERSONAL FILE", stamp: "SECRET", kicker: "For C only", title: "You are \u2018C\u2019", img: pic("desk-hub"), alt: "Your desk at Albion House", body: introFull() }); };
  }
  function introFull() { return INTRO_FULL.replace("{{CALL}}", S.pm0 === "missed" ? "You missed her call, so the morning file has come over from No.10 by secure box with her note: \u201cKeep Britain safe, C. And keep it out of the papers.\u201d" : "Her call has just ended, and the morning file has come over from No.10 by secure box. \u201cKeep Britain safe, C. And keep it out of the papers.\u201d"); }
  const INTRO_FULL = '<p>You are the Chief of <strong>Albion House</strong>, Britain\u2019s foreign intelligence service: the people who run Britain\u2019s spies abroad. Your office looks across the Thames at Westminster. You answer to the Prime Minister, <strong>Eleanor Hale</strong>, at Number 10, and to nobody else.</p>' +      '<p>{{CALL}}</p>' +      '<p>Your Chief of Staff, <strong>Margaret \u201cAsh\u201d Ashby</strong>, runs the building. You have <strong>three officers</strong>, and <strong>one of them is working for the other side</strong>. Watch for small slips.</p>' +      '<p>The day runs from 08:00 to midnight. Slower plans are safer, quicker ones are riskier. Every case has a deadline, and it gets harder the longer you leave it. Watch two gauges: <b>No.10 trust</b>, which opens the riskiest plans, and <b>Service</b>, your officers\u2019 safety, loyalty and cover, which makes every plan likelier. The public\u2019s mood shows in the papers.</p>';

  // ---------- the brief: the hub of each day ----------
  function remaining() { return S.order.filter(function (id) { return !S.done[id]; }); }
  function freeAgents() { return S.roster.filter(function (k) { return !S.used[k]; }); }
  const needsOfficer = function (id) { return CASES()[id].kind === "officer" || CASES()[id].kind === "judge"; };

  // cases left too long are lost
  function expire() {
    const gone = [];
    remaining().forEach(function (id) {
      if (late(id) >= EXPIRE) { S.done[id] = "loss"; applyMiss(id); S.heads.push(CASES()[id].head.loss); S.log.push({ id: id, k: null, res: "loss", appr: "Expired at " + hh(dueOf(id) + EXPIRE) }); gone.push(id); }
    });
    return gone;
  }
  // the day is over when nothing is left that you can still act on
  function stuck() { return remaining().every(function (id) { return needsOfficer(id) && !freeAgents().length; }); }

  function briefing() {
    if (S.opPending && window.OPS && OPS.settlePending && OPS.settlePending()) return; // N5: a call made before the app closed
    if (S.opLive && window.OPS && OPS.resumeLive && OPS.resumeLive()) return; // QA round 3: an op still on the radio starts again, unchanged
    if (window.MINI) MINI.inject(S);
    if (S.hour >= 24) return summary();
    markBar(); // Batch N: the top bar as you leave the desk; every result card measures from here
    no10Take();
    const gone = expire();
    if (!remaining().length) return summary();
    if (S.day === 1 && S.log.filter(function (l) { return l.k; }).length >= 2 && !S.call) return phone();
    if (S.pendingRecruit > 0) return recruit();
    if (window.DESK.interrupt()) return;
    if (window.CRUNCH && CRUNCH.interrupt()) return;
    if (S.day >= 2 && window.AH3.interrupt()) return;
    if (S.day >= 4 && window.AH4.interrupt()) return;
    if (stuck()) return summary();
    echoHeads(); meters(); ticker(); save("briefing");
    if (!S.chimed) { S.chimed = true; if (window.SFX) SFX.chime(S.hour); }
    const line = S.day >= 4 ? window.AH4.line(gone) : S.day === 3 ? window.AH3.line(gone) : S.day === 2 ? window.AH2.line(gone) : day1Line(gone);
    let warnTxt = "";
    const cards = S.order.map(function (id, i) {
      const s = CASES()[id], done = S.done[id], lt = late(id), due = dueOf(id), left = due - S.hour;
      if (!done && left >= 0 && left <= 2 && !warnTxt) warnTxt = s.title + " is due by " + hh(due) + ": " + left + " hour" + (left === 1 ? "" : "s") + " left.";
      if (!done && lt > 0 && !warnTxt) warnTxt = s.title + " is overdue. Odds are dropping; it\u2019s lost at " + hh(due + EXPIRE) + ".";
      const lockT = S.day === 1 && !done && S.order.slice(0, i).some(function (x) { return !S.done[x]; });
      const lock4 = S.day >= 4 && !done && window.AH4.locked(id);
      const noOff = !done && needsOfficer(id) && !freeAgents().length;
      const sub = s.kind === "mini" ? "Hands-on \u00b7 no officer" : s.kind === "accuse" || s.kind === "interro" || s.kind === "mole2" || s.kind === "tail" || s.kind === "cable" || s.kind === "leak" || s.kind === "swap" || s.kind === "showdown" ? "No officer needed" : s.kind === "exfil" ? "Needs a driver" : s.kind === "chase" ? "Everyone" : "";
      const why = lockT ? "After lesson " + i : lock4 ? window.AH4.lockWhy(id) : noOff ? "No officer free" : "";
      const ap = s.approaches || [], risk = ap.length ? Math.round(ap.reduce(function (m, a) { return m + (DESK_RANK[a.risk] || 0); }, 0) / ap.length) : 0; // typical risk across the plans
      return { id: id, s: s, i: i, done: done, title: S.day === 2 ? window.AH2.titleOf(id) : s.title, img: HEADS[id] ? "img/h-" + HEADS[id] + ".jpg" : "img/" + (s.art || "map") + ".jpg",
        risk: risk, late: lt > 0 && !done, soon: !done && lt <= 0 && left <= 2, due: due, left: left, lockT: lockT, lock4: lock4, off: !!(done || noOff || lockT || lock4), why: why, sub: sub };
    });
    FILES = {}; cards.forEach(function (c) { FILES[c.id] = c; });
    render('<div data-screen="brief"></div><div class="lh paper">HIS MAJESTY\u2019S GOVERNMENT \u00b7 TOP SECRET \u00b7 UK EYES ONLY</div><div class="kicker">' + (S.day >= 4 ? "Day " + S.day + " \u00b7 " + window.AH4.NAMEOF[S.day] : S.day === 3 ? "Day 3 \u00b7 The Green Coat" : S.day === 2 ? "Day 2 \u00b7 Pale Hour" : "Morning brief for C") + (S.day >= 4 && /Albion House/.test(window.AH4.NAMEOF[S.day]) ? "" : " \u00b7 Albion House") + "</div>" + storyLine() + overnight() + replayCard() + closedNote() + lowTrustCard() + tip("briefing") + (S.day === 3 ? window.AH3.followStrip() : S.day >= 4 ? window.AH4.followStrip() : "") + no10Note() + echoCard() + deskHtml(cards) +
      (S.day === 2 ? window.AH2.boardButton() : "") + '<button class="linkbtn" id="endday">Call it a day</button>', warnTxt || lowWarn() || "Tap a file to pick it up.");
    if (no10Took() && !S.no10.said && window.VOICE) { S.no10.said = true; save("briefing"); VOICE.play("ash_no10_took"); }
    briefVoice(line.text, line.worried);
    document.querySelectorAll("[data-sit]").forEach(function (b) { b.onclick = function () { deskFile(b.getAttribute("data-sit"), b); }; });
    const dk = document.querySelector(".desk-b"); if (dk) { if (window.FEEL && FEEL.reduce) dk.classList.add("go", "still"); else requestAnimationFrame(function () { dk.classList.add("go"); }); }
    if (S.day === 2) window.AH2.bindBoardButton();
    LOOK.rain(S.day === 1); // rain on the window is Day 1's weather; the other days have their own light (LOOK.day)
    MENU.coach("desk", "Today\u2019s files are spread on your desk. Tap one to pick it up and read it, then <b>Start this case</b>. No.10 trust and the Service sit in the bar at the top.");
    if (window.FUN) FUN.promo();
    MENU.coach("menu", "Tap \u2630 any time to pause, change settings or return to the title. The game saves itself.");
    $("endday").onclick = confirmEndDay;
    if (S.replayFirst) { S.replayFirst = false; save("briefing"); } // Batch O: tips come back from the second screen of a replay
  }
  // op-balance v2: each radio call leaves a mark on the story. Yesterday's calls come back in today's brief (a file note)
  // and the ticker (a headline); every call is kept on the officer's file and in the epilogue. All print, nothing spoken.
  const CALLW = { push: "pushed", hold: "held", abort: "pulled out" };
  function placeOf(E) { const w = String(E.where || ""); return / or |\?/.test(w) ? "\u2018" + E.title + "\u2019" : w.split(",")[0]; }
  // QA round 3: an officer who is detained, burned, sent home or held in Kessgrad now can't be "in before eight this morning"
  function outNow(k) { return !!((S.lost || {})[k] || (S.held === k && (S.day === 5 || S.heldAway))); }
  // QA round 3: a plan or case title inside a sentence: only its first letter drops to lower case, and not for a name
  // ("Accuse Tom" -> "accuse Tom", "Have No.10 get ahead of it" -> "have No.10 get ahead of it", "Downing Street" stays)
  function lowerFirst(t) {
    t = String(t == null ? "" : t); const w = t.split(/[\s,]/)[0];
    if (!w || /^(Downing|Borough|Navy|Linden|LINDEN|Kesk|Ash|Hale|Albion|Whitehall|Westminster|London|York|Bath|Harwich|Manchester|Kessgrad|Varenia\w*|I|I\u2019\w+|No\.10|Day)$/.test(w) || /.[A-Z0-9]/.test(w)) return t;
    return t.charAt(0).toLowerCase() + t.slice(1);
  }
  // QA round 3: the folder tab shows a file number (day and place on the desk), not a cut-down internal case id
  function fileNo(id) { const i = (S.order || []).indexOf(id); return "FILE " + S.day + "/" + (i >= 0 ? ("0" + (i + 1)).slice(-2) : "00"); }
  function echoOf(E) {
    const n = AG(E.k) ? first(E.k) : "your officer", w = placeOf(E), d = "on Day " + E.day;
    if (E.c === "abort") return { k: E.k, note: E.gone || outNow(E.k) ? "" : n + " hasn\u2019t forgotten " + w + ", when you called the pull-out. Ash says " + n + " was in before eight this morning.", file: "Pulled out of " + w + " " + d + ". Came home safe.", fate: "Never forgot the night you pulled them out of " + w + "." };
    if (E.c === "push" && E.res === "win") return { k: E.k, note: "No.10 heard about " + w + ". Someone in Downing Street called it \u2018bold\u2019.", head: "Whitehall whispers of a daring night in " + w, file: "Pushed on in " + w + " " + d + ", and pulled it off.", fate: "Still dines out on " + w + "." };
    if (E.c === "push" && E.res === "loss") return { k: E.k, note: w + " still stings. The corridor knows " + n + " was pushed too hard" + (E.burned ? ", and paid for it with " + pro(E.k, 2) + " cover." : "."), head: "Questions over a botched night in " + w, file: "Pushed too hard in " + w + " " + d + (E.burned ? ". Cover blown." : "."), fate: "Doesn\u2019t talk about " + w + "." };
    if (E.c === "push") return { k: E.k, note: w + " got done, loudly. People are talking.", file: "Pushed on in " + w + " " + d + ". It half worked.", fate: "Still argues about " + w + "." };
    if (E.res !== "win") return { k: E.k, note: "The target who slipped away in " + w + " has surfaced again: a watcher thinks they were seen at a London terminus. Ash has opened a file note.", file: "Held in " + w + " " + d + ". The target slipped away.", fate: "Still wonders who got away in " + w + "." };
    return { k: E.k, note: "Patience paid in " + w + ". " + n + " is quietly pleased about it.", file: "Held in " + w + " " + d + ", and it worked.", fate: "Learned patience in " + w + "." };
  }
  function echoesOf(day) { return (S.echoes || []).filter(function (E) { return E.day === day; }).map(echoOf); }
  // panel 6 item 23: echoes are easier to see: each note says whose call it was and when, an older call comes back when
  // yesterday had fewer than two, and the officer's own card carries their latest one
  function echoCard() {
    const E = (S.echoes || []).filter(function (x) { return x.day < S.day && echoOf(x).note; });
    let L = E.filter(function (x) { return x.day === S.day - 1; }).slice(-2);
    if (L.length < 2) { const old = E.filter(function (x) { return x.day < S.day - 1; }).slice(-(2 - L.length)); L = old.concat(L); }
    if (!L.length) return "";
    return '<div class="card echo" role="note" data-screen-note="echo"><div class="kicker">\ud83d\udcfb Your radio calls, remembered</div>' + L.map(function (x) { return '<p><b class="echwho">Day ' + x.day + " \u00b7 " + esc(AG(x.k) ? first(x.k) : "your officer") + " \u00b7 you " + CALLW[x.c] + ":</b> " + esc(echoOf(x).note) + "</p>"; }).join("") + "</div>";
  }
  function echoChip(k) { const L = (S.echoes || []).filter(function (E) { return E.k === k && E.day < S.day; }); return L.length ? '<div class="ech">\ud83d\udcfb ' + esc(echoOf(L[L.length - 1]).file) + "</div>" : ""; }
  // panel 6 item 22: one line each morning, the story so far, from the days as played
  function storyLine() {
    if (S.day < 2 || (S.replayOf === S.day && !Object.keys(S.done || {}).length)) return "";
    const days = S.days || {}, bits = [];
    for (let n = 1; n < S.day; n++) { const r = days[n], w = r && DAYWORDS[n] ? DAYWORDS[n](r) : ""; if (w) bits.push(w); }
    if (!bits.length) return "";
    const t = bits.join(", then ");
    return '<p class="storyline" data-screen-note="story"><b>The story so far:</b> ' + esc(t.charAt(0).toUpperCase() + t.slice(1)) + ".</p>";
  }
  // Wayne (29 Nov): one small surprise each morning, text only. Fictional, harmless, no effect on the game, and its mood follows where you stand
  // (good: No.10 trust and Service both 50+). Which of the two lines shows is fixed for the run (the game's seed and the day), so it never changes on a reload.
  const OVERNIGHT = {
    1: { good: ["The porter has put the kettle on early and left a note: the lift is working.", "The morning post has come early. All of it is for someone else, and all of it has been redirected."], low: ["The porter says the lift is out. Ash has taken the stairs without complaint.", "The morning post is late. The postman blames the rain, and the rain is not available for comment."] },
    2: { good: ["A box of biscuits has appeared in the kitchen. Nobody will say who sent it, and nobody is asking.", "The window cleaner has finished the third floor. It is, for once, possible to see out."], low: ["The kitchen kettle has broken. The Treasury has been asked to send another, and has not replied.", "The window cleaner has not come. The third floor is still looking out at the same grey."] },
    3: { good: ["A pigeon is on the third-floor sill with a ring on its leg and a look of great importance. Ash has declined to read the ring.", "Ash has found a working pen in the stationery cupboard. It is being treated as a good sign."], low: ["A pigeon is on the third-floor sill. It has been there since six, and it is looking at the files.", "The stationery cupboard is empty again. Ash is writing the day\u2019s notes on the back of a menu."] },
    4: { good: ["The switchboard reports a wrong number from the Ministry of Fisheries. They wanted to say thank you for something. Nobody knows what.", "A cup of tea has been left on your desk and is still hot. Nobody saw who."], low: ["The switchboard reports three wrong numbers before eight. Ash suspects the same dialler, and has asked for a new line.", "A cup of tea has been left on your desk and has gone cold. Nobody saw who."] },
    5: { good: ["Someone has watered the plant on the stairs. It is the first time anybody can remember.", "A pigeon is on the sill again this morning, with a friend."], low: ["The plant on the stairs has finally given up. Ash has put it by the window, in case.", "A pigeon is on the sill again this morning, and has brought nothing."] },
    6: { good: ["The cleaner has left the building spotless and a note: \u201cGood luck today, C.\u201d", "Ash has put the kettle on and is humming. She will deny it."], low: ["The cleaner has left early, and a note: \u201cMind the stairs. Wet.\u201d", "Ash is on her third cup of tea and has not said a word about it."] }
  };
  function overnightText() {
    const E = OVERNIGHT[S.day]; if (!E) return "";
    // GT-B034: the mood is read once, when the morning first opens, and kept for the day (it used to flip as the meters moved)
    if (!S.overnightMood || S.overnightMood.day !== S.day) S.overnightMood = { day: S.day, mood: score(S.meters.capital) >= 50 && svc() >= 50 ? "good" : "low" };
    const mood = S.overnightMood.mood, list = E[mood];
    return list[(vkey() + S.day) % list.length];
  }
  function overnight() { const t = overnightText(); return t ? '<p class="overnight" data-screen-note="overnight"><b>This morning:</b> ' + esc(t) + "</p>" : ""; }
  function echoHeads() { if (S.echoHeadDay === S.day) return; S.echoHeadDay = S.day; echoesOf(S.day - 1).forEach(function (e) { if (e.head && S.heads.indexOf(e.head) < 0) S.heads.push(e.head); }); }
  function echoFiles(k) { return (S.echoes || []).filter(function (E) { return E.k === k; }).slice(-3).map(function (E) { return echoOf(E).file; }); }
  function echoFate(k) { const L = (S.echoes || []).filter(function (E) { return E.k === k; }); return L.length ? echoOf(L[L.length - 1]).fate : ""; }
  // panel 6 item 21: on Day 6, how the ending was decided (story points and No.10 trust against the rules) beside your calls
  const RESW = { win: "worked", mixed: "partly worked", loss: "failed" };
  function endWhyHTML() {
    if (!window.AH4 || !AH4.endingParts) return "";
    const P = AH4.endingParts(), E = S.echoes || [], sg = function (n) { return n > 0 ? "+" + n : n < 0 ? "\u2212" + -n : "\u00b10"; };
    return '<div class="endwhy" data-screen-note="endwhy"><div class="ewcol"><h3>How your ending was decided</h3><ul>' +
      P.rows.map(function (r) { return "<li><span>" + esc(r[0]) + "</span><b>" + r[1] + "</b></li>"; }).join("") + '<li class="ewtot"><span>Story points</span><b>' + P.p + "</b></li><li class=\"ewtot\"><span>No.10 trust tonight</span><b>" + P.t + "</b></li></ul><p>" + esc(P.rule) + "</p></div>" +
      '<div class="ewcol"><h3>Your calls</h3>' + (E.length ? "<ul>" + E.map(function (e) { return "<li><span>Day " + e.day + " \u00b7 " + esc(AG(e.k) ? first(e.k) : "officer") + " \u00b7 " + esc(placeOf(e)) + ": " + CALLW[e.c] + (e.c === "abort" ? "" : ", " + RESW[e.res]) + "</span>" + (e.dt == null ? "" : "<b>trust " + sg(e.dt) + "</b>") + "</li>"; }).join("") + "</ul>" : "<p>No radio calls this week.</p>") +
      "<p>Calls move No.10 trust; story points come from the big cases.</p></div></div>";
  }
  function callTally() { const t = { push: 0, hold: 0, abort: 0 }; (S.echoes || []).forEach(function (E) { t[E.c]++; }); return t; }
  // op-balance v2: early sacking. No.10 trust under 10 at the end of Days 1-5: the Prime Minister's final warning that night.
  // Still under 10 the next night: you're out (Easy: one more night's grace). Counted in summary(), before the next day's
  // start is saved, so the count carries into tomorrow.
  const SACK_LOW = 10, sackNights = function () { return S.diff === "easy" ? 3 : 2; };
  // window.__SPY_NOSACK__: test hook, so the random-tap playthrough can play all six days
  function sackCount() { if (S.day > 5 || window.__SPY_NOSACK__) return; S.under10 = score(S.meters.capital) < SACK_LOW ? (S.under10 || 0) + 1 : 0; }
  // round 8 (B9): Day 5 ends at the bridge at Thursday's first light, so its paper is Thursday's early edition, not Wednesday's late final
  function paperEd(d) { return d === 5 ? ["EARLY EDITION", "Thursday"] : ["LATE FINAL", DAYNAME(d)]; }
  // batch 2: one of a few wordings, fixed for the day and the game (a re-render never swaps it)
  // batch 2: a per-game number for wording variety, fixed when the game starts (the live seed moves with every roll and can go negative)
  function vkey() { return S && S.vseed >= 0 ? S.vseed : 0; }
  function vary(list) { return list[(vkey() % 7 + (S && S.day ? S.day : 1) * 3) % list.length]; }
  const DAYNAME = function (d) { return d >= 4 ? window.AH4.DAYWORD[d] : d === 3 ? "Friday" : d === 2 ? "Thursday" : "Wednesday"; };
  // panel 6 item 24: before the paper, a last call from Hale (her usual voice, gen6 clip pm_sacked_last), then the paper with its own picture
  function sacked() {
    S.sacked = S.day; S.ended = true; chrome(true); meters(); ticker();
    recordEnding("sacked"); if (window.REPLAY) REPLAY.found("sacked"); save("sacked");
    if (!S.sackCall) return sackCall();
    sackPaper();
  }
  function sackCall() {
    const L = window.VOICE ? VOICE.lines.pm_sacked_last : null, txt = L ? L.text : "C, it\u2019s Eleanor Hale. I warned you. I can\u2019t defend you any longer. I need your letter on my desk tonight.";
    render('<div data-screen="sackcall" data-music="tense"></div><div class="card dossier sackcall"><img class="vignette" src="' + pic("pm-worried") + '" alt="Eleanor Hale, the Prime Minister, on the phone"><div class="kicker">No.10 switchboard \u00b7 midnight</div><h2>The Prime Minister, one last time</h2>' +
      '<p class="quote"><b>Eleanor Hale:</b> \u201c' + esc(txt) + '\u201d</p></div><div class="sticky-go"><button class="btn primary" id="sackdown">Put the phone down</button></div>', "Hale wants your letter tonight.");
    setTimeout(function () { if (window.VOICE && $("sackdown")) VOICE.seq(["pm_sacked_last", "bulletin_sacked"]); }, (FAST || window.__SPY_FAST__) ? 0 : 500); // hotfix 1: the bulletin follows her line here, not over the sacked paper
    $("sackdown").onclick = function () { if (window.VOICE) VOICE.stop(); S.sackCall = true; save("sacked"); sackPaper(); };
  }
  function sackPaper() {
    render('<div data-screen="sacked" data-music="tense"></div><div class="frontpage fp2 sacked" id="paper"><div class="mast">The London Evening Bugle</div><div class="dateline"><span>' + paperEd(S.day)[0] + '</span><span>' + paperEd(S.day)[1] + "</span><span>2p</span></div>" +
      '<figure class="fpic"><img src="img/end-sacked.jpg" alt="C\u2019s desk at midnight: the phone off the hook, a letter half written, a box packed"></figure>' +
      '<h1 class="lead">SPY CHIEF OUT AFTER DAYS IN POST</h1><p class="subd">No.10 loses patience with the head of a \u2018little-known department\u2019 \u00b7 a replacement is named by morning</p>' +
      '<p class="second bad">' + esc(sackBanner()) + "</p>" +
      '<div class="also">' + alsoInside(["SPY CHIEF OUT AFTER DAYS IN POST"], [], S.day, 2).map(function (h) { return "<p>" + esc(h) + "</p>"; }).join("") + '</div><div class="poll">' + esc(moodHead()) + "</div></div>" +
      '<div class="sticky-go"><button class="btn primary" id="sackletter">Your letter to No.10 \u2192</button></div>',
      "The Prime Minister wanted your letter. You were sacked.");
    $("sackletter").onclick = sackLetter;
  }
  // batch 2 (N10): the banner in newspaper words; the numbers stay on the replay screen
  function sackBanner() { const n = S.under10 || 0; if (S.sackedD6) return "No.10 trust at zero: the Prime Minister has had enough"; return (n >= 3 ? "Third" : "Second") + " night of fury at No.10"; }
  // batch 2 (B7): on a sacked night the day's report is your letter of resignation: today's files and what they cost
  function sackLetter() {
    render('<div data-screen="sackletter" data-music="tense"></div><div class="card dossier eod letter">' + LH + '<div class="kicker">Day ' + S.day + " \u00b7 From C to the Prime Minister \u00b7 by hand, midnight</div>" +
      '<p class="lettertx">Prime Minister,</p><p class="lettertx">You asked for my letter. Here it is, with today\u2019s files, so whoever sits in this chair tomorrow knows where things stand.</p>' +
      '<h3 class="eodh">Today\u2019s files</h3>' + filesHTML() + '<h3 class="eodh">Where it leaves Albion House</h3>' + costHTML() +
      '<p class="lettertx sig">Yours,<br>C</p></div>' +
      '<div class="eodbtns"><button class="btn primary" id="sackepi">\u25b6 Epilogue \u00b7 ' + esc((window.REPLAY ? REPLAY.NAMES : {}).sacked || "Out after days") + "</button>" + (window.REPLAY ? REPLAY.endButtonHTML() : "") + '<button class="btn ghost" id="again">New game</button></div>',
      "Your letter goes to No.10 tonight.");
    $("sackepi").onclick = function () { if (window.VOICE) VOICE.stop(); if (window.ENDINGS) ENDINGS.play("sacked", true, function () { ENDINGS.pull("sacked", sackLetter); }); }; // round 5: then the replay screen
    if (window.REPLAY && REPLAY.bindEnd) REPLAY.bindEnd();
    $("again").onclick = function () { store.del(SAVE); difficulty(); }; // anyone at a day's end has played: the picker first
  }
  // Batch O: in Act 2, with No.10 trust under 20, a card on the desk says what it risks and how to win trust back
  function lowTrustCard() {
    // panel 6 item 11: from Day 1 now, not Day 4, so the first word about the sack isn't the final warning. Days 1-3 put it softer.
    const t = score(S.meters.capital); if (t >= NO10_LOW && !(S.day <= 5 && t < SACK_LOW)) return "";
    return '<div class="card lowtrust" role="note" data-screen-note="lowtrust"><div class="kicker">No.10 trust ' + t + "/100</div><p><b>" + (S.day <= 3 && t >= SACK_LOW ? "No.10 is getting nervous." : "The Prime Minister is losing patience.") + "</b> " +
      (S.day === 6 ? "If trust ends Day 6 under 15, you resign. Under 30, a lost Downing Street means resigning too, and the quiet exit needs 30." : "Under 15 at the end of Day 6 means resigning. Under 20 at midnight, No.10 takes a file off your desk. " + sackRule()) +
      (S.day >= 4 ? " Each case you close wins back +3 trust (+1 for a partial)." : "") + "</p></div>";
  }
  function sackRule() {
    if (S.day > 5) return "";
    return "Under " + SACK_LOW + " at midnight, the Prime Minister gives you a final warning" + (S.under10 ? " (you\u2019ve had " + (S.under10 === 1 ? "one" : S.under10 === 2 ? "two" : S.under10) + ")" : "") + ", and " + (S.diff === "easy" ? "a third night in a row under " + SACK_LOW + " (Easy)" : "a second night in a row under " + SACK_LOW) + " means you\u2019re sacked.";
  }
  // painted header for each case file
  const HEADS = { defector: "clerk", mole: "mole", leak: "fleet", sabotage: "rig", courier: "courier", safehouse: "flat", mole2: "mole", exit: "harwich", bath: "bath", york: "york", watch: "fleet", manchester: "manchester", leak: "letter", recon: "bridge", press: "fleet", swap: "bridge", find: "london", chase: "london", showdown: "fleet", tail: "fleet", cable: "cabletap", exfil: "signal", proof: "signal", faces: "fleet", lie: "york" };
  // ---------- the desk: case files spread out under the lamp ----------
  const DESK_RANK = { low: 1, med: 2, high: 3 }, RISKW = ["No fieldwork", "Slow plans", "Steady plans", "Quick plans"]; // panel 6 v10: the plans' usual style, not a risk (risk is the dots)
  let FILES = {}; // today's files by id, for the lifted view
  // round 5 (Wayne: "a case aborted before I picked anything"): a file that ran out of time says so, not "Failed", and an overdue
  // file says when it will close
  function expiredToday(id) { return (S.log || []).some(function (l) { return l.id === id && !l.k && /^Expired/.test(l.appr || ""); }); }
  function dueWords(c) { return c.done && c.id === no10Took() ? "No.10 is handling it" : c.done && expiredToday(c.id) ? "Ran out of time" : c.done ? { win: "Closed", mixed: "Partial", loss: "Failed" }[c.done] : c.late ? "Overdue \u00b7 closes " + hh(c.due + EXPIRE) : "Due " + hh(c.due) + (c.left <= 5 ? " \u00b7 " + c.left + "h left" : ""); }
  // round 5: the desk says which files closed without you today, and why (No.10 took one, or nobody went in time)
  function closedNote() {
    const gone = (S.log || []).filter(function (l) { return !l.k && /^Expired/.test(l.appr || ""); });
    if (!gone.length) return "";
    return '<div class="no10take closednote" role="note" data-screen-note="closed"><span class="stamp">RAN OUT OF TIME</span>' + gone.map(function (l) {
      const c = CASES()[l.id], t = S.day === 2 ? window.AH2.titleOf(l.id) : c.title;
      return "<p><b>" + esc(t) + "</b> was due at " + hh(dueOf(l.id)) + ". Nobody had started it by " + hh(dueOf(l.id) + EXPIRE) + ", so it closed and counts as a lost case.</p>";
    }).join("") + "</div>";
  }
  function deskHtml(cards) {
    return '<div class="desk-b"><div class="desk-spread">' + cards.map(function (c) {
      const rot = [-2.2, 1.6, 1.2, -1.8, -1.1, 2.0, 0.8][c.i % 7], pri = c.done ? "done" : c.left <= 2 ? "red" : c.left <= 5 ? "amber" : "green";
      return '<button class="desk-file pri-' + pri + (c.off ? " off" : "") + (c.lockT || c.lock4 ? " locked" : "") + (c.done ? " done" : "") + (c.s.flash && !c.done ? " flash" : "") + '" data-sit="' + c.id + '" data-rot="' + rot + '" style="--rot:' + rot + 'deg;--i:' + c.i + '" aria-label="' + esc(c.title) + ". " + dueWords(c) + '">' +
        '<span class="desk-photo"><img src="' + c.img + '" alt=""><span class="desk-clip" aria-hidden="true"></span></span>' +
        '<span class="desk-t">' + esc(c.title) + '</span><span class="desk-chips">' + (c.done ? "" : '<span class="dk-chip r' + c.risk + '">' + RISKW[c.risk] + "</span>") +
        '<span class="dk-chip' + (c.done ? " filed" : c.late ? " late" : c.soon ? " soon" : "") + '">' + (c.done ? "Filed" : dueWords(c)) + "</span></span>" +
        (c.why ? '<span class="desk-why">' + esc(c.why) + "</span>" : "") +
        (c.done ? '<span class="desk-stamp">' + dueWords(c) + "</span>" : "") + "</button>";
    }).join("") + "</div></div>";
  }
  // the full file lifts off the desk towards you
  function deskFile(id, from) {
    const c = FILES[id]; if (!c) return;
    const reduce = window.FEEL && FEEL.reduce, old = $("dk-file"); if (old) old.remove();
    const d = document.createElement("div"); d.id = "dk-file"; d.className = "dk-file"; d.setAttribute("role", "dialog"); d.setAttribute("aria-modal", "true"); d.setAttribute("aria-label", c.title);
    d.innerHTML = '<div class="dk-sheet"><div class="dk-hmg">HIS MAJESTY\u2019S GOVERNMENT \u00b7 SECRET \u00b7 UK EYES ONLY</div>' +
      '<span class="dk-clip" aria-hidden="true"></span><img class="dk-photo" src="' + c.img + '" alt="Painting of ' + esc(c.s.where || "the scene") + '">' +
      '<div class="dk-kick">Case file \u00b7 ' + esc(c.s.where || "") + '</div><h2>' + esc(c.title) + '</h2>' +
      '<div class="dk-chips"><span class="dk-chip r' + c.risk + '">' + RISKW[c.risk] + '</span><span class="dk-chip' + (c.late ? " late" : c.soon ? " soon" : "") + '">' + (c.done ? dueWords(c) : c.late ? "Overdue \u00b7 was due " + hh(c.due) + " \u00b7 closes " + hh(c.due + EXPIRE) : "Due " + hh(c.due) + " \u00b7 " + c.left + (c.left === 1 ? " hour left" : " hours left")) + "</span></div>" +
      (c.s.brief ? "<p>" + esc(c.s.brief) + "</p>" : "") + (c.why || c.sub ? '<p class="dk-note">' + esc(c.why || c.sub) + "</p>" : "") +
      (c.done ? "" : soonNote(id)) + '<div class="dk-sig">Initialled for C \u00b7 Albion House, London</div>' +
      '<div class="dk-go">' + (c.off ? '<button class="btn ghost" disabled>' + (c.done ? "Already dealt with" : c.lockT ? "Not yet: finish the earlier file" : c.lock4 ? "Not yet" : "No officer free") + "</button>" : '<button class="btn primary" id="dk-start">Start this case</button>') +
      '<button class="btn ghost" id="dk-back">Put it back</button></div></div>';
    document.body.appendChild(d);
    const sh = d.querySelector(".dk-sheet");
    if (from && !reduce) { const r = from.getBoundingClientRect(), t = sh.getBoundingClientRect(); sh.style.transformOrigin = "top left"; sh.style.transform = "translate(" + (r.left - t.left) + "px," + (r.top - t.top) + "px) scale(" + (r.width / t.width).toFixed(3) + ") rotate(" + (from.dataset.rot || 0) + "deg)"; }
    requestAnimationFrame(function () { requestAnimationFrame(function () { d.classList.add("in"); sh.style.transform = ""; }); });
    if (window.SFX && SFX.paper) SFX.paper();
    if (window.FEEL) FEEL.buzz("tap");
    const close = function () { d.classList.remove("in"); setTimeout(function () { d.remove(); }, reduce ? 0 : 220); };
    d.querySelector("#dk-back").onclick = close;
    const st = d.querySelector("#dk-start"); if (st) st.onclick = function () { d.remove(); if (window.FEEL) FEEL.buzz("press"); openCase(id); };
  }
  function chead(id) { return HEADS[id] ? '<button type="button" class="chead big" data-case-file="' + id + '" aria-label="Open the case file"><img src="img/h-' + HEADS[id] + '.jpg" alt=""><span class="zoomhint">Open the file</span></button>' : ""; }

  // ---------- files and dossiers: their own full-screen paper folder, picture large, tap to zoom ----------
  function dossier(o) {
    const old = $("dossier"); if (old) old.remove();
    const d = document.createElement("div"); d.id = "dossier"; d.className = "dossier-screen"; d.setAttribute("role", "dialog"); d.setAttribute("aria-modal", "true"); d.setAttribute("aria-label", o.title);
    d.innerHTML = '<div class="folder" data-screen="dossier"><div class="ftab">' + esc(o.tab || "FILE") + '</div><div class="fpaper">' + LH + '<span class="stamp corner">' + esc(o.stamp || "SECRET") + '</span><div class="kicker dk">' + esc(o.kicker || "") + '</div><h2>' + esc(o.title) + '</h2>' +
      (o.img ? '<button type="button" class="fpic" id="fpic" aria-label="Zoom the picture"><img src="' + o.img + '" alt="' + esc(o.alt || o.title) + '"><span class="zoomhint">Tap to zoom</span></button>' : "") + '<div class="fbody">' + o.body + '</div></div></div><div class="fclose">' + (o.act ? '<button class="btn primary" id="fsend">' + esc(o.act.label) + '</button><button class="btn ghost" id="fclose">Close the file</button>' : '<button class="btn primary" id="fclose">Close the file</button>') + "</div>";
    document.body.appendChild(d); requestAnimationFrame(function () { d.classList.add("in"); });
    const pic0 = $("fpic"); if (pic0) pic0.onclick = function () { d.classList.toggle("zoomed"); };
    $("fclose").onclick = function () { d.remove(); };
    if (o.act) $("fsend").onclick = function () { d.remove(); o.act.fn(); };
    if (window.VOICE && o.voice) VOICE.play(o.voice);
  }
  // a case that mentions the Grey House says what it is (batch J: players met the name with no explanation)
  function ghNote(t) { return /Grey House/.test(t || "") ? '<p class="ghnote"><b>The Grey House:</b> Varenia\u2019s secret service, our opposite number. Its officers watch, follow and recruit, as we do.</p>' : ""; }
  function caseFile(id) {
    const s = CASES()[id];
    dossier({ tab: "CASE FILE", stamp: "CONFIDENTIAL", kicker: s.where + " \u00b7 due by " + hh(dueOf(id)), title: s.title, img: "img/h-" + HEADS[id] + ".jpg", alt: "Painting of " + s.where, body: "<p>" + esc(s.brief || "") + "</p>" + jobLine(id) + ghNote(s.brief), voice: "ash_case_d" + S.day + "_" + id });
  }
  function officerFile(k, send) {
    const a = AG(k), st = S.stress[k], v = vetOf(k);
    dossier({ act: send ? { label: "Send " + first(k), fn: send } : null, tab: "PERSONNEL", stamp: "STAFF IN CONFIDENCE", kicker: a.role, title: a.name, img: faceSrc(k, condOf(k)), alt: "Portrait of " + a.name + ", " + CONDW[condOf(k)].toLowerCase(),
      body: '<p class="fstr">\u2605 ' + esc(strengthOf(k)) + " " + condChip(k, "inline") + "</p>" + badges(k) + '<p class="tlist">' + traitsOf(k).map(function (t) { return "<b>" + esc(t.n) + ":</b> " + esc(t.tx); }).join("<br>") + "</p>" + '<div class="traits">' + pips(a.skill, "", "Skill") + pips(S.loyal[k], "loyal" + (S.loyal[k] <= 2 ? " high" : ""), "Loyalty") + pips(st, "stress" + (st >= 4 ? " high" : ""), "Stress") + pips(a.cover, "", "Cover") + "</div>" +
        "<p><b>Morale:</b> " + morale(k) + (st >= 4 ? " \u00b7 <b>strained</b>, mistakes likelier" : "") + "</p><p><b>File note:</b> " + esc(a.note) + "</p>" + (a.look ? "<p><b>Usually wears:</b> " + esc(a.look) + "</p>" : "") +
        (window.FUN ? FUN.xpLine(k) : "") + (echoFiles(k).length ? "<p><b>Your calls:</b> " + echoFiles(k).map(esc).join(" ") + "</p>" : "") + "<p><b>Record:</b> " + (v ? v + " operation" + (v > 1 ? "s" : "") + " closed. Each one makes them a little more likely to succeed, up to three." : "No operations closed yet.") + "</p>" + (S.lost[k] ? "<p><b>Status:</b> " + esc(S.lost[k]) + "</p>" : "") });
  }
  // ---------- Day 1 is the tutorial: one lesson per case ----------
  const LESSONS = {
    leak: { n: 1, agent: "Each officer has <b>one strength</b>. Send the one marked \u2713 for this job. Tap <b>File</b> to see the rest.",
      agentFile: "Each officer has <b>one strength</b>, in the first line of their <b>File</b>. Read what the case will take, then pick the officer whose file sounds like it.",
      approach: "Each plan shows the chance of a <b>clean</b> success and of a <b>partial</b> one, its <b>hours</b>, and what happens <b>if it fails</b>. Your officer\u2019s favourite is starred. Tap a plan, then Send.",
      approachExact: "Each plan shows the chance of a <b>clean</b> success and of a <b>partial</b> one, its <b>hours</b>, and what happens <b>if it fails</b>. Tap a plan, then Send.",
      approachBand: "Each plan shows how likely a <b>clean</b> success and a <b>partial</b> one are, its <b>hours</b>, and what happens <b>if it fails</b>. Tap a plan, then Send." },
    defector: { n: 2, agent: "Officers come back tired. Whoever you send now can\u2019t go out again today, so think ahead.", approach: "<b>Slower</b> plans take longer but are safer. <b>Quicker</b> ones can backfire. Watch the deadline." },
    mole: { n: 3, accuse: "One of your officers is the mole. Open each <b>File</b> and compare it with the clue. The porter\u2019s sighting helps too." },
    sabotage: { n: 4, judge: "Two reports disagree. Choose the one you believe. If you\u2019re wrong, the odds collapse.", agent: "Last lesson: <b>Service</b> is your officers\u2019 health and loyalty. A strong Service lifts every plan\u2019s odds." }
  };
  // GT-B011: one running number across the whole of Day 1 ("tip 3 of 7"), not one per case (two cards used to both say "1 of 4")
  const TIPS_ORDER = ["leak.agent", "leak.approach", "defector.agent", "defector.approach", "mole.accuse", "sabotage.judge", "sabotage.agent"].filter(function (x) { const p = x.split("."); return LESSONS[p[0]] && LESSONS[p[0]][p[1]]; });
  function tipNo(id, step) { const i = TIPS_ORDER.indexOf(id + "." + step); return (i < 0 ? 1 : i + 1) + " of " + TIPS_ORDER.length; }
  // Day 1 lessons are Ash talking you through it: the same line on screen and in your ear, once each
  function lesson(id, step) {
    const L = S.day === 1 && PREFS.get("tips") && LESSONS[id]; if (!L || !L[step]) return "";
    // Standard has no tick, so the first lesson teaches file-matching and must not
    // play the old "send the one with the tick" recording, which would contradict the screen.
    // The plan lesson has no recording: the screen it described (a dial, a slider) is gone.
    const fileTeach = id === "leak" && step === "agent" && !showFitMark() && L.agentFile;
    const planTeach = id === "leak" && step === "approach" && (showPick() ? L.approach : showExactPlan() ? L.approachExact : L.approachBand);
    const copy = fileTeach || planTeach || L[step];
    const vid = "tut_" + id + "_" + step, V = !(fileTeach || planTeach) && window.VOICE && VOICE.lines[vid];
    S.tutHeard = S.tutHeard || {};
    if (V && !S.tutHeard[vid]) {
      S.tutHeard[vid] = 1; let tries = 0;
      const say = function () { if (!document.querySelector('.lesson[data-v="' + vid + '"]')) return; if ((VOICE.busy() || window.AH_PAUSED) && tries++ < 30) return void setTimeout(say, 500); VOICE.now(vid, { nosub: true }); };
      setTimeout(say, FAST ? 0 : 700);
    }
    return '<div class="lesson ash-tip" data-v="' + vid + '"><img class="portrait" src="' + pic("ash") + '" alt=""><span class="lt"><b>Ash \u00b7 tip ' + tipNo(id, step) + "</b>" + (V ? esc(V.text) : copy) + "</span></div>";
  }

  const CUES = { tail: "cue_tail", cable: "cue_cable", exfil: "cue_exfil", chase: "cue_chase", swap: "cue_swap", showdown: "cue_showdown", interro: "cue_interro", leak: "cue_leak", accuse: "cue_accuse", mole2: "cue_accuse" };
  function openCase(id) {
    const kind = CASES()[id].kind;
    // Ash introduces every case once, then the special screens add their own cue
    S.cued = S.cued || {}; if (!S.cued[S.day + id] && window.VOICE && VOICE.seq) { S.cued[S.day + id] = 1; VOICE.seq(["ash_case_d" + S.day + "_" + id].concat(CUES[kind] ? [CUES[kind]] : [])); }
    if (kind === "mini") return MINI.open(id);
    if (id === "york" && S.day === 3 && !(S.minis && S.minis.lie) && window.MINI) return MINI.open("lie"); // York, part one
    if (kind === "accuse") return accuse();
    if (kind === "judge" && !S.belief) return judgement();
    if (kind === "interro" || kind === "mole2") return window.AH2.open(id);
    if (kind === "tail" || kind === "cable" || kind === "exfil") return window.AH3.open(id);
    if (kind === "leak" || kind === "swap" || kind === "chase" || kind === "showdown") return window.AH4.open(id);
    pickAgent(id);
  }
  // Ash says her morning note aloud (a short spoken version of the text on her card), once per note
  const BRIEF = [[/^Morning, C\. Tea/, "ash_brief_d1"], [/Flash from the night desk.*top of the pile/, "ash_brief_flash_top"], [/Flash from the night desk/, "ash_brief_flash"], [/^We ran out of time/, "ash_brief_gone"], [/night porter/, "ash_brief_porter"],
    [/on the bench\. Whatever/, "ash_brief_bench"], [/^Morning, C\. Vass is alive/, "ash_brief_d2"], [/no string on them/, "ash_brief_board"], [/^Morning, C\. York first/, "ash_brief_d3"],
    [/^Archer lands tonight/, "ash_brief_d3_deal"], [/signal spot at seven/, "ash_brief_d3_late"], [/^Morning, Chief\. Somebody is watching/, "ash_brief_d4"], [/^Every case we win clears/, "ash_brief_d4_more"],
    [/^Walk the bridge, keep the Bugle/, "ash_brief_d5"], [/^Find where he sleeps/, "ash_brief_d6"], [/^Now we chase/, "ash_brief_d6_chase"], [/heading for Number 10/, "ash_brief_d6_no10"]];
  // Ash's line on the desk shows once, in the caption panel: spoken the first time, captioned only after that
  // (or when it has no recording). There is no second copy at the top of the page any more.
  function briefVoice(text, worried) {
    const t = String(text).replace(/<[^>]+>/g, ""), hit = BRIEF.filter(function (b) { return b[0].test(t); })[0];
    if (!window.VOICE) return;
    S.briefSaid = S.briefSaid || {}; const key = S.day + ":" + t;
    if (hit && !S.briefSaid[key]) {
      S.briefSaid[key] = 1;
      // the porter's recording leaves out what he saw: caption the full line so the look is always on screen
      if (hit[1] === "ash_brief_porter" && VOICE.now && VOICE.caption) { setTimeout(function () { VOICE.now(hit[1], { nosub: true }); VOICE.caption("Ash", text); }, 60); return; }
      return void VOICE.play(hit[1]);
    }
    if (VOICE.caption) setTimeout(function () { VOICE.caption("Ash", text); }, 60);
  }
  function day1Line(gone) {
    const flash = S.order.indexOf("sabotage") >= 0 && !S.done.sabotage, fresh2 = flash && !S.flashShown;
    let text;
    if (!S.log.length) text = "Morning, C. Tea\u2019s on the desk. We\u2019ll take today one file at a time. Start with the leak: it\u2019s due by " + hh(dueOf("leak")) + ".";
    else if (fresh2) text = "<b>Flash from the night desk.</b> Someone means to cut a North Sea cable tonight. Two reports, two places. " + (cableAhead() ? "It\u2019s on the pile, under today\u2019s other files. We\u2019ll reach it tonight." : "I\u2019ve put it top of the pile.");
    else if (gone.length) text = "We ran out of time on <b>" + gone.map(function (id) { return lowerFirst(CASES()[id].title); }).join(" and ") + "</b>. It\u2019s gone, C. The papers have it.";
    else if (!S.porter && S.log.length) { S.porter = true; text = "Small thing. The night porter says one of ours came back to the building at three this morning without signing in. All he saw was <b>" + D.AGENTS[S.mole].look + "</b>."; }
    else text = benchLine();
    if (fresh2) { S.flashShown = true; if (window.SFX) SFX.tele(); FEEL.buzz("ring"); }
    return { text: text, worried: fresh2 || gone.length };
  }
  // how many unfinished files sit above the cable case on Day 1's pile (0 = it's top and open)
  function cableAhead() { const i = S.order.indexOf("sabotage"); return i < 0 ? 0 : S.order.slice(0, i).filter(function (x) { return !S.done[x]; }).length; }
  function benchLine() { const n = freeAgents().length; return "It\u2019s " + hh(S.hour) + ". " + n + " officer" + (n !== 1 ? "s" : "") + " on the bench. Whatever we don\u2019t touch will sort itself out, badly."; }
  function kitStock() { return Object.keys(D.KIT).map(function (k) { return '<span class="kitn' + (S.kit[k] ? "" : " out") + '">' + D.KIT[k].icon + " " + D.KIT[k].name + " \u00d7" + (S.kit[k] || 0) + "</span>"; }).join(""); }

  // ---------- recruitment: when an officer is lost, hire a replacement ----------
  function recruit() {
    const pool = Object.keys(D.RECRUITS).filter(function (k) { return S.roster.indexOf(k) < 0 && !S.lost[k]; }).slice(0, 3);
    if (!pool.length) { S.pendingRecruit = 0; return briefing(); }
    let pick = null;
    const lostNames = Object.keys(S.lost).map(function (k) { return first(k) + " (" + S.lost[k] + ")"; }).join(", ");
    const draw = function () {
      render('<div class="card dossier">' + LH + '<span class="stamp corner">PERSONNEL</span><div class="kicker" style="margin-top:8px">Personnel \u00b7 the reserve list</div><h2 style="padding-right:110px">We\u2019re a pair of hands short</h2><p>Lost so far: <b>' + esc(lostNames) + "</b>. Ash has three files from the reserve list. Hiring takes an hour.</p></div>" +
        '<div class="agents">' + pool.map(function (k) {
          const a = D.RECRUITS[k];
          return '<button class="card agent recruit' + (pick === k ? " sel" : "") + '" data-r="' + k + '"><img class="portrait" src="' + pic(a.img) + '" alt=""><div style="flex:1;min-width:0"><div class="nm">' + a.name + '</div><div class="role">' + a.role + '</div><div class="strength">' + a.strength + '</div><div class="quirk">\u2605 ' + a.quirkTxt + '</div><div class="fnote">File note: ' + a.note + "</div></div></button>";
        }).join("") + "</div>" +
        '<div class="sticky-go"><button class="btn primary" id="go"' + (pick ? "" : " disabled") + ">" + (pick ? "Hire " + first(pick) : "Choose a recruit") + '</button></div><button class="btn ghost" id="skip">Manage without</button>', "Each recruit has a quirk. Choose the one that fits what\u2019s left.");
      document.querySelectorAll("[data-r]").forEach(function (b) { b.onclick = function () { pick = b.getAttribute("data-r"); $("go").onclick(); }; });
      $("go").onclick = function () {
        const a = D.RECRUITS[pick]; S.roster.push(pick); S.stress[pick] = a.stress; S.loyal[pick] = a.loyalty;
        S.pendingRecruit--; advance(1); S.heads.push("Whitehall job advert draws \u2018unusual\u2019 applicants"); FEEL.buzz("stamp"); if (window.SFX && SFX.stamp) SFX.stamp(); briefing();
      };
      $("skip").onclick = function () { S.pendingRecruit = 0; briefing(); };
    };
    draw();
  }
  // GT-B003: a Push's Tired lasts. An officer pushed today (S.tiredOn[k] === today) comes back Tired tomorrow; a wound heals to Tired for a day.
  function rest(st, tiredOn, today) { const o = {}; Object.keys(st || {}).forEach(function (k) { if (st[k] === "wounded") o[k] = "tired"; else if (st[k] === "burned") o[k] = "burned"; else if (st[k] === "tired" && tiredOn && tiredOn[k] === today) o[k] = "tired"; }); return o; }
  function loseOfficer(k, why) { S.roster = S.roster.filter(function (x) { return x !== k; }); S.lost[k] = why; S.pendingRecruit++; }

  // ---------- Day 1: the cable judgement ----------
  // Wayne (29 Nov, decision 5): which port is the real target, which is the decoy, and which report is the trustworthy one change every run.
  // Variant A: the agent's man (paid twice) points at the decoy, the intercept at the truth. Variant B: the other way round. The clues in Ash's
  // line and the reports' own words match, so a careful reader can always work it out. Seeded from the game's seed and saved in S.sab.
  function pickSab(v) {
    const names = Object.keys(D.PLACES), t = names[v % names.length], others = names.filter(function (n) { return n !== t; });
    return { truth: t, decoy: others[Math.floor(v / names.length) % others.length], variant: Math.floor(v / 12) % 2 ? "B" : "A" };
  }
  function sab() { return (S && S.sab) || { truth: D.TRUTH, decoy: "Bergen", variant: "A" }; }
  function sabReports() {
    const z = sab(), A = z.variant !== "B", asset = A ? z.decoy : z.truth, inter = A ? z.truth : z.decoy;
    return [
      { id: asset, alt: false, src: "Agent report \u00b7 via Gareth", grade: "Usually reliable", q: "\u201cThey go for the " + asset + " landing station. Tonight, after the shift change. I saw the van myself.\u201d" },
      { id: inter, alt: true, src: "Intercept \u00b7 single source", grade: "Unconfirmed", q: A ? "\u201cLet the English watch " + z.decoy + ". The real work is at the " + z.truth + " hub.\u201d" : "\u201cSomething is planned for " + z.decoy + " tonight. I can\u2019t place the voice.\u201d" }
    ];
  }
  function sabAsh() { return sab().variant === "B" ? "They can\u2019t both be right. Gareth\u2019s man has only ever been paid by us, and he saw the van himself. The intercept is thin, and I can\u2019t place the voice." : "They can\u2019t both be right. Gareth\u2019s man has been good to us before. But he was paid twice this month, and not only by us. The intercept is thin, but it\u2019s their own voice."; }
  // the case card's own title and pin follow the two ports in play
  function applySab() { const c = D.SITS1 && D.SITS1.sabotage; if (!c) return; const r = sabReports(), pl = D.PLACES[r[0].id] || [49, 33]; c.where = r[0].id + " or " + r[1].id + "?"; c.x = pl[0]; c.y = pl[1]; }
  function judgement() {
    let sel = null;
    const draw = function () {
      render('<div class="kicker">Your judgement \u00b7 the cable threat</div><h2>Two reports. One truth.</h2>' +
        (window.VOICE && sab().variant !== "B" ? (VOICE.once("ash_judge_sab"), "") : "") + ash(sabAsh(), true) + lesson("sabotage", "judge") +
        '<div class="reports">' + sabReports().map(function (r, i) {
          return (i ? '<div class="vs">\u2014 OR \u2014</div>' : "") + '<button class="card report' + (r.alt ? " alt" : "") + (sel === r.id ? " sel" : "") + '" data-r="' + r.id + '"><div class="src"><span>' + r.src + '</span><span class="rel">' + r.grade + '</span></div><div class="q">' + r.q + '</div><div class="chips"><span class="chip">Defend ' + r.id + "</span></div></button>";
        }).join("") +
        '<div class="vs">\u2014 OR \u2014</div><button class="card report' + (sel === "split" ? " sel" : "") + '" data-r="split"><div class="src"><span>Hedge your bets</span><span class="rel">Thinner everywhere</span></div><div class="q">Split your people between both sites.</div><div class="chips"><span class="chip risk-med">Lower odds at both</span><span class="chip risk-low">Can\u2019t be wholly wrong</span></div></button></div>' +
        '<div class="sticky-go"><button class="btn primary" id="go"' + (sel ? "" : " disabled") + ">" + (sel ? (sel === "split" ? "Cover both sites" : "Believe it \u2014 defend " + sel) : "Decide what to believe") + "</button></div>",
        "Pick the report you trust. Then send someone.");
      document.querySelectorAll("[data-r]").forEach(function (b) { b.onclick = function () { sel = b.getAttribute("data-r"); S.belief = sel; pickAgent("sabotage"); }; });
      $("go").onclick = function () { S.belief = sel; pickAgent("sabotage"); };
    };
    draw();
  }

  // ---------- odds and time ----------
  // the odds, with the reasons a player can see. The mole's quiet sabotage is folded into the base, unseen.
  function oddsParts(id, k, a, kitId) {
    const ag = AG(k), P = [], add = function (lab, v) { v = Math.round(v); if (v) P.push([lab, v]); };
    let base = 30 + ag.skill * 6 + a.mod + ag.cover * 2 + diff().odds + (S.day === 1 ? 6 : 0) + PLAN_FIT; // every plan is played the way it reads (the old "how exactly" verb always fit: +5)
    if (k === S.mole && S.accused !== S.mole) base -= 10;
    if (ag.good.indexOf(id) >= 0) add("Right for the job", 12);
    traitsOf(k).forEach(function (t) { if (t.v && (t.all || (t.risk && t.risk === a.risk) || (t.cases && t.cases.indexOf(id) >= 0))) add(t.n, t.v); });
    const calm = traitsOf(k).some(function (t) { return t.calm; });
    add(S.stress[k] >= 4 ? "Strained" : "Stress", -S.stress[k] * (calm ? 2 : 4));
    add(S.loyal[k] > 3 ? "Loyal" : "Wavering", (S.loyal[k] - 3) * 3);
    add("Experience", Math.min(12, vetOf(k) * 4));
    add("Status: " + statusName(k), statusMod(k));
    if (kitId) add(D.KIT[kitId].name, D.KIT[kitId].odds || 0);
    const lt = late(id); if (lt > 0) add("Late", -(10 + lt * 5));
    if (S.day === 3) add("Day 3 file", window.AH3.oddsMod(id, k, a));
    if (S.day >= 4) add("Kesk and the week so far", window.AH4.oddsMod(id, k, a));
    add("Earlier choices", window.DESK.oddsMod(id));
    add("Service", (svc() - 50) / 4);
    // Difficulty review (Standard): Days 5-6 were a freebie for competent/expert play because
    // Service and Act 2 wins snowball. A modest, visible late-week cut restores tension
    // without touching Day 1 or Easy/Hard spacing.
    if (S.day >= 5 && weekTight()) add("The week tightens", weekTight()); // GT-B004: Hard tightens harder, so skilled play finds it harder than Standard
    if (flyOn()) add("The team\u2019s flying", 5);
    let o = base + P.reduce(function (t, p) { return t + p[1]; }, 0);
    if (id === "sabotage") { if (S.belief === "split") { add("Split teams", -12); o -= 12; } else if (S.belief !== sab().truth) { const cap = Math.min(o, 12); add("Wrong site", cap - o); o = cap; } }
    return { odds: Math.max(5, Math.min(92, Math.round(o))), base: Math.round(base), parts: P };
  }
  function traitsOf(k) { return window.FUN ? FUN.traits(k) : D.TRAITS[k] || []; }
  function oddsFor(id, k, a, kitId) { return oddsParts(id, k, a, kitId).odds; }
  function weekTight() { return S.day >= 5 ? diff().tight || 0 : 0; }
  function showdownTight() { return S.day >= 5 ? diff().tightSd || 0 : 0; } // Downing Street's own cut (Standard and Hard match the week's); the finale is worth 3 of the 10 ending points, so it carries most of the Standard tightening // the late-week cut to the odds, by difficulty (data.js DIFFICULTY.tight)
  // the live-op call: what each answer costs and pays. One source for the buttons and for resolve().
  // The numbers live in opmodel.js, shared with the buttons (ops.js) and the balance sim (test/op-balance-sim.mjs).
  const OPM = window.OPMODEL, OPT = OPM.OPT, TRAP = OPM.TRAP;
  // op-balance: about one live op in five is a trap, and the officer's radio gives a clear tell before the call.
  // Never the first live op of a game. Fixed by case, officer and point in the day (like driftOf), so it uses no rnd().
  function trapFor(id, k) {
    if (window.__SPY_TRAP__ != null) return !!window.__SPY_TRAP__;
    if (!S || !S.opsRun) return false;
    const str = "trap|" + id + "|" + k + "|" + S.day + "|" + (S.log || []).length + "|" + S.opsRun; let h = 11;
    for (let i = 0; i < str.length; i++) h = (h * 37 + str.charCodeAt(i)) % 100019;
    return h % 1000 < OPM.rate * 1000;
  }
  // Batch P: on Hard the situation on the ground shifts the odds at the radio call by a hidden -8..+8, so the words
  // (likely, long odds...) can't be worked out from the dial. Fixed per case, officer and point in the day, so the
  // words on the call and the roll in resolve() agree. It is named on the result card afterwards.
  function driftOf(id, k) {
    if (!S || S.diff !== "hard") return 0;
    const str = id + "|" + k + "|" + S.day + "|" + (S.log || []).length + "|" + (S.roster || []).join(""); let h = 7;
    for (let i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) % 100003;
    return (h % 17) - 8;
  }
  function opTerms(id, k, a, kitId, trap) {
    const base = oddsFor(id, k, a, kitId), dr = driftOf(id, k), lo = S.loyal[k] == null ? 3 : S.loyal[k];
    trap = !!trap;
    return { base: base, drift: dr, trap: trap,
      push: Object.assign({}, OPT.push, { odds: OPM.odds("push", base + dr, trap), burnP: Math.round(OPM.burn(trap, S.stress[k] || 0) * 100), trapMod: trap ? OPM.odds("push", base + dr, true) - OPM.odds("push", base + dr, false) : 0 }),
      hold: Object.assign({}, OPT.hold, { odds: OPM.odds("hold", base + dr, trap), safe: !(trap && TRAP.holdWound), lossX: OPM.holdLossX(trap), trapMod: trap ? OPM.odds("hold", base + dr, true) - OPM.odds("hold", base + dr, false) : 0 }),
      abort: Object.assign({}, OPT.abort, { loyalGain: Math.min(5, lo + (OPT.abort.loyal || 0)) - lo }) };
  }
  function statusName(k) { const st = (S.status || {})[k]; return st ? { tired: "Tired", wounded: "Wounded", burned: "Burned" }[st] || "" : ""; }
  function statusMod(k) { const st = (S.status || {})[k]; return st === "tired" ? -OPT.push.tiredOdds : st === "wounded" ? -15 : 0; }
  // the officer's own pick: the approach they rate best. Choosing another overrules them.
  function recIdx(id, k) { let best = -1, bo = -1; CASES()[id].approaches.forEach(function (a, i) { if (lockOf(a)) return; const o = oddsFor(id, k, a, null); if (o > bo) { bo = o; best = i; } }); return best; }
  // why a Day 2 plan is locked, in plain words, and whether pinning a clue on the board would open it
  const NEEDS = { ferry: { clue: "ticket", owner: "tall", who: "the tall man", plan: "Quiet intercept at Harwich" }, car: { clue: "hire", owner: "driver", who: "the driver", plan: "Take the driver first" } };
  function canUnlock(a) { const n = NEEDS[a.needs]; return !!(n && (S.clues || {})[n.clue] && !(S.unlocked || {})[a.needs]); }
  function lockHint(a) {
    const n = NEEDS[a.needs]; if (!n) return "Locked";
    const name = D.CLUES[n.clue].name;
    if ((S.clues || {})[n.clue]) return "\ud83d\udd12 Locked \u00b7 pin the <b>" + name + "</b> to " + n.who + " on the evidence board.";
    if (n.clue === "ticket" && S.done && S.done.courier) return "\ud83d\udd12 Locked \u00b7 the courier never gave up the ferry booking.";
    if (n.clue === "ticket") return "\ud83d\udd12 Locked \u00b7 interview the courier at the airport to get the ferry booking.";
    return "\ud83d\udd12 Locked \u00b7 the <b>" + name + "</b> isn\u2019t on the evidence board yet.";
  }
  function lockOf(a) { if (a.needs && !(S.unlocked || {})[a.needs]) return "needs"; if (a.pm && S.meters.capital < a.pm) return "pm"; if (a.risk === "high" && svcLow()) return "svc"; return ""; }
  const morale = function (k) { const l = S.loyal[k]; return l >= 5 ? "Loyal" : l >= 3 ? "Steady" : l >= 2 ? "Wavering" : "Bitter"; };
  function hoursFor(k, a, kitId) { return Math.max(1, HRS[a.risk] - (AG(k).quirk === "quick" ? 1 : 0) + (kitId ? D.KIT[kitId].hours || 0 : 0)); }

  // one officer: face, name, one clear strength. The stat bars live in their file (tap File).
  // GT-B002: the first line of a file is a habit or a record that hints at the jobs the officer suits; the case brief hints back in matching words
  function strengthOf(k) { const a = AG(k); return a.strength || a.quirkTxt || a.role; }
  function jobLine(id) {
    const t = D.JOBS[id]; if (!t) return "";
    return '<p class="needs"><b>What it will take:</b> ' + esc(t) + "</p>";
  }
  function vetOf(k) { return (S.vet && S.vet[k]) || 0; }
  function agentCard(k, extra, sel, disabled, attr) {
    const a = AG(k), st = S.stress[k], v = vetOf(k);
    return '<div class="ocard"><button class="card agent slim' + " dossier-o c-" + condOf(k) + (sel ? " sel" : "") + (disabled ? " used" : "") + '" ' + attr + '="' + k + '" aria-label="' + esc(a.name + (a.code ? ", " + a.code : "") + ", " + CONDW[condOf(k)] + (S.used[k] ? ", in the field" : "") + ". " + strengthOf(k) + (sel ? ". Selected" : "")) + '">' + face(k) + '<div style="flex:1;min-width:0"><div class="nm">' + esc(a.name) + (S.used[k] ? " \u00b7 in the field" : "") + " " + condChip(k, "inline") + '</div><div class="str">\u2605 ' + esc(strengthOf(k)) + "</div>" + (v ? '<div class="vet">' + v + " operation" + (v > 1 ? "s" : "") + " closed</div>" : "") + echoChip(k) + (extra || "") + '</div></button><button type="button" class="filebtn" data-file="' + k + '" aria-label="Open ' + esc(a.name) + '\u2019s file">File</button></div>';
  }
  // trait badges: three per officer, at a glance
  function badges(k) { return '<div class="badges">' + traitsOf(k).map(function (t) { return '<span class="badge' + (t.v < 0 ? " neg" : "") + (t.grown ? " grown" : "") + '" title="' + esc(t.tx) + '">' + esc(t.n) + "</span>"; }).join("") + "</div>"; }
  // While a file is dragged, a small chip on the case shows the same preview the old dial used:
  // a word band on Standard, an exact % on Easy and Hard. The rest of the time the case and the tray sit together, with no gap.
  function previewLabel(r) { return !r ? "" : chanceBoth(r.odds); }
  function setDragChip(r) {
    const zone = $("dropzone"), chip = $("dragchip"); if (!zone || !chip) return;
    if (!r) { zone.classList.remove("dragging"); chip.hidden = true; chip.textContent = ""; return; }
    chip.hidden = false; chip.textContent = previewLabel(r); zone.classList.add("dragging");
  }
  // "If it fails: ..." on a plan card: the plan's own clause, then the gauges that failure really moves. The numbers come from
  // shape(), the same function apply() uses, so the words follow the difficulty and the kit (Easy bruises less, a soft kit halves it).
  function failMeters(loss, kitId) {
    let d = loss || {};
    if (kitId && D.KIT[kitId] && D.KIT[kitId].soft) { const h = {}; Object.keys(d).forEach(function (m) { h[m] = Math.round(d[m] / 2); }); d = h; }
    const sh = shape(d), by = { heavy: [], drop: [], dip: [] };
    [["capital", "No.10 trust"], ["service", "Service"], ["mood", "public mood"]].forEach(function (m) {
      const v = -(sh[m[0]] || 0); if (v < 3) return;
      by[v >= 12 ? "heavy" : v >= 6 ? "drop" : "dip"].push(m[1]);
    });
    const say = function (names, one, many) { if (!names.length) return ""; const s = (names.length > 2 ? names.slice(0, -1).join(", ") + " and " + names[names.length - 1] : names.join(" and ")) + " " + (names.length > 1 ? many : one) + "."; return s.charAt(0).toUpperCase() + s.slice(1); };
    return [say(by.heavy, "takes a heavy hit", "take a heavy hit"), say(by.drop, "drops", "drop"), say(by.dip, "dips", "dip")].filter(Boolean);
  }
  function failLine(loss, clause, kitId) {
    const m = failMeters(loss, kitId);
    return '<p class="iffail"><b>If it fails:</b> ' + esc(clause) + (m.length ? " " + m.join(" ") : "") + "</p>";
  }
  function bestFor(id, k) { const i = recIdx(id, k); return i < 0 ? null : oddsParts(id, k, CASES()[id].approaches[i], null); }
  // Easy (and Hard) keep the green tick and the exact drag-preview %. Standard never
  // shows either, including on Day 1, so the player has to read the officers' files
  // rather than follow a mark or shop a percentage.
  // Wayne (29 Nov): the tick, the starred plan, Ash\u2019s \u201cIf it were me\u201d line and the Overrules chip are Easy only
  function showFitMark() { return S.diff === "easy"; }
  function showPick() { return S.diff === "easy"; }
  function fitMark(id, k) { return !!(id && k && showFitMark() && AG(k).good && AG(k).good.indexOf(id) >= 0); }
  function showExactPreview() { return S.diff !== "standard"; }
  // A separate hook from the drag preview so a before-sim against an older build
  // still treats plan chips as exact percentages (the hook is missing there).
  function showExactPlan() { return S.diff !== "standard"; }
  // Wayne (29 Nov, decision 3): a plan shows the chance of a CLEAN success and of a PARTIAL one, separately, so the number shown is the one
  // that matches the best outcome (clean = 70% of "it works", partial = the other 30%). One scale, both chances: 49%+ Good chance, 28%+ Even.
  function cleanOf(p) { return Math.round(p * 0.7); }
  function partOf(p) { return p - cleanOf(p); }
  function bandPct(x) { return x >= 49 ? "Good chance" : x >= 28 ? "Even" : "Long shot"; }
  // GT-B036: a partial is a smaller slice (never above about 28%), so it has its own plain words by how often it happens:
  // under 12% Rare, 12-24% Sometimes, 25% and up Often. (It used to run through the clean thresholds and read "Long shot" nearly always.)
  function partBand(x) { return x >= 25 ? "Often" : x >= 12 ? "Sometimes" : "Rare"; }
  function previewBand(p) { return bandPct(cleanOf(p)); }
  function chanceBoth(p, suffix) { return showExactPlan() ? "Clean " + cleanOf(p) + "% \u00b7 Partial " + partOf(p) + "%" + (suffix || "") : "Clean: " + previewBand(p) + " \u00b7 Partial: " + partBand(partOf(p)); }
  function oddsChip(p, suffix) {
    return '<span class="chip odds">' + chanceBoth(p, suffix) + "</span>";
  }
  function unlockedApproaches(id) {
    return (CASES()[id].approaches || []).filter(function (a) { return !lockOf(a); });
  }
  function chaseFitMark() { return S.diff === "easy"; }
  function officerTile(k, id) {
    const a = AG(k), fit = fitMark(id, k), c = condOf(k);
    return '<div class="otile c-' + c + (fit ? " fit" : "") + '" data-a="' + k + '" role="button" tabindex="0" aria-label="Open ' + esc(a.name) + '\u2019s file. ' + CONDW[c] + '">' +
      '<span class="o-tab">' + esc((a.code || first(k)).toUpperCase()) + '</span><span class="o-photo">' + face(k) + '<span class="o-clip" aria-hidden="true"></span>' + condChip(k, "stamped") + "</span>" +
      '<div class="onm">' + esc(first(k)) + "</div>" + badges(k) +
      (fit ? '<div class="fit">\u2713 Right person</div>' : "") + '<button type="button" class="sendbtn" data-send="' + k + '" aria-label="Send ' + esc(a.name) + '">Send</button></div>';
  }

  // drag an officer's file onto the case (or just tap it). While a file is being dragged, a small chip on the case shows the preview.
  function dragSend(id, onSend) {
    const zone = $("dropzone");
    document.querySelectorAll(".otile[data-a]").forEach(function (t) {
      const k = t.getAttribute("data-a");
      let st = null, ghost = null, over = false;
      const isOver = function (e) { const r = zone.getBoundingClientRect(); return e.clientX > r.left && e.clientX < r.right && e.clientY > r.top && e.clientY < r.bottom + 20; };
      const sb = t.querySelector(".sendbtn"); if (sb) sb.onclick = function (e) { e.stopPropagation(); FEEL.buzz("drop"); if (window.SFX && SFX.paper) SFX.paper(); onSend(k); };
      t.addEventListener("pointerdown", function (e) { if (e.target.closest(".sendbtn")) return; e.preventDefault(); st = [e.clientX, e.clientY]; try { t.setPointerCapture(e.pointerId); } catch (er) {} });
      t.addEventListener("pointermove", function (e) {
        if (!st) return; const dx = e.clientX - st[0], dy = e.clientY - st[1];
        if (!ghost && Math.hypot(dx, dy) > 10) { ghost = t.cloneNode(true); ghost.classList.add("ghost"); ghost.removeAttribute("data-a"); document.body.appendChild(ghost); t.classList.add("lifted"); setDragChip(bestFor(id, k)); if (window.SFX && SFX.paper) SFX.paper(); }
        if (ghost) { const r = t.getBoundingClientRect(); ghost.style.left = (r.left + dx) + "px"; ghost.style.top = (r.top + dy) + "px"; ghost.style.width = r.width + "px"; const o = isOver(e); if (o !== over) { over = o; zone.classList.toggle("hot", o); if (o) FEEL.buzz("tap"); } }
      });
      const end = function (e, cancel) {
        if (!st) return; const dragged = !!ghost, hit = dragged && !cancel && isOver(e); st = null; t._dragged = dragged;
        if (ghost) { ghost.remove(); ghost = null; } t.classList.remove("lifted"); zone.classList.remove("hot"); setDragChip(null);
        if (cancel) return;
        if (!dragged) return; // a plain tap opens the file on click (below), so the tap can't land on the open file
        if (hit) { FEEL.buzz("drop"); if (window.SFX && SFX.paper) SFX.paper(); onSend(k); }
      };
      t.addEventListener("click", function (e) { if (e.target.closest(".sendbtn") || t._dragged) { t._dragged = false; return; } officerFile(k, function () { onSend(k); }); });
      t.addEventListener("dragstart", function (e) { e.preventDefault(); });
      t.addEventListener("pointerup", function (e) { end(e, false); });
      t.addEventListener("pointercancel", function (e) { end(e, true); });
      t.addEventListener("keydown", function (e) { if (e.target === t && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); officerFile(k, function () { onSend(k); }); } });
    });
  }
  // the operation: the case on top, the officers' files in a tray below
  function pickAgent(id) {
    const s = CASES()[id];
    const free = S.roster.filter(function (k) { return !S.used[k]; });
    if (showFitMark()) free.sort(function (x, y) { return (AG(y).good.indexOf(id) >= 0) - (AG(x).good.indexOf(id) >= 0); });
    free.splice(3);
    const lt = late(id);
    const showFit = S.day === 1 && !S.fitTip && S.tips && PREFS.get("tips") && !/[?&]nocoach=1/.test(location.search);
    if (showFit) S.fitTip = true;
    const fitTip = showFit ? '<div class="tip ashtip" id="fittip" data-tip="fit"><b>Ash</b><span>Who you send matters more than the plan. Read their file before you choose.</span><button type="button" class="tipx" data-tipx="fit" aria-label="Dismiss tip">Got it</button></div>' : "";
    render('<div data-screen="officer-pick"><div class="casefile manila" id="dropzone"><span class="cftab">' + fileNo(id) + '</span><span class="cfstamp">SECRET</span>' + chead(id) + '<div class="casehead"><div class="kicker">' + esc(id === "sabotage" && S.belief ? (S.belief === "split" ? "Both ports, teams split" : S.belief.charAt(0).toUpperCase() + S.belief.slice(1)) : s.where) + " \u00b7 by " + hh(dueOf(id)) + (lt ? " \u00b7 " + lt + "h LATE" : "") + '</div><h2>' + esc(s.title) + '</h2><p class="brief">' + esc(s.brief) + (id === "sabotage" ? " <strong>You\u2019re defending: " + (S.belief === "split" ? "both sites" : S.belief) + ".</strong>" : "") + '</p>' + jobLine(id) + '<p class="redline">Source: <span class="redact">\u2588\u2588\u2588\u2588\u2588\u2588</span> \u00b7 Ref <span class="redact">\u2588\u2588\u2588\u2588</span> \u00b7 Seen by C only</p><div class="dropme">Drop a file here</div><span id="dragchip" class="chip odds dragchip" hidden aria-live="polite"></span></div></div>' + lesson(id, "agent") + fitTip +
      '<h3 class="question">Who do you send?</h3><div class="otray">' + free.map(function (k) { return officerTile(k, id); }).join("") + '</div><button class="linkbtn" id="back">Back to the desk</button></div>',
      "Tap a file to read it. Tap Send, or drag the file onto the case, to send them.");
    dragSend(id, function (k) { approach(id, k); });
    $("back").onclick = briefing;
    if (!showFit) MENU.coach("traits", "Each officer has <b>three traits</b>. Tap a file to read it. Tap <b>Send</b>, or drag the file onto the case, to send them.");
  }
  // round 5: before you send anyone, the plan screen says which other files would close (run out of time) while this one runs
  // round 5: the lifted case file also lists any other file that closes in the next 4 hours if nobody starts it
  function soonNote(id) {
    const L = remaining().filter(function (x) { return x !== id && dueOf(x) + EXPIRE > S.hour && dueOf(x) + EXPIRE <= S.hour + 4; });
    return L.length ? '<p class="dk-note dk-soon">\u23f1 Meanwhile: ' + L.map(function (x) { return esc(S.day === 2 ? window.AH2.titleOf(x) : CASES()[x].title) + " closes at " + hh(dueOf(x) + EXPIRE); }).join("; ") + " if nobody has started it.</p>" : "";
  }
  function closeWarn(id, ends) {
    const L = remaining().filter(function (x) { return x !== id && dueOf(x) + EXPIRE <= ends && dueOf(x) + EXPIRE > S.hour; });
    if (!L.length) return "";
    return '<p class="closewarn" role="note">\u23f1 This plan runs until ' + hh(ends) + ". " + L.map(function (x) { return "<b>" + esc(S.day === 2 ? window.AH2.titleOf(x) : CASES()[x].title) + "</b> closes at " + hh(dueOf(x) + EXPIRE); }).join(" and ") + (L.length > 1 ? "; they" : "; it") + " would count as lost.</p>";
  }
  // The plan screen: three plan cards and nothing else. Tap a card to choose it and a Send button opens under it.
  // Standard starts with nothing chosen (the star is flavour, not a default); Easy and Hard start on the officer's own pick.
  function approach(id, k) {
    const s = CASES()[id];
    let sel = showPick() ? recIdx(id, k) : -1, kit = null, kitOpen = false, drawn = false;
    if (showPick() && sel < 0) sel = s.approaches.findIndex(function (a) { return !lockOf(a); });
    const draw = function () {
      const rec = recIdx(id, k), fails = (D.FAILS || {})[id] || [];
      const opts = s.approaches.map(function (a, i) {
        const lk = lockOf(a), locked = !!lk, on = sel === i && !locked;
        const h = hoursFor(k, a, kit), ends = Math.min(24, S.hour + h);
        const card = '<button class="card appr' + (on ? " sel" : "") + (locked ? " locked" : "") + '" data-i="' + i + '"' + (locked ? " disabled" : ' aria-pressed="' + on + '"') + '><div class="t">' + (locked ? "\ud83d\udd12 " : "") + esc(a.t) + '</div><p style="margin:0">' + esc(a.d) + "</p>" +
          (lk === "pm" ? '<div class="chips"><span class="chip risk-high">Needs No.10 trust ' + a.pm + " (now " + S.meters.capital + "/100)</span></div>" :
            lk === "svc" ? '<div class="chips"><span class="chip risk-high svclock">Won\u2019t go \u00b7 Service ' + svc() + "/100, needs " + SVC_LOW + '</span></div><div class="refuse">' + esc(first(k)) + ": \u201c" + REFUSE + "\u201d</div>" : locked ? '<div class="lockwhy">' + lockHint(a) + "</div>" :
            '<div class="chips">' + oddsChip(oddsFor(id, k, a, kit)) + '<span class="chip time' + (ends > dueOf(id) ? " over" : "") + '">\u23f1 ' + h + "h</span>" + (a.pm ? '<span class="chip pmchip">No.10 signed off</span>' : "") + (flyOn() ? '<span class="chip fly">The team\u2019s flying</span>' : "") + (showPick() ? (i === rec ? '<span class="chip rec">\u2605 ' + first(k) + "\u2019s pick</span>" : on ? '<span class="chip risk-high">Overrules ' + first(k) + "</span>" : "") : "") + (S.day === 3 ? window.AH3.chips(id, k, a) : "") + "</div>" + failLine(a.loss, fails[i] || "Nothing goes to plan.", kit)) + "</button>";
        const send = on ? closeWarn(id, ends) + '<button type="button" class="btn primary sendbtn" id="go">Send ' + esc(first(k)) + "</button>" : "";
        return '<div class="plan' + (on ? " open" : "") + '">' + card + send + "</div>";
      }).join("");
      const kits = Object.keys(D.KIT).map(function (key) {
        const n = S.kit[key] || 0, on = kit === key;
        return '<button class="kit' + (on ? " on" : "") + '" data-kit="' + key + '"' + (n ? "" : " disabled") + '><span class="ki">' + D.KIT[key].icon + '</span><span class="kn">' + D.KIT[key].name + '</span><span class="kt">' + D.KIT[key].txt + '</span><span class="ks">' + (on ? "Packed" : "\u00d7" + n) + "</span></button>";
      }).join("");
      const kitRow = S.day === 1 ? "" : '<button type="button" class="kittoggle" id="kitt" aria-expanded="' + kitOpen + '">\ud83e\uddf3 Kit: ' + (kit ? D.KIT[kit].name : "none packed") + ' <span>' + (kitOpen ? "Hide" : "Pack one") + "</span></button>" + (kitOpen ? '<div class="kits">' + kits + "</div>" : "");
      render('<div data-screen="approach"><div class="ash-note card slimnote">' + face(k) + '<div class="note"><div class="who">' + esc(AG(k).name) + " " + condChip(k, "inline") + '</div><span class="tx">' + (S.stress[k] >= 4 ? "I can do it, C. Just not the loud way. I\u2019m running on empty." : showPick() && rec >= 0 ? "If it were me, I\u2019d go with \u2018" + esc(s.approaches[rec].t) + "\u2019." : "How do you want it played?") + "</span></div></div>" + lesson(id, "approach") +
        '<h3 class="question">How do they play it?</h3>' + kitRow + opts + (S.day === 2 && window.AH2 && AH2.boardThen && s.approaches.some(function (a) { return lockOf(a) === "needs" && canUnlock(a); }) ? '<button type="button" class="btn ghost" id="toboard">\ud83d\udccc Open the evidence board</button>' : "") +
        '<button class="linkbtn" id="back">Send someone else</button></div>',
        S.day === 1 ? "Tap a plan, then Send." : "", drawn);
      if (!drawn && window.VOICE && s.approaches.some(function (x) { return lockOf(x) === "svc"; })) setTimeout(function () { VOICE.caption(AG(k).code || first(k), REFUSE); }, 300);
      drawn = true;
      document.querySelectorAll("[data-i]").forEach(function (b) { b.onclick = function () { sel = +b.getAttribute("data-i"); draw(); const g = $("go"); if (g && g.scrollIntoView) g.scrollIntoView({ block: "nearest" }); }; });
      if ($("toboard")) $("toboard").onclick = function () { AH2.boardThen(function () { approach(id, k); }); };
      document.querySelectorAll("[data-kit]").forEach(function (b) { b.onclick = function () { const key = b.getAttribute("data-kit"); kit = kit === key ? null : key; draw(); }; });
      if ($("kitt")) $("kitt").onclick = function () { kitOpen = !kitOpen; draw(); };
      if ($("go")) $("go").onclick = function () { const g = $("go"); if (g.disabled) return; g.disabled = true; if (window.VOICE) VOICE.play("op_" + k + "_send" + (1 + Math.floor(rnd() * 3))); FEEL.slam("APPROVED", null, function () { (window.OPS ? OPS.run : resolve)(id, k, s.approaches[sel], kit); }); };
      $("back").onclick = function () { pickAgent(id); };
      // GT-B039: one explanation at a time, in one set of words. Ash's Day 1 tip already says it on the first plan screen, so the bubble waits for other screens.
      if (!(S.day === 1 && PREFS.get("tips") && id === "leak")) MENU.coach("plans", showExactPlan() ? "Each plan shows the chance of a <b>clean</b> success and of a <b>partial</b> one, its <b>hours</b>, and what happens <b>if it fails</b>. Tap a plan, then Send." : "Each plan shows how likely a <b>clean</b> success and a <b>partial</b> one are, its <b>hours</b>, and what happens <b>if it fails</b>. Tap a plan, then Send.");
    };
    draw();
  }
  function fold(delta) {
    const o = {}, add = function (k, v) { if (v) o[k] = (o[k] || 0) + v; };
    Object.keys(delta || {}).forEach(function (m) { const v = delta[m];
      if (m === "capital") add("capital", v); else if (m === "service") add("service", v);
      else if (m === "safety" || m === "secrecy") add("service", v * 0.7); else if (m === "trust") { add("mood", v); add("capital", v * 0.3); } });
    Object.keys(o).forEach(function (k) { o[k] = Math.round(o[k]); if (!o[k]) delete o[k]; });
    return o;
  }
  // what apply() really does to the meters for a delta (before the 0..100 clamp)
  function shape(delta) {
    const d2 = fold(delta);
    if (d2.service < 0) d2.service = Math.round(d2.service * 0.65); // setbacks bruise the Service; a run of them breaks it
    const lx = diff().lossX == null ? 1 : diff().lossX; // Easy 0.7: setbacks cost less, so a slow, careful week still keeps the chair; Standard may cost more
    if (lx !== 1) ["capital", "service"].forEach(function (m) { if (d2[m] < 0) d2[m] = Math.round(d2[m] * lx); });
    if (delta && delta.win) ["capital", "service"].forEach(function (m) { if (d2[m] < 0) delete d2[m]; }); // panel 6 v15: a clean win (caseDelta) costs nothing
    return d2;
  }
  function apply(delta) {
    const ch = {};
    const d2 = shape(delta);
    Object.keys(d2).forEach(function (m) { const before = S.meters[m] == null ? 55 : S.meters[m]; S.meters[m] = Math.max(0, Math.min(100, before + d2[m])); if (m !== "mood" && S.meters[m] !== before) ch[m] = S.meters[m] - before; });
    if (window.FUN && FUN.track) FUN.track(S); // QA round 3: every change counts for "trust", not only the ones the top bar shows
    return ch;
  }
  // the painted vignette for an outcome: case-specific art on success, otherwise by result
  function vignette(id, res) { const art = CASES()[id].art; return '<div class="kbwrap"><img class="vignette" src="' + pic(art && res !== "loss" ? art : "v-" + res) + '" alt=""></div>'; }

  // Batch M: Hold and Pull out result cards say what the call itself cost and how the top bar moved, from the values applied
  // Batch O: on Hard the live-op call and its result show no percentage (the same way Hard hides Ash's default).
  // panel 6 v9 (Wayne): the odds words are gone; the whole game shows risk as the same 5 dots (below), on every mode's live-op
  // line and Hold/Push buttons, and on Hard's plan cards and results. Exact percentages stay where they already showed.
  // panel 6 v7 (Wayne 15:31): the Hold/Push/trap buttons show risk as 5 dots, not odds words. Filled dots = chance of failure,
  // 1 = lowest risk. Levels by the chance it works: 70+ = 1, 55-69 = 2, 40-54 = 3, 25-39 = 4, under 25 = 5. A Hold is at most
  // 85% (never risk-free). The bands are 15 wide and Push is 14 below Hold, so ops.js nudges Push a step when they would match.
  const RISK = [80, 60, 40, 20]; // the chance it works at or above which each dot count starts (round 4: was 70/55/40/25)
  // round 4 (Wayne): even bands by the chance it fails: 1 dot up to 20%, 2 up to 40%, 3 up to 60%, 4 up to 80%, 5 above 80%
  function riskLevel(p) { let i = 0; while (i < RISK.length && p < RISK[i]) i++; return i + 1; }
  function riskDots(n) { return "\u25cf".repeat(n) + "\u25cb".repeat(5 - n); }
  function riskTag(n) { return '<span class="riskdots" role="img" aria-label="risk ' + n + ' of 5">' + riskDots(n) + "</span>"; }
  // round 8 (B3): a modifier in plain words, no % ("Helps a lot at the barrier"); the exact number stays in Show the maths
  function effTx(v, where) { return (v >= 0 ? "Helps" : "Hurts") + (Math.abs(v) >= 10 ? " a lot" : "") + (where ? " " + where : ""); }
  // GT-B019: one word-band scale for the whole game (plan chips, drag chip, result cards, Act 2): Long shot / Even / Good chance
  function chanceTx(p) { return previewBand(p); }
  const sgn = function (n) { return n > 0 ? "+" + n : n < 0 ? "\u2212" + Math.abs(n) : "\u00b10"; };
  // panel 6 v11 (AAR item 7): the officer's own pronouns on the result card, never "they" for one person
  // (same people as ops.js W.pron: Ada she/her, Hollis he/his; anyone else, e.g. Sam, by name)
  const PRO = { macrae: ["she", "her", "her"], pryce: ["he", "him", "his"], hartley: ["he", "him", "his"], ada: ["she", "her", "her"], hollis: ["he", "him", "his"] };
  function pro(k, i) { const n = first(k); return (PRO[k] || [n, n, n + "\u2019s"])[i]; }
  // independent possessive for a named officer: his, hers, or Sam's (never "their" for one person)
  function poss(k) { const p = (PRO[k] || [])[2]; return p === "her" ? "hers" : p || (first(k) + "\u2019s"); }
  // panel 6 v14 (Wayne): the live-op result card says each thing once. One headline line for the call ("Hold worked. Chance it works 55% → 71%. Gareth safe."; on Standard a word band, on Hard the risk dots; a pull-out has no chance line),
  // the BECAUSE reasons, one result line with the real top-bar totals, the officer chips, and a "Show the maths" disclosure with
  // the breakdown (the full numbers may still appear there). The old "Your call" box, sums box and top-bar box are gone.
  // QA round 4: what the radio call itself did to the odds, so "Odds A% -> B%" lists every step from A to B
  const sgnPct = function (v) { return (v > 0 ? "+" : "\u2212") + Math.abs(v) + "%"; };
  function callParts(L) {
    return [[{ push: "pushing", hold: "holding" }[L.choice] || "your call", L.mod || 0], ["signs of a trap", L.trapMod || 0], ["what was happening on the ground", L.ground || 0]].filter(function (x) { return x[1]; });
  }
  function opCallLine(op, k, res) {
    if (!op.hold && !op.abort && !op.push) return "";
    const L = S.lastOp || {}, nm = esc(first(k));
    const odds = function () {
      // Standard: the same word bands as the plan chips, never an exact %. Easy and Hard keep the figures (Wayne, 29 Nov: Hard shows %, like its plan chips, not risk dots). The full working is in Show the maths.
      if (!showExactPlan()) {
        if (L.base == null) return previewBand(L.odds) + ".";
        const b = previewBand(L.base), a = previewBand(L.odds);
        return b === a ? "Clean chance stayed: " + b + "." : "Clean chance: " + b + " \u2192 " + a + ".";
      }
      return L.base == null ? "Clean chance " + cleanOf(L.odds) + "%." : cleanOf(L.base) === cleanOf(L.odds) ? "Clean chance stayed " + cleanOf(L.odds) + "%." : "Clean chance " + cleanOf(L.base) + "% \u2192 " + cleanOf(L.odds) + "% (the working is under Show the maths).";
    };
    let what;
    // A pull-out never rolls the plan, so a chance or a risk rating on this line is confusing. Just say they came home.
    if (op.abort) what = "Pulled out. " + nm + " safe, no stress.";
    else if (op.hold) what = { win: "Hold worked.", mixed: "Hold: partly done.", loss: "Hold, and it went wrong." }[res] + " " + odds() + " " + (res !== "loss" ? nm + " safe." : op.trap && L.wounded ? nm + " wounded by the trap." : L.soft ? nm + " safe; losses halved." : nm + " safe.");
    else what = { win: !L.gain ? "Push paid off, but the top bar was already full." : L.floor ? "Push paid off: gains \u00d7" + OPT.push.winX + ", topped up to the least a pushed win pays." : L.capped ? "Push paid off: gains \u00d7" + OPT.push.winX + ", No.10 trust stopped at +" + OPT.push.winCap.capital + "." : "Push paid off: gains \u00d7" + OPT.push.winX + ".", mixed: "Push: partly done, nothing extra.", loss: "Push failed." }[res] + " " + odds() + (res === "loss" ? " " + nm + "\u2019s cover " + (L.burned ? "blown." : "held.") : ""); // QA round 4: "tired" is said once, in the story line
    return '<p class="opcall">' + what + "</p>";
  }
  // the result line: the top bar's own totals for this case (Service includes officer stress and loyalty)
  function resultLine(dt, dv) {
    const one = function (lab, d) { return '<span class="' + (d > 0 ? "up" : d < 0 ? "down" : "") + '">' + lab + " " + (d ? sgn(d) : "unchanged") + "</span>"; };
    return '<p class="oresult" aria-label="Top bar: No.10 trust ' + (dt ? sgn(dt) : "unchanged") + ", Service " + (dv ? sgn(dv) : "unchanged") + '">' + one("No.10 trust", dt) + " \u00b7 " + one("Service", dv) + "</p>";
  }
  // QA round 4: the odds in full on the result card. Every step from the officer's starting chance to the final odds, so the
  // numbers add up exactly: start, each listed factor, the 5-92% limit if it bit = the odds before the call; then the call's steps.
  const ODDS_LAB = { "Right for the job": "Right officer for the job" };
  function oddsSteps(L, k) {
    const W = L.why || { base: L.base, parts: [] }, st = [[esc(first(k)) + " on this plan", W.base]].concat(W.parts.map(function (p) { return [esc(ODDS_LAB[p[0]] || p[0]), p[1]]; }));
    const sum = st.reduce(function (t, x) { return t + x[1]; }, 0); if (L.base !== sum) st.push(["the " + (L.base > sum ? "5" : "92") + "% limit", L.base - sum]);
    return st;
  }
  function oddsNote(L, k, abort) {
    const st = oddsSteps(L, k), cp = abort ? [] : callParts(L);
    const fin = abort ? L.base : L.odds, out = "Chance it works: " + st.map(function (x, i) { return i ? x[0] + " " + sgnPct(x[1]) : x[0] + " " + x[1] + "%"; }).join(", ") + (st.length > 1 ? " = " + L.base + "%" : "") + (abort ? " when you pulled out." : cp.length ? " before the call; " + cp.map(function (x) { return x[0] + " " + sgnPct(x[1]); }).join(", ") + " = " + L.odds + "%." : " before the call, and the call kept them there."); return out + " Of that, a clean success is " + cleanOf(fin) + "% and a partial " + partOf(fin) + "%.";
  }
  // Show the maths: each gauge's parts add up to the result line
  function mathsBox(M, cc, op, k) {
    const L = S.lastOp || {}, lab = { hold: "holding", push: "pushing", abort: "pulling out" }[cc] || "your call";
    const row = function (name, tot, parts) {
      parts = parts.filter(function (x) { return x[0]; });
      return '<p class="' + (tot > 0 ? "up" : tot < 0 ? "down" : "") + '"><b>' + name + ":</b> " + (parts.length > 1 ? parts.map(function (x) { return "<span>" + x[1] + " " + sgn(x[0]) + "</span>"; }).join(", ") + " <span>= " + (tot ? sgn(tot) : "no change") + "</span>" : parts.length ? "<span>" + parts[0][1] + " " + sgn(tot) + "</span>" : "unchanged") + "</p>";
    };
    // QA round 4: each part is what it meant to do (the case as the game shapes it, the call's price, No.10's thanks), the
    // officers' morale, and then whatever the top bar's 0-100 limit took off, so the parts always add up to the result line
    const w = M.want || {}, x = M.extra || {}, bk = M.back || 0, dt = M.dt, dv = M.dv, cT = w.capital || 0, pT = x.capital || 0, cS = w.service || 0, pS = x.service || 0, mo = M.mor || 0;
    const rows = row("No.10 trust", dt, [[cT, "the case"], [pT, lab], [bk, "No.10 heard about it"], [dt - cT - pT - bk, "the top bar\u2019s 0\u2013100 limit"]]) +
      row("Service", dv, [[cS, "the case"], [pS, lab], [mo, "officers\u2019 stress and loyalty"], [dv - cS - pS - mo, "the top bar\u2019s 0\u2013100 limit"]]);
    const notes = [];
    if (S.diff !== "hard" && L.base != null) notes.push(oddsNote(L, k, !!op.abort));
    if (S.diff !== "hard" && op.push && L.res === "loss") notes.push("The chance " + esc(first(k)) + "\u2019s cover would be blown was " + L.burnP + "%.");
    if (L.capped) notes.push("A pushed win triples the plan\u2019s gains, but No.10 trust from one case stops at +" + OPT.push.winCap.capital + ".");
    if (L.floor) { const wm = op.push ? OPT.push.winMin : OPT.hold.winMin; notes.push("A " + (op.push ? "pushed" : "held") + " win always pays at least No.10 trust +" + wm.capital + " and Service +" + wm.service + "."); }
    if (bk) notes.push("Closed cases win the Prime Minister back.");
    if (dt - cT - pT - bk || dv - cS - pS - mo) notes.push("The top bar runs from 0 to 100: anything past either end is lost.");
    return '<details class="maths"><summary>Show the maths</summary><div class="sums">' + rows + "</div>" + notes.map(function (t) { return '<p class="mnote">' + t + "</p>"; }).join("") +
      '<p class="mnote">' + SVC_NOTE.trim() + ' <button type="button" class="linkbtn svchelp" data-svchelp="1">How Service works</button></p></details>';
  }
  // GT story audit: the one place the roll becomes a result, and what the radio may say before the result card does
  const rollRes = function (odds, r) { return r < odds * 0.7 ? "win" : r < odds ? "mixed" : "loss"; };
  function rollOutcome(id, k, a, kitId, trap, choice, roll) {
    if (choice === "abort" || wrongSiteOf(id)) return "loss";
    const T = opTerms(id, k, a, kitId, !!trap); return rollRes(T[choice === "push" ? "push" : "hold"].odds, roll);
  }
  const wrongSiteOf = function (id) { return id === "sabotage" && S.belief && S.belief !== sab().truth && S.belief !== "split"; };
  // the delta a case's result puts through apply() (before the radio call's own price): one place, used by resolve() and the
  // buttons' worst cases (opLoss), so what the button says is what happens
  function caseDelta(id, k, a, kitId, op, res) {
    op = op || {};
    if (op.abort) return {}; // a clean exit: the Service holds steady, the case is simply lost
    const kitD = kitId ? D.KIT[kitId] || {} : {}, wrongSite = wrongSiteOf(id);
    let delta = a[res];
    const wx = res === "win" ? (op.push ? OPT.push.winX : op.hold ? OPT.hold.winX || 1 : 1) : 1;
    if (wx !== 1) { delta = {}; Object.keys(a.win).forEach(function (m) { delta[m] = a.win[m] > 0 ? a.win[m] * wx : a.win[m]; }); } // a win: Push x3 (the long shot pays big)
    if (res === "loss" && kitD.soft) { delta = {}; Object.keys(a.loss).forEach(function (m) { delta[m] = Math.round(a.loss[m] / 2); }); }
    else if (res === "loss" && op.hold && !wrongSite && OPM.holdLossX(!!op.trap) !== 1) { const x = OPM.holdLossX(!!op.trap); delta = {}; Object.keys(a.loss).forEach(function (m) { delta[m] = Math.round(a.loss[m] * x); }); } // held back: the plan's losses x0.5 (rounded)
    else if (res === "loss" && op.push && !wrongSite && OPM.pushLossX() !== 1) { const x = OPM.pushLossX(); delta = {}; Object.keys(a.loss).forEach(function (m) { delta[m] = Math.round(a.loss[m] * x); }); }
    // Good tradecraft keeps the Service healthy: the right officer on the plan they recommend steadies it, a mismatch drains it.
    const fitK = AG(k).good.indexOf(id) >= 0, recK = recIdx(id, k) === CASES()[id].approaches.indexOf(a);
    const craft = res === "loss" ? (fitK ? 0 : -6) : (fitK ? 1 : -4) + (recK ? 2 : 0);
    delta = Object.assign({}, delta); delta.service = (delta.service || 0) + craft;
    // panel 6 v15 (Wayne): a clean win never shows a loss. Some plans trade No.10 trust or secrecy for public goodwill (the
    // Embassy route: trust +8, No.10 \u22126, secrecy \u221210), and a mismatched officer drains Service; on a win shape() keeps
    // No.10 trust and Service at zero or better (the goodwill still lands). Partials and losses keep the real costs.
    // GT-B015: a pushed (or held) win is exactly winX times the plan's own win as the top bar shows it (it read "4 -> 11"
    // because x3 was applied before the rounding): the shown plan gain is the one that gets multiplied
    if (res === "win" && wx !== 1) { const plain = fold(caseDelta(id, k, a, kitId, {}, "win")), got = fold(delta);
      ["capital", "service"].forEach(function (m) { if ((plain[m] || 0) > 0) { const want = plain[m] * wx; if ((got[m] || 0) !== want) delta[m] = (delta[m] || 0) + want - (got[m] || 0); } }); }
    if (res === "win") Object.defineProperty(delta, "win", { value: true });
    // QA round 4 (Wayne's TestFlight shot): a pushed win on a plan whose gains are off the top bar (the Embassy route) showed
    // "gains x3" with both meters unchanged. A pushed win now always pays at least OPT.push.winMin on the top bar.
    // Wayne (29 Nov, decision 4): a held win pays a small positive too (the Embassy route's Hold best case used to change nothing)
    const wmin = op.push ? OPT.push.winMin : op.hold ? OPT.hold.winMin : null;
    // GT-B042: the minimum is on the top bar, which also carries the officer's new loyalty and stress (serviceMorale), so a tired officer's
    // win tops the case up by what the morale takes away and the bar itself still moves by at least the minimum, as the Best case says
    if (res === "win" && wmin) { const f = fold(delta), mor = op.push || op.hold ? serviceMorale(id, k, a, kitId, op, "win") : 0, mn = { capital: wmin.capital, service: Math.max(0, wmin.service - mor) }; let up = false;
      ["capital", "service"].forEach(function (m) { if ((f[m] || 0) < mn[m]) { delta[m] = (delta[m] || 0) + mn[m] - (f[m] || 0); up = true; } });
      if (up) Object.defineProperty(delta, "floor", { value: true }); }
    // Wayne (29 Nov, decision 2): ×3 on a big trust win was +42 in a day, so No.10 trust from one pushed win stops at OPT.push.winCap
    // (about half). The other meters still triple; the card and the Best case say so.
    const wcap = op.push && res === "win" ? OPT.push.winCap : null;
    if (wcap) { const f = fold(delta); if ((f.capital || 0) > wcap.capital) { delta.capital = (delta.capital || 0) - (f.capital - wcap.capital); Object.defineProperty(delta, "capped", { value: true }); } }
    // GT-B041 / Wayne (1 Dec): a partial (a held or pushed plan that came off, but not cleanly) always costs less than the same call's failure,
    // which is the Worst case the button shows: on every top-bar meter where the failure costs something, the partial costs at least one point
    // less (a failure of 1 becomes a partial of 0). A Hold loss is halved but a plain partial was not, so a partial could be the worse of the two.
    // Compared in top-bar terms, the way opLoss() states the Worst case: the case as shape() (what apply() does) + the call's own price + the
    // officer's morale on the Service. The case part is topped up a point at a time until the partial's total clears the failure's.
    if (res === "mixed" && (op.hold || op.push)) {
      const worstD = shape(caseDelta(id, k, a, kitId, op, "loss")), lossPay = callPrice(op, "loss"), partPay = callPrice(op, "mixed");
      const morL = serviceMorale(id, k, a, kitId, op, "loss"), morP = serviceMorale(id, k, a, kitId, op, "mixed");
      ["capital", "service"].forEach(function (m) {
        const lossTot = (worstD[m] || 0) + (lossPay[m] || 0) + (m === "service" ? morL : 0), want = lossTot < 0 ? lossTot + 1 : lossTot;
        for (let i = 0; i < 200 && (shape(delta)[m] || 0) + (partPay[m] || 0) + (m === "service" ? morP : 0) < want; i++) { delta[m] = (delta[m] || 0) + 1; Object.defineProperty(delta, "bounded", { value: true, configurable: true }); }
      });
    }
    return delta;
  }
  // the officer's stress and loyalty after a result (GT-B042: the top-bar Service includes them through svcMor(), so a Best or Worst case that
  // leaves them out is not what the bar then does). Pure: nothing is written; resolve() writes the answer and opLoss/opGain price it.
  function officerShift(id, k, a, kitId, op, res) {
    const cc = op.push ? "push" : op.hold ? "hold" : op.abort ? "abort" : null, kitD = op.abort ? { soft: true } : kitId ? D.KIT[kitId] : {};
    const over = recIdx(id, k) !== CASES()[id].approaches.indexOf(a), st0 = S.stress[k], lo0 = S.loyal[k], worked = st0 >= 4, wrongSite = wrongSiteOf(id);
    const planStress = kitD.calm || (AG(k).quirk === "steady" && a.risk === "high") ? 0 : a.stress;
    const O = cc ? OPM.officer(cc, res, !!op.trap) : { stress: 0, lossStress: 1, plan: true, loyal: 0, wound: true, signOff: true, tired: false };
    // Batch M: a pull-out is a clean exit, as the button says: no wound and no stress. op-balance: and +1 loyalty for having their back
    return { O: O,
      stress: op.abort ? st0 : clamp5(st0 + (O.plan ? planStress : 0) + O.stress + (res === "loss" && !kitD.soft && !wrongSite ? O.lossStress : res === "win" ? -1 : 0)),
      loyal: op.abort ? clamp5(lo0 + O.loyal) : clamp5(lo0 + (res === "loss" ? -1 : res === "win" && a.risk === "low" ? 1 : 0) - (over ? 1 : 0) - (worked ? 1 : 0)) };
  }
  // how far the top-bar Service moves because of that officer's new loyalty and stress (the same sum as svcMor()). A failed Push may also burn
  // the cover, or a stress of 5 sends the officer home: then they leave the team and their share of the morale goes with them.
  function moraleMove(k, sh, gone) {
    if ((S.roster || []).indexOf(k) < 0) return 0;
    const part = function (l, st) { return (l - 3) * 2 - Math.max(0, st - 3) * 2; };
    return (gone ? 0 : part(sh.loyal, sh.stress)) - part(S.loyal[k] == null ? 3 : S.loyal[k], S.stress[k] || 0);
  }
  function serviceMorale(id, k, a, kitId, op, res) {
    // A failed Push may lose the officer (cover burned, or a stress of 5 sends them home): then their share of the morale leaves with them, which
    // can raise the Service. The Worst case never counts on that: it is the worse of the two, so the bar can only do as well or better.
    const sh = officerShift(id, k, a, kitId, op, res), stay = moraleMove(k, sh, false);
    return res === "loss" && !op.hold && !op.abort ? Math.min(stay, moraleMove(k, sh, true)) : stay;
  }
  // the radio call's own price, paid straight onto the meters
  function callPrice(op, res) {
    const choice = op.abort ? "abort" : op.hold ? "hold" : op.push ? "push" : null;
    return choice ? (OPM.callPrice(choice, res, !!op.trap) || {}) : {};
  }
  // the on-screen meters (No.10 trust, Service) if this call fails: the case's losses as apply() shapes them, plus the call's price
  function opLoss(id, k, a, kitId, choice, trap) {
    const op = { push: choice === "push", hold: choice === "hold", abort: choice === "abort", trap: !!trap }, d = shape(caseDelta(id, k, a, kitId, op, "loss")), x = callPrice(op, "loss");
    return { capital: (d.capital || 0) + (x.capital || 0), service: (d.service || 0) + (x.service || 0) + serviceMorale(id, k, a, kitId, op, "loss") };
  }
  // panel 6 item 2: the on-screen meters if this call wins (or only partly works), the same way: the case's result as
  // apply() shapes it (a pushed win x3), plus the call's own price. Used by the buttons' Best case and the meanings panel.
  function opGain(id, k, a, kitId, choice, trap, res) {
    const op = { push: choice === "push", hold: choice === "hold", abort: choice === "abort", trap: !!trap }, d = shape(caseDelta(id, k, a, kitId, op, res || "win")), x = callPrice(op, res || "win");
    const bk = choice !== "abort" && S.day >= 4 ? NO10_BACK[res || "win"] || 0 : 0; // QA round 4: from Day 4, No.10's thanks for a closed case is part of the best case
    return { capital: (d.capital || 0) + (x.capital || 0) + bk, service: (d.service || 0) + (x.service || 0) + serviceMorale(id, k, a, kitId, op, res || "win") };
  }
  function resolve(id, k, a, kitId, op) {
    if (S.done[id]) return; // a case closes once: a second tap while the result is showing changes nothing
    op = op || {};
    const t0 = score(S.meters.capital), v0 = svc(), mor0 = svcMor(); // Batch M: the top bar before this case, for the Hold/Pull out result line
    const cc = op.push ? "push" : op.hold ? "hold" : op.abort ? "abort" : null, trapOn = !!op.trap && (op.push || op.hold);
    // on a trap: cut and capped (opmodel.js); trapMod is what the trap actually took off, so the card's sums add up
    // panel 6 v2: the chance comes from opmodel.js, exactly as the buttons said; op.mod becomes what the call itself changed
    const why0 = oddsParts(id, k, a, kitId); // QA round 4: the starting odds' parts, read before the officer's stress moves
    const base0 = oddsFor(id, k, a, kitId) + (op.push || op.hold ? driftOf(id, k) : 0), cl95 = function (x) { return Math.max(5, Math.min(95, Math.round(x))); };
    const callOdds = op.push || op.hold ? OPM.odds(cc, base0, false) : null, trapOdds = callOdds == null ? null : OPM.odds(cc, base0, trapOn);
    if (callOdds != null) op.mod = callOdds - cl95(base0);
    const trapMod = trapOn ? trapOdds - callOdds : 0;
    S.lastWhy = { id: id, k: k, fit: AG(k).good.indexOf(id) >= 0, rec: recIdx(id, k) === CASES()[id].approaches.indexOf(a), parts: oddsParts(id, k, a, kitId).parts.concat(cc && S.diff !== "hard" ? [] : op.mod ? [[op.push ? "Pushed on" : op.hold ? "Held: the trail cooled" : "Your call on the radio", op.mod]] : []).concat((!cc || S.diff === "hard") && trapMod ? [["Signs of a trap", trapMod]] : []).concat((!cc || S.diff === "hard") && (op.push || op.hold) && driftOf(id, k) ? [["What was happening on the ground", driftOf(id, k)]] : []) }; // QA round 4: off Hard, a live op's call, trap and drift are listed on the Odds line instead (Hard's line has dots, not numbers)
    const s = CASES()[id], kitD = op.abort ? { soft: true } : kitId ? D.KIT[kitId] : {}, raw = oddsFor(id, k, a, kitId), drift = op.push || op.hold ? driftOf(id, k) : 0, odds = trapOdds != null ? trapOdds : cl95(raw + drift + (op.mod || 0)), hrs0 = hoursFor(k, a, kitId), hrs = op.abort ? Math.max(1, Math.round(hrs0 / 2)) : hrs0, r0 = rnd() * 100, r = op.roll != null ? op.roll : r0; // GT-B007: a live op's roll is made when it starts
    let res = rollRes(odds, r);
    if (op.abort) res = "loss";
    const wrongSite = wrongSiteOf(id);
    if (wrongSite) res = "loss"; // the wrong site: the real target goes dark whatever happens where we were
    if (window.__SPY_FORCE__) res = window.__SPY_FORCE__;
    const delta = caseDelta(id, k, a, kitId, op, res); // before the officer's stress and loyalty move (the officer's own pick is read from them)
    const sh = officerShift(id, k, a, kitId, op, res); // read here, with the same odds the buttons used (spending the 'flying' bonus below can change which plan the file recommends)
    if (flyOn()) S.flyDay = S.day; // the +5% is spent on the first plan sent today (QA round 4: after caseDelta, so the officer's own pick, and the Best case built on it, read the same odds the buttons did)
    if (kitId && !op.abort) S.kit[kitId]--; // GT-B018: pulled out before it was used: the kit item stays in the bag
    const st0 = S.stress[k], lo0 = S.loyal[k], over = recIdx(id, k) !== s.approaches.indexOf(a), worked = st0 >= 4;
    const fitK = AG(k).good.indexOf(id) >= 0, recK = !over; // for the log (the Service side is in caseDelta)
    S.styles = S.styles || { low: 0, med: 0, high: 0 }; S.styles[a.risk]++;
    // what the radio call does to the officer (opmodel.js). No call (a case resolved straight off): the old rules. One function (officerShift),
    // so the buttons' Best and Worst case (opGain / opLoss) and this result move the officer, and so the Service bar, the same way.
    const O = sh.O;
    S.stress[k] = sh.stress; S.loyal[k] = sh.loyal;
    const want = shape(delta); // QA round 4: what the case meant to move, before the 0-100 limit (Show the maths lists the limit on its own)
    const ch = apply(delta), gain = (ch.capital || 0) > 0 || (ch.service || 0) > 0;
    // the price of the radio call, exactly as the button said
    const extra = callPrice(op, res);
    const paid = {};
    Object.keys(extra).forEach(function (m) { const b = S.meters[m] == null ? 55 : S.meters[m]; S.meters[m] = Math.max(0, Math.min(100, b + extra[m])); const d = S.meters[m] - b; paid[m] = d; if (d) ch[m] = (ch[m] || 0) + d; });
    const back = no10Back(res, ch);
    const burnP = OPM.burn(!!op.trap, st0);
    S.lastOp = cc ? { choice: cc, odds: odds, base: Math.max(5, Math.min(95, raw)), drift: drift, res: res, extra: extra, paid: paid, back: back, trap: !!op.trap, trapMod: trapMod, burnP: Math.round(burnP * 100), loyal: op.abort ? S.loyal[k] - lo0 : 0, soft: res === "loss" && op.hold && !wrongSite && !kitD.soft && OPM.holdLossX(!!op.trap) !== 1,
      mod: op.mod || 0, ground: op.push || op.hold ? cl95(raw + drift) - raw : 0, gain: gain, floor: !!delta.floor, capped: !!delta.capped, why: why0 } : null;
    S.done[id] = res; S.used[k] = true; S.sent = S.sent || {}; S.sent[k] = (S.sent[k] || 0) + 1; advance(hrs);
    if (res === "win") { S.vet = S.vet || {}; S.vet[k] = (S.vet[k] || 0) + 1; }
    if (window.FUN) FUN.xp(k, res);
    let head = s.head[res], note = "";
    if (id === "sabotage") {
      if (S.belief === sab().truth) note = "You read it right: " + sab().decoy + " was bait.";
      else if (S.belief === "split") note = "Hedging thinned the " + sab().decoy + " team, but " + sab().truth + " was covered.";
      else { note = sab().decoy + " was bait. While we watched " + (S.belief && S.belief !== "none" ? S.belief : "the wrong port") + ", " + sab().truth + " went dark."; head = "Blackout at " + sab().truth + " data hub; " + sab().decoy + " \u2018a decoy\u2019, say insiders"; }
    }
    if (S.day === 2) note = (note + " " + window.AH2.afterCase(id, res)).trim();
    if (S.day === 3) note = (note + " " + window.AH3.afterCase(id, res)).trim();
    if (S.day >= 4) note = (note + " " + window.AH4.afterCase(id, res)).trim();
    // the mole's slip: a small wrong detail in their debrief
    const slip = k === S.mole && S.accused !== S.mole && D.AGENTS[k] ? D.AGENTS[k].slip : "";
    if (cc) { S.echoes = (S.echoes || []).concat([{ day: S.day, id: id, k: k, c: cc, res: res, trap: !!op.trap, where: s.where, title: s.title, dt: ch.capital || 0 }]).slice(-24); }
    S.heads.push(head); S.log.push({ opc: cc || undefined, id: id, k: k, res: res, appr: a.t + (kitId && D.KIT[kitId] ? " + " + D.KIT[kitId].name.toLowerCase() : ""), slip: !!slip, head: head, fit: fitK, rec: recK, fitMain: S.day === 1 && res === "loss" && !fitK || undefined }); S.craft = (S.craft || []).concat([(fitK ? 0.7 : 0) + (recK ? 0.3 : 0)]);
    const nm = first(k);
    let line = { win: nm + " pulled it off. Clean. Nobody will ever know.", mixed: nm + " got it done, but not cleanly. There will be questions.", loss: "It went wrong. " + nm + " is out \u2014 just \u2014 and badly shaken." }[res];
    if (op.trap && !op.abort) line = (res === "loss" ? "It was a trap. They were waiting. " : "It was a trap, and " + nm + " slipped it anyway. ") + line;
    if (op.abort) line = op.trap ? "You pulled " + nm + " out. It was a trap: they were waiting. The case is lost, but " + nm + " walked home." : "You pulled " + nm + " out before it closed in. The case is lost, but " + nm + " walked home.";
    if (wrongSite && !op.abort) line = nm + " watched " + S.belief.charAt(0).toUpperCase() + S.belief.slice(1) + " all night. Nothing came. The work was somewhere else.";
    // how the officer comes back: tired after a hard push, wounded after a loss, burned if a pushed loss went badly
    S.status = S.status || {}; const st1 = S.status[k];
    const burnRoll = window.__SPY_BURN__ != null ? window.__SPY_BURN__ : rnd();
    if (S.lastOp) { S.lastOp.burned = res === "loss" && op.push && burnRoll < burnP; }
    if (res === "loss" && op.push && burnRoll < burnP) { S.status[k] = "burned"; loseOfficer(k, "cover burned"); line += " Worse: " + nm + "\u2019s face is known now. " + pro(k, 2).charAt(0).toUpperCase() + pro(k, 2).slice(1) + " cover is burned for good."; }
    else if (wrongSite) { /* nobody came to the site we guarded: nothing to be hurt by */ }
    else if (res === "loss" && op.hold && O.wound) { S.status[k] = "wounded"; if (S.lastOp) S.lastOp.wounded = true; }
    else if (res === "loss" && op.hold) line = (op.trap ? "It was a trap. They were waiting. " : "") + "It went wrong, but holding kept " + nm + " out of it: " + pro(k, 0) + " came home in one piece."; // panel 6 v11: not "badly shaken" as well
    else if (res === "loss" && !op.abort) S.status[k] = "wounded";
    else if (op.push) { S.status[k] = S.status[k] === "wounded" ? "wounded" : "tired"; (S.tiredOn = S.tiredOn || {})[k] = S.day; }
    else if (res === "win" && S.status[k] === "tired") delete S.status[k];
    if (S.status[k] && S.status[k] !== st1 && S.status[k] !== "burned") line += " " + nm + " comes back " + statusName(k).toLowerCase() + ".";
    if (res === "loss" && !op.hold && !op.abort && S.stress[k] >= 5 && S.status[k] !== "burned") { loseOfficer(k, "sent home"); line += " The doctor has signed " + nm + " off. " + pro(k, 0).charAt(0).toUpperCase() + pro(k, 0).slice(1) + " won\u2019t be back this week."; }
    if (cc) { const E = S.echoes[S.echoes.length - 1]; E.burned = S.status[k] === "burned"; E.gone = !!(S.lost || {})[k]; } // how it ended for the officer
    if (id === "defector" && res !== "loss") S.defector = true;
    if (S.day === 1 && S.order.indexOf("sabotage") < 0) S.order.push("sabotage");
    meters(ch); ticker(); save("briefing"); FEEL.buzz(res === "loss" ? "loss" : "win");
    if (S.lastOp && op.push && res !== "loss") S.lastOp.tired = S.status[k] === "tired" && st1 !== "tired";
    const callLine = opCallLine(op, k, res);
    const od = function (lab, a0, a1) { return a1 === a0 ? "" : '<span class="' + ((lab === "Stress") === (a1 > a0) ? "down" : "up") + '">' + lab + " " + a0 + "\u2192" + a1 + "</span>"; };
    // the evidence still first, then the write-up, read aloud by Ash after the officer's own line
    evidThen(id, res, head, function () {
      // panel 6 v11 (Wayne's AAR review): one order: what happened, your call, why, what changed, the officer, the paper
      const timeTx = (cc ? "" : (S.diff === "hard" ? "Clean chance " + cleanOf(odds) + "%" : chanceTx(odds) + " " + riskTag(riskLevel(odds))) + " \u00b7 ") + "took " + hrs + "h \u00b7 now " + hh(S.hour);
      const dt = score(S.meters.capital) - t0, dv = svc() - v0, offi = '<div class="deltas officer">' + od("Stress", st0, S.stress[k]) + od("Loyalty", lo0, S.loyal[k]) + (worked ? '<span class="down">Overworked</span>' : "") + "</div>";
      render('<div class="card outcome ' + res + (op.abort ? " pulled" : "") + '"><span class="stamp thud">' + (op.abort ? "PULLED OUT" : { win: "CLOSED", mixed: "PARTIAL", loss: "FAILED" }[res]) + "</span>" + vignette(id, res) + '<div class="ohead">' + face(k, res === "win" ? "happy" : res === "loss" ? "tense" : "") + "<h2>" + esc(s.title) + '</h2></div><p class="otime">' + timeTx.charAt(0).toUpperCase() + timeTx.slice(1) + "</p><p>" + esc(line) + (note ? " <strong>" + note + "</strong>" : "") + "</p>" +
        (cc ? callLine + (op.abort ? "" : because(id, k, a.t, ch, res)) + resultLine(dt, dv) + offi + (S.diff === "standard" ? "" : mathsBox({ want: want, extra: extra, back: S.day >= 4 && res !== "loss" && !op.abort ? NO10_BACK[res] || 0 : 0, dt: dt, dv: dv, mor: svcMor() - mor0 }, cc, op, k)) + (slip ? '<p class="slip">From the debrief: <em>' + esc(slip) + "</em></p>" : "")
          : because(id, k, a.t, ch, res) + deltas(Object.assign({}, ch, { capital: dt, service: dv })) + backLine(back) + (slip ? '<p class="slip">From the debrief: <em>' + esc(slip) + "</em></p>" : "") + offi) +
        (op.abort && op.trap ? '<p class="opafter">' + esc("Back at the car, " + nm + " sits for a long minute before turning the key.") + "</p>" : "") + headline(head) + "</div>" +
        '<button class="btn primary" id="go">Back to the desk</button>',
        (dt || dv ? "The gauges moved. " : "The top bar held steady. ") + "The papers noticed. " + nm + " will remember this."); // QA round 4: the caption follows the real top-bar change
      if (window.SFX && SFX.sting) SFX.sting(res);
      if (window.VOICE && !op.abort) { // story audit: the clips say "I\u2019m hurt / hit" on a failure, so they play only when the officer really came back hurt (the card says so); an unhurt Hold-loss keeps Linnet\u2019s clip, which claims no injury
        const hurt = (S.status || {})[k] === "wounded" || (S.status || {})[k] === "burned", clip = res === "win" ? "done" : res === "mixed" ? "part" : hurt || k === "macrae" ? "hurt" : null;
        if (clip) VOICE.play("op_" + k + "_" + clip); }
      caseReadout(id, res);
      // QA round 4: opening "Show the maths" brings it up above the caption bar (scroll-padding in spy.css keeps it clear)
      document.querySelectorAll("#view details.maths").forEach(function (d) { d.addEventListener("toggle", function () { if (d.open) d.scrollIntoView({ block: "nearest", behavior: FEEL.reduce ? "auto" : "smooth" }); }); });
      document.querySelectorAll("[data-svchelp]").forEach(function (hb) { hb.onclick = function (e) { e.preventDefault(); e.stopPropagation(); MENU.help(null, "service"); }; });
      S.lastWhy = null; $("go").onclick = briefing;
      if (window.FUN) FUN.event("case", { id: id, k: k, res: res });
    });
    if (S.status && S.status[k] && S.status[k] !== "burned") MENU.coach("status", "Officers can come back <b>Tired</b> or <b>Wounded</b>, which makes their next plans less likely to work \u2014 Wounded, more so. It shows on their file and fades after a night\u2019s rest.");
  }

  // a non-officer case finishing (used by the mole accusation and Day 2 interrogations)
  // "Because you...": the one or two choices that moved this result, in plain words
  function becauseOne(p, k) {
    // GT-B001: Standard says how much a reason mattered in words; Easy and Hard keep the exact %
    const lab = p[0], v = p[1], n = k ? first(k) : "", amt = showExactPlan() ? " (" + (v > 0 ? "+" : "\u2212") + Math.abs(v) + "%)" : " (" + (v > 0 ? "helped" : "hurt") + (Math.abs(v) >= 10 ? " a lot" : " a little") + ")";
    if (lab === "Right for the job") return "you sent " + n + ", the right officer for this job" + amt;
    if (lab === "Late") return "the file sat on the desk past its deadline" + amt;
    if (lab === "Strained") return "you kept " + n + " working without rest" + amt;
    if (lab === "Stress") return n + " was carrying some stress" + amt;
    if (lab === "Loyal" || lab === "Wavering") {
      if (S.call && S.call.k === k) return (S.call.choice === "deny" ? "you denied " + n + " to No.10, and " + n + " remembers" : "you stood by " + n + " when No.10 rang") + amt;
      return (v > 0 ? n + " trusts you after this week" : n + " has doubts about you after earlier calls") + amt;
    }
    if (lab === "Experience") return n + " has done this before this week" + amt;
    if (lab.indexOf("Status") === 0) return "you sent " + n + " out " + lab.replace(/^Status:\s*/, "").toLowerCase() + amt; // GT-B014: the status at the time of sending (a win clears it before this card is built)
    if (lab === "The week tightens") return "the week is getting harder" + amt; // GT-B014
    if (lab === "The team\u2019s flying") return "the team is flying" + amt;
    if (lab === "Earlier choices") return (S.day === 1 && S.pm0 === "free" ? "you asked the Prime Minister for a free hand" : S.day === 2 ? "of what you chose in Bath last night" : S.day === 3 ? "of what you chose at Harwich" : "of how you handled the desk earlier") + amt;
    if (lab === "Day 3 file") return "of what you chose earlier today" + amt;
    if (lab === "Kesk and the week so far") return "of how the week has gone against Kesk" + amt;
    if (lab === "Service") return (v > 0 ? "your Service is in good heart" : "your Service is stretched thin") + amt;
    if (lab === "Split teams") return "you split the teams between both sites" + amt;
    if (lab === "Wrong site") return "you believed the wrong report" + amt;
    if (lab === "Pushed on" || lab === "Your call on the radio") return "of your call on the radio" + amt;
    if (lab === "Held: the trail cooled") return (v < 0 ? "you held, and the wait cost you" : "you held, and the wait helped") + amt; // panel 6 v11: one phrase per sign
    if (lab === "What was happening on the ground") return "of what was happening on the ground" + amt;
    if (Object.keys(D.KIT).some(function (x) { return D.KIT[x].name === lab; })) return "you packed the " + lab.toLowerCase() + amt;
    if (k && traitsOf(k).some(function (t) { return t.n === lab; })) return n + "\u2019s trait \u2018" + lab + "\u2019 counted" + amt;
    return "of " + lab.toLowerCase() + amt;
  }
  function because(id, k, appr, ch, res) {
    const w = S.lastWhy, out = [];
    if (w && w.id === id && w.k === k) w.parts.filter(function (p) { return Math.abs(p[1]) >= 4; }).sort(function (x, y) { return Math.abs(y[1]) - Math.abs(x[1]); }).slice(0, 2).forEach(function (p) { out.push(becauseOne(p, k)); });
    else if (appr) {
      const big = Object.keys(ch || {}).sort(function (x, y) { return Math.abs(ch[y]) - Math.abs(ch[x]); })[0];
      const acc = /^Accused (.+)$/.exec(String(appr));
      out.push((id === "chase" && S.chase ? "your watchers scored " + S.chase.score + " of 9 across London" : acc ? "you accused " + esc(acc[1]) : "you went with \u201c" + esc(String(appr)) + "\u201d") + (big ? ", " + mname(big) + " moved " + (ch[big] > 0 ? "+" : "\u2212") + Math.abs(ch[big]) : ""));
    }
    if (!out.length) return "";
    S.because = (S.because || []).concat(out.slice(0, 1).map(function (t) { return { id: id, t: t, res: res }; })).slice(-8);
    return '<div class="because" aria-label="Why it went this way">' + out.map(function (t) { return "<p><b>Because</b> " + t + ".</p>"; }).join("") + "</div>";
  }
  // Batch L/M: in Act 2 the Prime Minister hears about every case you close (live ops and story cases alike)
  const NO10_BACK = { win: 3, mixed: 1 };
  function no10Back(res, ch) {
    if (S.day < 4 || !NO10_BACK[res]) return 0;
    const b = Math.min(NO10_BACK[res], 100 - S.meters.capital); if (b <= 0) return 0;
    S.meters.capital += b; ch.capital = (ch.capital || 0) + b; if (window.FUN && FUN.track) FUN.track(S); S.no10Back = (S.no10Back || 0) + b; return b;
  }
  const backLine = function (b) { return b ? '<p class="no10back">\u260e No.10 heard about it: <b>+' + b + " trust</b>. Closed cases win the Prime Minister back.</p>" : ""; };
  function finishCase(id, res, k, appr, head, ch, stampWord, body, imgHtml, hintTxt) {
    if (S.done[id]) return; // already closed today (a double tap during the evidence still)
    // Batch L: in Act 2 the Prime Minister hears about every case you close, so good work wins No.10 trust back
    const planCh = Object.assign({}, ch || {}); ch = Object.assign({}, ch || {}); const back = no10Back(res, ch);
    // GT-B045: the card says what the top bar did (the same move as the change label on the bar), not the case's raw meter figure: the Service
    // bar also carries the officers' loyalty and stress, and a caught mole leaves the team, so +14 on the meter could be +10 on the bar
    [["capital", score(S.meters.capital)], ["service", svc()]].forEach(function (x) {
      if (shownM[x[0]] == null) return;
      const d = x[1] - shownM[x[0]], pd = d - (x[0] === "capital" ? back : 0);
      if (d) ch[x[0]] = d; else delete ch[x[0]];
      if (pd) planCh[x[0]] = pd; else delete planCh[x[0]];
    });
    S.done[id] = res; S.heads.push(head); S.log.push({ id: id, k: k, res: res, appr: appr, head: head, fit: S.lastWhy && S.lastWhy.id === id && S.lastWhy.k === k ? S.lastWhy.fit : null, rec: S.lastWhy && S.lastWhy.id === id && S.lastWhy.k === k ? S.lastWhy.rec : null });
    if (S.lastWhy && S.lastWhy.id === id && S.lastWhy.k === k) S.craft = (S.craft || []).concat([(S.lastWhy.fit ? 0.7 : 0) + (S.lastWhy.rec ? 0.3 : 0)]);
    meters(ch); ticker(); save("briefing"); FEEL.buzz(res === "loss" ? "loss" : "win");
    if (window.SFX && SFX.sting) SFX.sting(res);
    evidThen(id, res, head, function () {
    caseReadout(id, res);
    render('<div class="card outcome ' + res + '" id="case-result"><span class="stamp thud">' + stampWord + "</span>" + (imgHtml || "") + "<h2>" + esc(CASES()[id].title) + "</h2><p>" + body + "</p>" + because(id, k, appr, planCh, res) + deltas(ch) + backLine(back) + headline(head) + '</div><button class="btn primary" id="go">Back to the desk</button>', hintTxt || "");
    $("go").onclick = briefing;
    }, stampWord);
    S.lastWhy = null;
  }
  function evidThen(id, res, head, fn, word) { if (window.EVID && EVID.has(id)) EVID.show(id, res, head, fn, word); else fn(); }
  // Ash reads the short write-up: a line per case and result (case name and verdict only if a clip is missing)
  const CASE_VO = { defector: 1, mole: 1, leak: 1, sabotage: 1, courier: 1, safehouse: 1, exit: 1 };
  function caseReadout(id, res) {
    if (!window.VOICE) return;
    if (S.day <= 2 && CASE_VO[id]) return VOICE.play("case_" + id + "_" + res);
    const kk = id === "leak" && S.day === 4 ? "leak4" : id;
    if (VOICE.lines["case_" + kk + "_" + res]) return VOICE.play("case_" + kk + "_" + res);
    const t = "title_" + kk;
    if (VOICE.lines[t]) VOICE.seq([t, "verdict_" + res]); else VOICE.play("res_" + res + "_" + (1 + S.log.length % 3));
  }

  // ---------- the mole: accuse one of your own ----------
  function accuse(second) {
    let sel = null;
    const id = second ? "mole2" : "mole", s = CASES()[id];
    const draw = function () {
      const cards = S.roster.map(function (k) { return agentCard(k, "", sel === k, false, "data-m"); }).join("");
      render('<div class="card dossier">' + chead(second ? "mole2" : "mole") + LH + '<span class="stamp corner">EYES ONLY</span><div class="kicker">Albion House \u00b7 by ' + hh(dueOf(id)) + '</div><h2 style="margin-top:8px;padding-right:110px">' + (second ? "The mole, second chance" : "Someone inside is talking") + "</h2><p>" + esc(second ? "Somebody rang the Bath team\u2019s phone from the street outside this building last night. The mole is still here. One more try before they run." : s.brief) + "</p>" + (second ? "" : ghNote(s.brief)) +
        '<p class="clue"><b>What we know:</b> ' + esc(D.AGENTS[S.mole].clue) + (second ? " The porter, again: <b>" + esc(D.AGENTS[S.mole].look) + "</b>." : " The night porter says someone came in at three without signing in. All he saw was <b>" + esc(D.AGENTS[S.mole].look) + "</b>.") + "</p></div>" +
        (window.VOICE ? (VOICE.once("ash_accuse"), "") : "") + ash("Look at their file notes. Think about the porter, and anything odd in the debriefs. If you name the wrong one, we lose a good officer and the real one goes quiet.", true) + lesson("mole", "accuse") +
        '<div class="kicker" style="margin:4px 0 8px">Who do you accuse? (takes 2 hours)</div><div class="agents">' + cards +
        '<button class="card appr' + (sel === "none" ? " sel" : "") + '" data-m="none"><div class="t">Not yet. Keep watching.</div><p style="margin:0">No accusation today. Safer for now, and the leak goes on.</p></button></div>' +
        '<div class="sticky-go"><button class="btn primary" id="go"' + (sel ? "" : " disabled") + ">" + (!sel ? "Choose someone" : sel === "none" ? "Keep watching" : "Accuse " + first(sel)) + '</button></div><button class="btn ghost" id="back">Back to the brief</button>',
        late(id) ? "Overdue. The longer we wait, the more they give away." : "Three clues: the file note, the porter, a slip in a debrief.");
      document.querySelectorAll("[data-m]").forEach(function (b) { b.onclick = function () { sel = b.getAttribute("data-m"); if (sel === "none") return accuseResolve(sel, id); MENU.confirm("Accuse " + first(sel) + "?", "It takes two hours. If you’re wrong, a loyal officer is hurt and the real mole goes quiet.", "Accuse " + first(sel), function () { accuseResolve(sel, id); }); }; });
      $("go").onclick = function () { accuseResolve(sel, id); };
      $("back").onclick = briefing;
    };
    draw();
  }
  function accuseResolve(who, id) {
    if (S.done[id]) return; // one accusation per case
    advance(2);
    let res, ch, head, line;
    const k = who === "none" ? null : who;
    if (who === "none") { res = "mixed"; ch = apply({ secrecy: -6 }); head = "Whitehall denies \u2018mole hunt\u2019 rumours"; line = "You hold your nerve and say nothing. Whoever it is will keep talking tonight."; }
    else if (who === S.mole) {
      res = "win"; ch = apply({ secrecy: 14, capital: 8, safety: 6 }); loseOfficer(who, "detained");
      head = "Albion House officer quietly detained; Whitehall silent"; line = first(who) + " didn\u2019t argue. Just asked for a cigarette and a solicitor. The leaks stop tonight. <b>Ash will find you a replacement.</b>";
      if (id === "mole2") line += " " + window.AH2.afterCase("mole2", "win");
    } else {
      res = "loss"; ch = apply({ trust: -6, secrecy: -10, safety: -6 }); S.loyal[who] = clamp5(S.loyal[who] - 2); S.stress[who] = clamp5(S.stress[who] + 2);
      head = "Officer suspended, then cleared, in Albion House mole hunt"; line = first(who) + " was clean, and is back at the desk, furious. The real mole now knows we\u2019re looking.";
    }
    S.accused = who;
    finishCase(id, res, k, who === "none" ? "Kept watching" : "Accused " + first(who), head, ch, { win: "CAUGHT", mixed: "OPEN", loss: "WRONG" }[res], line,
      k ? '<div class="ohead">' + face(k, res === "loss" ? "tense" : "") + "</div>" : "",
      res === "win" ? "One fewer officer, but the leaks have stopped." : res === "loss" ? "A loyal officer is hurt, and the mole is still free." : "The mole is still free.");
  }

  // ---------- No.10 rings (Day 1) ----------
  function phone() {
    const last = S.log.filter(function (l) { return l.k && l.id !== "mole"; }).slice(-1)[0], k = last.k, where = CASES()[last.id].where.split(/,| or /)[0];
    const unseen = last.res === "win"; // a clean win: nobody saw it, so the photograph has to be from an earlier trip, not today's job
    S.call = { k: k, choice: null, at: S.hour, where: CASES()[last.id].where || "" }; save("briefing");
    const settle = function (sel, t) {
      let ch, head;
      if (sel === "deny") { ch = apply({ capital: 10, trust: 4, safety: -10 }); S.loyal[k] = clamp5(S.loyal[k] - 2); S.stress[k] = clamp5(S.stress[k] + 1); head = "No.10: \u2018no knowledge\u2019 of Briton in " + where + " photograph"; }
      else { ch = apply({ capital: -12, safety: 8 }); S.loyal[k] = clamp5(S.loyal[k] + 1); head = "PM refuses to discuss \u2018our people abroad\u2019; Varenians fume"; }
      S.call.choice = sel; S.heads.push(head); advance(1);
      if (!t && window.VOICE) VOICE.play("react_pm1_" + sel); // Batch Q: Hale answers out loud
      window.DESK.after(sel === "deny" ? "DENIED" : "STOOD BY", sel === "deny" ? "mixed" : "win", "The call from No.10", (t ? "You hesitate. Hale decides for you. " : "") + (sel === "deny" ? "\u201cThank you, C. The statement goes out within the hour.\u201d " + first(k) + (unseen ? " hears the statement on the radio at the office." : " hears the statement on the radio in a hotel room in " + esc(where) + ".") : "Hale is silent for a long moment. \u201cOn your head, C.\u201d " + (unseen ? "Hale tells " + first(k) + " to stay out of sight for a week." : first(k) + " is on the next flight home.")), ch, head, k);
    };
    window.DESK.call({ id: "pm1", line: "NO.10 SWITCHBOARD \u00b7 SECURE LINE", img: "pm-stern", ring: "The Prime Minister for you, C.", who: "Eleanor Hale \u00b7 Prime Minister", say: "Tell her",
      text: "C. The Varenian ambassador is at the Foreign Office, shouting about a British spy. The Courier has a photograph of <b>one of yours</b>. I can tell the House we\u2019ve never heard of them, or stand by them and take the heat. Your call.", note: unseen ? "The photograph is of " + AG(k).name + ", taken in " + esc(where) + " on an earlier trip. It is nothing to do with today\u2019s work." : "The photograph is of " + AG(k).name + ", taken in " + esc(where) + ".",
      opts: [{ k: "deny", t: "Deny them. Protect the government.", chips: '<span class="chip">' + sgn(shape({ capital: 10, trust: 4, safety: -10 }).capital || 0) + ' No.10 trust</span><span class="chip risk-high">\u221210 Officer safety</span><span class="chip risk-high">' + first(k) + " loyalty \u22122</span>" },
        { k: "stand", t: "Stand by them. Protect the officer.", chips: '<span class="chip risk-high">' + sgn(shape({ capital: -12, safety: 8 }).capital || 0) + ' No.10 trust</span><span class="chip risk-low">+8 Officer safety</span><span class="chip risk-low">' + first(k) + " loyalty +1</span>" }],
      def: "deny", answer: settle,
      miss: function () {
        S.call.choice = "deny"; S.call.missed = true; const ch = apply({ capital: -6, safety: -10 }); S.loyal[k] = clamp5(S.loyal[k] - 2);
        const head = "No.10 denies Briton in " + where + "; spy chief \u2018unavailable\u2019"; S.heads.push(head);
        window.DESK.after("MISSED", "loss", "No.10 rang", "Nobody picked up. Hale\u2019s office issues a denial anyway, and notes you didn\u2019t answer. " + first(k) + " hears it on the radio.", ch, head, k);
      } });
  }

  // ---------- end of day ----------
  // batch 2 (B8): the day's grade follows how the day went: today's cases 40%, No.10 trust 40%, Service 20%, plus the
  // public mood. Tradecraft (the right officer, on the plan they rate best) no longer caps it: Ash notes it on the report.
  // Easy adds a cushion to the grade only; the Game Center board leaves it out.
  function gradeParts() {
    const v = S.meters, L = S.log || [], n = L.length;
    const rec = n ? L.reduce(function (t, l) { return t + (l.res === "win" ? 1 : l.res === "mixed" ? 0.5 : 0); }, 0) / n * 100 : 60;
    const W = S.craft || [];
    const craft = (W.reduce(function (t, x) { return t + x; }, 0) + 0.3) / (W.length + 1) * 100;
    return { trust: score(v.capital), service: svc(), record: Math.round(rec), craft: Math.round(craft), mood: ((v.mood == null ? 55 : v.mood) - 55) / 10, bonus: S.diff === "easy" ? 8 : 0 };
  }
  function gradeScore() { return boardScore() + gradeParts().bonus; }
  // QA round 3: the Game Center board is shared by every difficulty, so the score sent there leaves out Easy's cushion
  function boardScore() { const g = gradeParts(); return g.record * 0.4 + g.trust * 0.4 + g.service * 0.2 + g.mood; }
  const GRADE_AT = { A: 75, B: 62, C: 48, D: 36 };
  function gradeOf() { // batch 2: the grade follows the day's outcome; a day where almost nothing closed can't earn a medal
    const v = gradeScore(), g = v >= GRADE_AT.A ? "A" : v >= GRADE_AT.B ? "B" : v >= GRADE_AT.C ? "C" : v >= GRADE_AT.D ? "D" : "E";
    return (S.log || []).length && gradeParts().record < 25 && g < "D" ? "D" : g;
  }
  const moleCaught = function () { return S.accused === S.mole; };
  function moleText() { return moleCaught() ? "Mole caught: " + D.AGENTS[S.mole].name : S.accused && S.accused !== "none" ? "Wrong officer accused \u2014 mole still free" : "Mole still at large"; }
  function moleLine() {
    if (moleCaught()) return "In the cells at Albion House, " + first(S.mole) + " has started talking: <b>Vass\u2019s new name was sold to the Grey House a fortnight ago.</b>";
    if (S.accused && S.accused !== "none") return "<b>Whoever gave the Grey House Vass\u2019s new name is still inside Albion House.</b> And " + first(S.accused) + " knows you suspected them.";
    return "<b>Someone inside gave the Grey House his new name.</b> We still don\u2019t know who.";
  }
  function day1Flash() {
    const extra = S.defector
      ? "The Vienna clerk, in her safe house, has seen the news. Her first words: <b>\u201cVass was only the first name on the list.\u201d</b>"
      : "A message on Ash\u2019s private line, unsigned: <b>\u201cYou left our clerk behind. Now you\u2019ll know how it feels.\u201d</b>";
    // Panel 5: the Flash now arrives at the bench, before the choice; tonight's report keeps it as the written record
    const had = S.flashSaid === 1;
    return '<div class="flash-card' + (had ? " had" : "") + '" id="flash"><div class="bar"><span class="stamp">' + (had ? "FLASH \u00b7 RECEIVED 23:47" : "FLASH \u00b7 MOST IMMEDIATE") + '</span><span class="time">23:47 \u00b7 BATH</span></div><div class="tele">' +
      "<span class=\"hdr\">TO: C &nbsp;\u00b7&nbsp; FROM: ASHBY, ALBION HOUSE<br>HMG \u00b7 TOP SECRET \u00b7 UK EYES ONLY</span>C \u2014 Police in Bath report a man collapsed on a bench near the Circus. He is <b>Pieter Vass</b>, a former Grey House officer we resettled here under a new name in 2019. Alive, unconscious. The government laboratory has identified a Varenian compound code-named <b>PALE HOUR</b>. No.10 wants you at Downing Street by seven.<br><br>" + moleLine() + "<br><br>" + extra + "<br><br>\u2014 Ash</div></div>";
  }
  function confirmEndDay() {
    const n = remaining().length;
    if (!n) { S.hour = 24; summary(); return; }
    const word = n === 1 ? "case" : "cases";
    if (window.MENU && MENU.sheet) {
      MENU.sheet("<h2>End the day?</h2><p id=\"endday-msg\">" + n + " " + word + " still unassigned. End the day anyway?</p>" +
        '<button class="btn ghost" id="cf-no">Back</button><button class="btn danger" id="cf-yes">End day</button>');
      $("cf-no").onclick = function () { MENU.close(); };
      $("cf-yes").onclick = function () { MENU.close(); S.hour = 24; summary(); };
      return;
    }
    S.hour = 24; summary();
  }
  // a missed (untaken or expired) file: the leftover pen, folded so trust and Service both move on the top bar, with a floor so skipping is never the cheap way out
  function missDelta(id) {
    const raw = PENALTY[id] || (CASES()[id] && CASES()[id].pen) || {}, o = {};
    const add = function (k, v) { if (v) o[k] = (o[k] || 0) + v; };
    Object.keys(raw).forEach(function (m) {
      const v = raw[m];
      if (m === "capital" || m === "service" || m === "mood") add(m, v);
      else if (m === "safety" || m === "secrecy") add("service", v);
      else if (m === "trust") { add("mood", v); add("capital", v); }
    });
    if ((o.capital || 0) > -8) o.capital = -8;
    if ((o.service || 0) > -12) o.service = -12;
    Object.keys(o).forEach(function (k) { o[k] = Math.round(o[k]); if (!o[k]) delete o[k]; });
    return o;
  }
  function applyMiss(id) {
    const d = missDelta(id), mood = d.mood || 0;
    delete d.mood;
    apply(d);
    if (mood) S.meters.mood = Math.max(0, Math.min(100, (S.meters.mood == null ? 55 : S.meters.mood) + mood));
  }
  function caseTitle(id) {
    const c = CASES()[id] || {};
    return (S.day === 2 && window.AH2 && AH2.titleOf ? AH2.titleOf(id) : c.title) || "a file";
  }
  // Hale always names a missed file in quotes, so a title that is already a sentence still reads as English
  function quoteFile(t) { return "\u2018" + String(t || "a file") + "\u2019"; }
  function missStop(t) { return /[!?]$/.test(String(t || "")) ? "" : "."; }
  function missCopy(names, allMissed) {
    if (!names.length) return "";
    const q = quoteFile(names[0]);
    if (names.length === 1) return "You left " + q + " on the desk, C. That file still had hours on the clock.";
    if (allMissed) return "You closed nothing. Every file sat on the desk until midnight. Even " + q + missStop(names[0]);
    return "You left " + names.length + " files on the desk, including " + q + missStop(names[0]) + " I needed those closed.";
  }
  function missedLogs() {
    return (S.log || []).filter(function (l) { return l.appr === "Left on the desk" || /^Expired/.test(l.appr || ""); });
  }
  function missLine() {
    const missed = missedLogs();
    return missCopy(missed.map(function (l) { return caseTitle(l.id); }), missed.length === (S.log || []).length);
  }
  function settleDay() {
    if (S.ended) return;
    const left = remaining().slice(), allMissed = left.length && left.length === S.order.length;
    left.forEach(function (id) { S.done[id] = "loss"; applyMiss(id); S.heads.push(CASES()[id].head.loss); S.log.push({ id: id, k: null, res: "loss", appr: "Left on the desk", head: CASES()[id].head.loss }); });
    if (allMissed) apply({ capital: -5 }); // closing nothing costs a little more than a day of trying and failing
    S.hour = 24; S.ended = true; sackCount();
    const lastH = S.day >= 4 ? window.AH4.lastHead() : S.day === 3 ? window.AH3.lastHead() : S.day === 1 ? "Police seal off Bath street; man taken ill" : S.done.exit === "win" ? "Harwich ferry delayed by police operation" : "Ferry leaves Harwich on time despite \u2018security alert\u2019";
    if (lastH && S.heads.indexOf(lastH) < 0) S.heads.push(lastH); // the night's headline, unless a case already printed it
    if (S.day === 1) { store.set(TIPS_DONE, "1"); store.set(DAY2, JSON.stringify({ v: 1, seed: seed, S: day2State() })); }
    if (S.day === 2) store.set(DAY3, JSON.stringify({ v: 1, seed: seed, S: day3State() }));
    if (S.day >= 3 && S.day < 6) store.set(DAYK[S.day + 1], JSON.stringify({ v: 1, seed: seed, S: actState(S.day + 1) }));
    S.endChime = true;
    meters();
  }
  function summary() {
    const first = !S.ended;
    settleDay();
    const cineId = { 1: "bath", 2: "ferry", 3: "end3", 6: score(S.meters.capital) > 0 || window.__SPY_NOSACK__ ? "end6" : null }[S.day]; // a sacking has no "Act 2 ends" film
    // only on the way into the night: a later look at the report (or a resume) must not start the cine again
    if (first && !S.endCine && cineId && CINE.maybe(cineId, function () { S.endCine = true; summary(); })) { S.endCine = true; return; }
    if (S.endChime) { S.endChime = false; if (window.SFX) { SFX.chime(12); setTimeout(function () { SFX.tele(); }, 1500); } }
    meters(); ticker(); save("summary");
    const grade = gradeOf();
    S.finished = grade;
    // Wayne (29 Nov): Day 6 has a sacking too: No.10 trust at 0 when the week ends is the sacked ending, not a resignation
    S.sackedD6 = S.day === 6 && !window.__SPY_NOSACK__ && score(S.meters.capital) <= 0;
    if (S.day === 6 && window.AH4 && AH4.ending && !S.sackedD6) recordEnding(AH4.ending());
    if (window.FUN) FUN.event("day");
    // batch 2 (B7): a sacked night skips the day's paper and report: Hale's last call, then the sacked paper, then your letter
    if (S.day <= 5 && !window.__SPY_NOSACK__ && (S.under10 || 0) >= sackNights()) return sacked();
    if (S.sackedD6) return sacked();
    // the order at the end of every day: the front page (public), then Ash's report (private)
    if (S.paperDay !== S.day) return paper({ first: true });
    report(grade);
  }
  // ---------- the internal report (batch 2, section 5): one dossier sheet, top to bottom ----------
  // 1. Hale's reply, in her own hand, keyed to the outcome; the medal follows the grade (Day 6: the ending's medal only).
  // 2. Today's files, one line each. 3. What it cost: the top bar since the morning, and the team. Ash's note on tradecraft.
  // 4. The FLASH, last. 5. One button. On the first look the sheet plays in: the line writes, the files stamp one by one,
  // the gauges tick and the FLASH lands, then the button appears. With reduced motion (or on a second look) it is all there.
  const PM_LINES = {
    1: { A: ["A good day, C. Don\u2019t let it go to your head.", "Very good. I slept, for once. Do it again tomorrow.", "Better than I dared hope. Thank your people for me."],
      B: ["Solid work. A few loose ends; tie them up.", "Good enough, C. The House didn\u2019t notice, which is the point.", "Steady work. I\u2019d like it steadier still."],
      C: ["We got through it. I\u2019d rather not do that again.", "Half a day\u2019s work, C. I need the other half.", "Not the day I wanted. Not the worst, either."],
      D: ["A rough day. Your officers will have noticed before I did.", "I spent the afternoon answering questions I couldn\u2019t answer.", "This can\u2019t happen twice, C."],
      E: ["A bad day. Fleet Street smells blood, and so do I.", "I read about your day in the papers. That is never good.", "Come and see me in the morning. Early."] },
    2: { A: ["Excellent. Whatever you did, do it quietly again.", "A clean day. I\u2019ve told nobody, which is a compliment.", "Splendid. Don\u2019t tell me how; I\u2019d only worry."],
      B: ["Good work. Tomorrow matters more.", "Sound, C. Keep your nerve for the morning.", "A good day. Not a great one. Good will do."],
      C: ["Patchy. I need better than patchy this week.", "We muddled through. Kessgrad won\u2019t let us muddle twice.", "Middling, C. The Varenians noticed the middle."],
      D: ["A rough day. The Cabinet asked about you by name.", "Too many loose ends, C. Somebody will pull one.", "Rough. I\u2019ve had calmer days at the dentist."],
      E: ["A bad day. I had to defend you, and I didn\u2019t enjoy it.", "If tomorrow looks like today, I\u2019ll need your letter.", "Disastrous. Don\u2019t make me read about tomorrow."] }
  };
  // a different line each day of an act (and a different set from game to game)
  function pmLine(g) {
    const miss = missLine();
    if (S.day === 6 && window.AH4 && AH4.ending) return miss ? end6Letter(AH4.ending()) + " " + miss : end6Letter(AH4.ending());
    if (miss) return miss;
    const act = S.day <= 3 ? 1 : 2, i = (vkey() % 3 + Math.max(0, S.day - (act === 1 ? 1 : 4))) % 3;
    return PM_LINES[act][/[A-E]/.test(g) ? g : "C"][i];
  }
  const STAMPW = { win: "CLOSED", mixed: "PARTIAL", loss: "FAILED" };
  // one line per file: who went, and in a few words why it went that way
  function fileWhy(l) {
    const s = CASES()[l.id] || {};
    if (l.appr === "Left on the desk") return "Nobody went. It closed at midnight.";
    if (l.appr === "Taken by No.10") return "No.10 took it off your desk at seven.";
    if (/^Expired/.test(l.appr || "")) return "Nobody started it in time, so it closed.";
    if (l.id === "chase" && S.chase) return "Everyone on the streets: the watchers scored " + S.chase.score + " of 9.";
    if (l.k && s.kind !== "accuse" && l.fit !== undefined) {
      const n = first(l.k), adj = pro(l.k, 2), ind = poss(l.k);
      if (l.fitMain) return n + " wasn\u2019t the right officer for it, and that is mainly why it failed.";
      return l.fit && l.rec ? n + ", the right officer, on " + adj + " own plan." : l.fit ? n + " was right for it, on your plan, not " + ind + "." : l.rec ? n + " ran " + adj + " own plan, but wasn\u2019t the best fit." : n + ": not the best fit, and not " + adj + " plan.";
    }
    const a = String(l.appr || "").replace(/\.$/, ""); return a ? a.charAt(0).toUpperCase() + a.slice(1) + "." : "";
  }
  function filesHTML() {
    const rows = S.log.map(function (l, i) {
      const s = CASES()[l.id] || {}, t = S.day === 2 && window.AH2 && AH2.titleOf ? AH2.titleOf(l.id) : s.title;
      return '<li style="--i:' + i + '">' + (l.k ? face(l.k) : '<span class="portrait dash" aria-hidden="true">\u2014</span>') + '<span class="fw"><b>' + esc(t || "") + '</b><span class="why">' + esc(fileWhy(l)) + (l.opc ? '<em class="ftag">Radio: ' + CALLW[l.opc] + "</em>" : "") + '</span></span><span class="fstamp r ' + l.res + '">' + STAMPW[l.res] + "</span></li>";
    });
    if (S.call && S.day === 1) rows.push('<li style="--i:' + rows.length + '"><span class="portrait dash" aria-hidden="true">\u260e</span><span class="fw"><b>The call from No.10</b><span class="why">' + (S.call.missed ? "Nobody picked up. Hale denied " + esc(first(S.call.k)) + " anyway." : S.call.choice === "deny" ? "You denied " + esc(first(S.call.k)) + " to the House." : "You stood by " + esc(first(S.call.k)) + ".") + '</span></span><span class="fstamp"></span></li>');
    return '<ul class="files">' + rows.join("") + "</ul>";
  }
  function costHTML() {
    const st = S.dayStart || null, sgnA = function (d) { return d > 0 ? "\u25b2 +" + d : "\u25bc \u2212" + -d; };
    const gauge = function (lbl, now, was) {
      const d = was == null ? null : now - was;
      return '<div class="gauge"><div class="glbl"><span>' + lbl + "</span><b>" + now + "<small>/100</small></b>" + (d == null ? "" : d === 0 ? '<em class="same">no change today</em>' : '<em class="' + (d > 0 ? "up" : "down") + '">' + sgnA(d) + " today</em>") + '</div><div class="gbar" aria-hidden="true"><i style="--from:' + (was == null ? now : was) + "%;--to:" + now + '%"></i></div></div>';
    };
    const team = (S.roster || []).filter(function (k) { return !(S.lost || {})[k]; });
    return '<div class="cost">' + gauge("No.10 trust", score(S.meters.capital), st ? st.t : null) + gauge("Service", svc(), st ? st.v : null) +
      (team.length ? '<ul class="team">' + team.map(function (k) {
        const dl = st && st.loyal && st.loyal[k] != null ? (S.loyal[k] || 0) - st.loyal[k] : 0;
        return "<li>" + face(k) + "<span><b>" + esc(first(k)) + "</b><small>" + CONDW[condOf(k)] + (dl ? " \u00b7 loyalty " + (dl > 0 ? "+" + dl : "\u2212" + -dl) : "") + "</small></span></li>";
      }).join("") + "</ul>" : "") + "</div>";
  }
  // Ash on tradecraft: the right officer, on the plan they rate best. It never changes the grade.
  function craftNote() {
    const L = (S.log || []).filter(function (l) { return l.k && l.fit !== undefined && (CASES()[l.id] || {}).kind !== "accuse"; });
    if (!L.length) return "";
    const n = L.length, fit = L.filter(function (l) { return l.fit; }).length, rec = L.filter(function (l) { return l.rec; }).length, won = L.filter(function (l) { return l.res === "win"; }).length;
    if (fit === n && rec === n) return "The right officer, on their own plan, every time. Textbook, Chief.";
    if (fit === n) return "The right officers today. Next time, let them run the plan they rate best.";
    if (fit === 0 && won === n) return "Right result, wrong officer for it. We were lucky, Chief.";
    if (fit === 0) return "Not once the best officer for the job, and it showed.";
    const miss = L.filter(function (l) { return !l.fit; })[0], t = S.day === 2 && window.AH2 && AH2.titleOf ? AH2.titleOf(miss.id) : (CASES()[miss.id] || {}).title || "";
    return first(miss.k) + " wasn\u2019t the best fit for \u2018" + t + "\u2019. The officers\u2019 files say who suits this kind of work.";
  }
  function gradeHowHTML() {
    const g = gradeParts(), L = S.log || [], won = L.filter(function (l) { return l.res === "win"; }).length, part = L.filter(function (l) { return l.res === "mixed"; }).length;
    return '<details class="gradehow"><summary>How the grade works</summary><p class="gradeparts">Graded on today\u2019s cases, No.10\u2019s trust and the Service.</p><p>The grade follows how the day went. <b>Today\u2019s cases</b> (' + won + " of " + L.length + " closed" + (part ? ", " + part + " partly" : "") + "; a partial counts half) and <b>No.10 trust</b> (" + g.trust + "/100) count most, then <b>Service</b> (" + g.service + "/100) and the public mood. Your choice of officer doesn\u2019t change it: Ash notes that instead. If under a quarter of the cases closed, the grade is D at best." +
      (g.bonus ? " On Easy the grade gets a small cushion; the leaderboard score leaves it out." : "") + "</p><p>A is a strong day all round, B a good one, C mixed, D rough and E bad. Gold is an A, Silver a B, Bronze a C.</p></details>";
  }
  function verdictHTML(grade) {
    const m = window.FUN && FUN.medal ? FUN.medal(S) : { m: "none", t: "", why: "" };
    if (S.day === 6) {
      const nm = (window.AH4 && AH4.END && AH4.END[AH4.ending()] || {}).name || "";
      return '<div class="verdict' + (m.m === "none" ? " nomedal" : "") + '">' + (m.m === "none" ? "" : '<div class="medal ' + m.m + '"><span class="disc">' + m.t + "</span></div>") + '<p><b class="medallbl">Your ending (the whole week)</b><br><span class="endname">' + esc(nm) + "</span>" + (m.why ? "<br>" + esc(nm && m.why.indexOf(nm) === 0 ? m.why.slice(nm.length).replace(/^[.\s]+/, "") : m.why) : "<br>No medal for a resignation.") + "</p></div>";
    }
    return '<div class="verdict">' + (m.m === "none" ? '<div class="medal none"><span class="disc">No medal</span></div>' : '<div class="medal ' + m.m + '"><span class="disc">' + m.t + "</span></div>") +
      '<p><span class="gradelbl">Day ' + S.day + ' grade</span> <span class="grade">' + grade + '</span><br><b class="medallbl">' + (m.m === "none" ? "No medal today. Bronze needs a C." : "Day " + S.day + " medal: " + m.t) + '</b></p></div>';
  }
  function report(grade) {
    const anim = S.eodSeen !== S.day && !(FAST || window.__SPY_FAST__ || FEEL.reduce);
    S.eodSeen = S.day; save("summary");
    const nfiles = S.log.length + (S.call && S.day === 1 ? 1 : 0), tFiles = 1.1 + nfiles * 0.25, tFlash = tFiles + 1.3;
    const note = craftNote(), ending = window.ENDINGS && ENDINGS.current();
    const next = S.day === 1 ? '<button class="btn primary eodgo" id="day2">Begin Day 2 \u00b7 Pale Hour</button>' : S.day === 2 ? '<button class="btn primary eodgo" id="day3">Begin Day 3 \u00b7 The Green Coat</button>' : S.day < 6 ? '<button class="btn primary eodgo" id="daynext">' + (S.day === 3 ? "Begin Act 2 \u00b7 Day 4 \u00b7 " : "Begin Day " + (S.day + 1) + " \u00b7 ") + window.AH4.NAMEOF[S.day + 1] + "</button>" : "";
    render('<div data-screen="summary" data-music="' + (/[DE]/.test(grade) && S.day < 6 ? "tense" : "jazz") + '"></div><div class="card dossier eod' + (anim ? " play" : "") + '" id="eod" style="--tf:' + tFiles.toFixed(2) + "s;--tl:" + tFlash.toFixed(2) + 's"><div class="rptstamp"><span class="stamp">TOP SECRET</span></div>' + LH +
      '<div class="kicker">Day ' + S.day + " \u00b7 Report to the Prime Minister \u00b7 her reply</div>" +
      '<div class="pmnote"><p class="pmline' + (anim ? " tx" : "") + '">\u201c' + esc(pmLine(grade)) + '\u201d</p><p class="pmsig">E.H.</p></div>' + verdictHTML(grade) +
      (S.day === 5 && window.AH4 && AH4.interceptClue ? AH4.interceptClue() : "") + (S.day === 6 && window.AH4 && AH4.knightGap ? '<p class="knightgap">' + AH4.knightGap() + "</p>" : "") +
      (S.day === 6 && (S.echoes || []).length ? (function () { const t = callTally(); return '<p class="calltally">Your radio calls this week: pushed ' + t.push + " \u00b7 held " + t.hold + " \u00b7 pulled out " + t.abort + "</p>"; })() : "") +
      (S.day === 6 ? endWhyHTML() : "") +
      '<h3 class="eodh">Today\u2019s files</h3>' + filesHTML() +
      '<h3 class="eodh">What it cost</h3>' + costHTML() +
      (note ? '<p class="ashnote"><b>Ash:</b> ' + esc(note) + "</p>" : "") + (S.day < 6 ? gradeHowHTML() : "") + "</div>" +
      (ending ? '<button class="btn primary epibtn" id="epibtn">\u25b6 Epilogue \u00b7 ' + esc((window.REPLAY ? REPLAY.NAMES : {})[ending] || "") + "</button>" : "") +
      '<div class="eodlast' + (anim ? " play" : "") + '" style="--tl:' + tFlash.toFixed(2) + 's">' + (S.day === 1 ? day1Flash() : S.day >= 4 ? window.AH4.flash() : S.day === 3 ? window.AH3.flash() : window.AH2.flash()) + "</div>" +
      '<div class="eodbtns' + (anim ? " wait" : "") + '" id="eodbtns">' + next + ((S.day === 3 || S.day === 6) && window.REPLAY ? REPLAY.endButtonHTML() : "") + "</div>",
      S.day < 6 ? "To be continued. Day " + (S.day + 1) + " starts at eight." : "The end of Act 2. The spymaster has gone home, one way or another.");
    if (anim) {
      // the FLASH lands with the teleprinter, then the button
      setTimeout(function () { const b = $("eodbtns"); if (!b) return; if (window.SFX && SFX.tele) SFX.tele(); b.classList.remove("wait"); }, tFlash * 1000 + 600);
    }
    if ($("epibtn")) $("epibtn").onclick = function () { if (window.VOICE) VOICE.stop(); const e = ENDINGS.current(); ENDINGS.play(e, true, S.day === 6 ? function () { ENDINGS.pull(e, summary); } : null); }; // round 5: after the last epilogue, the replay screen
    if (window.REPLAY && REPLAY.bindEnd) REPLAY.bindEnd();
    if ($("day2")) $("day2").onclick = function () { no10Night(function () { FEEL.tearThen($("flash"), function () { restore(loadJSON(DAY2)); save("briefing"); if (S.diffAsked) window.AH2.briefingIntro(); else diffAfterDay1(function () { store.set(DAY2, JSON.stringify({ v: 1, seed: seed, S: S })); window.AH2.briefingIntro(); }); }); }); };
    if ($("day3")) $("day3").onclick = function () { no10Night(function () { FEEL.tearThen($("flash"), function () { restore(loadJSON(DAY3)); save("briefing"); window.AH3.briefingIntro(); }); }); };
    if ($("daynext")) $("daynext").onclick = function () { no10Night(function () { const nx = DAYK[S.day + 1]; FEEL.tearThen($("flash"), function () { restore(loadJSON(nx)); save("briefing"); window.AH4.briefingIntro(); }); }); };
    // the bulletin played after the front page; Ash reads the report aloud, short version, while the full text shows
    setTimeout(function () { if (window.VOICE && $("flash") && S.readOut !== S.day) { S.readOut = S.day; const radio = S.radioSaid !== S.day ? [bulletinId()] : []; S.radioSaid = S.day; VOICE.seq(radio.concat(S.flashSaid === S.day ? [reportLine(grade)] : [reportLine(grade), bulletinLine()])); } }, 900);
  }
  // from the pause menu at the end of a day: tonight's front page again, or a new game
  function eodPaper() { if (S.screen === "summary" && S.ended) paper({ back: summary }); }
  function eodNewGame() { store.del(SAVE); difficulty(); } // anyone at a day's end has played: the picker first
  // Batch O: each finished game's ending, newest first (kept to 10; the title shows the last 3). Once per game.
  const ENDS = "albion-game-endings"; // not "albion-endings": the epilogue collection (endings.js, replay.js) owns that key
  function recordEnding(e) {
    if (S.endSaved) return; S.endSaved = true;
    const raw = readJ(ENDS), list = Array.isArray(raw) ? raw : [], d = new Date();
    list.unshift({ e: e, d: S.diff, at: d.getDate() + " " + ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][d.getMonth()] });
    store.set(ENDS, JSON.stringify(list.slice(0, 10))); save("summary");
  }
  // Batch P: one place for endings. The Endings button on the title carries the last three games; the Endings screen
  // lists every saved game (up to 10) above the collection of epilogues.
  const SHORT_END = { knight: "Knighted", quiet: "Quiet exit", scandal: "Front page", resign: "Resigned", sacked: "Sacked" }, DIFFW = { easy: "Easy", standard: "Standard", hard: "Hard" };
  function pastGames() { const raw = readJ(ENDS); return Array.isArray(raw) ? raw : []; }
  function endingsHTML() {
    const list = pastGames().slice(0, 3); if (!list.length) return "";
    return '<small class="lastends">Last games: ' + list.map(function (x) { return '<b class="endpill e-' + x.e + '">' + esc(SHORT_END[x.e] || x.e) + "</b>"; }).join(" \u00b7 ") + "</small>";
  }
  function pastGamesHTML() {
    const list = pastGames();
    return '<h3 class="pasth">Your past games</h3>' + (list.length ? '<ol class="pastgames">' + list.map(function (x) { const en = window.AH4 && AH4.END[x.e]; return '<li class="e-' + x.e + '"><b>' + esc(en ? en.name : x.e) + "</b><span>" + esc((DIFFW[x.d] || "Standard") + " \u00b7 " + (x.at || "")) + "</span></li>"; }).join("") + "</ol>" : '<p class="fine">Finish Day 6 and your ending is kept here.</p>');
  }
  // Batch L: on Day 6 the letter and Ash's read-out follow the ending, never the day grade, so a resignation is never "held the line"
  // the scandal letter follows how much the Prime Minister still trusts you (a scandal can come from losing the showdown, not her)
  function end6Letter(e) { if (e === "scandal" && S.meters.capital >= 60) return "It\u2019s all over the papers. The Prime Minister is shaken, but she stands by you, and you still have the chair."; if (e === "scandal" && S.meters.capital >= 35) return "It\u2019s all over the papers. The Prime Minister is cross, but you still have the chair."; return END6_LETTER[e]; }
  const END6_LETTER = { knight: "The Prime Minister is delighted, and there is talk of the Palace. Don\u2019t let it go to your head.", quiet: "The street is quiet, and Kesk has flown home. The Prime Minister says that will do. From her, that\u2019s praise.", scandal: "It\u2019s all over the papers. The Prime Minister is furious, but you still have the chair.", resign: "The Prime Minister has asked for your resignation letter by Friday. Ash says it\u2019s been an honour." };
  function reportLine(g) { if (S.day === 6 && window.AH4 && AH4.ending) return "rep6_" + AH4.ending(); return "rep_" + (/[A-E]/.test(g) ? g : "C"); }
  function bulletinLine() {
    if (S.day === 1) return S.defector ? "flash_d1_def" : "flash_d1_nodef";
    if (S.day === 2) return "flash_d2_" + (S.done.exit || "loss");
    if (S.day === 3) return "flash_d3_" + window.AH3.ending();
    if (S.day === 4) return "flash_d4";
    if (S.day === 5) return S.done.swap === "loss" || !S.done.swap ? "flash_d5_loss" : "flash_d5_win";
    return "flash_d6_" + window.AH4.ending();
  }
  // Day 2 begins from the end of Day 1: same officers, meters and mole result; a fresh clock and kit
  function day2State() {
    const n = JSON.parse(JSON.stringify(S));
    n.days = { 1: { grade: gradeOf(), mole: moleText(), defector: S.defector, call: S.call, caught: moleCaught() } };
    n.day = 2; n.hour = 8; n.used = {}; n.status = rest(n.status, n.tiredOn, n.day - 1); n.log = []; n.done = {}; n.ended = false; n.chimed = false; n.screen = "briefing"; n.tips = false;
    n.order = ["courier", "safehouse", "mole2", "exit"]; n.kit = Object.assign({}, diff().kit); n.belief = null; n.call = null;
    n.clues = { cctv: true, hire: true }; n.links = {}; n.unlocked = {}; n.interro = {}; n.seenIntro = false;
    n.heads = S.heads.slice(-2).concat(["Bath: police hunt three after bench collapse"]);
    n.roster.forEach(function (k) { n.stress[k] = clamp5(n.stress[k] - 1); }); // a night's sleep
    { const tired = n.roster.filter(function (k) { return n.stress[k] >= 4; }).length; n.meters.service = Math.max(0, Math.min(100, n.meters.service + (tired ? -3 * tired : 6))); } // rested officers steady the Service overnight
    return no10Flag(n);
  }

  // Day 3 begins from the end of Day 2, carrying the flags forward
  function day3State() {
    const n = JSON.parse(JSON.stringify(S));
    n.days = n.days || {}; n.days[2] = { grade: gradeOf(), exit: S.done.exit || "loss", mole: moleText() };
    n.day = 3; n.hour = 8; n.used = {}; n.status = rest(n.status, n.tiredOn, n.day - 1); n.log = []; n.done = {}; n.ended = false; n.chimed = false; n.screen = "briefing"; n.tips = false; n.finished = null;
    n.order = ["york", "tail", "cable", "exfil"]; n.kit = Object.assign({}, diff().kit); n.seenIntro = false; n.letters = {}; n.riskSeen = {}; n.deal = null;
    n.heads = S.heads.slice(-2).concat(["Mystery of the woman in green deepens"]);
    n.roster.forEach(function (k) { n.stress[k] = clamp5(n.stress[k] - 1); });
    { const tired = n.roster.filter(function (k) { return n.stress[k] >= 4; }).length; n.meters.service = Math.max(0, Math.min(100, n.meters.service + (tired ? -3 * tired : 6))); } // rested officers steady the Service overnight
    window.AH3.prep(n);
    return no10Flag(n);
  }

  // Days 4-6 begin from the end of the day before, carrying every flag forward
  function actState(d) {
    const n = JSON.parse(JSON.stringify(S));
    n.days = n.days || {}; n.days[S.day] = Object.assign({ grade: gradeOf() }, window.AH4.record(S));
    n.day = d; n.hour = 8; n.used = {}; n.status = rest(n.status, n.tiredOn, n.day - 1); n.log = []; n.done = {}; n.ended = false; n.chimed = false; n.screen = "briefing"; n.tips = false; n.finished = null;
    n.order = window.AH4.ORDER[d].slice(); n.kit = Object.assign({}, diff().kit); n.seenIntro = false; n.letters = {}; n.riskSeen = {}; n.bridgeSeen = false;
    n.heads = S.heads.slice(-2).concat([{ 4: "Varenian trade delegation arrives in Manchester", 5: "Briton \u2018detained\u2019 at Kessgrad airport", 6: "Tractor firm boss in London for talks" }[d]]);
    n.roster.forEach(function (k) { n.stress[k] = clamp5(n.stress[k] - (d === 4 ? 3 : 1)); });
    { const tired = n.roster.filter(function (k) { return n.stress[k] >= 4; }).length; n.meters.service = Math.max(0, Math.min(100, n.meters.service + (tired ? -3 * tired : 6))); }
    window.AH4.prep(n);
    return no10Flag(n);
  }

  // ---------- the front page (batch 2, section 5): the public consequence, on one screen ----------
  // a picture chosen by the day's main outcome, one lead and subhead, one secondary result, two short "Also" stories from
  // today's public cases (never officers or game terms), and the poll strip. No grade, no case list: those are private.
  // round 8 (N5): an "Also" story never repeats the lead or anything else on the page; colour items fill the gaps
  const COLOUR = ["Fog delays flights at Heathrow", "Gas board apologises for Fulham roadworks", "Weather: showers, brighter later", "Pound steady in late trading",
    "Racing: favourite falls at Kempton", "Tube fares to rise in the spring", "Football: Arsenal held at Highbury", "West End: a first night to remember",
    "Letters: the price of a pint", "Commons sits late on the housing bill", "Bus strike talks resume at Acas", "Thames barrier work to start next year",
    "Milk float mishap closes Holloway Road", "Council votes to save the lido", "Weather: fog clearing by noon", "Rugby: Harlequins edge a muddy win",
    "Kew: a rare orchid flowers early", "Shipping forecast: gales in Dover", "Dog show: a Pekinese takes the prize", "Printers vote on overtime ban",
    "Antiques: chipped teapot fetches \u00a34,000", "Hammersmith flyover shut overnight", "Opera: Covent Garden sells out", "Crossword: page 22"];
  const PAPER_FILLER = ["Rain over London as the Commons returns"];
  function headWords(h) { return String(h || "").toLowerCase().replace(/[\u2018\u2019'\u201c\u201d".,:;!?()\-]/g, " ").split(/\s+/).filter(function (w) { return w.length >= 4 && ["with", "from", "after", "over", "says", "into", "their", "this", "that"].indexOf(w) < 0; }); }
  function sameStory(a, b) {
    const A = headWords(a), B = headWords(b); if (!A.length || !B.length) return false;
    const shared = A.filter(function (w) { return B.indexOf(w) >= 0; }).length;
    return shared >= 2 || shared >= Math.min(A.length, B.length);
  }
  // up to n stories: today's public case stories first (newest first), then colour items for the day
  function alsoInside(taken, stories, day, n) {
    const out = [], clash = function (h) { return taken.concat(out).some(function (t) { return t === h || sameStory(t, h); }); };
    stories.slice().reverse().forEach(function (h) { if (out.length < n && h && h.indexOf("Bath") < 0 && PAPER_FILLER.indexOf(h) < 0 && !clash(h)) out.push(h); });
    for (let i = 0; out.length < n && i < COLOUR.length; i++) { const c = COLOUR[((day || 1) * 5 + vkey() % 11 + i) % COLOUR.length]; if (!clash(c)) out.push(c); }
    return out;
  }
  // N1: Day 1's front page follows the day: the clerk saved, the leak stopped, both, or neither
  function day1Lead() {
    const clerk = !!S.defector, mole = moleCaught();
    if (clerk && mole) return { lead: "BATH BENCH MAN ALIVE, AND WHITEHALL \u2018CALM\u2019", sub: vary(["Former foreign official stable overnight \u00b7 Police leave the Circus \u00b7 Downing Street \u2018satisfied\u2019", "Collapse victim \u2018out of danger\u2019 \u00b7 Doctors baffled \u00b7 Ministers \u2018relaxed\u2019"]), pic: "h-bath", alt: "A Bath crescent at dusk after rain, a bench under a street lamp" };
    if (clerk) return { lead: "BATH COLLAPSE: A SECOND VISITOR \u2018UNDER PROTECTION\u2019", sub: vary(["Former foreign official still unconscious \u00b7 A woman from Vienna \u2018assisting police\u2019 \u00b7 No.10 says little", "Police guard on a Bath hospital ward \u00b7 Foreign visitor \u2018safe and well\u2019 \u00b7 Embassy \u2018not informed\u2019"]), pic: "h-clerk", alt: "A woman in a headscarf with a small case on a wet city street at dusk" };
    if (mole) return { lead: "WHITEHALL OFFICIAL QUITS AS BATH MAN FIGHTS ON", sub: vary(["Senior civil servant gone \u2018for family reasons\u2019 \u00b7 Bench victim still critical \u00b7 No.10: \u2018a personnel matter\u2019", "Desk cleared overnight in a quiet department \u00b7 Bath man fights for life \u00b7 Ministers decline to comment"]), pic: "h-london", alt: "Whitehall at night in the rain, a figure under an umbrella and a red bus" };
    return { lead: "MAN FIGHTS FOR LIFE AFTER BATH BENCH COLLAPSE", sub: vary(["Former foreign official found near the Circus \u00b7 Police cordon overnight \u00b7 Downing Street \u2018monitoring\u2019", "Doctors \u2018puzzled\u2019 by Bath collapse \u00b7 Police seal off the Circus \u00b7 Varenian embassy \u2018not aware\u2019"]), pic: "h-bath", alt: "A Bath crescent at dusk after rain, a bench under a street lamp" };
  }
  // the secondary result under the lead, in newspaper words (Days 1-3: the leak inside Whitehall)
  function secondLine() {
    if (S.day >= 4) return window.AH4.banner();
    if (moleCaught()) return { t: S.day === 1 ? "Whitehall leak \u2018plugged\u2019, sources say" : "Whitehall leak inquiry \u2018closed\u2019", ok: true };
    if (S.accused && S.accused !== "none") return { t: S.day === 1 ? "Civil servant suspended, then cleared" : "Leak inquiry \u2018back to square one\u2019", ok: false };
    return { t: "Whitehall still hunting a leak, sources say", ok: false };
  }
  function paperData() {
    // round 8 (N3): the paper only prints what a newspaper could know: today's public stories, no officer names, plans or game terms.
    // hotfix 1: today's stories are written at the end of the day, after the climax, so they never contradict the lead. The
    // climax case (flash) is the lead itself, so its own line is left out, and a line about the captive still being held is
    // re-dated once the dawn swap has freed them.
    const C = CASES(), freed = S.day === 5 && (S.done.swap === "win" || S.done.swap === "mixed");
    const calls = S.log.filter(function (l) { return l.head && !(C[l.id] || {}).flash; }).map(function (l) {
      const hf = (C[l.id] || {}).headFreed, t = freed && hf && l.res in hf ? hf[l.res] : l.head; return t ? { t: t, res: l.res } : null; }).filter(Boolean);
    if (S.call && S.day === 1) calls.push({ t: S.call.choice === "deny" ? "No.10 \u2018reassured\u2019 after spy chief names officer" : "Spy chief defies Downing Street over leak", res: S.call.choice === "deny" ? "loss" : "win" });
    const p = S.day === 1 ? day1Lead() : S.day >= 4 ? window.AH4.paperLead() : S.day === 3 ? window.AH3.paperLead() : window.AH2.paperLead();
    const d = { calls: calls, day: S.day, lead: p.lead, sub: p.sub, pic: p.pic, alt: p.alt || "", second: secondLine(), poll: moodHead() };
    d.side = alsoInside([d.lead, d.sub, d.second.t], calls.map(function (c) { return c.t; }), S.day, 2);
    return d;
  }
  // a plain warning on the desk when a gauge is close to ending the week
  function lowWarn() {
    // GT-B043: the figures are the top bar's (Service includes the officers' loyalty and stress), so the warning and the bar can't disagree
    const t = score(S.meters.capital), v = svc();
    if (S.meters.capital != null && t <= 25) return "No.10 trust is low (" + t + "/100). Wins win it back.";
    if (S.meters.service != null && v <= 25) return "Service is low (" + v + "/100). Under 30, officers refuse the highest-risk plans, and the lower it goes, the less likely every plan is to work. Safer plans and the right officer protect it.";
    return "";
  }
  // the radio bulletin read over the front page: one per day, one per ending
  function bulletinId() { if (S.day >= 4) return window.AH4.bulletinId(); if (S.day === 1) return "bulletin_day1"; if (S.day === 2) return S.done.exit === "win" ? "bulletin_day2_win" : "bulletin_day2_lose"; if (S.deal === "deal") return "bulletin_end_traded"; return "bulletin_end_" + ({ win: "win", mixed: "mixed" }[S.done.exfil] || "loss"); }
  function paperHTML(d) {
    return '<div class="frontpage fp2" id="paper"><div class="mast">The London Evening Bugle</div><div class="dateline"><span>' + paperEd(d.day)[0] + "</span><span>" + paperEd(d.day)[1] + "</span><span>2p</span></div>" +
      (d.pic ? '<figure class="fpic"><img src="' + pic(d.pic) + '" alt="' + esc(d.alt) + '"></figure>' : "") +
      '<h1 class="lead">' + esc(d.lead) + '</h1><p class="subd">' + esc(d.sub) + "</p>" +
      '<p class="second ' + (d.second.ok ? "ok" : "bad") + '">' + esc(d.second.t) + "</p>" +
      '<div class="also">' + d.side.map(function (t) { return "<p>" + esc(t) + "</p>"; }).join("") + "</div>" +
      '<div class="poll">' + esc(d.poll) + "</div></div>";
  }
  function paper(opts) {
    opts = opts || {};
    const d = paperData(), hold = opts.first && !(FAST || window.__SPY_FAST__ || FEEL.reduce);
    chrome(true); save("summary"); if (window.VOICE && VOICE.hush) VOICE.hush(); // nothing from the report's read-out carries on over the paper
    // hotfix 1 (Wayne): the radio bulletin no longer plays over the front page, where its caption covered the bottom of the
    // paper. It waits until the paper is put down and opens the report's read-out (summary), once per day.
    // batch 2 pacing: the page is held for three seconds before the button shows, so it is read, not skipped
    render(paperHTML(d) + '<p class="saved" id="savedmsg" aria-live="polite"></p>' +
      '<div class="fpbtns' + (hold ? " wait" : "") + '" id="fpbtns"><button class="btn ghost paper-save" id="save">Save to Photos</button>' + (opts.first ? '<button class="btn primary paper-back" id="toreport">Ash\u2019s report \u2192</button>' : '<button class="btn primary paper-back" id="paperback">\u2190 Back</button>') + "</div>",
      opts.first ? "Tonight\u2019s front page. Ash\u2019s report is next." : "Save it to Photos, or go back.");
    $("save").onclick = savePaper;
    fitPaper(); if (document.fonts && document.fonts.ready) document.fonts.ready.then(fitPaper); setTimeout(fitPaper, 400); // again once the fonts and the tip bar have settled
    const leave = function (go) { if (window.VOICE && VOICE.hush) VOICE.hush(); go(); };
    if (hold) setTimeout(function () { const b = $("fpbtns"); if (b) b.classList.remove("wait"); }, 3000);
    if (opts.first) {
      const toReport = function () { if (S.paperDay === S.day) return; S.paperDay = S.day; save("summary"); leave(summary); };
      $("toreport").onclick = toReport;
      $("paper").addEventListener("click", function () { const b = $("fpbtns"); if (b && !b.classList.contains("wait")) toReport(); });
    } else $("paperback").onclick = function () { leave(opts.back || summary); };
  }
  // batch 2: the paper and its buttons on one screen: a long lead or larger text takes height from the picture, not a scroll
  function fitPaper() {
    const b = $("fpbtns"), f = document.querySelector("#paper .fpic"), hb = $("hintbar"); if (!b || !f) return;
    f.style.height = ""; const lim = Math.min(innerHeight, hb && hb.offsetHeight && getComputedStyle(hb).visibility !== "hidden" ? innerHeight - hb.offsetHeight : innerHeight) - 6, over = b.getBoundingClientRect().bottom - lim;
    const h = Math.round(f.getBoundingClientRect().height - over); if (over > 0 && h >= 110) f.style.height = h + "px"; // a small phone scrolls instead of a postage stamp
  }
  function wrap(ctx, text, x, y, maxW, lh) {
    const words = text.split(" "); let line = "";
    words.forEach(function (w) { const t = line ? line + " " + w : w; if (ctx.measureText(t).width > maxW && line) { ctx.fillText(line, x, y); y += lh; line = w; } else line = t; });
    if (line) { ctx.fillText(line, x, y); y += lh; }
    return y;
  }
  function drawPaper() {
    const d = paperData(), W = 1080, H = 1440, c = document.createElement("canvas"); c.width = W; c.height = H;
    const x = c.getContext("2d"), serif = 'Georgia, "Times New Roman", serif', mono = '"Courier New", Courier, monospace';
    x.fillStyle = "#efe6d2"; x.fillRect(0, 0, W, H);
    for (let i = 0; i < 3000; i++) { x.fillStyle = "rgba(90,70,40," + Math.random() * 0.05 + ")"; x.fillRect(Math.random() * W, Math.random() * H, 2, 2); }
    x.fillStyle = "#1c1a16"; x.textAlign = "center"; let ms = 92; do { x.font = "bold " + ms + "px " + serif; ms -= 2; } while (x.measureText("The London Evening Bugle").width > W - 120); x.fillText("The London Evening Bugle", W / 2, 130);
    x.fillRect(60, 160, W - 120, 4); x.fillRect(60, 214, W - 120, 2);
    x.font = "24px " + mono; x.textAlign = "left"; x.fillText(paperEd(d.day)[0].toUpperCase(), 64, 198); x.textAlign = "center"; x.fillText(paperEd(d.day)[1].toUpperCase(), W / 2, 198); x.textAlign = "right"; x.fillText("2p", W - 64, 198);
    // the picture from the page itself, cropped to the frame
    let y = 236; const im = document.querySelector("#paper .fpic img");
    if (im && im.complete && im.naturalWidth) {
      const fw = W - 120, fh = 470, r = Math.max(fw / im.naturalWidth, fh / im.naturalHeight), sw = fw / r, sh = fh / r;
      x.drawImage(im, (im.naturalWidth - sw) / 2, (im.naturalHeight - sh) / 2, sw, sh, 60, y, fw, fh); y += fh + 14;
    }
    x.fillStyle = "#1c1a16"; x.textAlign = "left"; x.font = "bold 66px " + serif; y = wrap(x, d.lead, 64, y + 60, W - 128, 74);
    x.font = "italic 30px " + serif; x.fillStyle = "#3b352b"; y = wrap(x, d.sub, 64, y + 6, W - 128, 40);
    x.fillStyle = d.second.ok ? "#1f3a2a" : "#7a1f1f"; x.fillRect(60, y + 4, W - 120, 56);
    x.fillStyle = "#efe6d2"; x.font = "bold 28px " + mono; x.textAlign = "center"; x.fillText(d.second.t.toUpperCase().slice(0, 58), W / 2, y + 42); x.textAlign = "left";
    y += 100; x.fillStyle = "#1c1a16"; x.font = "bold 30px " + serif;
    d.side.forEach(function (t) { y = wrap(x, t, 64, y, W - 128, 38) + 10; });
    x.fillRect(60, H - 130, W - 120, 2); x.font = "italic 26px " + serif; x.fillText(d.poll, 64, H - 92);
    x.font = "20px " + mono; x.fillStyle = "#6b6252"; x.textAlign = "center"; x.fillText("ALBION HOUSE \u00b7 an invented British spy story \u00b7 all states, firms and people fictional", W / 2, H - 30);
    return c;
  }
  function savePaper() {
    const c = drawPaper(), msg = $("savedmsg");
    if (window.NATIVE && NATIVE.canShareImage && NATIVE.canShareImage()) {
      msg.textContent = "In the share sheet, tap \u2018Save Image\u2019 to put it in Photos.";
      NATIVE.shareImage(c, "albion-house-front-page-day" + S.day + ".png", "The London Evening Bugle").then(function (r) {
        msg.textContent = r === "shared" ? "Done." : r === "cancelled" ? "Not saved." : "Couldn\u2019t open the share sheet. Try again.";
      });
      return;
    }
    c.toBlob(function (b) {
      const name = "albion-house-front-page.png";
      let file = null; try { file = new File([b], name, { type: "image/png" }); } catch (e) {}
      if (file && navigator.canShare && navigator.canShare({ files: [file] })) {
        if (window.__SAVE_LOG) __SAVE_LOG.push("webshare:" + name);
        navigator.share({ files: [file], title: "The London Evening Bugle", text: "My day as C at Albion House" }).then(function () { msg.textContent = "Shared."; }).catch(function () { msg.textContent = "Not shared."; });
      } else {
        if (window.__SAVE_LOG) __SAVE_LOG.push("download:" + name);
        const a = document.createElement("a"); a.href = URL.createObjectURL(b); a.download = name; document.body.appendChild(a); a.click(); a.remove();
        setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000); msg.textContent = "Saved as " + name + ".";
      }
    }, "image/png");
  }

  // ---------- mute and a light tap on every button ----------
  function muteBtn() { const b = $("mute"); if (!b || !window.SFX) return; b.textContent = SFX.muted ? "\uD83D\uDD07" : "\uD83D\uDD0A"; b.setAttribute("aria-pressed", SFX.muted ? "true" : "false"); }
  if ($("mute")) $("mute").onclick = function () { if (window.SFX) { SFX.unlock(); SFX.setMuted(!SFX.muted); } muteBtn(); };
  muteBtn();
  // haptics for every control live in native.js (one feel per action)

  // shared with day2.js
  window.AH = { intro: intro, echoFate: echoFate, caseReadout: caseReadout, HEADS: HEADS, D: D, $: $, esc: esc, pic: pic, rnd: function () { return rnd(); }, S: function () { return S; }, hh: hh, LH: LH, dueOf: dueOf, late: late, AG: AG, first: first,
    render: render, ash: ash, tip: tip, face: face, condOf: condOf, meters: meters, ticker: ticker, liveHead: liveHead, save: save, advance: advance, apply: apply, deltas: deltas, headline: headline,
    opLoss: opLoss, opGain: opGain, serviceMorale: serviceMorale, officerShift: officerShift, restFor: rest, sab: sab, rollOutcome: rollOutcome, rollRes: rollRes, bandPct: bandPct, partBand: partBand, partOf: partOf, cleanOf: cleanOf, overnightText: overnightText, OVERNIGHT: OVERNIGHT, isTired: isTired, pro: pro, tipNo: tipNo, tipsOrder: TIPS_ORDER, RISK: RISK, riskLevel: riskLevel, riskDots: riskDots, riskTag: riskTag, effTx: effTx, chanceTx: chanceTx, caseDelta: caseDelta, shape: shape, phone: phone, briefing: briefing, accuse: accuse, agentCard: agentCard, morale: morale, loseOfficer: loseOfficer, summary: summary, diff: diff, clamp5: clamp5, CASES: CASES, store: store, pips: pips, finishCase: finishCase, benchLine: benchLine, moleCaught: moleCaught, moleText: moleText, freeAgents: freeAgents, chrome: chrome, dossier: dossier, officerFile: officerFile, caseFile: caseFile, lesson: lesson, svc: svc, score: score, scores: scores, relabel: relabel, svcShown: svcShown, driftOf: driftOf, markBar: markBar, barText: barText, readJ: readJ, endingsHTML: endingsHTML, pastGames: pastGames, playDay: playDay, pastGamesHTML: pastGamesHTML, title: title, daySelect: daySelect, canReplayDay: function () { return !!loadJSON(DAY2); }, muteBtn: muteBtn, resumeScreen: resume, restartDay: restartDay, resolve: resolve, openCase: openCase, caseImg: function (id) { return "img/h-" + (HEADS[id] || "york") + ".jpg"; }, oddsFor: oddsFor, weekTight: weekTight, showdownTight: showdownTight, fitMark: fitMark, showFitMark: showFitMark, showExactPreview: showExactPreview, showExactPlan: showExactPlan, oddsChip: oddsChip, failLine: failLine, failMeters: failMeters, previewBand: previewBand, unlockedApproaches: unlockedApproaches, chaseFitMark: chaseFitMark, opTerms: opTerms, trapFor: trapFor, officerFile: officerFile, sackCount: sackCount, echoesOf: echoesOf, echoFate: echoFate, echoCard: echoCard, echoChip: echoChip, storyLine: storyLine, callTally: callTally, sacked: sacked, sackRule: sackRule, no10Night: no10Night, SACK_LOW: SACK_LOW, OPM: OPM, fold: fold, oddsParts: oddsParts, statusName: statusName, gradeOf: gradeOf, gradeScore: gradeScore, boardScore: boardScore, lowerFirst: lowerFirst, fileNo: fileNo, outNow: outNow, returning: returning, coldOpen: coldOpen, diffAfterDay1: diffAfterDay1, gradeParts: gradeParts, fresh: function (p, t) { fresh(p, t); }, FAST: FAST, svcLow: svcLow, flyOn: flyOn, no10Took: no10Took, NO10_TAKE: NO10_TAKE, end6Letter: end6Letter, fileWhy: fileWhy, pmLine: pmLine, craftNote: craftNote, eodPaper: eodPaper, eodNewGame: eodNewGame, vary: vary, PM_LINES: PM_LINES, GRADE_AT: GRADE_AT, accuseResolve: accuseResolve, recIdx: recIdx, remaining: remaining, lowWarn: lowWarn, missDelta: missDelta, applyMiss: applyMiss, dayText: dayText, confirmEndDay: confirmEndDay, missedLogs: missedLogs, missLine: missLine, missCopy: missCopy, quoteFile: quoteFile, caseTitle: caseTitle, settleDay: settleDay };

  fresh();
  if (/[?&]trailer=1/.test(location.search)) CINE.trailer();
  else title(); // the opening film now plays when you take the chair, not at launch
  window.__SPY__ = { state: function () { return S; }, fresh: function () { fresh(); title(); }, paperDataURL: function () { return drawPaper().toDataURL("image/png"); }, paperData: function () { return paperData(); }, liveHead: function (h) { return liveHead(h); } }; // hotfix 1: paperData for the In brief sweep
})();
