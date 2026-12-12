export function formatRupiah(value: number): string {
  const rounded = Math.round(value);
  const absFormatted = new Intl.NumberFormat('id-ID', {
    maximumFractionDigits: 0,
  }).format(Math.abs(rounded));
  return rounded < 0 ? `-Rp ${absFormatted}` : `Rp ${absFormatted}`;
}

export function formatPercent(value: number, decimals = 2): string {
  return `${new Intl.NumberFormat('id-ID', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(value)}%`;
}

export function formatInputNumber(value: number | null): string {
  if (value === null || Number.isNaN(value)) {
    return '';
  }
  return new Intl.NumberFormat('id-ID', {
    maximumFractionDigits: 0,
  }).format(value);
}

export function parseIndonesianInteger(raw: string): number | null {
  const cleaned = raw.replace(/[^\d-]/g, '');
  if (!cleaned || cleaned === '-') {
    return null;
  }
  const parsed = Number.parseInt(cleaned, 10);
  return Number.isNaN(parsed) ? null : parsed;
}

export function getAdaptiveNumericSizeClass(
  formattedText: string,
  variant: 'hero' | 'heroLarge' | 'table',
): string {
  const len = formattedText.length;

  if (variant === 'table') {
    if (len > 18) return 'text-xs leading-snug';
    if (len > 14) return 'text-[13px] leading-snug';
    return 'text-sm leading-normal';
  }

  if (variant === 'heroLarge') {
    if (len > 18) return 'text-lg sm:text-xl leading-snug';
    if (len > 14) return 'text-xl sm:text-2xl leading-snug';
    return 'text-2xl sm:text-3xl leading-tight';
  }

  // 'hero'
  if (len > 18) return 'text-base sm:text-lg leading-snug';
  if (len > 14) return 'text-lg sm:text-xl leading-snug';
  return 'text-xl sm:text-2xl leading-tight';
}

