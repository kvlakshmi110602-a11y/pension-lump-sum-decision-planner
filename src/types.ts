export interface PensionPlan {
  monthlyPension: number; lumpSum: number; colaPercent: number; years: number;
  discountRate: number; investmentReturn: number; survivorPercent: number;
  survivorReductionPercent: number; spouseExtraYears: number; inflationPercent: number;
}
export interface PensionAnalysis {
  plan: PensionPlan;
  singleLife: { monthlyCents: number; finalMonthlyCents: number; realFinalMonthlyCents: number;
                nominalCents: number; presentValueCents: number };
  jointAndSurvivor: { reducedMonthlyCents: number; survivorMonthlyCents: number;
                      monthlyCostOfSurvivorOptionCents: number; nominalCents: number;
                      presentValueCents: number };
  lumpSum: { lumpCents: number; lastsFullHorizon: boolean; depletionYears: number | null;
             endingBalanceCents: number };
  impliedReturnPercent: number | null;
  lumpVsPresentValueRatio: number | null;
  verdict: string; warnings: string[]; disclaimer: string;
}
