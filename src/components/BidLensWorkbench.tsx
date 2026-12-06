'use client';

import { useMemo, useState } from 'react';
import { Calendar, MapPin, RotateCcw } from 'lucide-react';
import { computeSensitivity, summarizeTender } from '@/lib/boqEngine';
import { buildDecisionMemo } from '@/lib/memoGenerator';
import { BoqLineItem, SensitivityInputs, TenderDataset, TenderingStage } from '@/lib/types';
import { optimizeVendorAllocation } from '@/lib/vendorOptimizer';
import { BoqAuditView } from './BoqAuditView';
import { CsvImportModal } from './CsvImportModal';
import { DecisionMemoView } from './DecisionMemoView';
import { DiagnosticRail } from './DiagnosticRail';
import { SensitivityLabView } from './SensitivityLabView';
import { VendorOptimizerView } from './VendorOptimizerView';
import { WorkbenchHeader, WorkbenchMode } from './WorkbenchHeader';

interface BidLensWorkbenchProps {
  initialTenders: TenderDataset[];
}

export function BidLensWorkbench({ initialTenders }: BidLensWorkbenchProps) {
  const [activeDatasetId, setActiveDatasetId] = useState(initialTenders[0].id);
  const [activeMode, setActiveMode] = useState<WorkbenchMode>('audit');
  const [isCsvModalOpen, setIsCsvModalOpen] = useState(false);

  // Per-tender editable state keyed by dataset ID so switching preserves work
  const [customItemsByTender, setCustomItemsByTender] = useState<
    Record<string, { items: BoqLineItem[]; sourceLabel?: string }>
  >({});
  const [speedWeightByTender, setSpeedWeightByTender] = useState<Record<string, number>>({});
  const [sensitivityByTender, setSensitivityByTender] = useState<
    Record<string, SensitivityInputs>
  >({});
  const [stagesByTender, setStagesByTender] = useState<Record<string, TenderingStage[]>>({});
  const [filterOutliersOnly, setFilterOutliersOnly] = useState(false);

  const activeDataset = useMemo(
    () => initialTenders.find((t) => t.id === activeDatasetId) ?? initialTenders[0],
    [initialTenders, activeDatasetId]
  );

  const activeItems = customItemsByTender[activeDataset.id]?.items ?? activeDataset.items;
  const customCsvLabel = customItemsByTender[activeDataset.id]?.sourceLabel;
  const hasCustomEdits = Boolean(customItemsByTender[activeDataset.id]);

  const speedPriorityWeight = speedWeightByTender[activeDataset.id] ?? 0.55;
  const sensitivityInputs = useMemo(
    () =>
      sensitivityByTender[activeDataset.id] ?? {
        materialInflationPct: 0,
        contingencyPct: 3,
        targetMarginPct: activeDataset.targetMarginPct,
      },
    [sensitivityByTender, activeDataset.id, activeDataset.targetMarginPct]
  );
  const activeStages = stagesByTender[activeDataset.id] ?? activeDataset.pipelineStages;

  const auditSummary = useMemo(
    () => summarizeTender(activeItems, activeDataset.targetMarginPct),
    [activeItems, activeDataset.targetMarginPct]
  );

  const vendorAllocation = useMemo(
    () => optimizeVendorAllocation(activeDataset.vendorQuotes, speedPriorityWeight),
    [activeDataset.vendorQuotes, speedPriorityWeight]
  );

  const sensitivityResult = useMemo(
    () => computeSensitivity(auditSummary, sensitivityInputs),
    [auditSummary, sensitivityInputs]
  );

  const activeDatasetWithStageEdits: TenderDataset = useMemo(
    () => ({
      ...activeDataset,
      items: activeItems,
      pipelineStages: activeStages,
    }),
    [activeDataset, activeItems, activeStages]
  );

  const decisionMemo = useMemo(
    () =>
      buildDecisionMemo({
        dataset: activeDatasetWithStageEdits,
        audit: auditSummary,
        vendorAllocation,
        sensitivityInputs,
        sensitivity: sensitivityResult,
      }),
    [
      activeDatasetWithStageEdits,
      auditSummary,
      vendorAllocation,
      sensitivityInputs,
      sensitivityResult,
    ]
  );

  const handleSelectDataset = (nextId: string) => {
    setActiveDatasetId(nextId);
    setFilterOutliersOnly(false);
  };

  const handleUpdateRate = (
    itemId: string,
    field: 'quotedRate' | 'actualRate',
    value: number
  ) => {
    setCustomItemsByTender((prev) => {
      const current = prev[activeDataset.id]?.items ?? activeDataset.items;
      const updated = current.map((item) =>
        item.id === itemId ? { ...item, [field]: value } : item
      );
      return {
        ...prev,
        [activeDataset.id]: {
          items: updated,
          sourceLabel: prev[activeDataset.id]?.sourceLabel,
        },
      };
    });
  };

  const handleResetItems = () => {
    setCustomItemsByTender((prev) => {
      const clone = { ...prev };
      delete clone[activeDataset.id];
      return clone;
    });
    setFilterOutliersOnly(false);
  };

  const handleApplyCsvItems = (items: BoqLineItem[], sourceLabel: string) => {
    setCustomItemsByTender((prev) => ({
      ...prev,
      [activeDataset.id]: { items, sourceLabel },
    }));
    setActiveMode('audit');
    setFilterOutliersOnly(false);
  };

  const handleUpdateStageDays = (stageId: string, actualDays: number) => {
    setStagesByTender((prev) => {
      const current = prev[activeDataset.id] ?? activeDataset.pipelineStages;
      return {
        ...prev,
        [activeDataset.id]: current.map((st) =>
          st.id === stageId ? { ...st, actualDays } : st
        ),
      };
    });
  };

  const handleResetStages = () => {
    setStagesByTender((prev) => {
      const clone = { ...prev };
      delete clone[activeDataset.id];
      return clone;
    });
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#FAF7F2]">
      <WorkbenchHeader
        datasets={initialTenders}
        activeDatasetId={activeDataset.id}
        onSelectDataset={handleSelectDataset}
        activeMode={activeMode}
        onSelectMode={setActiveMode}
        onOpenCsvModal={() => setIsCsvModalOpen(true)}
        hasCustomCsv={Boolean(customCsvLabel)}
      />

      <main className="mx-auto w-full min-w-0 max-w-[1440px] flex-1 px-4 py-5 sm:px-6 sm:py-6">
        {/* Compact Architectural Tender Header Banner */}
        <div className="mb-5 flex flex-wrap items-end justify-between gap-3 border-b border-[#E2DCD2] pb-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#57534E]">
              <span className="font-mono-num font-semibold text-[#0F766E]">
                {activeDataset.tenderCode}
              </span>
              <span>·</span>
              <span>{activeDataset.clientType}</span>
              {customCsvLabel && (
                <>
                  <span>·</span>
                  <span className="rounded bg-[#0F766E]/10 px-2 py-0.5 font-medium text-[#0F766E]">
                    Uploaded: {customCsvLabel}
                  </span>
                </>
              )}
            </div>
            <h1 className="font-display mt-1 text-xl font-semibold tracking-tight text-[#1C1917] sm:text-2xl">
              {activeDataset.projectName}
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-4 text-xs text-[#57534E]">
            <span className="inline-flex items-center gap-1.5">
              <MapPin className="h-3.5 w-3.5 text-[#0F766E]" aria-hidden="true" />
              {activeDataset.location}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Calendar className="h-3.5 w-3.5 text-[#0F766E]" aria-hidden="true" />
              Due {activeDataset.submissionDeadline}
            </span>
            {hasCustomEdits && (
              <button
                type="button"
                onClick={handleResetItems}
                className="inline-flex cursor-pointer items-center gap-1 font-medium text-[#0F766E] hover:underline"
              >
                <RotateCcw className="h-3 w-3" aria-hidden="true" />
                <span>Restore Seed BOQ</span>
              </button>
            )}
          </div>
        </div>

        {/* Asymmetric Two-Pane Workbench Layout */}
        <div className="grid min-w-0 grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1.55fr)_360px]">
          {/* Fluid Left Ledger / Matrix / Lab / Memo */}
          <div className="order-2 min-w-0 lg:order-1">
            {activeMode === 'audit' && (
              <BoqAuditView
                audit={auditSummary}
                onUpdateRate={handleUpdateRate}
                onResetItems={handleResetItems}
                hasCustomEdits={hasCustomEdits}
                filterOutliersOnly={filterOutliersOnly}
                onToggleOutliersOnly={setFilterOutliersOnly}
              />
            )}

            {activeMode === 'vendors' && (
              <VendorOptimizerView
                allocation={vendorAllocation}
                speedPriorityWeight={speedPriorityWeight}
                onChangeSpeedWeight={(w) =>
                  setSpeedWeightByTender((prev) => ({ ...prev, [activeDataset.id]: w }))
                }
              />
            )}

            {activeMode === 'sensitivity' && (
              <SensitivityLabView
                inputs={sensitivityInputs}
                result={sensitivityResult}
                defaultTargetMarginPct={activeDataset.targetMarginPct}
                onChangeInputs={(next) =>
                  setSensitivityByTender((prev) => ({ ...prev, [activeDataset.id]: next }))
                }
                stages={activeStages}
                onUpdateStageDays={handleUpdateStageDays}
                onResetStages={handleResetStages}
              />
            )}

            {activeMode === 'memo' && (
              <DecisionMemoView
                dataset={activeDatasetWithStageEdits}
                audit={auditSummary}
                vendorAllocation={vendorAllocation}
                sensitivityInputs={sensitivityInputs}
                sensitivity={sensitivityResult}
                memo={decisionMemo}
              />
            )}
          </div>

          {/* Sticky Right 360px Diagnostic Rail (Stacks first on tablet/mobile) */}
          <DiagnosticRail
            activeMode={activeMode}
            audit={auditSummary}
            vendorAllocation={vendorAllocation}
            sensitivityInputs={sensitivityInputs}
            sensitivity={sensitivityResult}
            memo={decisionMemo}
            onFocusOutliers={() => {
              setActiveMode('audit');
              setFilterOutliersOnly(true);
            }}
            onSwitchMode={setActiveMode}
          />
        </div>
      </main>

      {/* Bottom-right editorial colophon */}
      <footer className="mx-auto w-full max-w-[1440px] px-4 sm:px-6">
        <div className="flex items-center justify-end border-t border-[#E2DCD2] py-4">
          <a
            href="https://github.com/TejdeepKodati/bidlens-analyzer"
            target="_blank"
            rel="noopener noreferrer"
            className="font-sans text-[12px] text-[#57534E] transition-colors hover:text-[#0F766E] hover:underline hover:decoration-[#0F766E] hover:underline-offset-4"
          >
            made with {"\u2665"} by Tejdeep
          </a>
        </div>
      </footer>

      <CsvImportModal
        isOpen={isCsvModalOpen}
        onClose={() => setIsCsvModalOpen(false)}
        onApplyItems={handleApplyCsvItems}
      />
    </div>
  );
}
