import { NextResponse } from 'next/server';
import { parseBoqCsv, summarizeTender } from '@/lib/boqEngine';
import { BoqLineItem, MEP_PACKAGES, MepPackage } from '@/lib/types';

function isValidPackage(val: unknown): val is MepPackage {
  return typeof val === 'string' && (MEP_PACKAGES as readonly string[]).includes(val);
}

function validateBoqItems(rawItems: unknown): { items: BoqLineItem[]; errors: string[] } {
  if (!Array.isArray(rawItems) || rawItems.length === 0) {
    return { items: [], errors: ['Request must provide a non-empty items array or csvText.'] };
  }

  const items: BoqLineItem[] = [];
  const errors: string[] = [];

  rawItems.forEach((entry, idx) => {
    if (!entry || typeof entry !== 'object') {
      errors.push(`Item at index ${idx} must be an object.`);
      return;
    }

    const row = entry as Record<string, unknown>;
    const id = typeof row.id === 'string' && row.id.trim() ? row.id.trim() : `item-${idx + 1}`;
    const itemCode =
      typeof row.itemCode === 'string' && row.itemCode.trim()
        ? row.itemCode.trim()
        : `BOQ-${String(idx + 1).padStart(3, '0')}`;
    const description = typeof row.description === 'string' ? row.description.trim() : '';
    const pkg = row.package;
    const quantity = Number(row.quantity);
    const unit = typeof row.unit === 'string' ? row.unit.trim() : '';
    const benchmarkRate = Number(row.benchmarkRate);
    const quotedRate = Number(row.quotedRate);
    const actualRate = Number(row.actualRate);

    if (!description) errors.push(`Item ${itemCode}: missing description.`);
    if (!isValidPackage(pkg)) {
      errors.push(`Item ${itemCode}: package must be Electrical, HVAC, Plumbing, or Fire Fighting.`);
    }
    if (!Number.isFinite(quantity) || quantity <= 0) {
      errors.push(`Item ${itemCode}: quantity must be > 0.`);
    }
    if (!unit) errors.push(`Item ${itemCode}: missing unit.`);
    if (!Number.isFinite(benchmarkRate) || benchmarkRate <= 0) {
      errors.push(`Item ${itemCode}: benchmarkRate must be > 0.`);
    }
    if (!Number.isFinite(quotedRate) || quotedRate < 0) {
      errors.push(`Item ${itemCode}: quotedRate must be >= 0.`);
    }
    if (!Number.isFinite(actualRate) || actualRate < 0) {
      errors.push(`Item ${itemCode}: actualRate must be >= 0.`);
    }

    if (
      description &&
      isValidPackage(pkg) &&
      Number.isFinite(quantity) &&
      quantity > 0 &&
      unit &&
      Number.isFinite(benchmarkRate) &&
      benchmarkRate > 0 &&
      Number.isFinite(quotedRate) &&
      quotedRate >= 0 &&
      Number.isFinite(actualRate) &&
      actualRate >= 0
    ) {
      items.push({
        id,
        itemCode,
        description,
        package: pkg,
        quantity,
        unit,
        benchmarkRate,
        quotedRate,
        actualRate,
      });
    }
  });

  return { items, errors };
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as Record<string, unknown>;
    const targetMarginPct =
      typeof body.targetMarginPct === 'number' && Number.isFinite(body.targetMarginPct)
        ? body.targetMarginPct
        : 16.5;

    let items: BoqLineItem[] = [];
    let warnings: string[] = [];

    if (typeof body.csvText === 'string') {
      const parsed = parseBoqCsv(body.csvText);
      if (parsed.errors.length > 0 && parsed.items.length === 0) {
        return NextResponse.json(
          { error: 'CSV parsing failed', details: parsed.errors },
          { status: 400 }
        );
      }
      items = parsed.items;
      warnings = [...parsed.warnings, ...parsed.errors];
    } else {
      const validated = validateBoqItems(body.items);
      if (validated.errors.length > 0) {
        return NextResponse.json(
          { error: 'Invalid BOQ items payload', details: validated.errors },
          { status: 400 }
        );
      }
      items = validated.items;
    }

    const summary = summarizeTender(items, targetMarginPct);
    return NextResponse.json({ summary, warnings }, { status: 200 });
  } catch {
    return NextResponse.json(
      { error: 'Invalid JSON request body for BOQ analysis.' },
      { status: 400 }
    );
  }
}
