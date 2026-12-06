import { describe, expect, it } from 'vitest';
import { POST as analyzePost } from '@/app/api/tenders/analyze/route';
import { POST as optimizePost } from '@/app/api/vendors/optimize/route';
import { computeSensitivity, generateSampleBoqCsv, summarizeTender } from '@/lib/boqEngine';
import { buildDecisionMemo } from '@/lib/memoGenerator';
import { SEED_TENDERS } from '@/lib/seedData';
import { optimizeVendorAllocation } from '@/lib/vendorOptimizer';

describe('memoGenerator & API route handlers', () => {
  it('generates a structured Decision Memo with stalled stages and markdown export', () => {
    const dataset = SEED_TENDERS[0];
    const audit = summarizeTender(dataset.items, dataset.targetMarginPct);
    const vendorAllocation = optimizeVendorAllocation(dataset.vendorQuotes, 0.55);
    const sensitivityInputs = {
      materialInflationPct: 5,
      contingencyPct: 3,
      targetMarginPct: dataset.targetMarginPct,
    };
    const sensitivity = computeSensitivity(audit, sensitivityInputs);

    const memo = buildDecisionMemo({
      dataset,
      audit,
      vendorAllocation,
      sensitivityInputs,
      sensitivity,
    });

    expect(['GO', 'CONDITIONAL GO', 'RE-PRICE REQUIRED']).toContain(memo.verdict);
    expect(memo.stalledStages.length).toBeGreaterThan(0);
    expect(memo.markdown).toContain(`# Tender Sign-Off Memo: ${dataset.projectName}`);
    expect(memo.markdown).toContain('Class-A Pareto Cost Drivers');
    expect(memo.actionItems.length).toBeGreaterThan(0);
  });

  it('POST /api/tenders/analyze evaluates CSV payload and rejects invalid JSON', async () => {
    const req = new Request('http://localhost:3000/api/tenders/analyze', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ csvText: generateSampleBoqCsv(), targetMarginPct: 16 }),
    });

    const res = await analyzePost(req);
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.summary.totalItems).toBe(8);
    expect(data.summary.paretoClassACount).toBeGreaterThanOrEqual(1);

    const badReq = new Request('http://localhost:3000/api/tenders/analyze', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ items: [] }),
    });
    const badRes = await analyzePost(badReq);
    expect(badRes.status).toBe(400);
  });

  it('POST /api/vendors/optimize compares Lowest-Cost vs Risk-Adjusted allocation', async () => {
    const req = new Request('http://localhost:3000/api/vendors/optimize', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        quotesByPackage: SEED_TENDERS[0].vendorQuotes,
        speedPriorityWeight: 0.7,
      }),
    });

    const res = await optimizePost(req);
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.allocation.packageComparisons).toHaveLength(4);
    expect(data.allocation.scheduleDaysSaved).toBeGreaterThan(0);
  });
});
