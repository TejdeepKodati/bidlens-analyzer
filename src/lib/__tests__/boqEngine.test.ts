import { describe, expect, it } from 'vitest';
import {
  auditBoqItems,
  computeSensitivity,
  exportAuditCsv,
  generateSampleBoqCsv,
  parseBoqCsv,
  summarizeTender,
} from '@/lib/boqEngine';
import { SEED_TENDERS } from '@/lib/seedData';
import { BoqLineItem } from '@/lib/types';

describe('boqEngine.parseBoqCsv', () => {
  it('parses the built-in sample CSV template without errors', () => {
    const csv = generateSampleBoqCsv();
    const result = parseBoqCsv(csv);

    expect(result.errors).toEqual([]);
    expect(result.warnings).toEqual([]);
    expect(result.parsedRowCount).toBe(8);
    expect(result.items[0]).toMatchObject({
      itemCode: 'EL-101',
      package: 'Electrical',
      quantity: 2,
      unit: 'Nos',
      benchmarkRate: 1850000,
      quotedRate: 2210000,
      actualRate: 1920000,
    });
  });

  it('handles quoted commas, INR symbols, BOM, and package aliases', () => {
    const csv = `\uFEFFDescription,Discipline,Qty,UOM,SOR Rate,Bid Rate,Revised Rate
"Chiller, 450 TR Water-Cooled",HVAC,2,Nos,"₹6,200,000","7,450,000",7580000
"Sprinkler Loop",Fire,120,Pts,1200,1450,1210`;

    const result = parseBoqCsv(csv);
    expect(result.errors).toEqual([]);
    expect(result.warnings.length).toBe(1); // auto-assigned item codes
    expect(result.items).toHaveLength(2);
    expect(result.items[0].itemCode).toBe('BOQ-001');
    expect(result.items[0].benchmarkRate).toBe(6200000);
    expect(result.items[1].package).toBe('Fire Fighting');
  });

  it('reports friendly row-level validation errors on malformed CSV rows', () => {
    const csv = `Item Code,Description,Package,Quantity,Unit,Benchmark Rate,Quoted Rate,Actual Rate
EL-01,Transformer,Electrical,2,Nos,100000,120000,105000
CV-02,Excavation,Civil,-5,Cum,500,600,550`;

    const result = parseBoqCsv(csv);
    expect(result.items).toHaveLength(1);
    expect(result.errors).toHaveLength(1);
    expect(result.errors[0]).toContain('Row 3 (CV-02)');
    expect(result.errors[0]).toContain('invalid Package "Civil"');
    expect(result.errors[0]).toContain('Quantity must be > 0');
  });
});

