"use strict";
/**
 * Pension vs Lump Sum Decision Planner — sample-data decision model.
 * Illustrative only: not a pension offer, actuarial valuation, or advice.
 * All money is integer cents internally; rates are annual percentages.
 */
const DEFAULT_PLAN = {
  monthlyPension: 3200,       // $/month, single-life option
  lumpSum: 520000,           // $ offered instead of the pension
  colaPercent: 1.5,          // annual cost-of-living adjustment on pension
  years: 25,                 // payment horizon (life-expectancy assumption)
  discountRate: 4,           // % used to present-value the pension
  investmentReturn: 5,       // % assumed return if lump sum is invested
  survivorPercent: 50,       // % of reduced pension paid to survivor
  survivorReductionPercent: 10, // % reduction for joint-and-survivor option
  spouseExtraYears: 5,       // survivor-only years after the main horizon
  inflationPercent: 2.5
};
const clamp = (v, lo, hi, d) => {
  const n = Number(v);
  return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : d;
};
function normalize(input = {}) {
  const p = { ...DEFAULT_PLAN, ...(input || {}) };
  return {
    monthlyPension: clamp(p.monthlyPension, 0, 100000, DEFAULT_PLAN.monthlyPension),
    lumpSum: clamp(p.lumpSum, 0, 10000000, DEFAULT_PLAN.lumpSum),
    colaPercent: clamp(p.colaPercent, 0, 10, DEFAULT_PLAN.colaPercent),
    years: Math.round(clamp(p.years, 1, 50, DEFAULT_PLAN.years)),
    discountRate: clamp(p.discountRate, 0, 15, DEFAULT_PLAN.discountRate),
    investmentReturn: clamp(p.investmentReturn, -5, 15, DEFAULT_PLAN.investmentReturn),
    survivorPercent: clamp(p.survivorPercent, 0, 100, DEFAULT_PLAN.survivorPercent),
    survivorReductionPercent: clamp(p.survivorReductionPercent, 0, 50, DEFAULT_PLAN.survivorReductionPercent),
    spouseExtraYears: Math.round(clamp(p.spouseExtraYears, 0, 30, DEFAULT_PLAN.spouseExtraYears)),
    inflationPercent: clamp(p.inflationPercent, 0, 10, DEFAULT_PLAN.inflationPercent)
  };
}
const cents = dollars => Math.round(dollars * 100);
/** Monthly payment in month m (0-based); COLA steps up once a year. */
function paymentAt(monthlyCents, colaPercent, m) {
  return Math.round(monthlyCents * Math.pow(1 + colaPercent / 100, Math.floor(m / 12)));
}
/** Nominal total + present value of a COLA pension over `months`. */
function pensionValue(monthlyCents, colaPercent, months, discountRate) {
  const r = discountRate / 100 / 12;
  let nominal = 0, pv = 0;
  for (let m = 0; m < months; m++) {
    const pay = paymentAt(monthlyCents, colaPercent, m);
    nominal += pay;
    pv += pay / Math.pow(1 + r, m + 1); // end-of-month payments
  }
  return { nominalCents: nominal, presentValueCents: Math.round(pv) };
}
/**
 * Invest the lump sum and withdraw the pension amount each month.
 * Returns when the money runs out (or the ending balance if it lasts).
 */
function lumpDepletion(lumpCents, monthlyCents, colaPercent, months, returnPercent) {
  const r = returnPercent / 100 / 12;
  let balance = lumpCents, withdrawn = 0;
  for (let m = 0; m < months; m++) {
    balance = Math.round(balance * (1 + r));
    const pay = paymentAt(monthlyCents, colaPercent, m);
    if (balance < pay) {
      return { lastsFullHorizon: false, depletionMonth: m + 1,
               depletionYears: Math.round(((m + 1) / 12) * 10) / 10,
               endingBalanceCents: 0, totalWithdrawnCents: withdrawn + balance,
               shortfallCents: pay - balance };
    }
    balance -= pay; withdrawn += pay;
  }
  return { lastsFullHorizon: true, depletionMonth: null, depletionYears: null,
           endingBalanceCents: balance, totalWithdrawnCents: withdrawn, shortfallCents: 0 };
}
/**
 * The investment return the lump sum must earn to exactly fund the pension
 * payments — solved by binary search on the present-value equation.
 * Null when even a 30% return cannot fund it, or the lump already covers
 * the payments at a -10% return.
 */
