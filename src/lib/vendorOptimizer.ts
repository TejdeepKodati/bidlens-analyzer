import {
  MEP_PACKAGES,
  MepPackage,
  PackageVendorComparison,
  ScoredVendorQuote,
  VendorAllocationSummary,
  VendorQuote,
} from './types';

function clampWeight(weight: number): number {
  if (!Number.isFinite(weight)) return 0.5;
  return Math.min(1, Math.max(0, weight));
}

/**
 * Compares Lowest-Cost Allocation against Risk-Adjusted Optimal Allocation across all MEP packages.
 *
 * Composite Penalty Function per package (weights always sum to 1.00):
 * - costWeight = 1 - 0.80 * w          (1.00 at w=0 -> 0.20 at w=1)
 * - leadWeight = 0.55 * w              (0.00 at w=0 -> 0.55 at w=1)
 * - reliabilityWeight = 0.25 * w       (0.00 at w=0 -> 0.25 at w=1)
 *
 * Normalized criteria within each package:
 * - normCost: min-max normalized unitTotalCost (0 = lowest quote)
 * - normLead: min-max normalized leadTimeDays (0 = fastest delivery)
 * - normRelGap: min-max normalized reliability shortfall (0 = highest reliability)
 */
export function optimizeVendorAllocation(
  quotesByPackage: Partial<Record<MepPackage, VendorQuote[]>>,
  speedPriorityWeight = 0.55
): VendorAllocationSummary {
  const w = clampWeight(speedPriorityWeight);
  const costWeight = 1 - 0.8 * w;
  const leadWeight = 0.55 * w;
  const reliabilityWeight = 0.25 * w;

  const packageComparisons: PackageVendorComparison[] = [];

  for (const pkg of MEP_PACKAGES) {
    const rawQuotes = quotesByPackage[pkg] ?? [];
    if (rawQuotes.length === 0) continue;

    const costs = rawQuotes.map((q) => q.unitTotalCost);
    const leads = rawQuotes.map((q) => q.leadTimeDays);
    const reliabilities = rawQuotes.map((q) => q.reliabilityScore);

    const minCost = Math.min(...costs);
    const maxCost = Math.max(...costs);
    const minLead = Math.min(...leads);
    const maxLead = Math.max(...leads);
    const minRel = Math.min(...reliabilities);
    const maxRel = Math.max(...reliabilities);

    // Determine pure Lowest-Cost pick (tie-break: shorter lead time, higher reliability)
    const lowestSorted = [...rawQuotes].sort((a, b) => {
      if (a.unitTotalCost !== b.unitTotalCost) return a.unitTotalCost - b.unitTotalCost;
      if (a.leadTimeDays !== b.leadTimeDays) return a.leadTimeDays - b.leadTimeDays;
      return b.reliabilityScore - a.reliabilityScore;
    });
    const lowestId = lowestSorted[0].id;

    // Score every quote
    const scoredQuotes: ScoredVendorQuote[] = rawQuotes.map((q) => {
      const normalizedCost =
        maxCost > minCost ? (q.unitTotalCost - minCost) / (maxCost - minCost) : 0;
      const normalizedLead =
        maxLead > minLead ? (q.leadTimeDays - minLead) / (maxLead - minLead) : 0;
      const normalizedReliabilityGap =
        maxRel > minRel
          ? (maxRel - q.reliabilityScore) / (maxRel - minRel)
          : (100 - q.reliabilityScore) / 100;

      const compositePenalty =
        costWeight * normalizedCost +
        leadWeight * normalizedLead +
        reliabilityWeight * normalizedReliabilityGap;

      return {
        ...q,
        compositePenalty,
        normalizedCost,
        normalizedLead,
        normalizedReliabilityGap,
        isLowestCost: q.id === lowestId,
        isOptimalPick: false,
      };
    });

    const optimalSorted = [...scoredQuotes].sort((a, b) => {
      if (Math.abs(a.compositePenalty - b.compositePenalty) > 1e-9) {
        return a.compositePenalty - b.compositePenalty;
      }
      if (a.unitTotalCost !== b.unitTotalCost) return a.unitTotalCost - b.unitTotalCost;
      return b.reliabilityScore - a.reliabilityScore;
    });

    const optimalId = optimalSorted[0].id;
    const finalizedQuotes = scoredQuotes.map((q) => ({
      ...q,
      isOptimalPick: q.id === optimalId,
    }));

    const lowestCostPick = finalizedQuotes.find((q) => q.isLowestCost)!;
    const optimalPick = finalizedQuotes.find((q) => q.isOptimalPick)!;

    packageComparisons.push({
      package: pkg,
      quotes: finalizedQuotes,
      lowestCostPick,
      optimalPick,
      costDeltaInr: optimalPick.unitTotalCost - lowestCostPick.unitTotalCost,
      daysSaved: lowestCostPick.leadTimeDays - optimalPick.leadTimeDays,
      reliabilityGainPts: optimalPick.reliabilityScore - lowestCostPick.reliabilityScore,
      switchedVendor: lowestCostPick.id !== optimalPick.id,
    });
  }

  const pkgCount = packageComparisons.length || 1;
  const lowestCostTotalInr = packageComparisons.reduce(
    (sum, p) => sum + p.lowestCostPick.unitTotalCost,
    0
  );
  const optimalTotalInr = packageComparisons.reduce(
    (sum, p) => sum + p.optimalPick.unitTotalCost,
    0
  );

  const lowestCriticalLeadDays =
    packageComparisons.length > 0
      ? Math.max(...packageComparisons.map((p) => p.lowestCostPick.leadTimeDays))
      : 0;
  const optimalCriticalLeadDays =
    packageComparisons.length > 0
      ? Math.max(...packageComparisons.map((p) => p.optimalPick.leadTimeDays))
      : 0;

  const lowestAvgLeadDays =
    packageComparisons.reduce((sum, p) => sum + p.lowestCostPick.leadTimeDays, 0) / pkgCount;
  const optimalAvgLeadDays =
    packageComparisons.reduce((sum, p) => sum + p.optimalPick.leadTimeDays, 0) / pkgCount;

  const lowestAvgReliability =
    packageComparisons.reduce((sum, p) => sum + p.lowestCostPick.reliabilityScore, 0) / pkgCount;
  const optimalAvgReliability =
    packageComparisons.reduce((sum, p) => sum + p.optimalPick.reliabilityScore, 0) / pkgCount;

  return {
    speedPriorityWeight: w,
    packageComparisons,
    lowestCostTotalInr,
    optimalTotalInr,
    costDeltaInr: optimalTotalInr - lowestCostTotalInr,
    lowestCriticalLeadDays,
    optimalCriticalLeadDays,
    scheduleDaysSaved: lowestCriticalLeadDays - optimalCriticalLeadDays,
    lowestAvgLeadDays,
    optimalAvgLeadDays,
    avgLeadDaysSaved: lowestAvgLeadDays - optimalAvgLeadDays,
    lowestAvgReliability,
    optimalAvgReliability,
    avgReliabilityGain: optimalAvgReliability - lowestAvgReliability,
  };
}
