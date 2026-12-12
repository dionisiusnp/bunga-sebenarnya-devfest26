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
