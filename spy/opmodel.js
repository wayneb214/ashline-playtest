/* opmodel.js: the live-op radio call (Pull out / Hold / Push) in numbers. No DOM.
   One source for the buttons (ops.js), the result (spy.js resolve) and the balance sim (test/op-balance-sim.mjs),
   so the words on the buttons, what the game applies and what the sim scored can't drift apart. */
(function (root) {
  "use strict";
  function make(P) {
    const OPT = P.OPT, TRAP = P.TRAP;
    const cl = function (x) { return Math.max(5, Math.min(95, Math.round(x))); };
    // the chance of the plan coming off after the call (Pulling out has no roll: the case is lost)
    // On a trap the odds are cut hard and capped (Push at most TRAP.pushCap, Hold at most TRAP.holdCap), so a strong plan
    // can't make a trap look worth pushing: whatever the base, the screen says Pull out.
    function odds(choice, base, trap) {
      if (choice === "abort") return 0;
      // panel 6 v2 (Wayne): Push is the long shot. Hold's chance is the base plus Hold's edge, kept to (5 + gap)..OPT.hold.cap (85) unless the base is already higher, and
      // Push is always exactly OPT.push.gap below it, so Push stays the long shot (they may share a risk-dot count when the gap is narrower than a band).
      // panel 6 v15 (Wayne): the cap only stops Hold from adding past 85%; it never takes odds away (92% stays 92%, not 85%)
      const b = cl(base), g = pushGap(b), hold = g == null ? 0 : Math.max(5 + g, b, Math.min(OPT.hold.cap || 95, cl(b + OPT.hold.mod)));
      const pre = g == null ? cl(base + OPT[choice].mod) : choice === "hold" ? hold : hold - g; // no gap: the older models, for the report
      return trap ? Math.max(5, Math.min(TRAP[choice + "Cap"] || 95, Math.round(pre + (TRAP[choice] || 0)))) : pre;
    }
    // GT-B003: the better the plan already looks, the less a Push can add and the more it puts at risk, so past gapFrom the gap to Hold widens
    function pushGap(b) { const g = OPT.push.gap; return g == null ? g : g + Math.round(Math.max(0, cl(b) - (OPT.push.gapFrom == null ? 999 : OPT.push.gapFrom)) * (OPT.push.gapSlope || 0)); }
    // a failed Push blows the officer's cover this often: more often on a trap, and more often the more strained they are
    function burn(trap, stress) { return Math.min(0.9, (trap ? TRAP.burn : OPT.push.burn) + (OPT.push.burnStress || 0) * (stress || 0)); }
    // what the call itself does to the officer, on top of the plan's own stress
    //   stress: added whatever the result; lossStress: added on a loss; wound: hurt on a loss; signOff: a loss at 5 stress sends them home
    function officer(choice, res, trap) {
      if (choice === "abort") return { stress: 0, lossStress: 0, plan: false, loyal: OPT.abort.loyal || 0, wound: false, signOff: false, tired: false };
      if (choice === "hold") return { stress: OPT.hold.stress || 0, lossStress: 0, plan: OPT.hold.plan !== false, loyal: 0, wound: !!(trap && TRAP.holdWound), signOff: false, tired: false };
      return { stress: OPT.push.stress || 0, lossStress: 1, plan: true, loyal: 0, wound: true, signOff: true, tired: res !== "loss" };
    }
    // a failed Hold: the officer was kept back, so the plan's own losses land softer (not on a trap: they were waiting)
    function holdLossX(trap) { return trap ? 1 : OPT.hold.lossX == null ? 1 : OPT.hold.lossX; }
    function pushLossX() { return OPT.push.lossX == null ? 1 : OPT.push.lossX; }
    // the radio call's own price, paid on top of the case. Hold's waiting cost is only charged when waitOn says so
    // ("notWin": mixed or loss; unset or "always": every result, as in the older models). Push's fail hit is only on a loss.
    function callPrice(choice, res, trap) {
      if (choice === "abort") return OPT.abort.trust ? { capital: OPT.abort.trust } : {};
      if (choice === "hold") {
        if ((OPT.hold.waitOn || "always") === "notWin" && res === "win") return {};
        const x = {};
        if (OPT.hold.trust) x.capital = OPT.hold.trust;
        if (OPT.hold.service) x.service = OPT.hold.service;
        return x;
      }
      if (choice === "push" && res === "loss") {
        const x = {};
        if (OPT.push.failCapital) x.capital = OPT.push.failCapital;
        if (OPT.push.failService) x.service = OPT.push.failService;
        return x;
      }
      return {};
    }
    return { pushGap: pushGap, holdLossX: holdLossX, pushLossX: pushLossX, callPrice: callPrice, OPT: OPT, TRAP: TRAP, odds: odds, burn: burn, officer: officer, rate: TRAP.rate, P: P };
  }
  // Balanced against test/op-balance-sim.mjs (op-balance, 15 Nov). The old numbers are kept as BEFORE for the report.
  const BEFORE = { OPT: { push: { mod: 12, winX: 1.5, failService: -5, burn: 1 / 3, stress: 0 }, hold: { mod: -6, trust: -2, stress: 0 }, abort: { trust: -6, loyal: 0 } }, TRAP: { rate: 0, push: 0, hold: 0, burn: 1 / 3 } };
  // The version before panel 6 v2 (Push +14% and x1.5 on a win, Hold -4%, No.10 -1), kept for the report.
  const V7 = { OPT: { push: { mod: 14, winX: 1.5, failService: -5, burn: 0.25, burnStress: 0.1, stress: 0 }, hold: { mod: -4, trust: -1, stress: 0, lossX: 0.5 }, abort: { trust: -6, loyal: 1 } },
    TRAP: { rate: 0.2, push: -30, hold: -25, pushCap: 22, holdCap: 28, burn: 2 / 3, holdWound: true } };
  // Panel 6 v5 as published (d204dbd): Push x3, a failed Push Service -3. Kept for the report.
  const V5 = { OPT: { push: { mod: 2, gap: 14, winX: 3, failService: -3, burn: 0.1, burnStress: 0.05, stress: 0 }, hold: { mod: 16, cap: 85, trust: -1, service: -6, stress: 0, lossX: 0.5 }, abort: { trust: -6, loyal: 1 } },
    TRAP: { rate: 0.2, push: -30, hold: -25, pushCap: 22, holdCap: 28, burn: 2 / 3, holdWound: true } };
  // PREV (panel 6 v7 / plansimple): Push failService 0, Hold waiting cost on every result including a win.
  // Kept so nodial / HGD-13 can report before-and-after against the same model Wayne screenshotted.
  const PREV = { OPT: { push: { mod: 2, gap: 14, winX: 2.5, winMin: { capital: 5, service: 3 }, failService: 0, burn: 0.1, burnStress: 0.05, stress: 0 }, hold: { mod: 16, cap: 85, trust: -1, service: -6, stress: 0, lossX: 0.5 }, abort: { trust: -6, loyal: 1 } },
    TRAP: { rate: 0.2, push: -30, hold: -25, pushCap: 22, holdCap: 28, burn: 2 / 3, holdWound: true } };
  // NOW (HGD-13): Push is high risk, high reward — its worst case is clearly worse than Hold's in both meters on a normal
  // op (loss x1.5, a real fail hit on both meters, a higher burn chance); its best case stays the best (x3, at least
  // No.10 trust +5, Service +3). Hold keeps the +16% odds; waiting (No.10 trust -1, Service -6) is charged only when the
  // job does not come off cleanly, so a Hold's Best case never shows a loss. Push sits 4 below Hold (still the long shot)
  // so each call stays best in 15-55% of normal situations after the waiting cost leaves the win. Balanced with
  // test/op-balance-sim.mjs and test/op-hard-sim.mjs; Pull out is the call on 90%+ of traps.
  // GT0: NOW as published at 5fbadfa, kept as the 'before' for the Game Tester round
  const GT0 = { OPT: { push: { mod: 2, gap: 4, winX: 3, winMin: { capital: 5, service: 3 }, lossX: 1.5, failCapital: -4, failService: -8, burn: 0.15, burnStress: 0.08, stress: 0 }, hold: { mod: 16, cap: 85, trust: -1, service: -6, waitOn: "notWin", stress: 0, lossX: 0.5 }, abort: { trust: -6, loyal: 1 } },
    TRAP: { rate: 0.2, push: -30, hold: -25, pushCap: 22, holdCap: 28, burn: 2 / 3, holdWound: true } };
  // NOW (GT-B003, Game Tester round): the same call, but Push is no longer the answer at the odds Days 1-2 actually show (80-92%).
  // The better the plan already looks, the less a Push can add and the more it risks, so above 64% the gap between Hold and Push
  // widens (0.6 points per point; Push is 2 below Hold on a middling plan, about 20 below at 92%). Push's cost now lasts: the officer
  // comes back Tired (-14% on their next plan) and rest() carries that into the next day (spy.js). A pushed win pays at least
  // No.10 trust +6, Service +4; Hold's waiting price is Service -8 when the job does not come off cleanly (best case still free).
  // Balanced with test/op-balance-sim.mjs (base 15-95): Push best in about 28% of normal situations, 28% at 80-95%; Pull out on 97% of traps.
  const NOW = { OPT: { push: { mod: 2, gap: 2, gapFrom: 64, gapSlope: 0.6, winX: 3, winMin: { capital: 6, service: 4 }, winCap: { capital: 21 }, lossX: 1.5, failCapital: -4, failService: -10, burn: 0.15, burnStress: 0.08, stress: 0, tiredOdds: 14 }, hold: { mod: 16, cap: 85, trust: -1, service: -8, waitOn: "notWin", stress: 0, lossX: 0.5, winMin: { capital: 2, service: 1 } }, abort: { trust: -6, loyal: 1 } },
    TRAP: { rate: 0.2, push: -30, hold: -25, pushCap: 22, holdCap: 28, burn: 2 / 3, holdWound: true } };
  // panel 6 v2 as published (30f0bd0): the same without the 85% cap, kept for the report
  const V2 = { OPT: Object.assign({}, V5.OPT, { hold: Object.assign({}, V5.OPT.hold, { cap: 95 }) }), TRAP: V5.TRAP };
  const M = make(NOW); M.make = make; M.BEFORE = BEFORE; M.V7 = V7; M.V2 = V2; M.V5 = V5; M.PREV = PREV; M.GT0 = GT0; M.NOW = NOW;
  root.OPMODEL = M;
})(typeof window !== "undefined" ? window : globalThis);
