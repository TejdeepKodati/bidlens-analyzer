import {
  AuditedBoqItem,
  BoqLineItem,
  CsvParseResult,
  MEP_PACKAGES,
  MepPackage,
  OutlierReason,
  PackageSummary,
  ParetoClass,
  SensitivityInputs,
  SensitivityResult,
  TenderAuditSummary,
} from './types';

/**
 * Splits a single CSV line respecting RFC-4180 double-quoted fields and escaped quotes.
 */
function parseCsvRow(line: string): string[] {
  const cells: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      cells.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  cells.push(current.trim());
  return cells;
}

/**
 * Splits full CSV text into logical row lines while preserving quoted newlines.
 */
function splitCsvLines(csvText: string): string[] {
  const cleaned = csvText.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  const lines: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < cleaned.length; i++) {
    const ch = cleaned[i];
    if (ch === '"') {
      if (inQuotes && cleaned[i + 1] === '"') {
        current += '""';
        i++;
      } else {
        inQuotes = !inQuotes;
        current += ch;
      }
    } else if (ch === '\n' && !inQuotes) {
      if (current.trim().length > 0) {
        lines.push(current);
      }
      current = '';
    } else {
      current += ch;
    }
  }
  if (current.trim().length > 0) {
    lines.push(current);
  }
  return lines;
}

function normalizeHeaderKey(raw: string): string {
  return raw.toLowerCase().replace(/[^a-z0-9]/g, '');
}

function normalizePackage(raw: string): MepPackage | null {
  const key = raw.trim().toLowerCase().replace(/[^a-z]/g, '');
  if (key === 'electrical' || key === 'elec' || key === 'lt' || key === 'ht') {
    return 'Electrical';
  }
  if (key === 'hvac' || key === 'mechanical' || key === 'ac' || key === 'chiller') {
    return 'HVAC';
  }
  if (key === 'plumbing' || key === 'phe' || key === 'sanitary') {
    return 'Plumbing';
  }
  if (key === 'firefighting' || key === 'fire' || key === 'fps' || key === 'hydrant') {
    return 'Fire Fighting';
  }
  return null;
}

function parseNumericCell(raw: string): number {
  const normalized = raw.replace(/[₹,\s]/g, '').trim();
  if (!normalized) return Number.NaN;
  return Number(normalized);
}

const HEADER_ALIASES: Record<string, string[]> = {
  itemCode: ['itemcode', 'code', 'boqcode', 'itemno', 'slno', 'srno'],
  description: ['description', 'itemdescription', 'particulars', 'scope', 'item', 'workitem'],
  package: ['package', 'discipline', 'meppackage', 'trade', 'category'],
  quantity: ['quantity', 'qty', 'qnty'],
  unit: ['unit', 'uom'],
  benchmarkRate: ['benchmarkrate', 'benchmark', 'sorrate', 'plannedrate', 'baselinerate'],
  quotedRate: ['quotedrate', 'quote', 'bidrate', 'clientrate', 'tenderrate'],
  actualRate: ['actualrate', 'revisedrate', 'projectedrate', 'costrate', 'actualorrevisedrate'],
};

/**
 * Parses and validates an MEP BOQ CSV string into typed BoqLineItem records.
 * Returns structured row-level errors and warnings so users can fix malformed uploads cleanly.
 */