describe('boqEngine.auditBoqItems & Pareto / Outlier math', () => {
  it('flags >15% threshold outliers and statistical Z > 1.5 outliers within each package', () => {
    const items: BoqLineItem[] = [
      // Electrical package: 4 normal items (~1-2% dev) + 1 sharp outlier at +14% (Z > 1.5 even though < 15%)
      {
        id: 'e1',
        itemCode: 'EL-1',
        description: 'DB Panel',
        package: 'Electrical',
        quantity: 10,
        unit: 'Nos',
        benchmarkRate: 1000,
        quotedRate: 1200,
        actualRate: 1010, // +1%
      },
      {
        id: 'e2',
        itemCode: 'EL-2',
        description: 'Earthing Pit',
        package: 'Electrical',
        quantity: 10,
        unit: 'Nos',
        benchmarkRate: 1000,
        quotedRate: 1200,
        actualRate: 1020, // +2%
      },
      {
        id: 'e3',
        itemCode: 'EL-3',
        description: 'Cable Tray',
        package: 'Electrical',
        quantity: 10,
        unit: 'Mtr',
        benchmarkRate: 1000,
        quotedRate: 1200,
        actualRate: 1000, // 0%
      },
      {
        id: 'e4',
        itemCode: 'EL-4',
        description: 'Conduit',
        package: 'Electrical',
        quantity: 10,
        unit: 'Mtr',
        benchmarkRate: 1000,
        quotedRate: 1200,
        actualRate: 1010, // +1%
      },
      {
        id: 'e5',
        itemCode: 'EL-5',
        description: 'Copper Busbar',
        package: 'Electrical',
        quantity: 10,
        unit: 'Mtr',
        benchmarkRate: 1000,
        quotedRate: 1200,
        actualRate: 1140, // +14% -> below 15%, but Z-score ~ 2.0 > 1.5
      },
      // HVAC item exceeding >15% threshold explicitly
      {
        id: 'h1',
        itemCode: 'HV-1',
        description: 'Chiller',
        package: 'HVAC',
        quantity: 2,
        unit: 'Nos',
        benchmarkRate: 10000,
        quotedRate: 12000,
        actualRate: 12500, // +25%
      },
    ];

    const audited = auditBoqItems(items);
    const el5 = audited.find((i) => i.id === 'e5')!;
    const hv1 = audited.find((i) => i.id === 'h1')!;
    const el1 = audited.find((i) => i.id === 'e1')!;

    expect(el5.zScore).toBeGreaterThan(1.5);
    expect(el5.isOutlier).toBe(true);
    expect(el5.outlierReason).toBe('Statistical (Z > 1.5)');

    expect(hv1.isOutlier).toBe(true);
    expect(hv1.outlierReason).toBe('Threshold (>15%)');

    expect(el1.isOutlier).toBe(false);
    expect(el1.outlierReason).toBe('None');
  });

  it('classifies ABC / Pareto 80-20 variance drivers accurately', () => {
    const items: BoqLineItem[] = [
      {
        id: 'p1',
        itemCode: 'A-1',
        description: 'Major Chiller Variance',
        package: 'HVAC',
        quantity: 1,
        unit: 'Nos',
        benchmarkRate: 100000,
        quotedRate: 130000,
        actualRate: 150000, // |var| = 50,000 (50%) -> Class A
      },
      {
        id: 'p2',
        itemCode: 'A-2',
        description: 'Major Copper Variance',
        package: 'Electrical',
        quantity: 1,
        unit: 'Lot',
        benchmarkRate: 100000,
        quotedRate: 130000,
        actualRate: 132000, // |var| = 32,000 (32%, cum = 82%, prev = 50% < 80%) -> Class A
      },
      {
        id: 'p3',
        itemCode: 'B-1',
        description: 'Medium Piping Variance',
        package: 'Plumbing',
        quantity: 1,
        unit: 'Lot',
        benchmarkRate: 50000,
        quotedRate: 65000,
        actualRate: 62000, // |var| = 12,000 (12%, prev = 82%, cum = 94%) -> Class B
      },
      {
        id: 'p4',
        itemCode: 'C-1',
        description: 'Minor Valve Variance',
        package: 'Fire Fighting',
        quantity: 1,
        unit: 'Lot',
        benchmarkRate: 40000,
        quotedRate: 50000,
        actualRate: 46000, // |var| = 6,000 (6%, prev = 94% < 95%, cum = 100%) -> Class B
      },
      {
        id: 'p5',
        itemCode: 'C-2',
        description: 'Zero Variance Item',
        package: 'Fire Fighting',
        quantity: 1,
        unit: 'Lot',
        benchmarkRate: 10000,
        quotedRate: 12000,
        actualRate: 10000, // |var| = 0 -> Class C
      },
    ];

    const audited = auditBoqItems(items);
    const byId = Object.fromEntries(audited.map((a) => [a.id, a]));

    expect(byId.p1.paretoClass).toBe('A');
    expect(byId.p2.paretoClass).toBe('A');
    expect(byId.p3.paretoClass).toBe('B');
    expect(byId.p5.paretoClass).toBe('C');
    expect(byId.p1.varianceSharePct).toBeCloseTo(50, 5);
  });

  it('summarizes seed tender accurately and computes sensitivity break-even & export CSV', () => {
    const itPark = SEED_TENDERS[0];
    const summary = summarizeTender(itPark.items, itPark.targetMarginPct);

    expect(summary.totalItems).toBe(18);
    expect(summary.totalBidValue).toBeGreaterThan(summary.actualCost);
    expect(summary.outlierCount).toBeGreaterThanOrEqual(3);
    expect(summary.paretoClassACount).toBeGreaterThanOrEqual(2);
    expect(summary.paretoClassAVarianceSharePct).toBeGreaterThanOrEqual(75);
    expect(summary.packageBreakdown).toHaveLength(4);

    const sens = computeSensitivity(summary, {
      materialInflationPct: 10,
      contingencyPct: 5,
      targetMarginPct: 18,
    });

    const expectedBreakEven = summary.actualCost * 1.1 * 1.05;
    expect(sens.breakEvenBidInr).toBeCloseTo(expectedBreakEven, 2);
    expect(sens.recommendedBidQuoteInr).toBeCloseTo(expectedBreakEven / (1 - 0.18), 2);

    const exported = exportAuditCsv(summary);
    expect(exported.split('\n')).toHaveLength(19);
    expect(exported).toContain('Pareto Class');
  });
});
