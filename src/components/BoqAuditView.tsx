'use client';

import { useMemo, useState } from 'react';
import { Download, FileDown, RotateCcw, Search, X } from 'lucide-react';
import { exportAuditCsv, generateSampleBoqCsv } from '@/lib/boqEngine';
import { formatInrPlain, formatPct, formatSignedPct } from '@/lib/formatters';
import { AuditedBoqItem, MEP_PACKAGES, MepPackage, TenderAuditSummary } from '@/lib/types';

interface BoqAuditViewProps {
  audit: TenderAuditSummary;
  onUpdateRate: (itemId: string, field: 'quotedRate' | 'actualRate', value: number) => void;
  onResetItems: () => void;
  hasCustomEdits: boolean;
  filterOutliersOnly: boolean;
  onToggleOutliersOnly: (next: boolean) => void;
}

type PackageFilter = 'All' | MepPackage;

export function BoqAuditView({
  audit,
  onUpdateRate,
  onResetItems,
  hasCustomEdits,
  filterOutliersOnly,
  onToggleOutliersOnly,
}: BoqAuditViewProps) {
  const [packageFilter, setPackageFilter] = useState<PackageFilter>('All');
  const [classAOnly, setClassAOnly] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const filteredItems = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return audit.auditedItems.filter((item) => {
      if (packageFilter !== 'All' && item.package !== packageFilter) return false;
      if (filterOutliersOnly && !item.isOutlier) return false;
      if (classAOnly && item.paretoClass !== 'A') return false;
      if (
        query &&
        !item.itemCode.toLowerCase().includes(query) &&
        !item.description.toLowerCase().includes(query) &&
        !item.package.toLowerCase().includes(query)
      ) {
        return false;
      }
      return true;
    });
  }, [audit.auditedItems, packageFilter, filterOutliersOnly, classAOnly, searchQuery]);

  const packageCounts = useMemo(() => {
    const counts: Record<string, number> = { All: audit.auditedItems.length };
    for (const pkg of MEP_PACKAGES) {
      counts[pkg] = audit.auditedItems.filter((i) => i.package === pkg).length;
    }
    return counts;
  }, [audit.auditedItems]);

  const triggerDownload = (content: string, filename: string) => {
    const blob = new Blob([content], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <section aria-label="BOQ Cost Audit Ledger" className="space-y-4">
      {/* Toolbar: Filters, Search & CSV Actions */}
      <div className="space-y-3 rounded-md border border-[#E2DCD2] bg-white p-3.5 sm:p-4">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter by MEP package">
            {(['All', ...MEP_PACKAGES] as PackageFilter[]).map((pkg) => {
              const active = packageFilter === pkg;
              return (
                <button
                  key={pkg}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setPackageFilter(pkg)}
                  className={`inline-flex h-8 cursor-pointer items-center gap-1.5 rounded border px-2.5 text-xs font-medium transition-colors ${
                    active
                      ? 'border-[#0F766E] bg-[#0F766E] text-white'
                      : 'border-[#E2DCD2] bg-[#FAF7F2] text-[#57534E] hover:border-[#0F766E]/40 hover:text-[#1C1917]'
                  }`}
                >
                  <span>{pkg}</span>
                  <span
                    className={`font-mono-num text-[11px] ${
                      active ? 'text-white/85' : 'text-[#57534E]'
                    }`}
                  >
                    {packageCounts[pkg] ?? 0}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() =>
                triggerDownload(generateSampleBoqCsv(), 'bidlens-sample-boq.csv')
              }
              className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded border border-[#E2DCD2] bg-[#FAF7F2] px-2.5 text-xs font-medium text-[#1C1917] transition-colors hover:border-[#0F766E] hover:text-[#0F766E]"
            >
              <Download className="h-3.5 w-3.5 text-[#0F766E]" aria-hidden="true" />
              <span>Sample CSV</span>
            </button>
            <button
              type="button"
              onClick={() => triggerDownload(exportAuditCsv(audit), 'bidlens-audit-export.csv')}
              className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded border border-[#E2DCD2] bg-white px-2.5 text-xs font-medium text-[#1C1917] transition-colors hover:border-[#0F766E] hover:text-[#0F766E]"
            >
              <FileDown className="h-3.5 w-3.5 text-[#0F766E]" aria-hidden="true" />
              <span>Export Audit</span>
            </button>
          </div>
        </div>

        <div className="flex flex-col gap-2.5 border-t border-[#E2DCD2] pt-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1 sm:max-w-sm">
            <Search
              className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[#57534E]"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search item code or BOQ description..."
              aria-label="Search BOQ line items"
              className="h-8 w-full rounded border border-[#E2DCD2] bg-[#FAF7F2] pr-8 pl-8 text-xs text-[#1C1917] placeholder:text-[#57534E]/75"
            />
            {searchQuery && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => setSearchQuery('')}
                className="absolute top-1/2 right-2 -translate-y-1/2 cursor-pointer text-[#57534E] hover:text-[#1C1917]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              aria-pressed={filterOutliersOnly}
              onClick={() => onToggleOutliersOnly(!filterOutliersOnly)}
              className={`inline-flex h-8 cursor-pointer items-center gap-1.5 rounded border px-2.5 text-xs font-medium transition-colors ${
                filterOutliersOnly
                  ? 'border-[#C2410C] bg-[#C2410C] text-white'
                  : 'border-[#E2DCD2] bg-[#FAF7F2] text-[#57534E] hover:border-[#C2410C]/50 hover:text-[#9A3412]'
              }`}
            >
              <span>Outliers Only ({audit.outlierCount})</span>
            </button>

            <button
              type="button"
              aria-pressed={classAOnly}
              onClick={() => setClassAOnly(!classAOnly)}
              className={`inline-flex h-8 cursor-pointer items-center gap-1.5 rounded border px-2.5 text-xs font-medium transition-colors ${
                classAOnly
                  ? 'border-[#0F766E] bg-[#0F766E] text-white'
                  : 'border-[#E2DCD2] bg-[#FAF7F2] text-[#57534E] hover:border-[#0F766E]/50 hover:text-[#0F766E]'
              }`}
            >
              <span>Class-A Pareto ({audit.paretoClassACount})</span>
            </button>

            {hasCustomEdits && (
              <button
                type="button"
                onClick={onResetItems}
                className="inline-flex h-8 cursor-pointer items-center gap-1 rounded border border-[#E2DCD2] bg-white px-2.5 text-xs font-medium text-[#57534E] transition-colors hover:text-[#1C1917]"
              >
                <RotateCcw className="h-3 w-3" aria-hidden="true" />
                <span>Reset</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Desktop & Tablet Ruled Ledger Table */}
      <div className="hidden overflow-hidden rounded-md border border-[#E2DCD2] bg-white md:block">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[780px] border-collapse text-left">
            <thead>
              <tr className="border-b border-[#E2DCD2] bg-[#FAF7F2] text-[11.5px] font-semibold text-[#57534E]">
                <th scope="col" className="px-3.5 py-2.5">
                  Code &amp; BOQ Line Item
                </th>
                <th scope="col" className="px-2.5 py-2.5 text-right">
                  Qty
                </th>
                <th scope="col" className="px-2.5 py-2.5 text-right">
                  Benchmark
                </th>
                <th scope="col" className="px-2.5 py-2.5 text-right">
                  Quoted Rate
                </th>
                <th scope="col" className="px-2.5 py-2.5 text-right">
                  Actual / Rev.
                </th>
                <th scope="col" className="px-2.5 py-2.5 text-right">
                  Variance
                </th>
                <th scope="col" className="px-2.5 py-2.5 text-right">
                  Margin
                </th>
                <th scope="col" className="px-3.5 py-2.5 text-right">
                  Pareto &amp; Audit
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2DCD2] text-xs">
              {filteredItems.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-10 text-center text-sm text-[#57534E]">
                    No BOQ items match the active filters. Clear search or switch package filter to All.
                  </td>
                </tr>
              ) : (
                filteredItems.map((item) => (
                  <LedgerDesktopRow key={item.id} item={item} onUpdateRate={onUpdateRate} />
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Mobile Ledger Cards (<768px) — zero horizontal squeeze & ergonomic inline inputs */}
      <div className="space-y-2.5 md:hidden">
        {filteredItems.length === 0 ? (
          <div className="rounded-md border border-[#E2DCD2] bg-white p-6 text-center text-xs text-[#57534E]">
            No BOQ items match the active filters.
          </div>
        ) : (
          filteredItems.map((item) => (
            <LedgerMobileCard key={item.id} item={item} onUpdateRate={onUpdateRate} />
          ))
        )}
      </div>

      <p className="text-[11.5px] text-[#57534E]">
        Tip: Edit any <strong className="font-semibold text-[#1C1917]">Quoted Rate</strong> or{' '}
        <strong className="font-semibold text-[#1C1917]">Actual / Rev. Rate</strong> inline to
        recompute gross margin, package Z-scores, and Class-A Pareto 80/20 drivers live.
      </p>
    </section>
  );
}

function ParetoAndOutlierBadge({ item }: { item: AuditedBoqItem }) {
  const paretoBadgeStyle =
    item.paretoClass === 'A'
      ? 'border-[#0F766E]/35 bg-[#0F766E]/10 text-[#0F766E]'
      : item.paretoClass === 'B'
        ? 'border-[#E2DCD2] bg-[#FAF7F2] text-[#1C1917]'
        : 'border-[#E2DCD2] bg-white text-[#57534E]';

  return (
    <div className="flex flex-col items-end gap-1">
      <span
        className={`font-mono-num inline-flex items-center rounded border px-1.5 py-0.5 text-[10.5px] font-semibold ${paretoBadgeStyle}`}
      >
        Class {item.paretoClass} · {item.varianceSharePct.toFixed(1)}%
      </span>
      {item.isOutlier ? (
        <span
          title={`Package Z-score: ${item.zScore.toFixed(2)}`}
          className="inline-flex items-center rounded border border-[#C2410C]/35 bg-[#FFF7ED] px-1.5 py-0.5 text-[10.5px] font-semibold text-[#9A3412]"
        >
          Outlier ({item.outlierReason === 'Threshold (>15%)' ? '>15%' : item.outlierReason === 'Statistical (Z > 1.5)' ? `Z ${item.zScore.toFixed(1)}` : '>15% & Z'})
        </span>
      ) : (
        <span className="font-mono-num text-[10.5px] text-[#57534E]">
          Z {item.zScore >= 0 ? '+' : ''}
          {item.zScore.toFixed(2)}
        </span>
      )}
    </div>
  );
}

function LedgerDesktopRow({
  item,
  onUpdateRate,
}: {
  item: AuditedBoqItem;
  onUpdateRate: (itemId: string, field: 'quotedRate' | 'actualRate', value: number) => void;
}) {
  const handleInputChange = (field: 'quotedRate' | 'actualRate', raw: string) => {
    const num = Number(raw);
    if (!Number.isFinite(num) || num < 0) return;
    onUpdateRate(item.id, field, num);
  };

  return (
    <tr
      className={`transition-colors hover:bg-[#FAF7F2]/80 ${
        item.isOutlier ? 'bg-[#FFF7ED]/35' : ''
      }`}
    >
      <td className="max-w-[260px] px-3.5 py-2.5 align-top">
        <div className="flex items-center gap-1.5">
          <span className="font-mono-num text-[11px] font-semibold text-[#0F766E]">
            {item.itemCode}
          </span>
          <span className="rounded bg-[#F3EFE6] px-1.5 py-0.5 text-[10.5px] font-medium text-[#57534E]">
            {item.package}
          </span>
        </div>
        <p className="mt-1 line-clamp-2 leading-snug font-medium text-[#1C1917]">
          {item.description}
        </p>
      </td>

      <td className="font-mono-num px-2.5 py-2.5 text-right align-top whitespace-nowrap text-[#1C1917]">
        <div>{formatInrPlain(item.quantity)}</div>
        <div className="text-[10.5px] text-[#57534E]">{item.unit}</div>
      </td>

      <td className="font-mono-num px-2.5 py-2.5 text-right align-top whitespace-nowrap text-[#57534E]">
        ₹{formatInrPlain(item.benchmarkRate)}
      </td>

      <td className="px-2.5 py-2.5 text-right align-top">
        <input
          type="number"
          min={0}
          step={100}
          aria-label={`Quoted rate for ${item.itemCode}`}
          value={item.quotedRate}
          onChange={(e) => handleInputChange('quotedRate', e.target.value)}
          className="font-mono-num h-8 w-[104px] rounded border border-[#E2DCD2] bg-[#FAF7F2] px-2 text-right text-xs font-medium text-[#1C1917] transition-colors hover:border-[#0F766E]/50 focus:bg-white"
        />
      </td>

      <td className="px-2.5 py-2.5 text-right align-top">
        <input
          type="number"
          min={0}
          step={100}
          aria-label={`Actual or revised rate for ${item.itemCode}`}
          value={item.actualRate}
          onChange={(e) => handleInputChange('actualRate', e.target.value)}
          className={`font-mono-num h-8 w-[104px] rounded border px-2 text-right text-xs font-medium transition-colors focus:bg-white ${
            item.isOutlier
              ? 'border-[#C2410C]/50 bg-[#FFF7ED] text-[#9A3412]'
              : 'border-[#E2DCD2] bg-[#FAF7F2] text-[#1C1917] hover:border-[#0F766E]/50'
          }`}
        />
      </td>

      <td
        className={`font-mono-num px-2.5 py-2.5 text-right align-top whitespace-nowrap font-semibold ${
          item.variancePct > 15
            ? 'text-[#C2410C]'
            : item.variancePct < 0
              ? 'text-[#166534]'
              : 'text-[#1C1917]'
        }`}
      >
        {formatSignedPct(item.variancePct)}
      </td>

      <td
        className={`font-mono-num px-2.5 py-2.5 text-right align-top whitespace-nowrap font-semibold ${
          item.marginPct >= 15
            ? 'text-[#166534]'
            : item.marginPct < 8
              ? 'text-[#C2410C]'
              : 'text-[#1C1917]'
        }`}
      >
        {formatPct(item.marginPct)}
      </td>

      <td className="px-3.5 py-2.5 text-right align-top whitespace-nowrap">
        <ParetoAndOutlierBadge item={item} />
      </td>
    </tr>
  );
}

function LedgerMobileCard({
  item,
  onUpdateRate,
}: {
  item: AuditedBoqItem;
  onUpdateRate: (itemId: string, field: 'quotedRate' | 'actualRate', value: number) => void;
}) {
  const handleInputChange = (field: 'quotedRate' | 'actualRate', raw: string) => {
    const num = Number(raw);
    if (!Number.isFinite(num) || num < 0) return;
    onUpdateRate(item.id, field, num);
  };

  return (
    <article
      className={`rounded-md border p-3.5 ${
        item.isOutlier ? 'border-[#C2410C]/45 bg-[#FFF7ED]/30' : 'border-[#E2DCD2] bg-white'
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="font-mono-num text-[11px] font-semibold text-[#0F766E]">
              {item.itemCode}
            </span>
            <span className="rounded bg-[#F3EFE6] px-1.5 py-0.5 text-[10.5px] font-medium text-[#57534E]">
              {item.package}
            </span>
            <span className="font-mono-num text-[11px] text-[#57534E]">
              {formatInrPlain(item.quantity)} {item.unit}
            </span>
          </div>
          <h3 className="mt-1 text-xs font-semibold leading-snug text-[#1C1917]">
            {item.description}
          </h3>
        </div>
        <ParetoAndOutlierBadge item={item} />
      </div>

      <div className="mt-3 grid grid-cols-2 gap-2.5 border-t border-[#E2DCD2] pt-3">
        <label className="block">
          <span className="text-[11px] text-[#57534E]">Quoted Rate (₹)</span>
          <input
            type="number"
            min={0}
            step={100}
            value={item.quotedRate}
            onChange={(e) => handleInputChange('quotedRate', e.target.value)}
            className="font-mono-num mt-1 h-9 w-full rounded border border-[#E2DCD2] bg-[#FAF7F2] px-2.5 text-right text-xs font-medium text-[#1C1917]"
          />
        </label>

        <label className="block">
          <span className="text-[11px] text-[#57534E]">Actual / Rev. (₹)</span>
          <input
            type="number"
            min={0}
            step={100}
            value={item.actualRate}
            onChange={(e) => handleInputChange('actualRate', e.target.value)}
            className={`font-mono-num mt-1 h-9 w-full rounded border px-2.5 text-right text-xs font-medium ${
              item.isOutlier
                ? 'border-[#C2410C]/50 bg-[#FFF7ED] text-[#9A3412]'
                : 'border-[#E2DCD2] bg-[#FAF7F2] text-[#1C1917]'
            }`}
          />
        </label>
      </div>

      <div className="mt-2.5 flex items-center justify-between text-[11.5px]">
        <span className="font-mono-num text-[#57534E]">
          Benchmark: ₹{formatInrPlain(item.benchmarkRate)}
        </span>
        <div className="flex items-center gap-3">
          <span
            className={`font-mono-num font-semibold ${
              item.variancePct > 15
                ? 'text-[#C2410C]'
                : item.variancePct < 0
                  ? 'text-[#166534]'
                  : 'text-[#1C1917]'
            }`}
          >
            Var {formatSignedPct(item.variancePct)}
          </span>
          <span
            className={`font-mono-num font-semibold ${
              item.marginPct >= 15
                ? 'text-[#166534]'
                : item.marginPct < 8
                  ? 'text-[#C2410C]'
                  : 'text-[#1C1917]'
            }`}
          >
            Margin {formatPct(item.marginPct)}
          </span>
        </div>
      </div>
    </article>
  );
}
