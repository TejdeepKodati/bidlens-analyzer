import { describe, expect, it } from 'vitest';
import { SEED_TENDERS } from '@/lib/seedData';
import { MEP_PACKAGES } from '@/lib/types';
import { optimizeVendorAllocation } from '@/lib/vendorOptimizer';

describe('vendorOptimizer.optimizeVendorAllocation', () => {
  const quotes = SEED_TENDERS[0].vendorQuotes;

  it('matches Lowest-Cost Allocation identically when speedPriorityWeight = 0', () => {
    const result = optimizeVendorAllocation(quotes, 0);

    expect(result.packageComparisons).toHaveLength(MEP_PACKAGES.length);
    expect(result.costDeltaInr).toBe(0);
    expect(result.scheduleDaysSaved).toBe(0);
    expect(result.avgReliabilityGain).toBe(0);

    for (const comp of result.packageComparisons) {
      expect(comp.optimalPick.id).toBe(comp.lowestCostPick.id);
      expect(comp.switchedVendor).toBe(false);
    }
  });

  it('shifts to faster & higher-reliability vendors as speedPriorityWeight increases', () => {
    const balanced = optimizeVendorAllocation(quotes, 0.6);
    const speedFirst = optimizeVendorAllocation(quotes, 1.0);

    expect(balanced.scheduleDaysSaved).toBeGreaterThan(0);
    expect(balanced.avgReliabilityGain).toBeGreaterThan(0);
    expect(balanced.optimalTotalInr).toBeGreaterThanOrEqual(balanced.lowestCostTotalInr);

    expect(speedFirst.optimalCriticalLeadDays).toBeLessThanOrEqual(
      balanced.optimalCriticalLeadDays
    );
    expect(speedFirst.optimalAvgLeadDays).toBeLessThanOrEqual(balanced.optimalAvgLeadDays);
    expect(speedFirst.optimalAvgReliability).toBeGreaterThanOrEqual(
      balanced.lowestAvgReliability
    );
  });

  it('handles partial package maps and single-vendor packages without NaN', () => {
    const partial = optimizeVendorAllocation(
      {
        Electrical: [quotes.Electrical[0]],
        Plumbing: quotes.Plumbing,
      },
      0.75
    );

    expect(partial.packageComparisons).toHaveLength(2);
    expect(Number.isFinite(partial.costDeltaInr)).toBe(true);
    expect(Number.isFinite(partial.avgReliabilityGain)).toBe(true);
    expect(partial.packageComparisons[0].optimalPick.normalizedCost).toBe(0);
    expect(partial.packageComparisons[0].optimalPick.normalizedLead).toBe(0);
  });
});
