'use client';

import { Award, Check, Clock, Shield } from 'lucide-react';
import { formatInrCompact, formatSignedInrCompact } from '@/lib/formatters';
import { VendorAllocationSummary } from '@/lib/types';

interface VendorOptimizerViewProps {
  allocation: VendorAllocationSummary;
  speedPriorityWeight: number;
  onChangeSpeedWeight: (weight: number) => void;
}

const PRESETS = [
  { label: '0% Cost-First', value: 0 },
  { label: '55% Balanced', value: 0.55 },
  { label: '100% Schedule-First', value: 1 },
];

export function VendorOptimizerView({
  allocation,
  speedPriorityWeight,
  onChangeSpeedWeight,
}: VendorOptimizerViewProps) {
  const pct = Math.round(speedPriorityWeight * 100);

  return (
    <section aria-label="Vendor Split Optimizer" className="space-y-4">
      {/* Interactive Cost vs Schedule Speed Priority Slider */}
      <div className="rounded-md border border-[#E2DCD2] bg-white p-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h2 className="font-display text-lg font-semibold text-[#1C1917]">
              Cost vs. Schedule Speed Priority
            </h2>
            <p className="mt-0.5 text-xs text-[#57534E]">
              Balance pure lowest-cost vendor selection against lead-time acceleration and SLA reliability across MEP packages.
            </p>
          </div>
          <span className="font-mono-num rounded border border-[#0F766E]/30 bg-[#0F766E]/10 px-2.5 py-1 text-xs font-semibold text-[#0F766E]">
            Speed Priority: {pct}%
          </span>
        </div>

        <div className="mt-4 space-y-2">
          <div className="flex items-center justify-between text-[11.5px] font-medium text-[#57534E]">
            <span>0% Lowest-Cost Only</span>
            <span>50% Balanced Risk</span>
            <span>100% Schedule &amp; SLA First</span>
          </div>
          <input
            type="range"
            min={0}
            max={100}
            step={5}
            value={pct}
            aria-label="Cost versus schedule speed priority percentage"
            onChange={(e) => onChangeSpeedWeight(Number(e.target.value) / 100)}
            className="bidlens-slider w-full"
          />
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#E2DCD2] pt-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {PRESETS.map((preset) => {
              const active = Math.abs(speedPriorityWeight - preset.value) < 0.02;
              return (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => onChangeSpeedWeight(preset.value)}
                  className={`inline-flex h-8 cursor-pointer items-center rounded border px-2.5 text-xs font-medium transition-colors ${
                    active
                      ? 'border-[#0F766E] bg-[#0F766E] text-white'
                      : 'border-[#E2DCD2] bg-[#FAF7F2] text-[#57534E] hover:border-[#0F766E]/50 hover:text-[#1C1917]'
                  }`}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>

          <p className="font-mono-num text-[11px] text-[#57534E]">
            Weights: Cost {(100 - 80 * speedPriorityWeight).toFixed(0)}% · Lead{' '}
            {(55 * speedPriorityWeight).toFixed(0)}% · Rel {(25 * speedPriorityWeight).toFixed(0)}%
          </p>
        </div>
      </div>

      {/* Package-by-Package Vendor Matrix */}
      <div className="space-y-3">
        {allocation.packageComparisons.map((comp) => (
          <article
            key={comp.package}
            className="overflow-hidden rounded-md border border-[#E2DCD2] bg-white"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2DCD2] bg-[#FAF7F2] px-4 py-2.5">
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-semibold text-[#1C1917]">{comp.package} Package</h3>
                {comp.switchedVendor ? (
                  <span className="inline-flex items-center gap-1 rounded border border-[#0F766E]/35 bg-[#0F766E]/10 px-2 py-0.5 text-[11px] font-semibold text-[#0F766E]">
                    <Award className="h-3 w-3" aria-hidden="true" />
                    Optimal switch saves {comp.daysSaved}d ({formatSignedInrCompact(comp.costDeltaInr)})
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 rounded border border-[#E2DCD2] bg-white px-2 py-0.5 text-[11px] font-medium text-[#57534E]">
                    <Check className="h-3 w-3 text-[#166534]" aria-hidden="true" />
                    Aligned with Lowest Cost
                  </span>
                )}
              </div>

              <span className="font-mono-num text-xs text-[#57534E]">
                Rel Gain:{' '}
                <strong className="text-[#166534]">
                  {comp.reliabilityGainPts >= 0 ? '+' : ''}
                  {comp.reliabilityGainPts} pts
                </strong>
              </span>
            </div>

            <div className="grid grid-cols-1 divide-y divide-[#E2DCD2] md:grid-cols-3 md:divide-x md:divide-y-0">
              {comp.quotes.map((quote) => {
                const isOptimal = quote.isOptimalPick;
                const isLowest = quote.isLowestCost;
                return (
                  <div
                    key={quote.id}
                    className={`flex flex-col justify-between p-3.5 transition-colors ${
                      isOptimal ? 'bg-[#0F766E]/[0.04]' : 'bg-white'
                    }`}
                  >
                    <div>
                      <div className="flex flex-wrap items-start justify-between gap-1.5">
                        <h4 className="text-xs font-semibold text-[#1C1917]">
                          {quote.vendorName}
                        </h4>
                        <div className="flex flex-wrap gap-1">
                          {isOptimal && (
                            <span className="rounded bg-[#0F766E] px-1.5 py-0.5 text-[10px] font-semibold text-white">
                              Risk-Adjusted Pick
                            </span>
                          )}
                          {isLowest && (
                            <span className="rounded border border-[#E2DCD2] bg-[#FAF7F2] px-1.5 py-0.5 text-[10px] font-semibold text-[#57534E]">
                              Lowest Cost
                            </span>
                          )}
                        </div>
                      </div>

                      <p className="font-mono-num mt-2 text-base font-semibold text-[#1C1917]">
                        {formatInrCompact(quote.unitTotalCost)}
                      </p>

                      <div className="mt-2.5 flex items-center justify-between gap-2 text-xs text-[#57534E]">
                        <span className="font-mono-num inline-flex items-center gap-1">
                          <Clock className="h-3.5 w-3.5 text-[#57534E]" aria-hidden="true" />
                          {quote.leadTimeDays}d lead
                        </span>
                        <span className="font-mono-num inline-flex items-center gap-1 font-medium text-[#1C1917]">
                          <Shield className="h-3.5 w-3.5 text-[#0F766E]" aria-hidden="true" />
                          {quote.reliabilityScore}/100
                        </span>
                      </div>

                      <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-[#EFEAE0]">
                        <div
                          className={`h-full rounded-full ${
                            quote.reliabilityScore >= 90
                              ? 'bg-[#166534]'
                              : quote.reliabilityScore >= 80
                                ? 'bg-[#0F766E]'
                                : 'bg-[#C2410C]'
                          }`}
                          style={{ width: `${quote.reliabilityScore}%` }}
                        />
                      </div>
                    </div>

                    <div className="mt-3 border-t border-[#E2DCD2]/75 pt-2 text-[11px] text-[#57534E]">
                      <p>{quote.paymentTerms}</p>
                      {quote.notes && <p className="mt-1 text-[#1C1917]/80">{quote.notes}</p>}
                    </div>
                  </div>
                );
              })}
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
