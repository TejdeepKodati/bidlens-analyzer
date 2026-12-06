import { NextResponse } from 'next/server';
import { MEP_PACKAGES, MepPackage, VendorQuote } from '@/lib/types';
import { optimizeVendorAllocation } from '@/lib/vendorOptimizer';

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as Record<string, unknown>;
    const rawQuotes = body.quotesByPackage;

    if (!rawQuotes || typeof rawQuotes !== 'object' || Array.isArray(rawQuotes)) {
      return NextResponse.json(
        { error: 'Request must include a quotesByPackage object keyed by MEP package.' },
        { status: 400 }
      );
    }

    const quotesByPackage: Partial<Record<MepPackage, VendorQuote[]>> = {};
    let totalQuotes = 0;

    for (const pkg of MEP_PACKAGES) {
      const candidateList = (rawQuotes as Record<string, unknown>)[pkg];
      if (!Array.isArray(candidateList)) continue;

      const validList: VendorQuote[] = [];
      for (const q of candidateList) {
        if (!q || typeof q !== 'object') continue;
        const row = q as Record<string, unknown>;
        const unitTotalCost = Number(row.unitTotalCost);
        const leadTimeDays = Number(row.leadTimeDays);
        const reliabilityScore = Number(row.reliabilityScore);

        if (
          typeof row.vendorName === 'string' &&
          row.vendorName.trim() &&
          Number.isFinite(unitTotalCost) &&
          unitTotalCost > 0 &&
          Number.isFinite(leadTimeDays) &&
          leadTimeDays > 0 &&
          Number.isFinite(reliabilityScore) &&
          reliabilityScore >= 0 &&
          reliabilityScore <= 100
        ) {
          validList.push({
            id: typeof row.id === 'string' ? row.id : `${pkg}-${validList.length + 1}`,
            vendorName: row.vendorName.trim(),
            package: pkg,
            unitTotalCost,
            leadTimeDays,
            reliabilityScore,
            paymentTerms:
              typeof row.paymentTerms === 'string' ? row.paymentTerms : 'Standard 30d',
            warrantyMonths:
              typeof row.warrantyMonths === 'number' ? row.warrantyMonths : 24,
            notes: typeof row.notes === 'string' ? row.notes : undefined,
          });
        }
      }

      if (validList.length > 0) {
        quotesByPackage[pkg] = validList;
        totalQuotes += validList.length;
      }
    }

    if (totalQuotes === 0) {
      return NextResponse.json(
        { error: 'No valid vendor quotes provided across Electrical, HVAC, Plumbing, or Fire Fighting.' },
        { status: 400 }
      );
    }

    const speedPriorityWeight =
      typeof body.speedPriorityWeight === 'number' && Number.isFinite(body.speedPriorityWeight)
        ? body.speedPriorityWeight
        : 0.55;

    const allocation = optimizeVendorAllocation(quotesByPackage, speedPriorityWeight);
    return NextResponse.json({ allocation }, { status: 200 });
  } catch {
    return NextResponse.json(
      { error: 'Invalid JSON request body for vendor optimization.' },
      { status: 400 }
    );
  }
}
