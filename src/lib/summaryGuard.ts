import { formatPercent, formatRupiah } from './format.ts';
import type { CalculationResult } from './types.ts';

const FORBIDDEN_ADVICE_PATTERN =
  /\b(sebaiknya|jangan|harus|seharusnya|wajib|disarankan|sarankan|menyarankan|dianjurkan|anjurkan|rekomendasi|merekomendasikan|hindari|menghindari|tolak|patut|layak\s+diambil|tidak\s+layak|lebih\s+baik)\b/i;

export function buildAllowedNumbers(result: CalculationResult): number[] {
  const nums = new Set<number>();

  const addNum = (val: number | null | undefined) => {
    if (val === null || val === undefined || !Number.isFinite(val)) {
      return;
    }
    nums.add(val);
    nums.add(Math.round(val));
    nums.add(Number(val.toFixed(2)));
    nums.add(Number(val.toFixed(1)));
  };

  addNum(result.baseAmount);
  addNum(result.netReceived);
  addNum(result.upfrontFee);
  addNum(result.recurringFee);
  addNum(result.tenor);
  addNum(result.installmentPerPeriod);
  addNum(result.periodicPayment);
  addNum(result.totalPaid);
  addNum(result.extraCost);
  addNum(result.perPeriodRatePct);
  addNum(result.nominalAnnualRatePct);
  addNum(result.dailyRatePct);

  if (result.effectiveOver1000Pct) {
    nums.add(1000);
  } else {
    addNum(result.effectiveAnnualRatePct);
  }

  return Array.from(nums);
}

function parseNumericToken(token: string): number[] {
  const candidates: number[] = [];

  // Indonesian format: dot as thousand separator, comma as decimal (e.g. 3.060.000 or 13,59)
  const hasComma = token.includes(',');
  const dotParts = token.split('.');
  const looksLikeIndonesianThousands =
    dotParts.length > 1 && dotParts.slice(1).every((part) => part.length === 3);

  if (hasComma || looksLikeIndonesianThousands) {
    const idNormalized = token.replace(/\./g, '').replace(',', '.');
    const parsedId = Number(idNormalized);
    if (Number.isFinite(parsedId)) {
      candidates.push(parsedId);
    }
  }

  // Standard / dot-decimal format (e.g. 13.59 or 3060000)
  if (!hasComma && !looksLikeIndonesianThousands) {
    const parsedStd = Number(token);
    if (Number.isFinite(parsedStd)) {
      candidates.push(parsedStd);
    }
  } else if (dotParts.length === 2 && !hasComma && dotParts[1].length !== 3) {
    const parsedStd = Number(token);
    if (Number.isFinite(parsedStd)) {
      candidates.push(parsedStd);
    }
  }

  // Edge case: e.g. 1.000 could mean 1000 in Indonesian; also allow raw 1000
  if (candidates.length === 0) {
    const fallback = Number(token.replace(/[^\d]/g, ''));
    if (Number.isFinite(fallback)) {
      candidates.push(fallback);
    }
  }

  return candidates;
}

export function validateSummaryText(
  text: string,
  result: CalculationResult,
): { valid: boolean; reason?: string } {
  const trimmed = text.trim();
  if (!trimmed) {
    return { valid: false, reason: 'empty' };
  }

  if (FORBIDDEN_ADVICE_PATTERN.test(trimmed)) {
    return { valid: false, reason: 'advice_word' };
  }

  const allowed = buildAllowedNumbers(result);
  const tokens = trimmed.match(/\d+(?:[.,]\d+)*/g) ?? [];

  for (const token of tokens) {
    const candidates = parseNumericToken(token);
    const matched = candidates.some((candidate) =>
      allowed.some((allowedNum) => {
        const tolerance = Math.abs(allowedNum) >= 1000 ? 1 : 0.015;
        return Math.abs(candidate - allowedNum) <= tolerance;
      }),
    );
    if (!matched) {
      return { valid: false, reason: `unmatched_number:${token}` };
    }
  }

  const sentences = trimmed
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);

  if (sentences.length < 2 || sentences.length > 5) {
    return { valid: false, reason: 'sentence_count' };
  }

  return { valid: true };
}

export function buildDeterministicSummary(result: CalculationResult): string {
  if (result.mode === 'monthly_installment') {
    const s1 = `Penawaran dengan nilai pokok ${formatRupiah(result.baseAmount)} dan tenor ${result.tenor} bulan menghasilkan total pembayaran sebesar ${formatRupiah(result.totalPaid)}.`;

    let s2: string;
    if (result.upfrontFee > 0 && result.recurringFee > 0) {
      s2 = `Dengan biaya awal ${formatRupiah(result.upfrontFee)} dan biaya rutin ${formatRupiah(result.recurringFee)} per bulan, dana bersih yang diterima adalah ${formatRupiah(result.netReceived)} dengan pembayaran ${formatRupiah(result.periodicPayment)} per bulan.`;
    } else if (result.upfrontFee > 0) {
      s2 = `Setelah dikurangi biaya awal sebesar ${formatRupiah(result.upfrontFee)}, dana bersih yang diterima adalah ${formatRupiah(result.netReceived)} dengan cicilan ${formatRupiah(result.periodicPayment)} per bulan.`;
    } else if (result.recurringFee > 0) {
      s2 = `Dengan biaya rutin ${formatRupiah(result.recurringFee)} per bulan, total pembayaran tiap bulan adalah ${formatRupiah(result.periodicPayment)}.`;
    } else {
      s2 = `Pembayaran cicilan tiap bulan tercatat sebesar ${formatRupiah(result.periodicPayment)} tanpa biaya awal maupun biaya rutin tambahan.`;
    }

    const s3 = `Selisih total pembayaran dibandingkan nilai pokok adalah ${formatRupiah(result.extraCost)}.`;
    const effectiveText = result.effectiveOver1000Pct
      ? 'di atas 1.000% per tahun'
      : formatPercent(result.effectiveAnnualRatePct);
    const s4 = `Dari arus kas tersebut, bunga nominal tahunan tercatat ${formatPercent(result.nominalAnnualRatePct ?? 0)} dan bunga efektif tahunan ${effectiveText}.`;

    return `${s1} ${s2} ${s3} ${s4}`;
  }

  const unitWord = result.tenorUnit === 'day' ? 'hari' : 'bulan';
  const s1 = `Penawaran berjangka ${result.tenor} ${unitWord} ini mencatat dana bersih yang diterima sebesar ${formatRupiah(result.netReceived)} dan total pembayaran sebesar ${formatRupiah(result.totalPaid)}.`;
  const s2 = `Selisih antara total pembayaran dan nilai dasar adalah ${formatRupiah(result.extraCost)}.`;

  const effectiveText = result.effectiveOver1000Pct
    ? 'di atas 1.000% per tahun'
    : formatPercent(result.effectiveAnnualRatePct);

  const s3 =
    result.tenorUnit === 'day'
      ? `Berdasarkan arus kas, suku bunga per hari tercatat sebesar ${formatPercent(result.dailyRatePct ?? result.perPeriodRatePct)} dan bunga efektif tahunan ${effectiveText}.`
      : `Berdasarkan arus kas, suku bunga per bulan tercatat sebesar ${formatPercent(result.perPeriodRatePct)} dan bunga efektif tahunan ${effectiveText}.`;

  return `${s1} ${s2} ${s3}`;
}
