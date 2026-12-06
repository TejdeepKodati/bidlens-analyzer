export type MepPackage = 'Electrical' | 'HVAC' | 'Plumbing' | 'Fire Fighting';

export const MEP_PACKAGES: readonly MepPackage[] = [
  'Electrical',
  'HVAC',
  'Plumbing',
  'Fire Fighting',
] as const;

export type ParetoClass = 'A' | 'B' | 'C';

export type OutlierReason = 'None' | 'Threshold (>15%)' | 'Statistical (Z > 1.5)' | 'Both (>15% & Z > 1.5)';

export interface BoqLineItem {
  id: string;
  itemCode: string;
  description: string;
  package: MepPackage;
  quantity: number;
  unit: string;
  /** Standard historical / Schedule-of-Rates (SOR) unit cost baseline in INR */
  benchmarkRate: number;
  /** Client-facing tender bid unit rate in INR */
  quotedRate: number;
  /** Actual or revised procurement/execution unit cost in INR */
  actualRate: number;
}

export interface AuditedBoqItem extends BoqLineItem {
  plannedCost: number;
  quotedCost: number;
  actualCost: number;
  /** actualCost - plannedCost */
  varianceAmount: number;
  /** ((actualRate - benchmarkRate) / benchmarkRate) * 100 */
  variancePct: number;
  /** quotedCost - actualCost */
  marginAmount: number;
  /** ((quotedCost - actualCost) / quotedCost) * 100 */
  marginPct: number;
  /** Z-score of item rate deviation within its MEP package */
  zScore: number;
  isOutlier: boolean;
  outlierReason: OutlierReason;
  paretoClass: ParetoClass;
  /** Percentage of total absolute cost variance across the BOQ */
  varianceSharePct: number;
  /** Cumulative share after including this item (sorted by |variance| desc) */
  cumulativeVariancePct: number;
}

export interface PackageSummary {
  package: MepPackage;
  itemCount: number;
  plannedCost: number;
  quotedValue: number;
  actualCost: number;
  varianceAmount: number;
  marginPct: number;
  outlierCount: number;
}

export interface TenderAuditSummary {
  totalItems: number;
  /** Total client bid revenue: sum(quantity * quotedRate) */
  totalBidValue: number;
  /** Total baseline cost: sum(quantity * benchmarkRate) */
  baselineCost: number;
  /** Total actual/projected cost: sum(quantity * actualRate) */
  actualCost: number;
  /** actualCost - baselineCost */
  totalCostVariance: number;
  totalCostVariancePct: number;
  /** totalBidValue - actualCost */
  grossMarginAmount: number;
  /** ((totalBidValue - actualCost) / totalBidValue) * 100 */
  grossMarginPct: number;
  targetMarginPct: number;
  marginGapPct: number;
  outlierCount: number;
  outlierItems: AuditedBoqItem[];
  paretoClassADrivers: AuditedBoqItem[];
  paretoClassACount: number;
  paretoClassAVarianceSharePct: number;
  packageBreakdown: PackageSummary[];
  auditedItems: AuditedBoqItem[];
}

export interface CsvParseResult {
  items: BoqLineItem[];
  errors: string[];
  warnings: string[];
  parsedRowCount: number;
}

export interface VendorQuote {
  id: string;
  vendorName: string;
  package: MepPackage;
  /** Package-level lump sum or normalized total quote in INR */
  unitTotalCost: number;
  /** Lead time from PO to site delivery in calendar days */
  leadTimeDays: number;
  /** Historical vendor SLA reliability score (0-100) */
  reliabilityScore: number;
  paymentTerms: string;
  warrantyMonths: number;
  notes?: string;
}

export interface ScoredVendorQuote extends VendorQuote {
  compositePenalty: number;
  normalizedCost: number;
  normalizedLead: number;
  normalizedReliabilityGap: number;
  isLowestCost: boolean;
  isOptimalPick: boolean;
}

export interface PackageVendorComparison {
  package: MepPackage;
  quotes: ScoredVendorQuote[];
  lowestCostPick: ScoredVendorQuote;
  optimalPick: ScoredVendorQuote;
  costDeltaInr: number;
  daysSaved: number;
  reliabilityGainPts: number;
  switchedVendor: boolean;
}

export interface VendorAllocationSummary {
  speedPriorityWeight: number;
  packageComparisons: PackageVendorComparison[];
  lowestCostTotalInr: number;
  optimalTotalInr: number;
  costDeltaInr: number;
  lowestCriticalLeadDays: number;
  optimalCriticalLeadDays: number;
  scheduleDaysSaved: number;
  lowestAvgLeadDays: number;
  optimalAvgLeadDays: number;
  avgLeadDaysSaved: number;
  lowestAvgReliability: number;
  optimalAvgReliability: number;
  avgReliabilityGain: number;
}

export interface TenderingStage {
  id: string;
  stageName: string;
  ownerRole: string;
  actualDays: number;
  slaTargetDays: number;
  blockerNote?: string;
}

export interface TenderDataset {
  id: string;
  tenderCode: string;
  projectName: string;
  clientType: string;
  location: string;
  submissionDeadline: string;
  targetMarginPct: number;
  items: BoqLineItem[];
  vendorQuotes: Record<MepPackage, VendorQuote[]>;
  pipelineStages: TenderingStage[];
}

export interface SensitivityInputs {
  materialInflationPct: number; // -5 to +20
  contingencyPct: number; // 0 to 12
  targetMarginPct: number; // 8 to 25
}

export interface SensitivityResult {
  baseActualCost: number;
  inflationImpactInr: number;
  contingencyReserveInr: number;
  /** Adjusted total cost after inflation shock and contingency buffer */
  breakEvenBidInr: number;
  /** Bid quote required to earn targetMarginPct over adjusted breakEvenBidInr */
  recommendedBidQuoteInr: number;
  currentBidValueInr: number;
  /** currentBidValueInr - recommendedBidQuoteInr (negative means under-priced vs target) */
  bidGapVsRecommendedInr: number;
  projectedMarginAtCurrentBidPct: number;
  projectedProfitAtCurrentBidInr: number;
  isUnderWater: boolean;
}
