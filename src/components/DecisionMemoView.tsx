'use client';

import { useState } from 'react';
import { Check, Copy, FileDown } from 'lucide-react';
import { exportAuditCsv } from '@/lib/boqEngine';
import {
  formatInrCompact,
  formatInrExact,
  formatPct,
  formatSignedInrCompact,
  formatSignedPct,
} from '@/lib/formatters';
import { DecisionMemoData } from '@/lib/memoGenerator';
import {
  SensitivityInputs,
  SensitivityResult,
  TenderAuditSummary,
  TenderDataset,
  VendorAllocationSummary,
} from '@/lib/types';

interface DecisionMemoViewProps {
  dataset: TenderDataset;
  audit: TenderAuditSummary;
  vendorAllocation: VendorAllocationSummary;
  sensitivityInputs: SensitivityInputs;
  sensitivity: SensitivityResult;
  memo: DecisionMemoData;
}

export function DecisionMemoView({
  dataset,
  audit,
  vendorAllocation,
  sensitivityInputs,
  sensitivity,
  memo,
}: DecisionMemoViewProps) {
  const [copied, setCopied] = useState(false);

  const handleCopyMarkdown = async () => {
    try {
      await navigator.clipboard.writeText(memo.markdown);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  const handleExportCsv = () => {
    const csv = exportAuditCsv(audit);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${dataset.tenderCode.toLowerCase()}-audit.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const verdictBadgeClass =
    memo.verdict === 'GO'
      ? 'border-[#166534]/35 bg-[#166534]/10 text-[#166534]'
      : memo.verdict === 'CONDITIONAL GO'
        ? 'border-[#0F766E]/35 bg-[#0F766E]/10 text-[#0F766E]'
        : 'border-[#C2410C]/40 bg-[#FFF7ED] text-[#9A3412]';

  return (
    <article
      aria-label="Founder Tender Decision Memo"
      className="rounded-md border border-[#E2DCD2] bg-white p-5 sm:p-7"
    >
      {/* Memo Header & Export Actions */}
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#E2DCD2] pb-5">
        <div className="space-y-1.5">
          <p className="font-mono-num text-xs font-medium text-[#57534E]">
            {dataset.tenderCode} · {dataset.location} · Due {dataset.submissionDeadline}
          </p>
          <h2 className="font-display text-xl font-semibold text-[#1C1917] sm:text-2xl">
            Tender Sign-Off Memo: {dataset.projectName}
          </h2>
          <div className="pt-1">
            <span
              className={`font-mono-num inline-flex items-center rounded border px-2.5 py-1 text-xs font-bold tracking-wide ${verdictBadgeClass}`}
            >
              RECOMMENDATION: {memo.verdict}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleCopyMarkdown}
            className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded bg-[#0F766E] px-3.5 text-xs font-semibold text-white transition-colors hover:bg-[#0D645D]"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Copied Markdown</span>
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Copy Markdown</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded border border-[#E2DCD2] bg-[#FAF7F2] px-3 text-xs font-medium text-[#1C1917] transition-colors hover:border-[#0F766E] hover:text-[#0F766E]"
          >
            <FileDown className="h-3.5 w-3.5 text-[#0F766E]" aria-hidden="true" />
            <span>Export Audit CSV</span>
          </button>
        </div>
      </div>

      <p className="mt-4 border-l-2 border-[#0F766E] bg-[#FAF7F2] px-4 py-3 text-sm leading-relaxed text-[#1C1917]">
        {memo.verdictSummary}
      </p>

      {/* Memo Body Sections */}
      <div className="mt-6 space-y-6 text-sm">
        {/* 1. Financial Summary */}
        <section>
          <h3 className="font-display text-base font-semibold text-[#1C1917]">
            1. BOQ Financial &amp; Margin Posture
          </h3>
          <dl className="mt-2.5 grid grid-cols-1 gap-2.5 rounded border border-[#E2DCD2] bg-[#FAF7F2] p-3.5 text-xs sm:grid-cols-2">
            <div className="flex justify-between gap-2">
              <dt className="text-[#57534E]">Total Client Bid Value</dt>
              <dd className="font-mono-num font-semibold text-[#1C1917]">
                {formatInrCompact(audit.totalBidValue)} ({formatInrExact(audit.totalBidValue)})
              </dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-[#57534E]">Baseline SOR Cost</dt>
              <dd className="font-mono-num font-medium text-[#1C1917]">
                {formatInrCompact(audit.baselineCost)}
              </dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-[#57534E]">Actual / Revised Cost</dt>
              <dd className="font-mono-num font-medium text-[#1C1917]">
                {formatInrCompact(audit.actualCost)} ({formatSignedPct(audit.totalCostVariancePct)})
              </dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-[#57534E]">Gross Margin vs Target</dt>
              <dd
                className={`font-mono-num font-semibold ${
                  audit.grossMarginPct >= dataset.targetMarginPct
                    ? 'text-[#166534]'
                    : 'text-[#C2410C]'
                }`}
              >
                {formatPct(audit.grossMarginPct)} vs {formatPct(dataset.targetMarginPct)} (
                {formatSignedPct(audit.marginGapPct)})
              </dd>
            </div>
          </dl>
        </section>

        {/* 2. Class-A Pareto Risks */}
        <section>
          <h3 className="font-display text-base font-semibold text-[#1C1917]">
            2. Class-A Pareto Variance Drivers ({audit.paretoClassACount} items ·{' '}
            {audit.paretoClassAVarianceSharePct.toFixed(1)}% of total variance)
          </h3>
          <ul className="mt-2.5 divide-y divide-[#E2DCD2] rounded border border-[#E2DCD2]">
            {audit.paretoClassADrivers.slice(0, 6).map((item) => (
              <li
                key={item.id}
                className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 text-xs"
              >
                <div className="min-w-0">
                  <span className="font-mono-num font-semibold text-[#0F766E]">
                    {item.itemCode}
                  </span>{' '}
                  <span className="font-medium text-[#1C1917]">{item.description}</span>{' '}
                  <span className="text-[#57534E]">({item.package})</span>
                </div>
                <div className="font-mono-num flex items-center gap-3">
                  <span className="text-[#57534E]">{item.varianceSharePct.toFixed(1)}% share</span>
                  <span
                    className={`font-semibold ${
                      item.varianceAmount > 0 ? 'text-[#C2410C]' : 'text-[#166534]'
                    }`}
                  >
                    {formatSignedInrCompact(item.varianceAmount)} ({formatSignedPct(item.variancePct)})
                  </span>
                </div>
              </li>
            ))}
          </ul>
        </section>

        {/* 3. Vendor Split Summary */}
        <section>
          <h3 className="font-display text-base font-semibold text-[#1C1917]">
            3. Risk-Adjusted Vendor Allocation ({Math.round(vendorAllocation.speedPriorityWeight * 100)}% Speed Weight)
          </h3>
          <p className="mt-1 text-xs text-[#57534E]">
            Investing{' '}
            <span className="font-mono-num font-semibold text-[#1C1917]">
              {formatSignedInrCompact(vendorAllocation.costDeltaInr)}
            </span>{' '}
            above pure lowest-cost reduces critical-path lead time by{' '}
            <span className="font-mono-num font-semibold text-[#0F766E]">
              {vendorAllocation.scheduleDaysSaved} days
            </span>{' '}
            and raises average reliability by{' '}
            <span className="font-mono-num font-semibold text-[#166534]">
              +{vendorAllocation.avgReliabilityGain.toFixed(1)} pts
            </span>
            .
          </p>
          <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-2">
            {vendorAllocation.packageComparisons.map((comp) => (
              <div
                key={comp.package}
                className="rounded border border-[#E2DCD2] bg-[#FAF7F2] px-3 py-2 text-xs"
              >
                <div className="flex items-center justify-between font-semibold text-[#1C1917]">
                  <span>{comp.package}</span>
                  <span className="font-mono-num text-[#0F766E]">
                    {formatInrCompact(comp.optimalPick.unitTotalCost)}
                  </span>
                </div>
                <p className="mt-0.5 text-[#57534E]">
                  {comp.optimalPick.vendorName} · {comp.optimalPick.leadTimeDays}d ·{' '}
                  {comp.optimalPick.reliabilityScore}/100
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* 4. Stress Scenario & Pipeline Bottlenecks */}
        <section>
          <h3 className="font-display text-base font-semibold text-[#1C1917]">
            4. Stress Scenario &amp; Tendering Bottlenecks
          </h3>
          <p className="mt-1 text-xs text-[#57534E]">
            At {sensitivityInputs.materialInflationPct >= 0 ? '+' : ''}
            {sensitivityInputs.materialInflationPct}% inflation and{' '}
            {sensitivityInputs.contingencyPct}% contingency, break-even floor is{' '}
            <span className="font-mono-num font-semibold text-[#1C1917]">
              {formatInrCompact(sensitivity.breakEvenBidInr)}
            </span>{' '}
            and recommended quote for {sensitivityInputs.targetMarginPct}% margin is{' '}
            <span className="font-mono-num font-semibold text-[#0F766E]">
              {formatInrCompact(sensitivity.recommendedBidQuoteInr)}
            </span>
            . Pipeline total cycle: {memo.totalPipelineDays}d vs {memo.totalSlaTargetDays}d SLA.
          </p>
          {memo.stalledStages.length > 0 && (
            <ul className="mt-2 space-y-1.5">
              {memo.stalledStages.map((st) => (
                <li
                  key={st.stageName}
                  className="rounded border border-[#C2410C]/30 bg-[#FFF7ED] px-3 py-2 text-xs text-[#9A3412]"
                >
                  <strong>{st.stageName}</strong> ({st.ownerRole}): {st.actualDays}d vs{' '}
                  {st.slaTargetDays}d SLA (+{st.slippageDays}d delay)
                  {st.blockerNote ? ` — ${st.blockerNote}` : ''}
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* 5. Required Founder Actions */}
        <section>
          <h3 className="font-display text-base font-semibold text-[#1C1917]">
            5. Required Sign-Off Actions
          </h3>
          <ol className="mt-2 list-decimal space-y-1.5 pl-5 text-xs leading-relaxed text-[#1C1917]">
            {memo.actionItems.map((action, idx) => (
              <li key={idx}>{action}</li>
            ))}
          </ol>
        </section>
      </div>
    </article>
  );
}