export function parseBoqCsv(csvText: string): CsvParseResult {
  if (!csvText || !csvText.trim()) {
    return {
      items: [],
      errors: ['CSV content is empty. Download the sample template to verify column formatting.'],
      warnings: [],
      parsedRowCount: 0,
    };
  }

  const lines = splitCsvLines(csvText);
  if (lines.length < 2) {
    return {
      items: [],
      errors: ['CSV must include a header row and at least one BOQ line item row.'],
      warnings: [],
      parsedRowCount: 0,
    };
  }

  const rawHeaders = parseCsvRow(lines[0]).map(normalizeHeaderKey);
  const colIndex: Record<string, number> = {};

  for (const [field, aliases] of Object.entries(HEADER_ALIASES)) {
    const idx = rawHeaders.findIndex((h) => aliases.includes(h));
    if (idx !== -1) {
      colIndex[field] = idx;
    }
  }

  const requiredFields = [
    ['description', 'Description'],
    ['package', 'Package'],
    ['quantity', 'Quantity'],
    ['unit', 'Unit'],
    ['benchmarkRate', 'Benchmark Rate'],
    ['quotedRate', 'Quoted Rate'],
    ['actualRate', 'Actual Rate'],
  ] as const;

  const missingHeaders = requiredFields
    .filter(([key]) => colIndex[key] === undefined)
    .map(([, label]) => label);

  if (missingHeaders.length > 0) {
    return {
      items: [],
      errors: [
        `Missing required CSV column(s): ${missingHeaders.join(', ')}. Expected headers: Item Code, Description, Package, Quantity, Unit, Benchmark Rate, Quoted Rate, Actual Rate.`,
      ],
      warnings: [],
      parsedRowCount: 0,
    };
  }

  const items: BoqLineItem[] = [];
  const errors: string[] = [];
  const warnings: string[] = [];

  if (colIndex.itemCode === undefined) {
    warnings.push('No "Item Code" column detected; sequential BOQ codes were auto-assigned.');
  }

  for (let rowIdx = 1; rowIdx < lines.length; rowIdx++) {
    const rowNumber = rowIdx + 1;
    const cells = parseCsvRow(lines[rowIdx]);
    const getCell = (field: string): string => {
      const idx = colIndex[field];
      return idx !== undefined && idx < cells.length ? cells[idx] : '';
    };

    const description = getCell('description').trim();
    const pkgRaw = getCell('package').trim();
    const pkg = normalizePackage(pkgRaw);
    const quantity = parseNumericCell(getCell('quantity'));
    const unit = getCell('unit').trim();
    const benchmarkRate = parseNumericCell(getCell('benchmarkRate'));
    const quotedRate = parseNumericCell(getCell('quotedRate'));
    const actualRate = parseNumericCell(getCell('actualRate'));
    const itemCode =
      colIndex.itemCode !== undefined && getCell('itemCode').trim()
        ? getCell('itemCode').trim()
        : `BOQ-${String(rowIdx).padStart(3, '0')}`;

    const rowErrors: string[] = [];
    if (!description) rowErrors.push('missing Description');
    if (!pkg) {
      rowErrors.push(
        `invalid Package "${pkgRaw}" (expected Electrical, HVAC, Plumbing, or Fire Fighting)`
      );
    }
    if (!Number.isFinite(quantity) || quantity <= 0) {
      rowErrors.push('Quantity must be > 0');
    }
    if (!unit) rowErrors.push('missing Unit');
    if (!Number.isFinite(benchmarkRate) || benchmarkRate <= 0) {
      rowErrors.push('Benchmark Rate must be > 0');
    }
    if (!Number.isFinite(quotedRate) || quotedRate < 0) {
      rowErrors.push('Quoted Rate must be >= 0');
    }
    if (!Number.isFinite(actualRate) || actualRate < 0) {
      rowErrors.push('Actual Rate must be >= 0');
    }

    if (rowErrors.length > 0) {
      errors.push(`Row ${rowNumber} (${itemCode}): ${rowErrors.join('; ')}.`);
      continue;
    }

    items.push({
      id: `csv-${rowIdx}-${itemCode.toLowerCase().replace(/[^a-z0-9]/g, '')}`,
      itemCode,
      description,
      package: pkg!,
      quantity,
      unit,
      benchmarkRate,
      quotedRate,
      actualRate,
    });
  }

  if (items.length === 0 && errors.length === 0) {
    errors.push('No valid BOQ rows found in CSV file.');
  }

  return {
    items,
    errors,
    warnings,
    parsedRowCount: items.length,
  };
}

