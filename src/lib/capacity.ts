export const CREDIT_TYPES = [
  'Motor/Mobil',
  'KPR',
  'Kartu kredit',
  'Paylater',
  'Pinjol',
  'KTA/Multiguna',
  'Lainnya',
] as const;

export type CreditType = (typeof CREDIT_TYPES)[number];

export const MAX_CREDIT_ROWS = 30;
export const MAX_MONETARY_VALUE = 1_000_000_000_000; // 1e12
export const MAX_REMAINING_MONTHS = 600;
export const MAX_NAME_LENGTH = 40;

export interface CreditRowInput {
  id: string;
  name: string;
  type: CreditType;
  installmentRaw: string;
  remainingMonthsRaw: string;
}

export interface CapacityFormState {
  incomeRaw: string;
  credits: CreditRowInput[];
  offerRaw: string;
  offerIsSinglePayment: boolean;
}

export interface ParsedNumberResult {
  kind: 'empty' | 'valid' | 'invalid';
  value: number | null;
}

/**
 * Strips thousand separator dots and spaces before parsing, ignores leading zeros,
 * and distinguishes empty vs invalid non-numeric input.
 */
export function parseCapacityRupiah(raw: string): ParsedNumberResult {
  const withoutSpacesAndDots = raw.replace(/[\s.]/g, '');
  if (withoutSpacesAndDots === '') {
    return { kind: 'empty', value: null };
  }
  if (!/^-?\d+$/.test(withoutSpacesAndDots)) {
    return { kind: 'invalid', value: null };
  }
  const normalized = withoutSpacesAndDots.replace(/^(-?)0+(?=\d)/, '$1');
  const num = Number(normalized);
  if (!Number.isSafeInteger(num)) {
    return { kind: 'invalid', value: null };
  }
  return { kind: 'valid', value: num };
}

export function parseRemainingMonths(raw: string): ParsedNumberResult {
  const noSpaces = raw.replace(/\s+/g, '');
  if (noSpaces === '') {
    return { kind: 'empty', value: null };
  }
  if (noSpaces.includes(',')) {
    return { kind: 'invalid', value: null };
  }
  if (noSpaces.includes('.')) {
    const parts = noSpaces.split('.');
    const validGrouping =
      parts[0].replace(/^-/, '').length >= 1 &&
      parts.slice(1).every((p) => /^\d{3}$/.test(p));
    if (!validGrouping) {
      return { kind: 'invalid', value: null };
    }
  }
  const cleaned = noSpaces.replace(/\./g, '');
  if (!/^-?\d+$/.test(cleaned)) {
    return { kind: 'invalid', value: null };
  }
  const normalized = cleaned.replace(/^(-?)0+(?=\d)/, '$1');
  const num = Number(normalized);
  if (!Number.isSafeInteger(num)) {
    return { kind: 'invalid', value: null };
  }
  return { kind: 'valid', value: num };
}

export function truncateCreditName(name: string): string {
  return name.slice(0, MAX_NAME_LENGTH);
}

export function formatCapacityInput(raw: string): string {
  const cleaned = raw.replace(/[\s.]/g, '');
  if (!/^\d+$/.test(cleaned)) {
    return raw;
  }
  const normalized = cleaned.replace(/^0+(?=\d)/, '');
  const num = Number(normalized);
  if (!Number.isFinite(num)) {
    return raw;
  }
  return new Intl.NumberFormat('id-ID', { maximumFractionDigits: 0 }).format(num);
}

export type DsrBandId = 'le_30' | 'gt_30_35' | 'gt_35_40' | 'gt_40_100' | 'gt_100';

export interface BenchmarkEvaluation {
  pct: 30 | 35 | 40;
  label: string;
  description: string;
  isWithinOrEqual: boolean;
  statusText: 'di bawah atau sama dengan' | 'di atas';
  notAboveText: string;
  headroomRupiah: number;
  excessRupiah: number;
}

export interface CapacityRowValidation {
  id: string;
  hasError: boolean;
  installmentError: string | null;
  installmentHint: string | null;
  remainingMonthsError: string | null;
}

