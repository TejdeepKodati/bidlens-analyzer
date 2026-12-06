import { formatInrCompact, formatInrExact, formatPct, formatSignedPct } from './formatters';
import {
  SensitivityInputs,
  SensitivityResult,
  TenderAuditSummary,
  TenderDataset,
  VendorAllocationSummary,
} from './types';

export type BidDecisionVerdict = 'GO' | 'CONDITIONAL GO' | 'RE-PRICE REQUIRED';

export interface DecisionMemoData {
  verdict: BidDecisionVerdict;
  verdictSummary: string;
  stalledStages: {
    stageName: string;
    ownerRole: string;
    actualDays: number;
    slaTargetDays: number;
    slippageDays: number;
    blockerNote?: string;
  }[];
  totalPipelineDays: number;
  totalSlaTargetDays: number;
  actionItems: string[];
  markdown: string;
}

export function buildDecisionMemo(params: {
  dataset: TenderDataset;
  audit: TenderAuditSummary;
  vendorAllocation: VendorAllocationSummary;
  sensitivityInputs: SensitivityInputs;
  sensitivity: SensitivityResult;
}): DecisionMemoData {
  const { dataset, audit, vendorAllocation, sensitivityInputs, sensitivity } = params;

  const stalledStages = dataset.pipelineStages
    .filter((stage) => stage.actualDays > stage.slaTargetDays)
    .map((stage) => ({
      stageName: stage.stageName,
      ownerRole: stage.ownerRole,
      actualDays: stage.actualDays,
      slaTargetDays: stage.slaTargetDays,
      slippageDays: stage.actualDays - stage.slaTargetDays,
      blockerNote: stage.blockerNote,
    }));

  const totalPipelineDays = dataset.pipelineStages.reduce((s, st) => s + st.actualDays, 0);
  const totalSlaTargetDays = dataset.pipelineStages.reduce((s, st) => s + st.slaTargetDays, 0);

  let verdict: BidDecisionVerdict = 'GO';
  let verdictSummary =
    'Gross margin exceeds target threshold with contained Class-A variance and manageable vendor schedule risk.';

  if (
    audit.grossMarginPct < dataset.targetMarginPct - 4 ||
    sensitivity.isUnderWater ||
    audit.outlierCount >= 5
  ) {
    verdict = 'RE-PRICE REQUIRED';
    verdictSummary =
      'Margin erosion or stress-test shortfall breaches governance floor. Re-price Class-A outlier items before submission.';
  } else if (
    audit.grossMarginPct < dataset.targetMarginPct ||
    audit.outlierCount > 0 ||
    stalledStages.length > 0 ||
    sensitivity.bidGapVsRecommendedInr < 0
  ) {
    verdict = 'CONDITIONAL GO';
    verdictSummary =
      'Proceed to tender sign-off only after closing flagged Class-A rate outliers, locking optimal vendor splits, and clearing stalled SLA gates.';
  }

  const actionItems: string[] = [];

  if (audit.paretoClassADrivers.length > 0) {
    const topDriver = audit.paretoClassADrivers[0];
    actionItems.push(
      `Re-negotiate or re-rate ${topDriver.itemCode} (${topDriver.description}) -- drives ${audit.paretoClassAVarianceSharePct.toFixed(1)}% Class-A Pareto cluster (${formatInrCompact(topDriver.varianceAmount)} variance vs benchmark).`
    );
  }

  if (audit.outlierCount > 0) {
    actionItems.push(
      `Audit ${audit.outlierCount} statistical rate outlier item(s) exceeding >15% benchmark or Z > 1.5 before freezing client BOQ rates.`
    );
  }

  if (vendorAllocation.scheduleDaysSaved > 0 || vendorAllocation.avgReliabilityGain > 0) {
    actionItems.push(
      `Adopt Risk-Adjusted Vendor Split (+${formatInrCompact(vendorAllocation.costDeltaInr)} vs lowest-cost): recovers ${vendorAllocation.scheduleDaysSaved} critical-path day(s) and +${vendorAllocation.avgReliabilityGain.toFixed(1)} pts SLA reliability.`
    );
  }

  if (sensitivity.bidGapVsRecommendedInr < 0) {
    actionItems.push(
      `Current bid quote trails stress-tested recommended quote (${formatInrCompact(sensitivity.recommendedBidQuoteInr)}) by ${formatInrCompact(Math.abs(sensitivity.bidGapVsRecommendedInr))} at ${sensitivityInputs.materialInflationPct}% inflation & ${sensitivityInputs.contingencyPct}% contingency.`
    );
  }

  if (stalledStages.length > 0) {
    const worst = [...stalledStages].sort((a, b) => b.slippageDays - a.slippageDays)[0];
    actionItems.push(
      `Escalate "${worst.stageName}" (${worst.ownerRole}) -- running ${worst.actualDays}d vs ${worst.slaTargetDays}d SLA target (+${worst.slippageDays}d slippage).`
    );
  }

  if (actionItems.length === 0) {
    actionItems.push(
      'All BOQ packages, vendor SLAs, and stress scenarios are within governance bounds. Ready for final tender release.'
    );
  }

  const classALines = audit.paretoClassADrivers
    .slice(0, 5)
    .map(
      (item) =>
        `- **${item.itemCode}** (${item.package}) -- ${item.description}: Variance ${formatInrExact(item.varianceAmount)} (${formatSignedPct(item.variancePct)}), Share ${item.varianceSharePct.toFixed(1)}%, Margin ${formatPct(item.marginPct)}`
    )
    .join('\n');

  const vendorLines = vendorAllocation.packageComparisons
    .map(
      (comp) =>
        `- **${comp.package}**: ${comp.optimalPick.vendorName} (${formatInrCompact(comp.optimalPick.unitTotalCost)}, ${comp.optimalPick.leadTimeDays}d lead, ${comp.optimalPick.reliabilityScore}/100 rel)${comp.switchedVendor ? ` -- switched from ${comp.lowestCostPick.vendorName} (saves ${comp.daysSaved}d)` : ' -- matches lowest cost'}`
    )
    .join('\n');

  const stageLines =
    stalledStages.length > 0
      ? stalledStages
          .map(
            (st) =>
              `- **${st.stageName}** (${st.ownerRole}): ${st.actualDays}d actual vs ${st.slaTargetDays}d SLA (+${st.slippageDays}d delay)${st.blockerNote ? ` -- ${st.blockerNote}` : ''}`
          )
          .join('\n')
      : '- No SLA breaches across tendering pipeline stages.';

  const markdown = `# Tender Sign-Off Memo: ${dataset.projectName}
**Tender ID:** ${dataset.tenderCode} | **Location:** ${dataset.location} | **Deadline:** ${dataset.submissionDeadline}
**Recommendation:** **${verdict}**
> ${verdictSummary}

## 1. BOQ Financial & Margin Health
- **Total Bid Value:** ${formatInrCompact(audit.totalBidValue)} (${formatInrExact(audit.totalBidValue)})
- **Baseline Benchmark Cost:** ${formatInrCompact(audit.baselineCost)}
- **Actual / Revised Cost:** ${formatInrCompact(audit.actualCost)} (${formatSignedPct(audit.totalCostVariancePct)} vs benchmark)
- **Projected Gross Margin:** ${formatPct(audit.grossMarginPct)} vs Target ${formatPct(dataset.targetMarginPct)} (${formatSignedPct(audit.marginGapPct)} gap)
- **Outliers Flagged:** ${audit.outlierCount} item(s) | **Class-A Pareto Drivers:** ${audit.paretoClassACount} item(s) driving ${audit.paretoClassAVarianceSharePct.toFixed(1)}% of total variance

## 2. Top Class-A Pareto Cost Drivers
${classALines || '- No Class-A variance drivers.'}

## 3. Recommended Vendor Split (Speed Priority ${Math.round(vendorAllocation.speedPriorityWeight * 100)}%)
- **Lowest-Cost Basket:** ${formatInrCompact(vendorAllocation.lowestCostTotalInr)} | Critical Lead: ${vendorAllocation.lowestCriticalLeadDays}d | Avg Reliability: ${vendorAllocation.lowestAvgReliability.toFixed(1)}/100
- **Risk-Adjusted Optimal:** ${formatInrCompact(vendorAllocation.optimalTotalInr)} (${formatInrCompact(vendorAllocation.costDeltaInr)} delta) | Critical Lead: ${vendorAllocation.optimalCriticalLeadDays}d (${vendorAllocation.scheduleDaysSaved}d saved) | Avg Reliability: ${vendorAllocation.optimalAvgReliability.toFixed(1)}/100
${vendorLines}

## 4. Stress Test & Pipeline Bottlenecks
- **Scenario:** ${sensitivityInputs.materialInflationPct >= 0 ? '+' : ''}${sensitivityInputs.materialInflationPct}% Material Inflation, ${sensitivityInputs.contingencyPct}% Contingency, ${sensitivityInputs.targetMarginPct}% Target Margin
- **Break-Even Cost:** ${formatInrCompact(sensitivity.breakEvenBidInr)} | **Recommended Bid Quote:** ${formatInrCompact(sensitivity.recommendedBidQuoteInr)}
- **Pipeline Cycle Time:** ${totalPipelineDays}d total vs ${totalSlaTargetDays}d SOP SLA target
${stageLines}

## 5. Founder Sign-Off Actions
${actionItems.map((action, idx) => `${idx + 1}. ${action}`).join('\n')}
`;

  return {
    verdict,
    verdictSummary,
    stalledStages,
    totalPipelineDays,
    totalSlaTargetDays,
    actionItems,
    markdown,
  };
}
