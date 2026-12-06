'use client';

import { AlertTriangle, CheckCircle2, Minus, Plus, RotateCcw } from 'lucide-react';
import { formatInrCompact, formatPct, formatSignedInrCompact } from '@/lib/formatters';
import { SensitivityInputs, SensitivityResult, TenderingStage } from '@/lib/types';

interface SensitivityLabViewProps {
  inputs: SensitivityInputs;
  result: SensitivityResult;
  defaultTargetMarginPct: number;
  onChangeInputs: (next: SensitivityInputs) => void;
  stages: TenderingStage[];
  onUpdateStageDays: (stageId: string, actualDays: number) => void;
  onResetStages: () => void;
}

export function SensitivityLabView({
  inputs,
  result,
  defaultTargetMarginPct,
  onChangeInputs,
  stages,
  onUpdateStageDays,
  onResetStages,
}: SensitivityLabViewProps) {
  const totalActualDays = stages.reduce((s, st) => s + st.actualDays, 0);
  const totalSlaDays = stages.reduce((s, st) => s + st.slaTargetDays, 0);
  const breachedCount = stages.filter((st) => st.actualDays > st.slaTargetDays).length;

  return (
    <section aria-label="Sensitivity Lab and Tendering Bottleneck Tracker" className="space-y-4">
      {/* Section 1: Margin & Inflation Stress-Test Sliders */}
      <div className="rounded-md border border-[#E2DCD2] bg-white p-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h2 className="font-display text-lg font-semibold text-[#1C1917]">
              Cost Shock &amp; Margin Sensitivity Lab
            </h2>
            <p className="mt-0.5 text-xs text-[#57534E]">
              Stress-test copper, chiller, and piping price escalation against contingency reserves and gross margin targets.
            </p>
          </div>
          <button
            type="button"
            onClick={() =>
              onChangeInputs({
                materialInflationPct: 0,
                contingencyPct: 3,
                targetMarginPct: defaultTargetMarginPct,
              })
            }
            className="inline-flex h-8 cursor-pointer items-center gap-1 rounded border border-[#E2DCD2] bg-[#FAF7F2] px-2.5 text-xs font-medium text-[#57534E] transition-colors hover:border-[#0F766E] hover:text-[#0F766E]"
          >
            <RotateCcw className="h-3 w-3" aria-hidden="true" />
            <span>Reset Scenario</span>
          </button>
        </div>

        {/* Presets */}
        <div className="mt-3 flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() =>
              onChangeInputs({
                materialInflationPct: 0,
                contingencyPct: 3,
                targetMarginPct: defaultTargetMarginPct,
              })
            }
            className="h-7 cursor-pointer rounded border border-[#E2DCD2] bg-[#FAF7F2] px-2.5 text-[11.5px] font-medium text-[#1C1917] hover:border-[#0F766E]"
          >
            Baseline (0% Inf / 3% Cont)
          </button>
          <button
            type="button"
            onClick={() =>
              onChangeInputs({
                materialInflationPct: 8.5,
                contingencyPct: 5,
                targetMarginPct: defaultTargetMarginPct,
              })
            }
            className="h-7 cursor-pointer rounded border border-[#E2DCD2] bg-[#FAF7F2] px-2.5 text-[11.5px] font-medium text-[#1C1917] hover:border-[#0F766E]"
          >
            Copper &amp; Freight Spike (+8.5%)
          </button>
          <button
            type="button"
            onClick={() =>
              onChangeInputs({
                materialInflationPct: 15,
                contingencyPct: 8,
                targetMarginPct: 18,
              })
            }
            className="h-7 cursor-pointer rounded border border-[#C2410C]/35 bg-[#FFF7ED] px-2.5 text-[11.5px] font-medium text-[#9A3412] hover:border-[#C2410C]"
          >
            Severe Escalation (+15% / 8%)
          </button>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-4 border-t border-[#E2DCD2] pt-4 sm:grid-cols-3">
          {/* Slider 1: Material Inflation Shock */}
          <div className="space-y-2 rounded border border-[#E2DCD2] bg-[#FAF7F2] p-3">
            <div className="flex items-baseline justify-between gap-2">
              <label htmlFor="inflation-slider" className="text-xs font-semibold text-[#1C1917]">
                Material Inflation
              </label>
              <span
                className={`font-mono-num text-xs font-semibold ${
                  inputs.materialInflationPct > 8 ? 'text-[#C2410C]' : 'text-[#0F766E]'
                }`}
              >
                {inputs.materialInflationPct > 0 ? '+' : ''}
                {inputs.materialInflationPct.toFixed(1)}%
              </span>
            </div>
            <input
              id="inflation-slider"
              type="range"
              min={-5}
              max={20}
              step={0.5}
              value={inputs.materialInflationPct}
              onChange={(e) =>
                onChangeInputs({ ...inputs, materialInflationPct: Number(e.target.value) })
              }
              className="bidlens-slider w-full"
            />
            <div className="flex justify-between font-mono-num text-[10.5px] text-[#57534E]">
              <span>-5%</span>
              <span>{formatSignedInrCompact(result.inflationImpactInr)}</span>
              <span>+20%</span>
            </div>
          </div>

          {/* Slider 2: Contingency Buffer */}
          <div className="space-y-2 rounded border border-[#E2DCD2] bg-[#FAF7F2] p-3">
            <div className="flex items-baseline justify-between gap-2">
              <label htmlFor="contingency-slider" className="text-xs font-semibold text-[#1C1917]">
                Contingency Buffer
              </label>
              <span className="font-mono-num text-xs font-semibold text-[#0F766E]">
                {inputs.contingencyPct.toFixed(1)}%
              </span>
            </div>
            <input
              id="contingency-slider"
              type="range"
              min={0}
              max={12}
              step={0.5}
              value={inputs.contingencyPct}
              onChange={(e) =>
                onChangeInputs({ ...inputs, contingencyPct: Number(e.target.value) })
              }
              className="bidlens-slider w-full"
            />
            <div className="flex justify-between font-mono-num text-[10.5px] text-[#57534E]">
              <span>0%</span>
              <span>{formatSignedInrCompact(result.contingencyReserveInr)}</span>
              <span>12%</span>
            </div>
          </div>

          {/* Slider 3: Target Gross Margin */}
          <div className="space-y-2 rounded border border-[#E2DCD2] bg-[#FAF7F2] p-3">
            <div className="flex items-baseline justify-between gap-2">
              <label htmlFor="target-margin-slider" className="text-xs font-semibold text-[#1C1917]">
                Target Margin
              </label>
              <span className="font-mono-num text-xs font-semibold text-[#166534]">
                {inputs.targetMarginPct.toFixed(1)}%
              </span>
            </div>
            <input
              id="target-margin-slider"
              type="range"
              min={8}
              max={25}
              step={0.5}
              value={inputs.targetMarginPct}
              onChange={(e) =>
                onChangeInputs({ ...inputs, targetMarginPct: Number(e.target.value) })
              }
              className="bidlens-slider w-full"
            />
            <div className="flex justify-between font-mono-num text-[10.5px] text-[#57534E]">
              <span>8%</span>
              <span>Req: {formatInrCompact(result.recommendedBidQuoteInr)}</span>
              <span>25%</span>
            </div>
          </div>
        </div>

        {/* Visual Bid Bridge Bar */}
        <div className="mt-4 rounded border border-[#E2DCD2] bg-[#FAF7F2] p-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-semibold text-[#1C1917]">Bid Coverage vs Stress-Tested Floor</span>
            <span
              className={`font-mono-num font-semibold ${
                result.bidGapVsRecommendedInr >= 0 ? 'text-[#166534]' : 'text-[#C2410C]'
              }`}
            >
              {result.bidGapVsRecommendedInr >= 0
                ? `Buffer +${formatInrCompact(result.bidGapVsRecommendedInr)}`
                : `Under-Priced by ${formatInrCompact(Math.abs(result.bidGapVsRecommendedInr))}`}
            </span>
          </div>

          <div className="mt-2.5 grid grid-cols-2 gap-3 text-xs sm:grid-cols-4">
            <div>
              <p className="text-[11px] text-[#57534E]">Base Cost</p>
              <p className="font-mono-num font-semibold text-[#1C1917]">
                {formatInrCompact(result.baseActualCost)}
              </p>
            </div>
            <div>
              <p className="text-[11px] text-[#57534E]">Break-Even Floor</p>
              <p className="font-mono-num font-semibold text-[#1C1917]">
                {formatInrCompact(result.breakEvenBidInr)}
              </p>
            </div>
            <div>
              <p className="text-[11px] text-[#57534E]">Current Bid Quote</p>
              <p className="font-mono-num font-semibold text-[#1C1917]">
                {formatInrCompact(result.currentBidValueInr)}
              </p>
            </div>
            <div>
              <p className="text-[11px] text-[#57534E]">Stress Margin</p>
              <p
                className={`font-mono-num font-semibold ${
                  result.projectedMarginAtCurrentBidPct >= inputs.targetMarginPct
                    ? 'text-[#166534]'
                    : 'text-[#C2410C]'
                }`}
              >
                {formatPct(result.projectedMarginAtCurrentBidPct)}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Section 2: Tendering Pipeline Stage Bottleneck Tracker */}
      <div className="rounded-md border border-[#E2DCD2] bg-white p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-lg font-semibold text-[#1C1917]">
              Tendering Pipeline SLA Bottleneck Tracker
            </h2>
            <p className="mt-0.5 text-xs text-[#57534E]">
              Stage cycle times vs internal SOP targets. Adjust days to simulate clearing vendor or survey bottlenecks.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <span
              className={`font-mono-num rounded px-2 py-1 text-xs font-semibold ${
                breachedCount > 0
                  ? 'bg-[#FFF7ED] text-[#9A3412]'
                  : 'bg-[#166534]/10 text-[#166534]'
              }`}
            >
              {totalActualDays}d actual / {totalSlaDays}d SLA
            </span>
            <button
              type="button"
              onClick={onResetStages}
              className="inline-flex h-8 cursor-pointer items-center gap-1 rounded border border-[#E2DCD2] bg-[#FAF7F2] px-2.5 text-xs font-medium text-[#57534E] hover:text-[#1C1917]"
            >
              <RotateCcw className="h-3 w-3" aria-hidden="true" />
              <span>Reset</span>
            </button>
          </div>
        </div>

        <ol className="mt-4 divide-y divide-[#E2DCD2]">
          {stages.map((stage, index) => {
            const slippage = stage.actualDays - stage.slaTargetDays;
            const isStalled = slippage > 0;
            const maxBar = Math.max(stage.actualDays, stage.slaTargetDays, 10);
            const actualPct = Math.min(100, (stage.actualDays / maxBar) * 100);
            const slaPct = Math.min(100, (stage.slaTargetDays / maxBar) * 100);

            return (
              <li key={stage.id} className="py-3 first:pt-0 last:pb-0">
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono-num text-[11px] font-semibold text-[#57534E]">
                        0{index + 1}
                      </span>
                      <span className="text-xs font-semibold text-[#1C1917]">
                        {stage.stageName}
                      </span>
                      <span className="text-[11px] text-[#57534E]">· {stage.ownerRole}</span>
                      {isStalled ? (
                        <span className="inline-flex items-center gap-1 rounded border border-[#C2410C]/35 bg-[#FFF7ED] px-1.5 py-0.5 text-[10.5px] font-semibold text-[#9A3412]">
                          <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                          +{slippage}d SLA Breach
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded bg-[#166534]/10 px-1.5 py-0.5 text-[10.5px] font-semibold text-[#166534]">
                          <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                          Within SLA
                        </span>
                      )}
                    </div>

                    {stage.blockerNote && isStalled && (
                      <p className="mt-1 text-[11.5px] text-[#9A3412]">{stage.blockerNote}</p>
                    )}

                    <div className="relative mt-2 h-2 w-full max-w-md rounded-full bg-[#EFEAE0]">
                      <div
                        className={`h-full rounded-full transition-all duration-150 ${
                          isStalled ? 'bg-[#C2410C]' : 'bg-[#0F766E]'
                        }`}
                        style={{ width: `${actualPct}%` }}
                      />
                      <div
                        title={`SLA Target: ${stage.slaTargetDays}d`}
                        className="absolute -top-0.5 bottom-[-2px] w-0.5 bg-[#1C1917]"
                        style={{ left: `${slaPct}%` }}
                      />
                    </div>
                  </div>

                  {/* Interactive Cycle-Days Stepper */}
                  <div className="flex shrink-0 items-center gap-2 self-end sm:self-center">
                    <span className="font-mono-num text-[11px] text-[#57534E]">
                      SLA {stage.slaTargetDays}d
                    </span>
                    <div className="inline-flex items-center rounded border border-[#E2DCD2] bg-[#FAF7F2]">
                      <button
                        type="button"
                        aria-label={`Decrease actual days for ${stage.stageName}`}
                        onClick={() =>
                          onUpdateStageDays(stage.id, Math.max(0, stage.actualDays - 1))
                        }
                        className="flex h-8 w-8 cursor-pointer items-center justify-center text-[#57534E] hover:text-[#1C1917]"
                      >
                        <Minus className="h-3.5 w-3.5" />
                      </button>
                      <span className="font-mono-num min-w-[44px] text-center text-xs font-semibold text-[#1C1917]">
                        {stage.actualDays}d
                      </span>
                      <button
                        type="button"
                        aria-label={`Increase actual days for ${stage.stageName}`}
                        onClick={() => onUpdateStageDays(stage.id, stage.actualDays + 1)}
                        className="flex h-8 w-8 cursor-pointer items-center justify-center text-[#57534E] hover:text-[#1C1917]"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}