/**
 * Audits MEP BOQ line items:
 * 1. Computes Planned Cost, Quoted Bid Value, Actual/Projected Cost, Cost Variance %, and Gross Margin %.
 * 2. Detects statistical rate outliers per MEP package:
 *    flags items exceeding >15% above benchmark OR z-score > 1.5 across package rate deviations.
 * 3. Runs ABC / Pareto 80-20 classification sorted by absolute cost variance descending.
 */
export function auditBoqItems(items: BoqLineItem[]): AuditedBoqItem[] {
  if (items.length === 0) return [];

  // Step 1: Compute per-item rate deviation vs benchmark and package mean/std dev
  const deviationsByPackage = new Map<MepPackage, number[]>();
  const itemDeviations = items.map((item) => {
    const dev =
      item.benchmarkRate > 0 ? (item.actualRate - item.benchmarkRate) / item.benchmarkRate : 0;
    const list = deviationsByPackage.get(item.package) ?? [];
    list.push(dev);
    deviationsByPackage.set(item.package, list);
    return dev;
  });

  const packageStats = new Map<MepPackage, { mean: number; stdDev: number }>();
  for (const [pkg, devs] of deviationsByPackage.entries()) {
    const n = devs.length;
    const mean = devs.reduce((sum, val) => sum + val, 0) / n;
    const variance =
      n > 1 ? devs.reduce((sum, val) => sum + (val - mean) ** 2, 0) / n : 0;
    packageStats.set(pkg, { mean, stdDev: Math.sqrt(variance) });
  }

  // Step 2: Build preliminary audited rows
  const prelim = items.map((item, index) => {
    const plannedCost = item.quantity * item.benchmarkRate;
    const quotedCost = item.quantity * item.quotedRate;
    const actualCost = item.quantity * item.actualRate;
    const varianceAmount = actualCost - plannedCost;
    const dev = itemDeviations[index];
    const variancePct = dev * 100;
    const marginAmount = quotedCost - actualCost;
    const marginPct = quotedCost > 0 ? (marginAmount / quotedCost) * 100 : 0;

    const stats = packageStats.get(item.package) ?? { mean: 0, stdDev: 0 };
    const zScore = stats.stdDev > 1e-9 ? (dev - stats.mean) / stats.stdDev : 0;

    const exceedsThreshold = dev > 0.15;
    const exceedsZScore = zScore > 1.5;
    const isOutlier = exceedsThreshold || exceedsZScore;

    let outlierReason: OutlierReason = 'None';
    if (exceedsThreshold && exceedsZScore) {
      outlierReason = 'Both (>15% & Z > 1.5)';
    } else if (exceedsThreshold) {
      outlierReason = 'Threshold (>15%)';
    } else if (exceedsZScore) {
      outlierReason = 'Statistical (Z > 1.5)';
    }

    return {
      ...item,
      plannedCost,
      quotedCost,
      actualCost,
      varianceAmount,
      variancePct,
      marginAmount,
      marginPct,
      zScore,
      isOutlier,
      outlierReason,
      paretoClass: 'C' as ParetoClass,
      varianceSharePct: 0,
      cumulativeVariancePct: 0,
    };
  });

  // Step 3: ABC / Pareto 80-20 classification based on absolute cost variance
  const totalAbsVariance = prelim.reduce((sum, row) => sum + Math.abs(row.varianceAmount), 0);

  if (totalAbsVariance > 0) {
    const rankedIndices = prelim
      .map((row, idx) => ({
        idx,
        absVar: Math.abs(row.varianceAmount),
        actualCost: row.actualCost,
        id: row.id,
      }))
      .sort((a, b) => {
        if (b.absVar !== a.absVar) return b.absVar - a.absVar;
        if (b.actualCost !== a.actualCost) return b.actualCost - a.actualCost;
        return a.id.localeCompare(b.id);
      });

    let runningAbs = 0;
    for (const entry of rankedIndices) {
      const prevShare = runningAbs / totalAbsVariance;
      runningAbs += entry.absVar;
      const nextShare = runningAbs / totalAbsVariance;
      const itemSharePct = (entry.absVar / totalAbsVariance) * 100;

      let paretoClass: ParetoClass = 'C';
      if (prevShare < 0.8) {
        paretoClass = 'A';
      } else if (prevShare < 0.95) {
        paretoClass = 'B';
      }

      prelim[entry.idx].paretoClass = paretoClass;
      prelim[entry.idx].varianceSharePct = itemSharePct;
      prelim[entry.idx].cumulativeVariancePct = Math.min(100, nextShare * 100);
    }
  }

  return prelim;
}

