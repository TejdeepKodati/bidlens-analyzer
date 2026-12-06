'use client';

import { AlertTriangle, ArrowRight, CheckCircle2, Clock, ShieldCheck, TrendingUp } from 'lucide-react';
import {
  formatInrCompact,
  formatPct,
  formatSignedInrCompact,
  formatSignedPct,
} from '@/lib/formatters';
import { DecisionMemoData } from '@/lib/memoGenerator';
import {
  SensitivityInputs,
  SensitivityResult,
  TenderAuditSummary,
  VendorAllocationSummary,
} from '@/lib/types';
import { WorkbenchMode } from './WorkbenchHeader';

interface DiagnosticRailProps {
  activeMode: WorkbenchMode;
  audit: TenderAuditSummary;
  vendorAllocation: VendorAllocationSummary;
  sensitivityInputs: SensitivityInputs;
  sensitivity: SensitivityResult;
  memo: DecisionMemoData;
  onFocusOutliers?: () => void;
  onSwitchMode: (mode: WorkbenchMode) => void;
}

export function DiagnosticRail({
  activeMode,
  audit,
  vendorAllocation,
  sensitivityInputs,
  sensitivity,
  memo,
  onFocusOutliers,
  onSwitchMode,
}: DiagnosticRailProps) {
  const meetsTarget = audit.grossMarginPct >= audit.targetMarginPct;
  const maxBarScale = Math.max(audit.targetMarginPct * 1.4, audit.grossMarginPct + 3, 25);
  const actualFillPct = Math.max(0, Math.min(100, (audit.grossMarginPct / maxBarScale) * 100));
  const targetMarkerPct = Math.max(0, Math.min(100, (audit.targetMarginPct / maxBarScale) * 100));

  const topParetoDrivers = audit.paretoClassADrivers.slice(0, 4);
  const maxParetoAbsVar =
    topParetoDrivers.length > 0
      ? Math.max(...topParetoDrivers.map((d) => Math.abs(d.varianceAmount)), 1)
      : 1;

  return (
    <aside
      aria-label="Pareto and Margin Diagnostic Rail"
      className="order-1 w-full min-w-0 space-y-3 rounded-md border border-[#E2DCD2] bg-[#F3EFE6] p-3.5 lg:order-2 lg:sticky lg:top-[76px] lg:max-h-[calc(100vh-92px)] lg:overflow-y-auto"
    >
      {/* Core Financial Anchor: Gross Margin vs Target */}
      <section className="rounded border border-[#E2DCD2] bg-white p-3.5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-xs font-semibold text-[#57534E]">Projected Gross Margin</h2>
          <span
            className={`inline-flex items-center gap-1 rounded px-2 py-0.5 text-[11px] font-semibold ${
              meetsTarget
                ? 'bg-[#166534]/10 text-[#166534]'
                : 'bg-[#FFF7ED] text-[#9A3412]'
            }`}
          >
            {meetsTarget ? (
              <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
            ) : (
              <AlertTriangle className="h-3 w-3" aria-hidden="true" />
            )}
            {meetsTarget ? 'On Target' : `${formatSignedPct(audit.marginGapPct)} vs Target`}
          </span>
        </div>

        <div className="mt-1.5 flex items-baseline justify-between gap-2">
          <span
            className={`font-mono-num text-2xl font-semibold ${
              meetsTarget ? 'text-[#166534]' : 'text-[#C2410C]'
            }`}
          >
            {formatPct(audit.grossMarginPct)}
          </span>
          <span className="font-mono-num text-xs text-[#57534E]">
            Target {formatPct(audit.targetMarginPct)}
          </span>
        </div>

        {/* Margin Gauge with Target Marker */}
        <div className="relative mt-2 h-2.5 w-full rounded-full bg-[#EFEAE0]">
          <div
            className={`h-full rounded-full transition-all duration-150 ${
              meetsTarget ? 'bg-[#166534]' : 'bg-[#C2410C]'
            }`}
            style={{ width: `${actualFillPct}%` }}
          />
          <div
            title={`Target Margin: ${formatPct(audit.targetMarginPct)}`}
            className="absolute -top-1 bottom-[-4px] w-0.5 bg-[#1C1917]"
            style={{ left: `${targetMarkerPct}%` }}
          />
        </div>

        <dl className="mt-3 space-y-1.5 border-t border-[#E2DCD2] pt-2.5 text-xs">
          <div className="flex items-center justify-between gap-2">
            <dt className="text-[#57534E]">Client Bid Value</dt>
            <dd className="font-mono-num shrink-0 font-semibold text-[#1C1917]">
              {formatInrCompact(audit.totalBidValue)}
            </dd>
          </div>
          <div className="flex items-center justify-between gap-2">
            <dt className="text-[#57534E]">Actual / Revised Cost</dt>
            <dd className="font-mono-num shrink-0 font-medium text-[#1C1917]">
              {formatInrCompact(audit.actualCost)}
            </dd>
          </div>
          <div className="flex items-center justify-between gap-2">
            <dt className="text-[#57534E]">SOR Cost Variance</dt>
            <dd
              className={`font-mono-num shrink-0 whitespace-nowrap font-medium ${
                audit.totalCostVariance > 0 ? 'text-[#C2410C]' : 'text-[#166534]'
              }`}
            >
              {formatSignedInrCompact(audit.totalCostVariance)} ({formatSignedPct(audit.totalCostVariancePct)})
            </dd>
          </div>
        </dl>
      </section>

      {/* Mode-adaptive diagnostic section */}
      {activeMode === 'audit' && (
        <>
          {/* Class-A Pareto 80-20 Drivers */}
          <section className="rounded border border-[#E2DCD2] bg-white p-3.5">
            <div className="flex items-baseline justify-between gap-2">
              <h2 className="text-xs font-semibold text-[#1C1917]">
                Class-A Pareto Drivers (80/20)
              </h2>
              <span className="font-mono-num shrink-0 text-[11px] font-medium text-[#0F766E]">
                {audit.paretoClassACount} of {audit.totalItems} items
              </span>
            </div>
            <p className="mt-0.5 text-[11.5px] text-[#57534E]">
              Drive{' '}
              <span className="font-mono-num font-semibold text-[#1C1917]">
                {audit.paretoClassAVarianceSharePct.toFixed(1)}%
              </span>{' '}
              of total absolute cost variance.
            </p>

            {topParetoDrivers.length === 0 ? (
              <p className="mt-3 text-xs text-[#57534E]">
                Zero cost variance across BOQ items.
              </p>
            ) : (
              <ul className="mt-2.5 space-y-2">
                {topParetoDrivers.map((item) => {
                  const widthPct = Math.max(
                    10,
                    (Math.abs(item.varianceAmount) / maxParetoAbsVar) * 100
                  );
                  const isOverrun = item.varianceAmount > 0;
                  return (
                    <li key={item.id} className="space-y-1">
                      <div className="flex items-baseline justify-between gap-2 text-xs">
                        <span
                          className="min-w-0 flex-1 truncate font-medium text-[#1C1917]"
                          title={item.description}
                        >
                          <span className="font-mono-num text-[11px] text-[#57534E]">
                            {item.itemCode}
                          </span>{' '}
                          {item.description}
                        </span>
                        <span
                          className={`font-mono-num shrink-0 text-[11.5px] font-semibold ${
                            isOverrun ? 'text-[#C2410C]' : 'text-[#166534]'
                          }`}
                        >
                          {formatSignedInrCompact(item.varianceAmount)}
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <div className="h-1.5 min-w-0 flex-1 overflow-hidden rounded-full bg-[#EFEAE0]">
                          <div
                            className={`h-full rounded-full ${
                              isOverrun ? 'bg-[#C2410C]' : 'bg-[#0F766E]'
                            }`}
                            style={{ width: `${widthPct}%` }}
                          />
                        </div>
                        <span className="font-mono-num w-11 shrink-0 text-right text-[11px] text-[#57534E]">
                          {item.varianceSharePct.toFixed(1)}%
                        </span>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          {/* Statistical Rate Outlier Alerts */}
          <section className="rounded border border-[#E2DCD2] bg-white p-3.5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-xs font-semibold text-[#1C1917]">Rate Outlier Alerts</h2>
              <span
                className={`font-mono-num shrink-0 rounded px-1.5 py-0.5 text-[11px] font-semibold ${
                  audit.outlierCount > 0
                    ? 'bg-[#FFF7ED] text-[#9A3412]'
                    : 'bg-[#166534]/10 text-[#166534]'
                }`}
              >
                {audit.outlierCount} flagged
              </span>
            </div>

            {audit.outlierItems.length === 0 ? (
              <p className="mt-2 text-xs text-[#166534]">
                All line items are within +15% benchmark and Z &le; 1.5 bounds.
              </p>
            ) : (
              <>
                <ul className="mt-2 divide-y divide-[#E2DCD2]">
                  {audit.outlierItems.slice(0, 4).map((item) => (
                    <li key={item.id} className="py-1.5 first:pt-0 last:pb-0">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-xs font-medium text-[#1C1917]">
                            <span className="font-mono-num text-[11px] text-[#57534E]">
                              {item.itemCode}
                            </span>{' '}
                            {item.description}
                          </p>
                          <p className="truncate text-[11px] text-[#57534E]">
                            {item.package} · {item.outlierReason}
                          </p>
                        </div>
                        <div className="shrink-0 text-right">
                          <p className="font-mono-num text-xs font-semibold text-[#C2410C]">
                            {formatSignedPct(item.variancePct)}
                          </p>
                          <p className="font-mono-num text-[10.5px] text-[#57534E]">
                            Z {item.zScore >= 0 ? '+' : ''}
                            {item.zScore.toFixed(2)}
                          </p>
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
                {onFocusOutliers && (
                  <button
                    type="button"
                    onClick={onFocusOutliers}
                    className="mt-2.5 inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded border border-[#C2410C]/35 bg-[#FAF7F2] px-3 py-1.5 text-xs font-semibold text-[#9A3412] transition-colors hover:bg-[#C2410C]/10"
                  >
                    <span>Isolate Outliers in Ledger</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                )}
              </>
            )}
          </section>
        </>
      )}

      {activeMode === 'vendors' && (
        <section className="space-y-3 rounded border border-[#E2DCD2] bg-white p-3.5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-xs font-semibold text-[#1C1917]">
              Lowest-Cost vs Optimal Delta
            </h2>
            <span className="font-mono-num shrink-0 rounded bg-[#0F766E]/10 px-2 py-0.5 text-[11px] font-semibold text-[#0F766E]">
              {Math.round(vendorAllocation.speedPriorityWeight * 100)}% Speed
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2 text-xs">
            <div className="min-w-0 rounded border border-[#E2DCD2] bg-[#FAF7F2] p-2.5">
              <p className="text-[11px] text-[#57534E]">Lowest-Cost Basket</p>
              <p className="font-mono-num mt-0.5 text-sm font-semibold text-[#1C1917]">
                {formatInrCompact(vendorAllocation.lowestCostTotalInr)}
              </p>
              <p className="font-mono-num mt-0.5 text-[11px] text-[#57534E]">
                {vendorAllocation.lowestCriticalLeadDays}d max ·{' '}
                {vendorAllocation.lowestAvgReliability.toFixed(1)} rel
              </p>
            </div>
            <div className="min-w-0 rounded border border-[#0F766E]/35 bg-[#0F766E]/5 p-2.5">
              <p className="text-[11px] font-medium text-[#0F766E]">Risk-Adjusted Pick</p>
              <p className="font-mono-num mt-0.5 text-sm font-semibold text-[#1C1917]">
                {formatInrCompact(vendorAllocation.optimalTotalInr)}
              </p>
              <p className="font-mono-num mt-0.5 text-[11px] text-[#0F766E]">
                {vendorAllocation.optimalCriticalLeadDays}d max ·{' '}
                {vendorAllocation.optimalAvgReliability.toFixed(1)} rel
              </p>
            </div>
          </div>

          <dl className="space-y-2 border-t border-[#E2DCD2] pt-2.5 text-xs">
            <div className="flex items-center justify-between gap-2">
              <dt className="flex items-center gap-1.5 text-[#57534E]">
                <TrendingUp className="h-3.5 w-3.5 shrink-0 text-[#57534E]" aria-hidden="true" />
                <span>Procurement Cost Delta</span>
              </dt>
              <dd className="font-mono-num shrink-0 font-semibold text-[#1C1917]">
                {formatSignedInrCompact(vendorAllocation.costDeltaInr)}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-2">
              <dt className="flex items-center gap-1.5 text-[#57534E]">
                <Clock className="h-3.5 w-3.5 shrink-0 text-[#0F766E]" aria-hidden="true" />
                <span>Critical Schedule Saved</span>
              </dt>
              <dd className="font-mono-num shrink-0 font-semibold text-[#0F766E]">
                {vendorAllocation.scheduleDaysSaved > 0
                  ? `${vendorAllocation.scheduleDaysSaved} days`
                  : '0 days'}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-2">
              <dt className="flex items-center gap-1.5 text-[#57534E]">
                <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-[#166534]" aria-hidden="true" />
                <span>Avg Reliability Gain</span>
              </dt>
              <dd className="font-mono-num shrink-0 font-semibold text-[#166534]">
                +{vendorAllocation.avgReliabilityGain.toFixed(1)} pts
              </dd>
            </div>
          </dl>
        </section>
      )}

      {activeMode === 'sensitivity' && (
        <section className="space-y-3 rounded border border-[#E2DCD2] bg-white p-3.5">
          <h2 className="text-xs font-semibold text-[#1C1917]">
            Live Stress-Test Bid Output
          </h2>

          <div className="rounded border border-[#E2DCD2] bg-[#FAF7F2] p-3">
            <p className="text-[11px] font-medium text-[#57534E]">
              Recommended Bid Quote ({formatPct(sensitivityInputs.targetMarginPct, 1)} Target)
            </p>
            <p className="font-mono-num mt-1 text-xl font-semibold text-[#0F766E]">
              {formatInrCompact(sensitivity.recommendedBidQuoteInr)}
            </p>
            <p className="font-mono-num mt-0.5 text-[11px] text-[#57534E]">
              Break-Even Floor: {formatInrCompact(sensitivity.breakEvenBidInr)}
            </p>
          </div>

          <dl className="space-y-1.5 text-xs">
            <div className="flex items-center justify-between gap-2">
              <dt className="text-[#57534E]">Inflation Impact ({sensitivityInputs.materialInflationPct}%)</dt>
              <dd className="font-mono-num shrink-0 font-medium text-[#1C1917]">
                {formatSignedInrCompact(sensitivity.inflationImpactInr)}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-2">
              <dt className="text-[#57534E]">Contingency ({sensitivityInputs.contingencyPct}%)</dt>
              <dd className="font-mono-num shrink-0 font-medium text-[#1C1917]">
                {formatSignedInrCompact(sensitivity.contingencyReserveInr)}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-2 border-t border-[#E2DCD2] pt-1.5">
              <dt className="font-medium text-[#1C1917]">Current Bid vs Recommended</dt>
              <dd
                className={`font-mono-num shrink-0 font-semibold ${
                  sensitivity.bidGapVsRecommendedInr >= 0 ? 'text-[#166534]' : 'text-[#C2410C]'
                }`}
              >
                {formatSignedInrCompact(sensitivity.bidGapVsRecommendedInr)}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-2">
              <dt className="text-[#57534E]">Stress Margin at Current Bid</dt>
              <dd
                className={`font-mono-num shrink-0 font-semibold ${
                  sensitivity.projectedMarginAtCurrentBidPct >= sensitivityInputs.targetMarginPct
                    ? 'text-[#166534]'
                    : 'text-[#C2410C]'
                }`}
              >
                {formatPct(sensitivity.projectedMarginAtCurrentBidPct)}
              </dd>
            </div>
          </dl>

          <div className="border-t border-[#E2DCD2] pt-2.5 text-xs">
            <div className="flex items-center justify-between">
              <span className="text-[#57534E]">Pipeline SLA Breaches</span>
              <span
                className={`font-mono-num font-semibold ${
                  memo.stalledStages.length > 0 ? 'text-[#C2410C]' : 'text-[#166534]'
                }`}
              >
                {memo.stalledStages.length} stage(s) stalled
              </span>
            </div>
          </div>
        </section>
      )}

      {activeMode === 'memo' && (
        <section className="space-y-3 rounded border border-[#E2DCD2] bg-white p-3.5">
          <h2 className="text-xs font-semibold text-[#1C1917]">Governance Sign-Off Verdict</h2>
          <div
            className={`rounded border p-3 ${
              memo.verdict === 'GO'
                ? 'border-[#166534]/30 bg-[#166534]/5'
                : memo.verdict === 'CONDITIONAL GO'
                  ? 'border-[#0F766E]/35 bg-[#0F766E]/5'
                  : 'border-[#C2410C]/35 bg-[#FFF7ED]'
            }`}
          >
            <p
              className={`font-mono-num text-xs font-bold tracking-wide ${
                memo.verdict === 'GO'
                  ? 'text-[#166534]'
                  : memo.verdict === 'CONDITIONAL GO'
                    ? 'text-[#0F766E]'
                    : 'text-[#9A3412]'
              }`}
            >
              {memo.verdict}
            </p>
            <p className="mt-1 text-xs leading-relaxed text-[#1C1917]">{memo.verdictSummary}</p>
          </div>

          <div className="space-y-1.5 border-t border-[#E2DCD2] pt-2.5">
            <h3 className="text-[11.5px] font-semibold text-[#57534E]">Package Margin Health</h3>
            {audit.packageBreakdown.map((pkg) => (
              <div key={pkg.package} className="flex items-center justify-between text-xs">
                <span className="text-[#1C1917]">{pkg.package}</span>
                <span
                  className={`font-mono-num font-medium ${
                    pkg.marginPct >= audit.targetMarginPct ? 'text-[#166534]' : 'text-[#C2410C]'
                  }`}
                >
                  {formatPct(pkg.marginPct)}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Quick cross-mode action */}
      {activeMode !== 'memo' && (
        <button
          type="button"
          onClick={() => onSwitchMode('memo')}
          className="flex w-full cursor-pointer items-center justify-between rounded border border-[#E2DCD2] bg-white px-3.5 py-2 text-xs font-semibold text-[#1C1917] transition-colors hover:border-[#0F766E] hover:text-[#0F766E]"
        >
          <span>Generate Sign-Off Decision Memo</span>
          <ArrowRight className="h-3.5 w-3.5 text-[#0F766E]" aria-hidden="true" />
        </button>
      )}
    </aside>
  );
}
