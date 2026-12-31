"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { DEFAULT_PLAN, normalize, paymentAt, pensionValue, lumpDepletion,
        impliedReturn, analyze, sensitivity, createStore } = require("../lib/pension");

test("defaults are the documented sample plan", () => {
  assert.equal(DEFAULT_PLAN.monthlyPension, 3200);
  assert.equal(DEFAULT_PLAN.lumpSum, 520000);
});
test("normalize clamps out-of-range input", () => {
  const p = normalize({ years: 999, colaPercent: -3, survivorPercent: 500 });
  assert.equal(p.years, 50); assert.equal(p.colaPercent, 0); assert.equal(p.survivorPercent, 100);
});
test("COLA steps up once a year, not monthly", () => {
  assert.equal(paymentAt(100000, 10, 0), 100000);
  assert.equal(paymentAt(100000, 10, 11), 100000);
  assert.equal(paymentAt(100000, 10, 12), 110000);
});
test("no COLA, no discount: nominal equals PV equals months x payment", () => {
  const v = pensionValue(100000, 0, 24, 0);
  assert.equal(v.nominalCents, 2400000);
  assert.equal(v.presentValueCents, 2400000);
});
test("discounting lowers present value below nominal", () => {
  const v = pensionValue(320000, 1.5, 300, 4);
  assert.ok(v.presentValueCents < v.nominalCents);
});
test("a huge lump sum lasts the full horizon with money left", () => {
  const d = lumpDepletion(100000000, 100000, 0, 120, 5);
  assert.equal(d.lastsFullHorizon, true);
  assert.ok(d.endingBalanceCents > 0);
});
test("a tiny lump sum depletes and reports when", () => {
  const d = lumpDepletion(500000, 100000, 0, 120, 0);
  assert.equal(d.lastsFullHorizon, false);
  assert.equal(d.depletionMonth, 6); // $5,000 funds five $1,000 payments
});
test("implied return solves the PV equation", () => {
  const lump = pensionValue(320000, 1.5, 300, 6).presentValueCents;
  const r = impliedReturn(lump, 320000, 1.5, 300);
  assert.ok(Math.abs(r - 6) < 0.05, `expected ~6, got ${r}`);
});
test("implied return is null for a zero lump sum", () => {
  assert.equal(impliedReturn(0, 320000, 1.5, 300), null);
});
test("joint option reduces the payment and pays a survivor amount", () => {
  const a = analyze({});
  assert.equal(a.jointAndSurvivor.reducedMonthlyCents, 288000); // $3,200 - 10%
  assert.equal(a.jointAndSurvivor.survivorMonthlyCents, 144000); // 50% of reduced
  assert.equal(a.jointAndSurvivor.monthlyCostOfSurvivorOptionCents, 32000);
});
test("verdict bands follow the lump-vs-PV ratio", () => {
  assert.equal(analyze({ lumpSum: 100000 }).verdict, "pension-favored-on-value");
  assert.equal(analyze({ lumpSum: 2000000 }).verdict, "lump-favored-on-value");
});
test("COLA below inflation triggers the purchasing-power warning", () => {
  const a = analyze({});
  assert.ok(a.warnings.some(w => w.includes("purchasing power")));
  assert.ok(a.singleLife.realFinalMonthlyCents < a.singleLife.finalMonthlyCents);
});
test("zero survivor percent is flagged", () => {
  const a = analyze({ survivorPercent: 0 });
  assert.ok(a.warnings.some(w => w.includes("Survivor benefit is 0%")));
});
test("longer horizon raises pension value in sensitivity", () => {
  const s = sensitivity({});
  const pvs = s.byYears.map(x => x.presentValueCents);
  assert.ok(pvs.every((v, i) => i === 0 || v > pvs[i - 1]));
});
test("higher assumed return never makes the lump deplete sooner", () => {
  const s = sensitivity({});
  const ends = s.byReturn.map(x => x.endingBalanceCents + (x.depletionYears || 99) * 100000000);
  assert.ok(ends.every((v, i) => i === 0 || v >= ends[i - 1]));
});
test("scenario store adds, lists and removes", () => {
  const store = createStore();
  const item = store.add("Default", {});
  assert.equal(store.list().length, 1);
  assert.equal(item.analysis.plan.monthlyPension, 3200);
  assert.equal(store.remove(item.id), true);
  assert.equal(store.remove(999), false);
});