/**
 * Produces an executive tender summary including total bid value, baseline cost,
 * gross margin %, outlier alert list, Class-A Pareto drivers, and package breakdown.
 */
export function summarizeTender(
  items: BoqLineItem[],
  targetMarginPct: number
): TenderAuditSummary {
  const auditedItems = auditBoqItems(items);

  const totalBidValue = auditedItems.reduce((sum, row) => sum + row.quotedCost, 0);
  const baselineCost = auditedItems.reduce((sum, row) => sum + row.plannedCost, 0);
  const actualCost = auditedItems.reduce((sum, row) => sum + row.actualCost, 0);

  const totalCostVariance = actualCost - baselineCost;
  const totalCostVariancePct = baselineCost > 0 ? (totalCostVariance / baselineCost) * 100 : 0;

  const grossMarginAmount = totalBidValue - actualCost;
  const grossMarginPct = totalBidValue > 0 ? (grossMarginAmount / totalBidValue) * 100 : 0;
  const marginGapPct = grossMarginPct - targetMarginPct;

  const outlierItems = auditedItems
    .filter((row) => row.isOutlier)
    .sort((a, b) => b.variancePct - a.variancePct);

  const paretoClassADrivers = auditedItems
    .filter((row) => row.paretoClass === 'A')
    .sort((a, b) => Math.abs(b.varianceAmount) - Math.abs(a.varianceAmount));

  const paretoClassAVarianceSharePct = paretoClassADrivers.reduce(
    (sum, row) => sum + row.varianceSharePct,
    0
  );

  const packageBreakdown: PackageSummary[] = MEP_PACKAGES.map((pkg) => {
    const rows = auditedItems.filter((row) => row.package === pkg);
    const planned = rows.reduce((s, r) => s + r.plannedCost, 0);
    const quoted = rows.reduce((s, r) => s + r.quotedCost, 0);
    const actual = rows.reduce((s, r) => s + r.actualCost, 0);
    const margin = quoted > 0 ? ((quoted - actual) / quoted) * 100 : 0;

    return {
      package: pkg,
      itemCount: rows.length,
      plannedCost: planned,
      quotedValue: quoted,
      actualCost: actual,
      varianceAmount: actual - planned,
      marginPct: margin,
      outlierCount: rows.filter((r) => r.isOutlier).length,
    };
  });

  return {
    totalItems: auditedItems.length,
    totalBidValue,
    baselineCost,
    actualCost,
    totalCostVariance,
    totalCostVariancePct,
    grossMarginAmount,
    grossMarginPct,
    targetMarginPct,
    marginGapPct,
    outlierCount: outlierItems.length,
    outlierItems,
    paretoClassADrivers,
    paretoClassACount: paretoClassADrivers.length,
    paretoClassAVarianceSharePct,
    packageBreakdown,
    auditedItems,
  };
}

/**
 * Evaluates material inflation shock, contingency reserve, and target gross margin
 * to produce break-even cost and recommended client bid quote.
 */