function impliedReturn(lumpCents, monthlyCents, colaPercent, months) {
  if (lumpCents <= 0 || monthlyCents <= 0) return null;
  const pvAt = rate => pensionValue(monthlyCents, colaPercent, months, rate).presentValueCents;
  if (pvAt(30) > lumpCents) return null;      // needs > 30%/yr
  if (pvAt(-10) < lumpCents) return null;     // covered even losing 10%/yr
  let lo = -10, hi = 30;
  for (let i = 0; i < 80; i++) {
    const mid = (lo + hi) / 2;
    if (pvAt(mid) > lumpCents) lo = mid; else hi = mid;
  }
  return Math.round(((lo + hi) / 2) * 100) / 100;
}
function analyze(input = {}) {
  const plan = normalize(input);
  const monthlyCents = cents(plan.monthlyPension);
  const lumpCents = cents(plan.lumpSum);
  const months = plan.years * 12;

  const single = pensionValue(monthlyCents, plan.colaPercent, months, plan.discountRate);

  // Joint-and-survivor: reduced payment during main horizon, then
  // survivorPercent of the reduced amount for spouseExtraYears.
  const reducedCents = Math.round(monthlyCents * (1 - plan.survivorReductionPercent / 100));
  const survivorCents = Math.round(reducedCents * plan.survivorPercent / 100);
  const jointMain = pensionValue(reducedCents, plan.colaPercent, months, plan.discountRate);
  let survivorNominal = 0, survivorPv = 0;
  const r = plan.discountRate / 100 / 12;
  for (let m = 0; m < plan.spouseExtraYears * 12; m++) {
    const pay = paymentAt(survivorCents, plan.colaPercent, months + m);
    survivorNominal += pay;
    survivorPv += pay / Math.pow(1 + r, months + m + 1);
  }
  const joint = {
    reducedMonthlyCents: reducedCents,
    survivorMonthlyCents: survivorCents,
    monthlyCostOfSurvivorOptionCents: monthlyCents - reducedCents,
    nominalCents: jointMain.nominalCents + survivorNominal,
    presentValueCents: jointMain.presentValueCents + Math.round(survivorPv)
  };

  const depletion = lumpDepletion(lumpCents, monthlyCents, plan.colaPercent, months, plan.investmentReturn);
  const implied = impliedReturn(lumpCents, monthlyCents, plan.colaPercent, months);
  const lumpVsPvRatio = single.presentValueCents > 0
    ? Math.round((lumpCents / single.presentValueCents) * 1000) / 1000 : null;
  const verdict = lumpVsPvRatio === null ? "insufficient-data"
    : lumpVsPvRatio < 0.9 ? "pension-favored-on-value"
    : lumpVsPvRatio <= 1.1 ? "close-call" : "lump-favored-on-value";

  // Purchasing power of the final-year payment in today's dollars.
  const finalMonthlyCents = paymentAt(monthlyCents, plan.colaPercent, months - 1);
  const realFinalMonthlyCents = Math.round(
    finalMonthlyCents / Math.pow(1 + plan.inflationPercent / 100, plan.years));

  const warnings = [];
  if (plan.colaPercent < plan.inflationPercent)
    warnings.push("COLA is below assumed inflation, so the pension loses purchasing power over time.");
  if (!depletion.lastsFullHorizon)
    warnings.push("At the assumed return, the lump sum runs out before the payment horizon ends.");
  if (implied !== null && implied > plan.investmentReturn)
    warnings.push("The lump sum must earn more than the assumed return to match the pension.");
  if (plan.survivorPercent === 0)
    warnings.push("Survivor benefit is 0%: a spouse would receive nothing after the retiree's death under this option.");
  warnings.push("Sample model only — it ignores taxes, mortality probabilities, plan funding, and personal health/family factors.");

  return {
    plan,
    singleLife: { monthlyCents, finalMonthlyCents, realFinalMonthlyCents, ...single },
    jointAndSurvivor: joint,
    lumpSum: { lumpCents, ...depletion },
    impliedReturnPercent: implied,
    lumpVsPresentValueRatio: lumpVsPvRatio,
    verdict,
    warnings,
    disclaimer: "Sample data only — not a pension offer, actuarial valuation, or financial advice."
  };
}
function sensitivity(input = {}) {
  const plan = normalize(input);
  const byYears = [15, 20, 25, 30, 35].map(years => {
    const a = analyze({ ...plan, years });
    return { years, presentValueCents: a.singleLife.presentValueCents,
             nominalCents: a.singleLife.nominalCents,
             lumpLasts: a.lumpSum.lastsFullHorizon,
             depletionYears: a.lumpSum.depletionYears,
             impliedReturnPercent: a.impliedReturnPercent, verdict: a.verdict };
  });
  const byReturn = [2, 4, 6, 8].map(investmentReturn => {
    const a = analyze({ ...plan, investmentReturn });
    return { investmentReturn, lumpLasts: a.lumpSum.lastsFullHorizon,
             depletionYears: a.lumpSum.depletionYears,
             endingBalanceCents: a.lumpSum.endingBalanceCents };
  });
  const byDiscount = [2, 4, 6].map(discountRate => {
    const a = analyze({ ...plan, discountRate });
    return { discountRate, presentValueCents: a.singleLife.presentValueCents,
             lumpVsPresentValueRatio: a.lumpVsPresentValueRatio, verdict: a.verdict };
  });
  return { byYears, byReturn, byDiscount };
}
function createStore() {
  let nextId = 1; const items = [];
  return {
    list: () => items.slice(),
    add(name, plan) {
      const item = { id: nextId++, name: String(name || "Scenario").slice(0, 80),
                     plan: normalize(plan), analysis: analyze(plan) };
      items.push(item); return item;
    },
    remove(id) {
      const i = items.findIndex(x => x.id === Number(id));
      if (i < 0) return false;
      items.splice(i, 1); return true;
    }
  };
}
module.exports = { DEFAULT_PLAN, normalize, paymentAt, pensionValue, lumpDepletion,
                   impliedReturn, analyze, sensitivity, createStore };
