export type TenorUnit = 'month' | 'day';

export interface OfferInput {
  itemPrice: number | null;
  cashReceived: number | null;
  tenor: number | null;
  tenorUnit: TenorUnit | null;
  installment: number | null;
  upfrontFee: number | null;
  recurringFee: number | null;
  singlePayment: boolean | null;
  totalRepayment: number | null;
  lateFeeNote: string | null;
}

export interface OfferRawFields {
  itemPrice: string;
  cashReceived: string;
  tenor: string;
  installment: string;
  upfrontFee: string;
  recurringFee: string;
  totalRepayment: string;
}

export interface ScheduleRow {
  period: number;
  label: string;
  basePayment: number;
  recurringFee: number;
  totalPayment: number;
  cashFlow: number;
}

export interface CalculationResult {
  mode: 'monthly_installment' | 'single_or_daily';
  baseAmount: number;
  netReceived: number;
  upfrontFee: number;
  recurringFee: number;
  tenor: number;
  tenorUnit: TenorUnit;
  singlePayment: boolean;
  installmentPerPeriod: number | null;
  periodicPayment: number;
  totalPaid: number;
  extraCost: number;
  perPeriodRate: number;
  perPeriodRatePct: number;
  nominalAnnualRatePct: number | null;
  effectiveAnnualRatePct: number;
  effectiveOver1000Pct: boolean;
  dailyRatePct: number | null;
  schedule: ScheduleRow[];
  assumptions: string[];
  lateFeeNote: string | null;
}

export interface ValidationIssue {
  field: keyof OfferInput | 'general';
  message: string;
}