export function computeSensitivity(
  summary: TenderAuditSummary,
  inputs: SensitivityInputs
): SensitivityResult {
  const baseActualCost = summary.actualCost;
  const inflationImpactInr = baseActualCost * (inputs.materialInflationPct / 100);
  const postInflationCost = baseActualCost + inflationImpactInr;
  const contingencyReserveInr = postInflationCost * (inputs.contingencyPct / 100);
  const breakEvenBidInr = postInflationCost + contingencyReserveInr;

  const safeTargetMargin = Math.min(80, Math.max(0, inputs.targetMarginPct));
  const recommendedBidQuoteInr =
    safeTargetMargin < 100 ? breakEvenBidInr / (1 - safeTargetMargin / 100) : breakEvenBidInr;

  const currentBidValueInr = summary.totalBidValue;
  const bidGapVsRecommendedInr = currentBidValueInr - recommendedBidQuoteInr;
  const projectedProfitAtCurrentBidInr = currentBidValueInr - breakEvenBidInr;
  const projectedMarginAtCurrentBidPct =
    currentBidValueInr > 0 ? (projectedProfitAtCurrentBidInr / currentBidValueInr) * 100 : 0;

  return {
    baseActualCost,
    inflationImpactInr,
    contingencyReserveInr,
    breakEvenBidInr,
    recommendedBidQuoteInr,
    currentBidValueInr,
    bidGapVsRecommendedInr,
    projectedMarginAtCurrentBidPct,
    projectedProfitAtCurrentBidInr,
    isUnderWater: projectedProfitAtCurrentBidInr < 0,
  };
}

/**
 * Generates a clean downloadable CSV template demonstrating BidLens's expected BOQ schema.
 */
export function generateSampleBoqCsv(): string {
  const header =
    'Item Code,Description,Package,Quantity,Unit,Benchmark Rate,Quoted Rate,Actual Rate';
  const rows = [
    'EL-101,"11kV / 433V 1600 kVA Dry-Type Cast Resin Transformer",Electrical,2,Nos,1850000,2210000,1920000',
    'EL-102,"3.5C x 400 sqmm XLPE Copper Armored LT Feeder Cable",Electrical,950,Mtr,3200,3820,4150',
    'HV-201,"450 TR Water-Cooled VFD Centrifugal Chiller Package",HVAC,2,Nos,6200000,7450000,7580000',
    'HV-202,"Pre-Insulated GI Supply & Return Air Ducting (22-18G)",HVAC,3200,Sqm,1450,1740,1480',
    'PL-301,"Hydro-Pneumatic Variable Speed Domestic Booster Pump Skid",Plumbing,2,Set,680000,820000,665000',
    'PL-302,"Heavy-Duty GI Class-C Riser Piping & Isolation Valves",Plumbing,1400,Mtr,1150,1380,1410',
    'FF-401,"UL/FM Electric + Diesel + Jockey Main Fire Pump Set (2850 LPM)",Fire Fighting,1,Set,2450000,2950000,2510000',
    'FF-402,"Addressable Smoke & Heat Detection Loop with Fire Panels",Fire Fighting,280,Pts,3400,4100,4180',
  ];
  return [header, ...rows].join('\n');
}

function escapeCsvCell(value: string | number): string {
  const text = String(value);
  if (/[",\n]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`;
  }
  return text;
}

/**
 * Exports full audited BOQ results as a spreadsheet-ready CSV string.
 */
export function exportAuditCsv(summary: TenderAuditSummary): string {
  const header = [
    'Item Code',
    'Description',
    'Package',
    'Quantity',
    'Unit',
    'Benchmark Rate (INR)',
    'Quoted Rate (INR)',
    'Actual Rate (INR)',
    'Planned Cost (INR)',
    'Quoted Value (INR)',
    'Actual Cost (INR)',
    'Cost Variance (INR)',
    'Variance %',
    'Gross Margin %',
    'Package Z-Score',
    'Pareto Class',
    'Variance Share %',
    'Outlier Flag',
  ].join(',');

  const lines = summary.auditedItems.map((item) =>
    [
      item.itemCode,
      item.description,
      item.package,
      item.quantity,
      item.unit,
      item.benchmarkRate,
      item.quotedRate,
      item.actualRate,
      Math.round(item.plannedCost),
      Math.round(item.quotedCost),
      Math.round(item.actualCost),
      Math.round(item.varianceAmount),
      item.variancePct.toFixed(2),
      item.marginPct.toFixed(2),
      item.zScore.toFixed(2),
      item.paretoClass,
      item.varianceSharePct.toFixed(2),
      item.outlierReason,
    ]
      .map(escapeCsvCell)
      .join(',')
  );

  return [header, ...lines].join('\n');
}
