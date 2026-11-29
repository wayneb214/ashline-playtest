/* replay.js: endings found, Hard mode unlock, and a short bonus "What if…" day (three scenes, existing art).
   Act 1 endings are Day 3's: win, mixed, loss, traded. The bonus day adds two more; Act 2 (Day 6) adds four. */
(function () {
  "use strict";
  const KEY = "albion-endings", NAMES = { win: "Home safe", mixed: "Expelled, alive", loss: "On state TV", traded: "The trade", wi_good: "What if: the quiet night", wi_bad: "What if: the long night", a2_knight: "Knighted in silence", a2_quiet: "A quiet Tuesday", a2_scandal: "On the front page", a2_resign: "Resignation by Friday", sacked: "Out after days" };
  const ALL = Object.keys(NAMES);
  const get = function () { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } };
  const unlocked = function () { return ALL.slice(0, 4).some(function (e) { return get()[e]; }); };
  // Wayne (29 Nov): Hard unlocks only when you finish Standard once, i.e. get an Act 1 ending on Standard (any other difficulty or
  // ending does not). The first Act 1 ending of any kind still opens the bonus day.
  const HKEY = "albion-hard-unlocked";
  const hardUnlocked = function () { try { return localStorage.getItem(HKEY) === "1"; } catch (e) { return false; } };
  // GT-B037: before this rule, any Act 1 ending unlocked Hard. Players who had one then keep Hard: the first time the new rule loads,
  // an existing Act 1 ending is carried over (once; endings from now on follow the Standard-only rule).
  (function () { try { if (localStorage.getItem("albion-hard-rule2")) return; localStorage.setItem("albion-hard-rule2", "1"); if (unlocked() && localStorage.getItem(HKEY) !== "1") localStorage.setItem(HKEY, "1"); } catch (e) {} })();
  const UNLOCK_TXT = "Unlocked: the <b>bonus day</b> (on the title screen)";
  const HARD_TXT = "Unlocked: <b>Hard</b> mode (pick it when you start a new game)";
  function found(e) {
    // Hard: an Act 1 ending reached on Standard, whether or not the epilogue was found before
    let hardNow = false;
    if (ALL.slice(0, 4).indexOf(e) >= 0 && !hardUnlocked() && window.AH && AH.S && AH.S() && AH.S().diff === "standard") { try { localStorage.setItem(HKEY, "1"); } catch (x) {} hardNow = true; window.REPLAY_HARD_NEW = true; }
    const f = get(); if (f[e]) { if (hardNow) say(HARD_TXT); return; } const was = unlocked(); f[e] = 1; try { localStorage.setItem(KEY, JSON.stringify(f)); } catch (x) {}
    say("Epilogue found: " + NAMES[e]); if (!was && unlocked()) say(UNLOCK_TXT, "unlock"); if (hardNow) say(HARD_TXT, "unlock");
  }
  function say(t, k) { if (window.FUN && FUN.toast) FUN.toast(t, k); }
  // panel 6 item 17: the bonus day is also offered where a run ends (Day 3 and Day 6 summaries, the sacked paper)
  function endButtonHTML() { return unlocked() ? '<button class="btn ghost" id="whatif2">\u2726 Bonus day: What if\u2026 <small>(a short side story)</small></button>' : ""; }
  function bindEnd() { const b = document.getElementById("whatif2"); if (b) b.onclick = function () { if (window.VOICE) VOICE.stop(); scene(0, 0); }; }
  function titleHTML() {
    const n = ALL.filter(function (e) { return get()[e]; }).length;
    return (window.ENDINGS ? '<button class="btn ghost endings" id="gallery"><span>\u2756 Your record</span><small class="epicount">Epilogues found: ' + n + " of " + ALL.length + "</small>" + (window.AH && AH.endingsHTML ? AH.endingsHTML() : "") + "</button>" : '<div class="endings">Epilogues found: ' + n + " of " + ALL.length + "</div>") + (unlocked() ? '<button class="btn ghost" id="whatif">\u2726 Bonus day: What if\u2026</button>' : "");
  }
  function bindTitle() { const b = document.getElementById("whatif"); if (b) b.onclick = function () { scene(0, 0); }; const g = document.getElementById("gallery"); if (g) g.onclick = function () { ENDINGS.gallery(window.AH.title); }; }

  // the bonus day: Vass never left Vienna. Three calls; each choice is careful (+1) or rash (0).
  const SCENES = [
    { img: "v-defector", k: "Vienna \u00b7 08:00", t: "What if Vass never left Vienna?", p: "The clerk is still at her desk in the Grey House, and she has just rung the embassy line twice.",
      c: [["Tell her to sit tight and wait for a safe day", 1], ["Send a car for her now, in daylight", 0]] },
    { img: "v-border", k: "The border \u00b7 14:00", t: "A guard asks too many questions", p: "Our courier\u2019s papers are good, but the guard keeps turning the photo to the light.",
      c: [["Let him queue again at a different booth", 1], ["Have him argue his way through", 0]] },
    { img: "v-signal", k: "London \u00b7 23:00", t: "One message left to send", p: "A last line to Vienna. Short and plain, or with names, so she knows we mean it.",
      c: [["Short and plain: \u2018The weather holds\u2019", 1], ["With names, to reassure her", 0]] }
  ];
  function scene(i, score) {
    const A = window.AH;
    if (i >= SCENES.length) return end(score);
    const s = SCENES[i];
    A.chrome(false);
    A.render('<div data-screen="whatif"><div class="card dossier"><div class="kicker">Bonus day \u00b7 ' + s.k + " \u00b7 " + (i + 1) + " of 3</div>" +
      '<img class="vignette" src="' + A.pic(s.img) + '" alt=""><h2>' + s.t + "</h2><p>" + s.p + "</p>" +
      // QA round 1 (N8): the two choices come in a random order, so the careful one is not always the first
      (Math.random() < 0.5 ? [0, 1] : [1, 0]).map(function (j) { return '<button class="card appr" data-wi="' + j + '"><div class="t">' + s.c[j][0] + "</div></button>"; }).join("") + "</div></div>", "Nothing here touches your saved game.");
    document.querySelectorAll("[data-wi]").forEach(function (b) { b.onclick = function () { scene(i + 1, score + s.c[+b.getAttribute("data-wi")][1]); }; });
  }
  function end(score) {
    const A = window.AH, good = score >= 2, e = good ? "wi_good" : "wi_bad"; found(e);
    A.render('<div data-screen="whatif-end"><div class="card dossier"><div class="kicker">Bonus day \u00b7 ending</div><img class="vignette" src="' + A.pic(good ? "v-win" : "v-mixed") + '" alt="">' +
      "<h2>" + NAMES[e] + "</h2><p>" + (good ? "Patience wins. Vass walks out of Vienna a week later, on a quiet Tuesday, with nobody watching." : "Too loud, too soon. Vass is moved to a desk job far from any codebook. Nobody is hurt, but the door is closed.") + "</p>" +
      '<button class="btn primary" id="wiepi">\u25b6 Epilogue</button><button class="btn ghost" id="go">Back to the title</button></div></div>');
    A.$("go").onclick = A.title;
    A.$("wiepi").onclick = function () { if (window.ENDINGS) ENDINGS.play(e, false); };
  }
  window.REPLAY = { found: found, unlocked: unlocked, hardUnlocked: hardUnlocked, HARD_TXT: HARD_TXT, titleHTML: titleHTML, bindTitle: bindTitle, endButtonHTML: endButtonHTML, bindEnd: bindEnd, UNLOCK_TXT: UNLOCK_TXT, NAMES: NAMES };
})();