export interface CapacityValidationResult {
  isValid: boolean;
  incomeError: string | null;
  incomeWarning: string | null;
  offerError: string | null;
  rowsLimitError: string | null;
  rowValidations: CapacityRowValidation[];
}

export interface CapacityCalculationResult {
  income: number;
  totalExisting: number;
  offerAmount: number;
  totalWithOffer: number;
  hasOffer: boolean;
  hasCredits: boolean;
  emptyCreditsNote: string | null;
  offerIsSinglePayment: boolean;
  singlePaymentNote: string | null;
  beforePct: number;
  afterPct: number;
  beforePctDisplay: string;
  afterPctDisplay: string;
  beforeOver999: boolean;
  afterOver999: boolean;
  beforeBandId: DsrBandId;
  afterBandId: DsrBandId;
  beforeBandLabel: string;
  afterBandLabel: string;
  exceedIncomeRupiah: number;
  benchmarksBefore: BenchmarkEvaluation[];
  benchmarksAfter: BenchmarkEvaluation[];
}

export function formatDsrPercent(pct: number): { display: string; over999: boolean } {
  if (!Number.isFinite(pct) || pct > 999) {
    return { display: '>999%', over999: true };
  }
  const formatted = new Intl.NumberFormat('id-ID', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(pct);
  return { display: `${formatted}%`, over999: false };
}

export function getDsrBand(total: number, income: number): { id: DsrBandId; label: string } {
  const t = BigInt(Math.round(total));
  const inc = BigInt(Math.round(income));

  if (t * 100n <= inc * 30n) {
    return { id: 'le_30', label: 'Di bawah atau sama dengan 30%' };
  }
  if (t * 100n <= inc * 35n) {
    return { id: 'gt_30_35', label: 'Di atas 30% sampai 35%' };
  }
  if (t * 100n <= inc * 40n) {
    return { id: 'gt_35_40', label: 'Di atas 35% sampai 40%' };
  }
  if (t * 100n <= inc * 100n) {
    return { id: 'gt_40_100', label: 'Di atas 40% sampai 100%' };
  }
  return { id: 'gt_100', label: 'Cicilan melebihi penghasilan bulanan' };
}

const BENCHMARK_DEFS: Array<{ pct: 30 | 35 | 40; description: string }> = [
  {
    pct: 30,
    description:
      'Batas sehat yang umum dikutip, serta batas rasio utang terhadap penghasilan OJK untuk pinjaman daring (pindar) mulai 2026.',
  },
  {
    pct: 35,
    description: 'Batas atas kisaran ideal yang umum dikutip.',
  },
  {
    pct: 40,
    description:
      'Batas atas yang umum digunakan bank, serta batas pindar OJK pada 2025.',
  },
];

export function evaluateBenchmarks(total: number, income: number): BenchmarkEvaluation[] {
  const t = BigInt(Math.round(total));
  const inc = BigInt(Math.round(income));

  return BENCHMARK_DEFS.map((def) => {
    const isWithinOrEqual = t * 100n <= inc * BigInt(def.pct);
    const limitExact = (def.pct * income) / 100;
    const headroomRupiah = isWithinOrEqual ? Math.max(0, Math.round(limitExact - total)) : 0;
    const excessRupiah = isWithinOrEqual ? 0 : Math.max(0, Math.round(total - limitExact));

    return {
      pct: def.pct,
      label: `Patokan umum ${def.pct}%`,
      description: def.description,
      isWithinOrEqual,
      statusText: isWithinOrEqual ? 'di bawah atau sama dengan' : 'di atas',
      notAboveText: isWithinOrEqual
        ? `tidak di atas ${def.pct}%`
        : `di atas ${def.pct}%`,
      headroomRupiah,
      excessRupiah,
    };
  });
}

export function validateCapacityForm(state: CapacityFormState): CapacityValidationResult {
  let incomeError: string | null = null;
  let incomeWarning: string | null = null;
  let offerError: string | null = null;
  let rowsLimitError: string | null = null;

  const parsedIncome = parseCapacityRupiah(state.incomeRaw);
  if (parsedIncome.kind === 'empty' || parsedIncome.kind === 'invalid' || (parsedIncome.value ?? 0) <= 0) {
    incomeError = 'Isi penghasilan bulanan lebih dari 0';
  } else if ((parsedIncome.value ?? 0) > MAX_MONETARY_VALUE) {
    incomeError = 'Nilai penghasilan melebihi batas maksimal Rp 1.000.000.000.000.';
  } else if ((parsedIncome.value ?? 0) < 500_000) {
    incomeWarning = 'Penghasilan sangat kecil, periksa kembali angkanya';
  }

  const parsedOffer = parseCapacityRupiah(state.offerRaw);
  if (parsedOffer.kind === 'invalid') {
    offerError = 'Cicilan tawaran baru harus berupa angka bulat positif.';
  } else if (parsedOffer.kind === 'valid') {
    const val = parsedOffer.value ?? 0;
    if (val < 0) {
      offerError = 'Cicilan tawaran baru tidak boleh negatif.';
    } else if (val > MAX_MONETARY_VALUE) {
      offerError = 'Nilai tawaran melebihi batas maksimal Rp 1.000.000.000.000.';
    }
  }

  if (state.credits.length > MAX_CREDIT_ROWS) {
    rowsLimitError = `Jumlah kredit berjalan maksimal ${MAX_CREDIT_ROWS} baris.`;
  }

  const rowValidations: CapacityRowValidation[] = state.credits.map((row) => {
    let installmentError: string | null = null;
    let installmentHint: string | null = null;
    let remainingMonthsError: string | null = null;

    const parsedInst = parseCapacityRupiah(row.installmentRaw);
    if (parsedInst.kind === 'invalid') {
      installmentError = 'Cicilan harus berupa angka bulat.';
    } else if (parsedInst.kind === 'valid') {
      const val = parsedInst.value ?? 0;
      if (val < 0) {
        installmentError = 'Cicilan tidak boleh negatif.';
      } else if (val > MAX_MONETARY_VALUE) {
        installmentError = 'Cicilan melebihi batas maksimal Rp 1.000.000.000.000.';
      } else if (val === 0) {
        installmentHint = 'Cicilan Rp 0 tidak menambah total cicilan.';
      }
    } else {
      installmentHint = 'Cicilan kosong dianggap Rp 0.';
    }

    const parsedRem = parseRemainingMonths(row.remainingMonthsRaw);
    if (parsedRem.kind === 'invalid') {
      remainingMonthsError = 'Sisa tenor harus bilangan bulat 0 sampai 600 bulan.';
    } else if (parsedRem.kind === 'valid') {
      const val = parsedRem.value ?? 0;
      if (val < 0 || val > MAX_REMAINING_MONTHS) {
        remainingMonthsError = 'Sisa tenor harus antara 0 sampai 600 bulan.';
      }
    }

    return {
      id: row.id,
      hasError: Boolean(installmentError || remainingMonthsError),
      installmentError,
      installmentHint,
      remainingMonthsError,
    };
  });

  const hasRowError = rowValidations.some((r) => r.hasError);
  const isValid = !incomeError && !offerError && !rowsLimitError && !hasRowError;

  return {
    isValid,
    incomeError,
    incomeWarning,
    offerError,
    rowsLimitError,
    rowValidations,
  };
}

export function calculateCreditCapacity(
  state: CapacityFormState,
): { validation: CapacityValidationResult; result: CapacityCalculationResult | null } {
  const validation = validateCapacityForm(state);
  if (!validation.isValid) {
    return { validation, result: null };
  }

  const income = parseCapacityRupiah(state.incomeRaw).value ?? 0;
  const offerAmount = parseCapacityRupiah(state.offerRaw).value ?? 0;
  const totalExisting = state.credits.reduce((sum, row) => {
    const val = parseCapacityRupiah(row.installmentRaw).value ?? 0;
    return sum + val;
  }, 0);

  const totalWithOffer = totalExisting + offerAmount;
  const beforePct = (totalExisting / income) * 100;
  const afterPct = (totalWithOffer / income) * 100;

  const beforeFmt = formatDsrPercent(beforePct);
  const afterFmt = formatDsrPercent(afterPct);

  const beforeBand = getDsrBand(totalExisting, income);
  const afterBand = getDsrBand(totalWithOffer, income);

  const hasOffer = offerAmount > 0;
  const hasCredits = state.credits.length > 0;

  return {
    validation,
    result: {
      income,
      totalExisting,
      offerAmount,
      totalWithOffer,
      hasOffer,
      hasCredits,
      emptyCreditsNote: hasCredits ? null : 'Belum ada kredit berjalan yang diisi',
      offerIsSinglePayment: state.offerIsSinglePayment,
      singlePaymentNote:
        hasOffer && state.offerIsSinglePayment
          ? 'dibayar sekali, dihitung penuh di bulan jatuh tempo'
          : null,
      beforePct,
      afterPct,
      beforePctDisplay: beforeFmt.display,
      afterPctDisplay: afterFmt.display,
      beforeOver999: beforeFmt.over999,
      afterOver999: afterFmt.over999,
      beforeBandId: beforeBand.id,
      afterBandId: afterBand.id,
      beforeBandLabel: beforeBand.label,
      afterBandLabel: afterBand.label,
      exceedIncomeRupiah: Math.max(0, totalWithOffer - income),
      benchmarksBefore: evaluateBenchmarks(totalExisting, income),
      benchmarksAfter: evaluateBenchmarks(totalWithOffer, income),
    },
  };
}

export interface CapacitySummaryPayload {
  beforePct: number;
  afterPct: number;
  beforePctDisplay: string;
  afterPctDisplay: string;
  beforeOver999: boolean;
  afterOver999: boolean;
  beforeBandLabel: string;
  afterBandLabel: string;
  hasOffer: boolean;
}

const FORBIDDEN_CAPACITY_ADVICE =
  /\b(ambil|jangan\s+ambil|aman\s+untuk\s+diambil|sebaiknya|jangan|harus|seharusnya|wajib|disarankan|sarankan|menyarankan|dianjurkan|anjurkan|rekomendasi|merekomendasikan|hindari|menghindari|tolak|layak\s+diambil|tidak\s+layak|lebih\s+baik|patut)\b/i;

function parseCapacityToken(token: string): number[] {
  const out: number[] = [];
  if (token.includes(',')) {
    const val = Number(token.replace(/\./g, '').replace(',', '.'));
    if (Number.isFinite(val)) out.push(val);
  } else {
    const val = Number(token);
    if (Number.isFinite(val)) out.push(val);
  }
  return out;
}

export function validateCapacitySummaryText(
  text: string,
  payload: CapacitySummaryPayload,
): { valid: boolean; reason?: string } {
  const trimmed = text.trim();
  if (!trimmed) {
    return { valid: false, reason: 'empty' };
  }
  if (FORBIDDEN_CAPACITY_ADVICE.test(trimmed)) {
    return { valid: false, reason: 'advice_word' };
  }

  const allowed = new Set<number>([30, 35, 40]);
  if (payload.beforeOver999) {
    allowed.add(999);
  } else {
    allowed.add(Number(payload.beforePct.toFixed(2)));
  }
  if (payload.afterOver999) {
    allowed.add(999);
  } else {
    allowed.add(Number(payload.afterPct.toFixed(2)));
  }

  const tokens = trimmed.match(/\d+(?:[.,]\d+)*/g) ?? [];
  for (const token of tokens) {
    const candidates = parseCapacityToken(token);
    const ok = candidates.some((c) =>
      Array.from(allowed).some((a) => Math.abs(c - a) <= 0.015),
    );
    if (!ok) {
      return { valid: false, reason: `unmatched_number:${token}` };
    }
  }

  const sentences = trimmed
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);
  if (sentences.length < 1 || sentences.length > 4) {
    return { valid: false, reason: 'sentence_count' };
  }

  return { valid: true };
}

