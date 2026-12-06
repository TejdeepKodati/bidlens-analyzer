/**
 * Formatting utilities for Indian Rupees (INR), compact Lakh/Crore notation,
 * percentages, and signed numeric deltas.
 */

const inrExactFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
});

const inrNumberFormatter = new Intl.NumberFormat('en-IN', {
  maximumFractionDigits: 0,
});

export function formatInrExact(value: number): string {
  if (!Number.isFinite(value)) return '₹0';
  const rounded = Math.round(value);
  return inrExactFormatter.format(rounded);
}

export function formatInrPlain(value: number): string {
  if (!Number.isFinite(value)) return '0';
  return inrNumberFormatter.format(Math.round(value));
}

/**
 * Formats large INR amounts into readable Crores (Cr) / Lakhs (L) for executive rails,
 * preserving exact rupees for small values.
 */
export function formatInrCompact(value: number): string {
  if (!Number.isFinite(value)) return '₹0';
  const sign = value < 0 ? '-' : '';
  const abs = Math.abs(value);

  if (abs >= 1e7) {
    return `${sign}₹${(abs / 1e7).toFixed(2)} Cr`;
  }
  if (abs >= 1e5) {
    return `${sign}₹${(abs / 1e5).toFixed(2)} L`;
  }
  return `${sign}${inrExactFormatter.format(Math.round(abs))}`;
}

export function formatSignedInrCompact(value: number): string {
  if (!Number.isFinite(value) || Math.round(value) === 0) return '₹0';
  const prefix = value > 0 ? '+' : '';
  return `${prefix}${formatInrCompact(value)}`;
}

export function formatPct(value: number, decimals = 1): string {
  if (!Number.isFinite(value)) return '0.0%';
  return `${value.toFixed(decimals)}%`;
}

export function formatSignedPct(value: number, decimals = 1): string {
  if (!Number.isFinite(value)) return '0.0%';
  const prefix = value > 0 ? '+' : '';
  return `${prefix}${value.toFixed(decimals)}%`;
}
