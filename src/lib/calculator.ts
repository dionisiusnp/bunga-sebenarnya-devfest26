import { formatInputNumber } from './format.ts';
import type {
  CalculationResult,
  OfferInput,
  OfferRawFields,
  ScheduleRow,
  TenorUnit,
  ValidationIssue,
} from './types.ts';

export const MAX_OFFER_AMOUNT = 1_000_000_000_000; // 1e12
export const TOO_LARGE_ERROR = 'Nilai terlalu besar (maksimal Rp 1.000.000.000.000).';

export const SAMPLE_OFFER: OfferInput = {
  itemPrice: 3_000_000,
  cashReceived: null,
  tenor: 6,
  tenorUnit: 'month',
  installment: 500_000,
  upfrontFee: 60_000,
  recurringFee: 0,
  singlePayment: false,
  totalRepayment: null,
  lateFeeNote: null,
};

export const EMPTY_RAW_FIELDS: OfferRawFields = {
  itemPrice: '',
  cashReceived: '',
  tenor: '',
  installment: '',
  upfrontFee: '',
  recurringFee: '',
  totalRepayment: '',
};

export function offerInputToRawFields(input: OfferInput): OfferRawFields {
  return {
    itemPrice: formatInputNumber(input.itemPrice),
    cashReceived: formatInputNumber(input.cashReceived),
    tenor: input.tenor !== null ? String(input.tenor) : '',
    installment: formatInputNumber(input.installment),
    upfrontFee: formatInputNumber(input.upfrontFee),
    recurringFee: formatInputNumber(input.recurringFee),
    totalRepayment: formatInputNumber(input.totalRepayment),
  };
}

export interface StrictParseResult {
  kind: 'empty' | 'valid' | 'invalid' | 'too_large';
  value: number | null;
}

export function parseStrictMoney(raw: string): StrictParseResult {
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
  if (!Number.isFinite(num)) {
    return normalized.startsWith('-')
      ? { kind: 'invalid', value: null }
      : { kind: 'too_large', value: null };
  }
  if (num > MAX_OFFER_AMOUNT) {
    return { kind: 'too_large', value: null };
  }
  if (!Number.isSafeInteger(num)) {
    return { kind: 'invalid', value: null };
  }
  return { kind: 'valid', value: num };
}

