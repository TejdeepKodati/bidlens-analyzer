'use client';

import {
  Compass,
  FileSpreadsheet,
  FileText,
  Scale,
  SlidersHorizontal,
  Upload,
} from 'lucide-react';
import { TenderDataset } from '@/lib/types';

export type WorkbenchMode = 'audit' | 'vendors' | 'sensitivity' | 'memo';

interface WorkbenchHeaderProps {
  datasets: TenderDataset[];
  activeDatasetId: string;
  onSelectDataset: (datasetId: string) => void;
  activeMode: WorkbenchMode;
  onSelectMode: (mode: WorkbenchMode) => void;
  onOpenCsvModal: () => void;
  hasCustomCsv: boolean;
}

const MODES: {
  id: WorkbenchMode;
  label: string;
  shortLabel: string;
  icon: typeof FileSpreadsheet;
}[] = [
  { id: 'audit', label: 'BOQ Cost Audit', shortLabel: 'BOQ Audit', icon: FileSpreadsheet },
  { id: 'vendors', label: 'Vendor Split Optimizer', shortLabel: 'Vendor Split', icon: Scale },
  { id: 'sensitivity', label: 'Sensitivity Lab', shortLabel: 'Sensitivity', icon: SlidersHorizontal },
  { id: 'memo', label: 'Decision Memo', shortLabel: 'Decision Memo', icon: FileText },
];

export function WorkbenchHeader({
  datasets,
  activeDatasetId,
  onSelectDataset,
  activeMode,
  onSelectMode,
  onOpenCsvModal,
  hasCustomCsv,
}: WorkbenchHeaderProps) {
  return (
    <header className="w-full border-b border-[#E2DCD2] bg-[#FAF7F2]/95 backdrop-blur-sm lg:sticky lg:top-0 lg:z-30 lg:h-[60px]">
      <div className="mx-auto flex h-full w-full max-w-[1440px] min-w-0 flex-col gap-2.5 px-4 py-3 lg:flex-row lg:items-center lg:justify-between lg:gap-4 lg:px-6 lg:py-0">
        {/* Left workbench controls: Brand + Dataset Switcher + CSV Trigger */}
        <div className="flex w-full min-w-0 flex-col gap-2 sm:flex-row sm:items-center sm:justify-between lg:w-auto lg:flex-nowrap lg:justify-start lg:gap-3">
          <div className="flex items-center justify-between gap-2 sm:justify-start">
            <div className="flex items-center gap-2">
              <span
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded border border-[#0F766E]/25 bg-[#0F766E]/10 text-[#0F766E]"
                aria-hidden="true"
              >
                <Compass className="h-4 w-4" strokeWidth={1.9} />
              </span>
              <span className="font-display text-[19px] font-semibold tracking-tight text-[#1C1917]">
                BidLens
              </span>
            </div>

            <button
              type="button"
              onClick={onOpenCsvModal}
              className="inline-flex h-8 shrink-0 cursor-pointer items-center gap-1.5 rounded border border-[#E2DCD2] bg-white px-2.5 text-xs font-medium text-[#1C1917] transition-colors hover:border-[#0F766E] hover:text-[#0F766E] sm:hidden"
            >
              <Upload className="h-3.5 w-3.5 text-[#0F766E]" aria-hidden="true" />
              <span>{hasCustomCsv ? 'CSV Active' : 'Import CSV'}</span>
            </button>
          </div>

          <div className="grid w-full min-w-0 grid-cols-[minmax(0,1fr)] items-center gap-2 sm:flex sm:w-auto lg:ml-1">
            <label htmlFor="tender-dataset-select" className="sr-only">
              Select Tender Dataset
            </label>
            <select
              id="tender-dataset-select"
              value={activeDatasetId}
              onChange={(e) => onSelectDataset(e.target.value)}
              className="h-9 w-full max-w-full min-w-0 cursor-pointer truncate rounded border border-[#E2DCD2] bg-white px-2.5 text-[13px] font-medium text-[#1C1917] transition-colors hover:border-[#0F766E]/50 sm:w-[240px] xl:w-[280px]"
            >
              {datasets.map((ds) => (
                <option key={ds.id} value={ds.id}>
                  {ds.tenderCode} · {ds.projectName}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={onOpenCsvModal}
              className="hidden h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded border border-[#E2DCD2] bg-white px-3 text-[13px] font-medium text-[#1C1917] transition-colors hover:border-[#0F766E] hover:text-[#0F766E] sm:inline-flex"
            >
              <Upload className="h-3.5 w-3.5 text-[#0F766E]" aria-hidden="true" />
              <span>{hasCustomCsv ? 'CSV Active' : 'Import CSV'}</span>
            </button>
          </div>
        </div>

        {/* Right 4-mode segmented workbench rail */}
        <nav
          aria-label="Workbench analysis modes"
          className="grid w-full min-w-0 grid-cols-2 gap-1 rounded-md border border-[#E2DCD2] bg-[#F3EFE6] p-1 sm:grid-cols-4 lg:flex lg:w-auto lg:items-center"
        >
          {MODES.map((mode) => {
            const Icon = mode.icon;
            const isActive = activeMode === mode.id;
            return (
              <button
                key={mode.id}
                type="button"
                aria-pressed={isActive}
                onClick={() => onSelectMode(mode.id)}
                className={`inline-flex min-h-[34px] min-w-0 cursor-pointer items-center justify-center gap-1.5 rounded px-2 py-1.5 text-[12px] font-medium transition-colors xl:px-3 xl:text-[13px] ${
                  isActive
                    ? 'bg-[#0F766E] text-white shadow-xs'
                    : 'text-[#57534E] hover:bg-white/70 hover:text-[#1C1917]'
                }`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span className="truncate sm:hidden lg:inline xl:hidden">{mode.shortLabel}</span>
                <span className="hidden truncate sm:inline lg:hidden xl:inline">{mode.label}</span>
              </button>
            );
          })}
        </nav>
      </div>
    </header>
  );
}
