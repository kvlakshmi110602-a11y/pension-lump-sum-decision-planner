import React, { useEffect, useState } from "react";
import type { PensionAnalysis, PensionPlan } from "../types";

const money = (cents: number) =>
  (cents / 100).toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });

const FIELDS: Array<[keyof PensionPlan, string]> = [
  ["monthlyPension", "Monthly pension ($)"],
  ["lumpSum", "Lump sum offered ($)"],
  ["colaPercent", "Pension COLA (%/yr)"],
  ["years", "Payment horizon (years)"],
  ["discountRate", "Discount rate (%)"],
  ["investmentReturn", "Assumed lump-sum return (%)"],
  ["survivorPercent", "Survivor benefit (%)"],
  ["survivorReductionPercent", "Joint-option reduction (%)"],
  ["spouseExtraYears", "Survivor-only years"],
  ["inflationPercent", "Inflation (%)"]
];

export function PensionPlanner() {
  const [plan, setPlan] = useState<PensionPlan | null>(null);
  const [result, setResult] = useState<PensionAnalysis | null>(null);

  useEffect(() => {
    fetch("/api/defaults").then(r => r.json()).then(d => setPlan(d.defaultPlan));
  }, []);
  useEffect(() => {
    if (!plan) return;
    fetch("/api/analyze", { method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify(plan) })
      .then(r => r.json()).then(d => setResult(d.analysis));
  }, [plan]);

  if (!plan) return <p>Loading sample plan…</p>;
  return (
    <main>
      <h1>Pension vs Lump Sum Decision Planner</h1>
      <p>Sample data only — not a pension offer or financial advice.</p>
      <form aria-label="Pension assumptions">
        {FIELDS.map(([key, label]) => (
          <label key={key}>{label}
            <input type="number" value={plan[key]}
              onChange={e => setPlan({ ...plan, [key]: Number(e.target.value) })} />
          </label>
        ))}
      </form>
      {result && (
        <section aria-live="polite">
          <h2>Verdict: {result.verdict}</h2>
          <ul>
            <li>Pension present value: {money(result.singleLife.presentValueCents)}</li>
            <li>Lump sum: {money(result.lumpSum.lumpCents)}
              {result.lumpVsPresentValueRatio !== null &&
                ` (${Math.round(result.lumpVsPresentValueRatio * 100)}% of pension value)`}</li>
            <li>Implied return the lump must earn: {result.impliedReturnPercent ?? "—"}%/yr</li>
            <li>Lump invested and drawn like the pension: {result.lumpSum.lastsFullHorizon
              ? `lasts, ending ${money(result.lumpSum.endingBalanceCents)}`
              : `runs out after ${result.lumpSum.depletionYears} years`}</li>
            <li>Joint-and-survivor: {money(result.jointAndSurvivor.reducedMonthlyCents)}/mo,
              survivor {money(result.jointAndSurvivor.survivorMonthlyCents)}/mo</li>
          </ul>
          <ul>{result.warnings.map(w => <li key={w}>{w}</li>)}</ul>
        </section>
      )}
    </main>
  );
}