export function buildDeterministicCapacitySummary(payload: CapacitySummaryPayload): string {
  if (!payload.hasOffer) {
    return `Rasio cicilan terhadap penghasilan saat ini tercatat sebesar ${payload.beforePctDisplay} dan berada pada kategori ${payload.beforeBandLabel.toLowerCase()}. Sebagai patokan umum, angka ini dapat dibandingkan dengan batas 30%, 35%, dan 40%.`;
  }
  return `Sebelum memasukkan tawaran baru, rasio cicilan terhadap penghasilan tercatat sebesar ${payload.beforePctDisplay} (${payload.beforeBandLabel.toLowerCase()}). Setelah menambahkan tawaran baru, rasio menjadi ${payload.afterPctDisplay} dan berada pada kategori ${payload.afterBandLabel.toLowerCase()} dibandingkan patokan umum 30%, 35%, dan 40%.`;
}

export interface CapacityScenario {
  id: 'S1' | 'S2' | 'S3' | 'S4' | 'S5' | 'S6';
  label: string;
  state: CapacityFormState;
}

export const CAPACITY_SCENARIOS: CapacityScenario[] = [
  {
    id: 'S1',
    label: 'S1 · Aman',
    state: {
      incomeRaw: '12000000',
      credits: [
        { id: 's1-1', name: 'Motor', type: 'Motor/Mobil', installmentRaw: '1100000', remainingMonthsRaw: '24' },
        { id: 's1-2', name: 'Kartu kredit', type: 'Kartu kredit', installmentRaw: '600000', remainingMonthsRaw: '' },
      ],
      offerRaw: '500000',
      offerIsSinglePayment: false,
    },
  },
  {
    id: 'S2',
    label: 'S2 · Mepet',
    state: {
      incomeRaw: '8000000',
      credits: [
        { id: 's2-1', name: 'Motor', type: 'Motor/Mobil', installmentRaw: '1400000', remainingMonthsRaw: '30' },
        { id: 's2-2', name: 'Paylater A', type: 'Paylater', installmentRaw: '450000', remainingMonthsRaw: '6' },
        { id: 's2-3', name: 'Paylater B', type: 'Paylater', installmentRaw: '300000', remainingMonthsRaw: '4' },
        { id: 's2-4', name: 'KTA', type: 'KTA/Multiguna', installmentRaw: '600000', remainingMonthsRaw: '12' },
      ],
      offerRaw: '500000',
      offerIsSinglePayment: false,
    },
  },
  {
    id: 'S3',
    label: 'S3 · Melebihi penghasilan',
    state: {
      incomeRaw: '5000000',
      credits: [
        { id: 's3-1', name: 'Pinjol A', type: 'Pinjol', installmentRaw: '2000000', remainingMonthsRaw: '' },
        { id: 's3-2', name: 'Pinjol B', type: 'Pinjol', installmentRaw: '1800000', remainingMonthsRaw: '' },
        { id: 's3-3', name: 'Kartu kredit', type: 'Kartu kredit', installmentRaw: '900000', remainingMonthsRaw: '' },
      ],
      offerRaw: '1200000',
      offerIsSinglePayment: true,
    },
  },
  {
    id: 'S4',
    label: 'S4 · Tepat 30%',
    state: {
      incomeRaw: '10000000',
      credits: [
        { id: 's4-1', name: 'Motor', type: 'Motor/Mobil', installmentRaw: '2000000', remainingMonthsRaw: '' },
        { id: 's4-2', name: 'Kartu kredit', type: 'Kartu kredit', installmentRaw: '1000000', remainingMonthsRaw: '' },
      ],
      offerRaw: '',
      offerIsSinglePayment: false,
    },
  },
  {
    id: 'S5',
    label: 'S5 · Belum punya kredit',
    state: {
      incomeRaw: '7000000',
      credits: [],
      offerRaw: '500000',
      offerIsSinglePayment: false,
    },
  },
  {
    id: 'S6',
    label: 'S6 · Penghasilan tidak tetap',
    state: {
      incomeRaw: '4000000',
      credits: [
        { id: 's6-1', name: 'Paylater', type: 'Paylater', installmentRaw: '350000', remainingMonthsRaw: '' },
        { id: 's6-2', name: 'Kartu kredit', type: 'Kartu kredit', installmentRaw: '250000', remainingMonthsRaw: '' },
      ],
      offerRaw: '400000',
      offerIsSinglePayment: false,
    },
  },
];
