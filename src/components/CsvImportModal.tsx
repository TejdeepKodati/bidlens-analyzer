'use client';

import { useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, Download, FileSpreadsheet, X } from 'lucide-react';
import { generateSampleBoqCsv, parseBoqCsv } from '@/lib/boqEngine';
import { BoqLineItem, CsvParseResult } from '@/lib/types';

interface CsvImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  onApplyItems: (items: BoqLineItem[], sourceLabel: string) => void;
}

export function CsvImportModal({ isOpen, onClose, onApplyItems }: CsvImportModalProps) {
  const [csvText, setCsvText] = useState('');
  const [fileName, setFileName] = useState('');
  const [parseResult, setParseResult] = useState<CsvParseResult | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleValidate = (text: string) => {
    setCsvText(text);
    if (!text.trim()) {
      setParseResult(null);
      return;
    }
    setParseResult(parseBoqCsv(text));
  };

  const handleFileUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setFileName(file.name);
    const content = await file.text();
    handleValidate(content);
  };

  const handleDownloadSample = () => {
    const sample = generateSampleBoqCsv();
    const blob = new Blob([sample], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'bidlens-sample-boq.csv';
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleLoadSampleInline = () => {
    const sample = generateSampleBoqCsv();
    setFileName('bidlens-sample-boq.csv');
    handleValidate(sample);
  };

  const handleSubmit = () => {
    if (!parseResult || parseResult.items.length === 0) return;
    onApplyItems(parseResult.items, fileName || 'Pasted BOQ CSV');
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1C1917]/45 p-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="csv-import-title"
    >
      <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-md border border-[#E2DCD2] bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-[#E2DCD2] bg-[#FAF7F2] px-5 py-4">
          <div className="flex items-center gap-2.5">
            <FileSpreadsheet className="h-5 w-5 text-[#0F766E]" aria-hidden="true" />
            <div>
              <h2 id="csv-import-title" className="font-display text-lg font-semibold text-[#1C1917]">
                Import BOQ CSV Sheet
              </h2>
              <p className="text-xs text-[#57534E]">
                Upload or paste Electrical, HVAC, Plumbing, or Fire Fighting line items.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close CSV import dialog"
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded border border-transparent text-[#57534E] transition-colors hover:border-[#E2DCD2] hover:bg-white hover:text-[#1C1917]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4 p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded border border-[#E2DCD2] bg-[#F3EFE6] p-3">
            <div className="flex flex-wrap items-center gap-2">
              <label className="inline-flex h-9 cursor-pointer items-center gap-2 rounded bg-[#0F766E] px-3.5 text-xs font-semibold text-white transition-colors hover:bg-[#0D645D]">
                <span>Choose .csv File</span>
                <input
                  type="file"
                  accept=".csv,text/csv"
                  onChange={handleFileUpload}
                  className="sr-only"
                />
              </label>
              <button
                type="button"
                onClick={handleLoadSampleInline}
                className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded border border-[#E2DCD2] bg-white px-3 text-xs font-medium text-[#1C1917] transition-colors hover:border-[#0F766E] hover:text-[#0F766E]"
              >
                Load Sample Into Preview
              </button>
            </div>

            <button
              type="button"
              onClick={handleDownloadSample}
              className="inline-flex h-9 cursor-pointer items-center gap-1.5 text-xs font-medium text-[#0F766E] underline decoration-[#0F766E]/40 underline-offset-4 hover:decoration-[#0F766E]"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Download Sample Template</span>
            </button>
          </div>

          <div>
            <label
              htmlFor="csv-paste-textarea"
              className="mb-1.5 block text-xs font-semibold text-[#57534E]"
            >
              CSV Content {fileName ? `(${fileName})` : '(Item Code, Description, Package, Quantity, Unit, Benchmark Rate, Quoted Rate, Actual Rate)'}
            </label>
            <textarea
              id="csv-paste-textarea"
              rows={7}
              value={csvText}
              onChange={(e) => handleValidate(e.target.value)}
              placeholder={`Item Code,Description,Package,Quantity,Unit,Benchmark Rate,Quoted Rate,Actual Rate\nEL-101,"Dry-Type Transformer 1600kVA",Electrical,2,Nos,1850000,2210000,1920000`}
              className="font-mono-num w-full rounded border border-[#E2DCD2] bg-[#FAF7F2] p-3 text-xs leading-relaxed text-[#1C1917] placeholder:text-[#57534E]/60"
            />
          </div>

          {parseResult && (
            <div className="space-y-2 rounded border border-[#E2DCD2] bg-[#FAF7F2] p-3.5">
              {parseResult.parsedRowCount > 0 && (
                <div className="flex items-center gap-2 text-xs font-semibold text-[#166534]">
                  <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>
                    Validated {parseResult.parsedRowCount} BOQ line item(s) ready for Pareto &amp; outlier audit.
                  </span>
                </div>
              )}

              {parseResult.warnings.map((warn, i) => (
                <p key={i} className="text-xs text-[#57534E]">
                  Note: {warn}
                </p>
              ))}

              {parseResult.errors.length > 0 && (
                <div className="space-y-1 rounded border border-[#C2410C]/30 bg-white p-2.5">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-[#C2410C]">
                    <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>{parseResult.errors.length} validation issue(s) found:</span>
                  </div>
                  <ul className="list-disc space-y-0.5 pl-5 text-xs text-[#9A3412]">
                    {parseResult.errors.slice(0, 6).map((err, i) => (
                      <li key={i}>{err}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </div>

        <div className="flex items-center justify-end gap-2.5 border-t border-[#E2DCD2] bg-[#FAF7F2] px-5 py-3.5">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-9 cursor-pointer items-center rounded border border-[#E2DCD2] bg-white px-4 text-xs font-medium text-[#57534E] transition-colors hover:text-[#1C1917]"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={!parseResult || parseResult.items.length === 0}
            onClick={handleSubmit}
            className="inline-flex h-9 cursor-pointer items-center rounded bg-[#0F766E] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#0D645D] disabled:cursor-not-allowed disabled:opacity-45"
          >
            Apply {parseResult?.parsedRowCount ? `${parseResult.parsedRowCount} Items` : 'CSV'} to Audit
          </button>
        </div>
      </div>
    </div>
  );
}