export function parseStrictTenor(raw: string): StrictParseResult {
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

export function solveRateByBisection(
  netReceived: number,
  cashOutflows: Array<{ period: number; amount: number }>,
): number {
  const totalOutflow = cashOutflows.reduce((sum, item) => sum + item.amount, 0);
  if (Math.abs(totalOutflow - netReceived) < 1e-9) {
    return 0;
  }

  let low = -0.99;
  let high = 10;

  const npv = (r: number): number => {
    let pvOutflow = 0;
    const onePlusR = 1 + r;
    for (const flow of cashOutflows) {
      pvOutflow += flow.amount / Math.pow(onePlusR, flow.period);
    }
    return netReceived - pvOutflow;
  };

  for (let i = 0; i < 300; i++) {
    const mid = (low + high) / 2;
    const val = npv(mid);
    if (val === 0) {
      return mid;
    }
    if (val < 0) {
      low = mid;
    } else {
      high = mid;
    }
  }

  return (low + high) / 2;
}

export interface ValidationCheck {
  errors: ValidationIssue[];
  needsLessThanPriceConfirmation: boolean;
  previewTotalPaid: number | null;
  previewBaseAmount: number | null;
}

export interface RawValidationCheck extends ValidationCheck {
  parsedInput: OfferInput;
}

export function validateOfferForm(
  raw: OfferRawFields,
  baseInput: OfferInput,
): RawValidationCheck {
  const tenorUnit: TenorUnit = baseInput.tenorUnit ?? 'month';
  const singlePayment = Boolean(baseInput.singlePayment);
  const isSingleOrDaily = singlePayment || tenorUnit === 'day';

  const pItemPrice = parseStrictMoney(raw.itemPrice);
  const pCashReceived = parseStrictMoney(raw.cashReceived);
  const pTenor = parseStrictTenor(raw.tenor);
  const pInstallment = parseStrictMoney(raw.installment);
  const pUpfrontFee = parseStrictMoney(raw.upfrontFee);
  const pRecurringFee = parseStrictMoney(raw.recurringFee);
  const pTotalRepayment = parseStrictMoney(raw.totalRepayment);

  const parsedInput: OfferInput = {
    itemPrice: pItemPrice.kind === 'valid' ? pItemPrice.value : null,
    cashReceived: pCashReceived.kind === 'valid' ? pCashReceived.value : null,
    tenor: pTenor.kind === 'valid' ? pTenor.value : null,
    tenorUnit,
    installment: pInstallment.kind === 'valid' ? pInstallment.value : null,
    upfrontFee: pUpfrontFee.kind === 'valid' ? pUpfrontFee.value : null,
    recurringFee: pRecurringFee.kind === 'valid' ? pRecurringFee.value : null,
    singlePayment,
    totalRepayment: pTotalRepayment.kind === 'valid' ? pTotalRepayment.value : null,
    lateFeeNote: baseInput.lateFeeNote,
  };

  const errors: ValidationIssue[] = [];

  if (pUpfrontFee.kind === 'too_large') {
    errors.push({ field: 'upfrontFee', message: TOO_LARGE_ERROR });
  } else if (pUpfrontFee.kind === 'invalid') {
    errors.push({
      field: 'upfrontFee',
      message: 'Biaya awal harus berupa angka bulat 0 atau lebih.',
    });
  } else if ((pUpfrontFee.value ?? 0) < 0) {
    errors.push({ field: 'upfrontFee', message: 'Biaya awal tidak boleh negatif.' });
  }

  if (!singlePayment) {
    if (pRecurringFee.kind === 'too_large') {
      errors.push({ field: 'recurringFee', message: TOO_LARGE_ERROR });
    } else if (pRecurringFee.kind === 'invalid') {
      errors.push({
        field: 'recurringFee',
        message: 'Biaya rutin harus berupa angka bulat 0 atau lebih.',
      });
    } else if ((pRecurringFee.value ?? 0) < 0) {
      errors.push({ field: 'recurringFee', message: 'Biaya rutin tidak boleh negatif.' });
    }
  }

  // Tenor validation (rejects decimals/commas/non-numeric)
  if (pTenor.kind === 'empty' || pTenor.kind === 'invalid' || pTenor.value === null) {
    errors.push({
      field: 'tenor',
      message: 'Tenor wajib berupa bilangan bulat positif.',
    });
  } else if (tenorUnit === 'month' && (pTenor.value < 1 || pTenor.value > 360)) {
    errors.push({
      field: 'tenor',
      message: 'Tenor bulanan harus antara 1 sampai 360 bulan.',
    });
  } else if (tenorUnit === 'day' && (pTenor.value < 1 || pTenor.value > 365)) {
    errors.push({
      field: 'tenor',
      message: 'Tenor harian harus antara 1 sampai 365 hari.',
    });
  }

  const upfrontFee = pUpfrontFee.kind === 'valid' ? (pUpfrontFee.value ?? 0) : 0;
  const recurringFee = pRecurringFee.kind === 'valid' ? (pRecurringFee.value ?? 0) : 0;

  if (isSingleOrDaily) {
    if (pCashReceived.kind === 'too_large') {
      errors.push({ field: 'cashReceived', message: TOO_LARGE_ERROR });
    } else if (pCashReceived.kind === 'invalid') {
      errors.push({
        field: 'cashReceived',
        message: 'Dana diterima harus lebih dari 0.',
      });
    } else if (pCashReceived.kind === 'valid' && (pCashReceived.value ?? 0) <= 0) {
      errors.push({
        field: 'cashReceived',
        message: 'Dana diterima harus lebih dari 0.',
      });
    }

    if (pItemPrice.kind === 'too_large') {
      errors.push({ field: 'itemPrice', message: TOO_LARGE_ERROR });
    } else if (pItemPrice.kind === 'invalid') {
      errors.push({
        field: 'itemPrice',
        message: 'Harga barang atau pokok pinjaman harus lebih dari 0.',
      });
    } else if (pItemPrice.kind === 'valid' && (pItemPrice.value ?? 0) <= 0) {
      errors.push({
        field: 'itemPrice',
        message: 'Harga barang atau pokok pinjaman harus lebih dari 0.',
      });
    }

    const hasCash = pCashReceived.kind === 'valid' && (pCashReceived.value ?? 0) > 0;
    const hasPrice = pItemPrice.kind === 'valid' && (pItemPrice.value ?? 0) > 0;
    if (
      !hasCash &&
      !hasPrice &&
      pCashReceived.kind === 'empty' &&
      pItemPrice.kind === 'empty'
    ) {
      errors.push({
        field: 'cashReceived',
        message: 'Isi dana diterima atau harga barang dengan angka lebih dari 0.',
      });
    }

    const usesSinglePayment = singlePayment || pTotalRepayment.kind !== 'empty';
    if (usesSinglePayment) {
      if (pTotalRepayment.kind === 'too_large') {
        errors.push({ field: 'totalRepayment', message: TOO_LARGE_ERROR });
      } else if (
        pTotalRepayment.kind !== 'valid' ||
        (pTotalRepayment.value ?? 0) <= 0
      ) {
        errors.push({
          field: 'totalRepayment',
          message: 'Total pelunasan harus lebih dari 0.',
        });
      }
    } else {
      if (pInstallment.kind === 'too_large') {
        errors.push({ field: 'installment', message: TOO_LARGE_ERROR });
      } else if (pInstallment.kind !== 'valid' || (pInstallment.value ?? 0) <= 0) {
        errors.push({
          field: 'installment',
          message: 'Cicilan per periode harus lebih dari 0.',
        });
      }
    }

    if (errors.length === 0 && parsedInput.tenor !== null) {
      const netReceived =
        parsedInput.cashReceived !== null
          ? parsedInput.cashReceived
          : (parsedInput.itemPrice ?? 0) - upfrontFee;

      if (netReceived <= 0) {
        errors.push({
          field: 'upfrontFee',
          message: 'Dana bersih yang diterima (harga dikurangi biaya awal) harus lebih dari 0.',
        });
      }

      const baseAmount =
        parsedInput.cashReceived !== null
          ? parsedInput.cashReceived
          : (parsedInput.itemPrice ?? 0);
      const totalPaid = usesSinglePayment
        ? (parsedInput.cashReceived !== null ? 0 : upfrontFee) +
          (parsedInput.totalRepayment ?? 0)
        : upfrontFee + parsedInput.tenor * ((parsedInput.installment ?? 0) + recurringFee);

      return {
        parsedInput,
        errors,
        needsLessThanPriceConfirmation: errors.length === 0 && totalPaid < baseAmount,
        previewTotalPaid: totalPaid,
        previewBaseAmount: baseAmount,
      };
    }

    return {
      parsedInput,
      errors,
      needsLessThanPriceConfirmation: false,
      previewTotalPaid: null,
      previewBaseAmount: null,
    };
  }

  // Monthly installment validation
  if (pItemPrice.kind === 'too_large') {
    errors.push({ field: 'itemPrice', message: TOO_LARGE_ERROR });
  } else if (pItemPrice.kind !== 'valid' || (pItemPrice.value ?? 0) <= 0) {
    errors.push({
      field: 'itemPrice',
      message: 'Harga barang atau pokok pinjaman harus lebih dari 0.',
    });
  }

  if (pInstallment.kind === 'too_large') {
    errors.push({ field: 'installment', message: TOO_LARGE_ERROR });
  } else if (pInstallment.kind !== 'valid' || (pInstallment.value ?? 0) <= 0) {
    errors.push({
      field: 'installment',
      message: 'Cicilan per bulan harus lebih dari 0.',
    });
  }

  if (
    errors.length === 0 &&
    parsedInput.itemPrice !== null &&
    parsedInput.tenor !== null &&
    parsedInput.installment !== null
  ) {
    const netReceived = parsedInput.itemPrice - upfrontFee;
    if (netReceived <= 0) {
      errors.push({
        field: 'upfrontFee',
        message: 'Dana bersih (harga dikurangi biaya awal) harus lebih dari 0.',
      });
    }
    const totalPaid = upfrontFee + parsedInput.tenor * (parsedInput.installment + recurringFee);
    return {
      parsedInput,
      errors,
      needsLessThanPriceConfirmation:
        errors.length === 0 && totalPaid < parsedInput.itemPrice,
      previewTotalPaid: totalPaid,
      previewBaseAmount: parsedInput.itemPrice,
    };
  }

  return {
    parsedInput,
    errors,
    needsLessThanPriceConfirmation: false,
    previewTotalPaid: null,
    previewBaseAmount: null,
  };
}

export function validateOfferInput(input: OfferInput): ValidationCheck {
  const errors: ValidationIssue[] = [];
  const tenorUnit: TenorUnit = input.tenorUnit ?? 'month';
  const isSingleOrDaily = Boolean(input.singlePayment) || tenorUnit === 'day';

  const upfrontFee = input.upfrontFee ?? 0;
  const recurringFee = input.recurringFee ?? 0;

  if (upfrontFee < 0) {
    errors.push({ field: 'upfrontFee', message: 'Biaya awal tidak boleh negatif.' });
  } else if (upfrontFee > MAX_OFFER_AMOUNT) {
    errors.push({ field: 'upfrontFee', message: TOO_LARGE_ERROR });
  }
  if (recurringFee < 0) {
    errors.push({ field: 'recurringFee', message: 'Biaya rutin tidak boleh negatif.' });
  } else if (recurringFee > MAX_OFFER_AMOUNT) {
    errors.push({ field: 'recurringFee', message: TOO_LARGE_ERROR });
  }

  if (input.tenor === null || !Number.isInteger(input.tenor)) {
    errors.push({
      field: 'tenor',
      message: 'Tenor wajib berupa bilangan bulat positif.',
    });
  } else if (tenorUnit === 'month' && (input.tenor < 1 || input.tenor > 360)) {
    errors.push({
      field: 'tenor',
      message: 'Tenor bulanan harus antara 1 sampai 360 bulan.',
    });
  } else if (tenorUnit === 'day' && (input.tenor < 1 || input.tenor > 365)) {
    errors.push({
      field: 'tenor',
      message: 'Tenor harian harus antara 1 sampai 365 hari.',
    });
  }

  if (isSingleOrDaily) {
    const hasCash = input.cashReceived !== null && input.cashReceived > 0;
    const hasPrice = input.itemPrice !== null && input.itemPrice > 0;

    if (!hasCash && !hasPrice) {
      errors.push({
        field: 'cashReceived',
        message: 'Isi dana diterima atau harga barang dengan angka lebih dari 0.',
      });
    }
    if (input.cashReceived !== null && input.cashReceived <= 0) {
      errors.push({
        field: 'cashReceived',
        message: 'Dana diterima harus lebih dari 0.',
      });
    } else if (input.cashReceived !== null && input.cashReceived > MAX_OFFER_AMOUNT) {
      errors.push({ field: 'cashReceived', message: TOO_LARGE_ERROR });
    }
    if (input.itemPrice !== null && input.itemPrice <= 0) {
      errors.push({
        field: 'itemPrice',
        message: 'Harga barang atau pokok pinjaman harus lebih dari 0.',
      });
    } else if (input.itemPrice !== null && input.itemPrice > MAX_OFFER_AMOUNT) {
      errors.push({ field: 'itemPrice', message: TOO_LARGE_ERROR });
    }

    const usesSinglePayment = Boolean(input.singlePayment) || input.totalRepayment !== null;
    if (usesSinglePayment) {
      if (input.totalRepayment === null || input.totalRepayment <= 0) {
        errors.push({
          field: 'totalRepayment',
          message: 'Total pelunasan harus lebih dari 0.',
        });
      } else if (input.totalRepayment > MAX_OFFER_AMOUNT) {
        errors.push({ field: 'totalRepayment', message: TOO_LARGE_ERROR });
      }
    } else if (input.installment === null || input.installment <= 0) {
      errors.push({
        field: 'installment',
        message: 'Cicilan per periode harus lebih dari 0.',
      });
    } else if (input.installment > MAX_OFFER_AMOUNT) {
      errors.push({ field: 'installment', message: TOO_LARGE_ERROR });
    }

    if (errors.length === 0 && input.tenor !== null) {
      const netReceived =
        input.cashReceived !== null
          ? input.cashReceived
          : (input.itemPrice ?? 0) - upfrontFee;

      if (netReceived <= 0) {
        errors.push({
          field: 'upfrontFee',
          message: 'Dana bersih yang diterima (harga dikurangi biaya awal) harus lebih dari 0.',
        });
      }

      const baseAmount =
        input.cashReceived !== null ? input.cashReceived : (input.itemPrice ?? 0);
      const totalPaid = usesSinglePayment
        ? (input.cashReceived !== null ? 0 : upfrontFee) + (input.totalRepayment ?? 0)
        : upfrontFee + input.tenor * ((input.installment ?? 0) + recurringFee);

      return {
        errors,
        needsLessThanPriceConfirmation: errors.length === 0 && totalPaid < baseAmount,
        previewTotalPaid: totalPaid,
        previewBaseAmount: baseAmount,
      };
    }

    return {
      errors,
      needsLessThanPriceConfirmation: false,
      previewTotalPaid: null,
      previewBaseAmount: null,
    };
  }

  // Monthly installment validation
  if (input.itemPrice === null || input.itemPrice <= 0) {
    errors.push({
      field: 'itemPrice',
      message: 'Harga barang atau pokok pinjaman harus lebih dari 0.',
    });
  } else if (input.itemPrice > MAX_OFFER_AMOUNT) {
    errors.push({ field: 'itemPrice', message: TOO_LARGE_ERROR });
  }
  if (input.installment === null || input.installment <= 0) {
    errors.push({
      field: 'installment',
      message: 'Cicilan per bulan harus lebih dari 0.',
    });
  } else if (input.installment > MAX_OFFER_AMOUNT) {
    errors.push({ field: 'installment', message: TOO_LARGE_ERROR });
  }

  if (errors.length === 0 && input.itemPrice !== null && input.tenor !== null && input.installment !== null) {
    const netReceived = input.itemPrice - upfrontFee;
    if (netReceived <= 0) {
      errors.push({
        field: 'upfrontFee',
        message: 'Dana bersih (harga dikurangi biaya awal) harus lebih dari 0.',
      });
    }
    const totalPaid = upfrontFee + input.tenor * (input.installment + recurringFee);
    return {
      errors,
      needsLessThanPriceConfirmation: errors.length === 0 && totalPaid < input.itemPrice,
      previewTotalPaid: totalPaid,
      previewBaseAmount: input.itemPrice,
    };
  }

  return {
    errors,
    needsLessThanPriceConfirmation: false,
    previewTotalPaid: null,
    previewBaseAmount: null,
  };
}

export function calculateOffer(input: OfferInput): CalculationResult {
  const tenorUnit: TenorUnit = input.tenorUnit ?? 'month';
  const tenor = input.tenor ?? 1;
  const upfrontFee = input.upfrontFee ?? 0;
  const recurringFee = input.recurringFee ?? 0;
  const singlePayment = Boolean(input.singlePayment);

  const isSingleOrDaily = singlePayment || tenorUnit === 'day';

  if (isSingleOrDaily) {
    const usesSinglePayment = singlePayment || input.totalRepayment !== null;
    const baseAmount =
      input.cashReceived !== null ? input.cashReceived : (input.itemPrice ?? 0);
    const netReceived =
      input.cashReceived !== null
        ? input.cashReceived
        : (input.itemPrice ?? 0) - upfrontFee;

    const schedule: ScheduleRow[] = [];
    const cashOutflows: Array<{ period: number; amount: number }> = [];

    if (usesSinglePayment) {
      const repayment = input.totalRepayment ?? 0;
      const totalPaid =
        (input.cashReceived !== null ? 0 : upfrontFee) + repayment;
      const extraCost = totalPaid - baseAmount;

      if (upfrontFee > 0 && input.cashReceived === null) {
        schedule.push({
          period: 0,
          label: 'Awal (Biaya di muka)',
          basePayment: 0,
          recurringFee: upfrontFee,
          totalPayment: upfrontFee,
          cashFlow: netReceived,
        });
      }

      const periodLabel = tenorUnit === 'day' ? `Hari ke-${tenor}` : `Bulan ke-${tenor}`;
      schedule.push({
        period: tenor,
        label: periodLabel,
        basePayment: repayment,
        recurringFee: 0,
        totalPayment: repayment,
        cashFlow: -repayment,
      });
      cashOutflows.push({ period: tenor, amount: repayment });

      const r = solveRateByBisection(netReceived, cashOutflows);
      const effectiveRaw =
        tenorUnit === 'day' ? Math.pow(1 + r, 365) - 1 : Math.pow(1 + r, 12) - 1;
      const effectivePct = effectiveRaw * 100;
      const dailyRatePct =
        tenorUnit === 'day' ? r * 100 : (Math.pow(1 + r, 1 / 30) - 1) * 100;
      const nominalAnnualRatePct = tenorUnit === 'month' ? r * 12 * 100 : null;

      const assumptions: string[] = [
        input.cashReceived !== null
          ? 'Arus kas awal (t=0) menggunakan dana bersih yang diterima secara langsung.'
          : 'Biaya di muka dikurangkan dari nilai pokok/harga pada saat pencairan (t=0).',
        tenorUnit === 'day'
          ? 'Suku bunga harian diselesaikan dari arus kas menggunakan metode biseksi, lalu disetahunkan dengan (1 + r)^365 - 1.'
          : 'Suku bunga per periode diselesaikan dari arus kas menggunakan metode biseksi.',
        'Perhitungan mengasumsikan pelunasan tepat waktu tanpa denda keterlambatan.',
      ];

      return {
        mode: 'single_or_daily',
        baseAmount,
        netReceived,
        upfrontFee,
        recurringFee,
        tenor,
        tenorUnit,
        singlePayment: true,
        installmentPerPeriod: null,
        periodicPayment: repayment,
        totalPaid,
        extraCost,
        perPeriodRate: r,
        perPeriodRatePct: r * 100,
        nominalAnnualRatePct,
        effectiveAnnualRatePct: effectivePct,
        effectiveOver1000Pct: effectivePct > 1000,
        dailyRatePct,
        schedule,
        assumptions,
        lateFeeNote: input.lateFeeNote?.trim() || null,
      };
    }

    // Day-based multi-installment fallback
    const installment = input.installment ?? 0;
    const periodicPayment = installment + recurringFee;
    const totalPaid = upfrontFee + tenor * periodicPayment;
    const extraCost = totalPaid - baseAmount;

    if (upfrontFee > 0 && input.cashReceived === null) {
      schedule.push({
        period: 0,
        label: 'Awal (Biaya di muka)',
        basePayment: 0,
        recurringFee: upfrontFee,
        totalPayment: upfrontFee,
        cashFlow: netReceived,
      });
    }

    for (let t = 1; t <= tenor; t++) {
      schedule.push({
        period: t,
        label: `Hari ke-${t}`,
        basePayment: installment,
        recurringFee,
        totalPayment: periodicPayment,
        cashFlow: -periodicPayment,
      });
      cashOutflows.push({ period: t, amount: periodicPayment });
    }

    const r = solveRateByBisection(netReceived, cashOutflows);
    const effectivePct = (Math.pow(1 + r, 365) - 1) * 100;

    return {
      mode: 'single_or_daily',
      baseAmount,
      netReceived,
      upfrontFee,
      recurringFee,
      tenor,
      tenorUnit: 'day',
      singlePayment: false,
      installmentPerPeriod: installment,
      periodicPayment,
      totalPaid,
      extraCost,
      perPeriodRate: r,
      perPeriodRatePct: r * 100,
      nominalAnnualRatePct: null,
      effectiveAnnualRatePct: effectivePct,
      effectiveOver1000Pct: effectivePct > 1000,
      dailyRatePct: r * 100,
      schedule,
      assumptions: [
        input.cashReceived !== null
          ? 'Arus kas awal (t=0) menggunakan dana bersih yang diterima.'
          : 'Biaya di muka dikurangkan dari nilai pokok/harga pada saat pencairan (t=0).',
        'Suku bunga harian diselesaikan dari arus kas menggunakan metode biseksi, lalu disetahunkan dengan (1 + r)^365 - 1.',
        'Perhitungan mengasumsikan seluruh pembayaran dilakukan tepat waktu tanpa denda.',
      ],
      lateFeeNote: input.lateFeeNote?.trim() || null,
    };
  }

  // Monthly installment mode
  const price = input.itemPrice ?? 0;
  const installment = input.installment ?? 0;
  const netReceived = price - upfrontFee;
  const periodicPayment = installment + recurringFee;
  const totalPaid = upfrontFee + tenor * periodicPayment;
  const extraCost = totalPaid - price;

  const schedule: ScheduleRow[] = [];
  const cashOutflows: Array<{ period: number; amount: number }> = [];

  if (upfrontFee > 0) {
    schedule.push({
      period: 0,
      label: 'Awal (Biaya di muka)',
      basePayment: 0,
      recurringFee: upfrontFee,
      totalPayment: upfrontFee,
      cashFlow: netReceived,
    });
  }

  for (let t = 1; t <= tenor; t++) {
    schedule.push({
      period: t,
      label: `Bulan ke-${t}`,
      basePayment: installment,
      recurringFee,
      totalPayment: periodicPayment,
      cashFlow: -periodicPayment,
    });
    cashOutflows.push({ period: t, amount: periodicPayment });
  }

  const r = solveRateByBisection(netReceived, cashOutflows);
  const nominalAnnualRatePct = r * 12 * 100;
  const effectiveAnnualRatePct = (Math.pow(1 + r, 12) - 1) * 100;

  const assumptions: string[] = [
    'Biaya awal di muka dikurangkan dari nilai yang diterima pada periode awal (t=0).',
    'Tingkat bunga per bulan diselesaikan dari arus kas bersih menggunakan metode biseksi.',
    'Bunga nominal tahunan dihitung sebagai 12 × bunga per bulan; bunga efektif tahunan dihitung sebagai (1 + r)^12 - 1.',
  ];
  if (recurringFee > 0) {
    assumptions.push(
      'Biaya rutin per periode digabungkan ke dalam total pembayaran cicilan tiap bulan.',
    );
  }
  assumptions.push(
    'Jadwal mengasumsikan pembayaran tepat waktu tanpa denda keterlambatan.',
  );

  return {
    mode: 'monthly_installment',
    baseAmount: price,
    netReceived,
    upfrontFee,
    recurringFee,
    tenor,
    tenorUnit: 'month',
    singlePayment: false,
    installmentPerPeriod: installment,
    periodicPayment,
    totalPaid,
    extraCost,
    perPeriodRate: r,
    perPeriodRatePct: r * 100,
    nominalAnnualRatePct,
    effectiveAnnualRatePct,
    effectiveOver1000Pct: effectiveAnnualRatePct > 1000,
    dailyRatePct: null,
    schedule,
    assumptions,
    lateFeeNote: input.lateFeeNote?.trim() || null,
  };
}
