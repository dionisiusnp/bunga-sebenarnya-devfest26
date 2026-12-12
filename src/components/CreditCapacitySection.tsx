import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Calculator,
  ChevronDown,
  Info,
  Plus,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import { InfoPopover } from './InfoPopover.tsx';
import { ScrollableTableContainer } from './ScrollableTableContainer.tsx';
import {
  buildDeterministicCapacitySummary,
  calculateCreditCapacity,
  CAPACITY_SCENARIOS,
  CREDIT_TYPES,
  formatCapacityInput,
  MAX_CREDIT_ROWS,
  MAX_NAME_LENGTH,
  truncateCreditName,
  type CapacityCalculationResult,
  type CapacityFormState,
  type CapacityScenario,
  type CapacitySummaryPayload,
  type CapacityValidationResult,
  type CreditRowInput,
  type CreditType,
} from '../lib/capacity.ts';
import { formatRupiah, getAdaptiveNumericSizeClass } from '../lib/format.ts';

interface CreditCapacitySectionProps {
  prefillOffer: {
    amount: number;
    isSinglePayment: boolean;
    nonce: number;
  } | null;
  loadScenarioRequest?: {
    scenarioId: CapacityScenario['id'];
    scrollToResult?: boolean;
    nonce: number;
  } | null;
}

const EMPTY_CAPACITY_STATE: CapacityFormState = {
  incomeRaw: '',
  credits: [],
  offerRaw: '',
  offerIsSinglePayment: false,
};

function createEmptyRow(): CreditRowInput {
  return {
    id: `row-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    name: '',
    type: 'Lainnya',
    installmentRaw: '',
    remainingMonthsRaw: '',
  };
}

export function CreditCapacitySection({
  prefillOffer,
  loadScenarioRequest,
}: CreditCapacitySectionProps) {
  const [formState, setFormState] = useState<CapacityFormState>(EMPTY_CAPACITY_STATE);
  const [validation, setValidation] = useState<CapacityValidationResult | null>(null);
  const [result, setResult] = useState<CapacityCalculationResult | null>(null);
  const [summary, setSummary] = useState<string | null>(null);
  const [summaryLoading, setSummaryLoading] = useState(false);
  const [rowLimitBanner, setRowLimitBanner] = useState<string | null>(null);
  const [scenarioMenuOpen, setScenarioMenuOpen] = useState(false);

  const summaryAbortRef = useRef<AbortController | null>(null);
  const scenarioMenuRef = useRef<HTMLDivElement | null>(null);
  const resultAnchorRef = useRef<HTMLDivElement | null>(null);
  const lastPrefillNonceRef = useRef<number>(0);
  const lastScenarioNonceRef = useRef<number>(0);

  // Close scenario dropdown on outside click or Escape
  useEffect(() => {
    const handleOutside = (e: PointerEvent) => {
      if (
        scenarioMenuRef.current &&
        !scenarioMenuRef.current.contains(e.target as Node)
      ) {
        setScenarioMenuOpen(false);
      }
    };
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setScenarioMenuOpen(false);
      }
    };
    document.addEventListener('pointerdown', handleOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('pointerdown', handleOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, []);

  // Pre-fill offer obligation when user clicks "Cek kapasitas kredit dengan tawaran ini"
  useEffect(() => {
    if (!prefillOffer || prefillOffer.nonce === lastPrefillNonceRef.current) {
      return;
    }
    lastPrefillNonceRef.current = prefillOffer.nonce;
    const roundedOffer = Math.max(0, Math.round(prefillOffer.amount));
    const nextState: CapacityFormState = {
      ...formState,
      offerRaw: String(roundedOffer),
      offerIsSinglePayment: prefillOffer.isSinglePayment,
    };
    setFormState(nextState);
    if (nextState.incomeRaw.trim() !== '') {
      runCapacityCalculation(nextState, false);
    }
  }, [prefillOffer]);

  // Load a specific scenario when triggered from Usage Guide or Demo Stepper
  useEffect(() => {
    if (!loadScenarioRequest || loadScenarioRequest.nonce === lastScenarioNonceRef.current) {
      return;
    }
    lastScenarioNonceRef.current = loadScenarioRequest.nonce;
    const match = CAPACITY_SCENARIOS.find((s) => s.id === loadScenarioRequest.scenarioId);
    if (match) {
      handleSelectScenario(match, Boolean(loadScenarioRequest.scrollToResult));
    }
  }, [loadScenarioRequest]);

  const fetchSummaryNonBlocking = async (computed: CapacityCalculationResult) => {
    summaryAbortRef.current?.abort();
    const controller = new AbortController();
    summaryAbortRef.current = controller;

    const payload: CapacitySummaryPayload = {
      beforePct: computed.beforePct,
      afterPct: computed.afterPct,
      beforePctDisplay: computed.beforePctDisplay,
      afterPctDisplay: computed.afterPctDisplay,
      beforeOver999: computed.beforeOver999,
      afterOver999: computed.afterOver999,
      beforeBandLabel: computed.beforeBandLabel,
      afterBandLabel: computed.afterBandLabel,
      hasOffer: computed.hasOffer,
    };

    const fallback = buildDeterministicCapacitySummary(payload);
    setSummaryLoading(true);
    setSummary(null);

    const timeoutId = window.setTimeout(() => {
      controller.abort();
    }, 10_000);

    try {
      const response = await fetch('/api/capacity-summary', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        signal: controller.signal,
      });

      if (summaryAbortRef.current !== controller) {
        return;
      }

      if (!response.ok) {
        setSummary(fallback);
        return;
      }

      const data = (await response.json()) as { summary?: string };
      setSummary(data.summary?.trim() || fallback);
    } catch {
      if (summaryAbortRef.current === controller) {
        setSummary(fallback);
      }
    } finally {
      window.clearTimeout(timeoutId);
      if (summaryAbortRef.current === controller) {
        setSummaryLoading(false);
      }
    }
  };

  const runCapacityCalculation = (stateToCompute: CapacityFormState, shouldScroll = true) => {
    const { validation: nextVal, result: nextRes } = calculateCreditCapacity(stateToCompute);
    setValidation(nextVal);
    setRowLimitBanner(null);

    if (!nextVal.isValid || !nextRes) {
      summaryAbortRef.current?.abort();
      setResult(null);
      setSummary(null);
      setSummaryLoading(false);
      return;
    }

    setResult(nextRes);
    if (shouldScroll) {
      window.setTimeout(() => {
        resultAnchorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 60);
    }
    void fetchSummaryNonBlocking(nextRes);
  };

  const handleAddRow = () => {
    if (formState.credits.length >= MAX_CREDIT_ROWS) {
      setRowLimitBanner(`Maksimal ${MAX_CREDIT_ROWS} baris kredit berjalan.`);
      return;
    }
    setRowLimitBanner(null);
    setFormState((prev) => ({
      ...prev,
      credits: [...prev.credits, createEmptyRow()],
    }));
  };

  const handleRemoveRow = (id: string) => {
    setRowLimitBanner(null);
    setFormState((prev) => ({
      ...prev,
      credits: prev.credits.filter((r) => r.id !== id),
    }));
  };

  const handleUpdateRow = (id: string, patch: Partial<CreditRowInput>) => {
    setFormState((prev) => ({
      ...prev,
      credits: prev.credits.map((row) => {
        if (row.id !== id) return row;
        const nextRow = { ...row, ...patch };
        if (patch.name !== undefined) {
          nextRow.name = truncateCreditName(patch.name);
        }
        return nextRow;
      }),
    }));
  };

  const handleSelectScenario = (scenario: CapacityScenario, shouldScrollToResult = true) => {
    setScenarioMenuOpen(false);
    const cloned: CapacityFormState = {
      incomeRaw: scenario.state.incomeRaw,
      credits: scenario.state.credits.map((c) => ({ ...c })),
      offerRaw: scenario.state.offerRaw,
      offerIsSinglePayment: scenario.state.offerIsSinglePayment,
    };
    setFormState(cloned);
    runCapacityCalculation(cloned, shouldScrollToResult);
  };

  const handleReset = () => {
    summaryAbortRef.current?.abort();
    summaryAbortRef.current = null;
    setFormState(EMPTY_CAPACITY_STATE);
    setValidation(null);
    setResult(null);
    setSummary(null);
    setSummaryLoading(false);
    setRowLimitBanner(null);
    setScenarioMenuOpen(false);
  };

  const getRowValidation = (id: string) =>
    validation?.rowValidations.find((rv) => rv.id === id);

  const activePct = result ? (result.hasOffer ? result.afterPct : result.beforePct) : 0;
  const activeBarWidth = Math.min(100, Math.max(0, activePct));
  const beforeBarWidth = result ? Math.min(100, Math.max(0, result.beforePct)) : 0;

  return (
    <section
      id="kapasitas-kredit"
      aria-labelledby="kapasitas-heading"
      className="min-w-0 bg-white border border-slate-200 rounded-2xl p-4 sm:p-8 shadow-xs space-y-6"
    >
      {/* Header & Controls */}
      <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-slate-100">
        <div className="space-y-1.5 max-w-2xl min-w-0 flex-1">
          <h2 id="kapasitas-heading" className="text-xl sm:text-2xl font-bold text-slate-900">
            Kapasitas Kredit
          </h2>
          <p className="text-sm text-slate-600 leading-relaxed wrap-anywhere">
            Bandingkan seluruh cicilan kredit bulanan Anda, termasuk tawaran baru, terhadap
            penghasilan bulanan. Semua data hanya diproses di memori browser dan tidak disimpan.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0 max-w-full">
          <div className="relative max-w-full" ref={scenarioMenuRef}>
            <button
              type="button"
              onClick={() => setScenarioMenuOpen((open) => !open)}
              aria-expanded={scenarioMenuOpen}
              aria-haspopup="menu"
              className="min-h-[44px] max-w-full px-4 py-2 rounded-xl border border-slate-300 bg-slate-50 hover:bg-slate-100 text-sm font-semibold text-slate-800 inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
            >
              <span className="truncate">Isi data contoh</span>
              <ChevronDown className="w-4 h-4 text-slate-600 shrink-0" aria-hidden="true" />
            </button>

            {scenarioMenuOpen && (
              <div
                role="menu"
                className="absolute left-0 sm:left-auto sm:right-0 mt-2 w-[min(16rem,calc(100vw-2.5rem))] bg-white border border-slate-200 rounded-xl shadow-lg py-1.5 z-20"
              >
                {CAPACITY_SCENARIOS.map((sc) => (
                  <button
                    key={sc.id}
                    type="button"
                    role="menuitem"
                    onClick={() => handleSelectScenario(sc)}
                    className="w-full min-h-[44px] px-3.5 py-2 text-left text-sm text-slate-800 hover:bg-slate-50 hover:text-teal-800 transition-colors cursor-pointer wrap-anywhere"
                  >
                    {sc.label}
                  </button>
                ))}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={handleReset}
            className="min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-sm font-medium text-slate-700 inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
          >
            <RotateCcw className="w-4 h-4 shrink-0" aria-hidden="true" />
            Reset
          </button>
        </div>
      </div>

      {/* Mandatory General Benchmark Disclaimer */}
      <div className="p-4 rounded-xl border border-slate-200 bg-slate-50 flex items-start gap-3">
        <Info className="w-5 h-5 text-slate-600 shrink-0 mt-0.5" aria-hidden="true" />
        <p className="text-sm text-slate-700 leading-relaxed wrap-anywhere">
          Patokan umum, bukan keputusan kredit. Bank dan penyelenggara pinjaman juga menilai riwayat
          kredit (SLIK), stabilitas penghasilan, dan faktor lain.
        </p>
      </div>

      <form
        className="space-y-6"
        onSubmit={(e) => {
          e.preventDefault();
          runCapacityCalculation(formState, true);
        }}
        noValidate
      >
        {/* 1. Monthly Income & Offer */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-6 space-y-2 min-w-0">
            <div className="flex items-center gap-1">
              <label
                htmlFor="capacity-income"
                className="text-sm font-semibold text-slate-900 wrap-anywhere"
              >
                Penghasilan bulanan bersih (Rp)
              </label>
              <InfoPopover
                label="Penghasilan bulanan bersih"
                description="Uang yang Anda terima tiap bulan setelah potongan. Jika tidak tetap, isi bulan terendah yang biasa Anda terima."
                example="Contoh: Gaji bersih masuk rekening Rp 8.000.000, atau jika penghasilan harian/ojol naik-turun antara Rp 4 jt–7 jt, isi 4.000.000."
              />
            </div>
            <input
              id="capacity-income"
              type="text"
              inputMode="numeric"
              value={formatCapacityInput(formState.incomeRaw)}
              onChange={(e) => {
                setFormState((prev) => ({ ...prev, incomeRaw: e.target.value }));
                setValidation(null);
              }}
              placeholder="Contoh: 8.000.000"
              className={`w-full min-w-0 min-h-[48px] px-3.5 py-2.5 rounded-xl border text-base font-mono tabular-nums text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600/30 focus:border-teal-700 ${
                validation?.incomeError
                  ? 'border-rose-500 bg-rose-50/40'
                  : 'border-slate-300 bg-white'
              }`}
            />
            <p className="text-xs text-slate-600 leading-relaxed wrap-anywhere">
              Uang yang Anda terima tiap bulan setelah potongan. Jika tidak tetap, isi bulan
              terendah yang biasa Anda terima.
            </p>
            {validation?.incomeError && (
              <p role="alert" className="text-xs font-semibold text-rose-700 wrap-anywhere">
                {validation.incomeError}
              </p>
            )}
            {!validation?.incomeError && validation?.incomeWarning && (
              <div
                role="status"
                className="p-3 rounded-xl border border-amber-300 bg-amber-50 text-xs font-medium text-amber-900 flex items-start gap-2 wrap-anywhere"
              >
                <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{validation.incomeWarning}</span>
              </div>
            )}
          </div>

          {/* 2. Separate Block: Tawaran yang sedang dipertimbangkan */}
          <div className="lg:col-span-6 min-w-0 p-4 sm:p-5 rounded-2xl border border-slate-200 bg-slate-50/70 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1 min-w-0">
                <label
                  htmlFor="capacity-offer"
                  className="text-sm font-semibold text-slate-900 wrap-anywhere"
                >
                  Tawaran yang sedang dipertimbangkan (Rp/bulan)
                </label>
                <InfoPopover
                  label="Tawaran yang sedang dipertimbangkan"
                  description="Cicilan per bulan dari tawaran baru, termasuk biaya rutin. Kosongkan jika hanya ingin cek kondisi sekarang."
                  example="Contoh: Cicilan Rp 500.000 ditambah biaya layanan Rp 25.000 per bulan → isi 525.000."
                />
              </div>
            </div>

            <input
              id="capacity-offer"
              type="text"
              inputMode="numeric"
              value={formatCapacityInput(formState.offerRaw)}
              onChange={(e) => {
                setFormState((prev) => ({ ...prev, offerRaw: e.target.value }));
                setValidation(null);
              }}
              placeholder="Kosongkan atau 0 jika hanya cek cicilan saat ini"
              className={`w-full min-w-0 min-h-[48px] px-3.5 py-2.5 rounded-xl border text-base font-mono tabular-nums text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600/30 focus:border-teal-700 ${
                validation?.offerError
                  ? 'border-rose-500 bg-rose-50/40'
                  : 'border-slate-300 bg-white'
              }`}
            />
            <p className="text-xs text-slate-600 leading-relaxed wrap-anywhere">
              Cicilan per bulan dari tawaran baru, termasuk biaya rutin. Kosongkan jika hanya ingin
              cek kondisi sekarang.
            </p>

            <div className="pt-1 border-t border-slate-200/70 space-y-1">
              <div className="flex items-center justify-between gap-2">
                <label className="inline-flex items-center gap-2.5 text-sm font-medium text-slate-800 cursor-pointer min-h-[44px]">
                  <input
                    type="checkbox"
                    checked={formState.offerIsSinglePayment}
                    onChange={(e) =>
                      setFormState((prev) => ({
                        ...prev,
                        offerIsSinglePayment: e.target.checked,
                      }))
                    }
                    className="w-5 h-5 rounded border-slate-300 text-teal-700 focus:ring-teal-600 shrink-0"
                  />
                  <span>Pelunasan sekaligus</span>
                </label>
                <InfoPopover
                  label="Pelunasan sekaligus"
                  description="Centang jika tawaran dibayar sekali; nilainya dihitung penuh di bulan jatuh tempo."
                  example="Contoh: Pinjaman online 14 hari dibayar lunas Rp 1.200.000 sekaligus → centang kotak ini."
                />
              </div>
              <p className="text-xs text-slate-500 leading-relaxed wrap-anywhere">
                Centang jika tawaran dibayar sekali; nilainya dihitung penuh di bulan jatuh tempo.
              </p>
            </div>

            {formState.offerIsSinglePayment && (
              <p className="text-xs font-medium text-amber-900 wrap-anywhere">
                Catatan: dibayar sekali, dihitung penuh di bulan jatuh tempo.
              </p>
            )}
            {validation?.offerError && (
              <p role="alert" className="text-xs font-semibold text-rose-700 wrap-anywhere">
                {validation.offerError}
              </p>
            )}
          </div>
        </div>

        {/* 3. Existing Credits List */}
        <div className="space-y-3 pt-2 border-t border-slate-100 min-w-0">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1">
                <h3 className="text-base font-bold text-slate-900">Daftar kredit berjalan</h3>
                <InfoPopover
                  label="Daftar kredit berjalan"
                  description="Tambahkan semua cicilan yang masih Anda bayar: motor, kartu kredit, paylater, pinjol, dll."
                  example="Contoh: Masukkan cicilan motor Rp 1.100.000/bln dan cicilan kartu kredit Rp 600.000/bln."
                />
              </div>
              <p className="text-xs text-slate-500 leading-relaxed wrap-anywhere">
                Tambahkan semua cicilan yang masih Anda bayar: motor, kartu kredit, paylater,
                pinjol, dll. Maksimal {MAX_CREDIT_ROWS} baris.
              </p>
            </div>

            <button
              type="button"
              onClick={handleAddRow}
              className="min-h-[44px] max-w-full px-4 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-sm font-semibold text-slate-800 inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-4 h-4 text-teal-700 shrink-0" aria-hidden="true" />
              <span>Tambah kredit ({formState.credits.length}/{MAX_CREDIT_ROWS})</span>
            </button>
          </div>

          {(rowLimitBanner || validation?.rowsLimitError) && (
            <div
              role="alert"
              className="p-3 rounded-xl border border-rose-300 bg-rose-50 text-xs font-medium text-rose-900 flex items-center gap-2 wrap-anywhere"
            >
              <AlertCircle className="w-4 h-4 text-rose-700 shrink-0" aria-hidden="true" />
              <span>{rowLimitBanner || validation?.rowsLimitError}</span>
            </div>
          )}

          {formState.credits.length === 0 ? (
            <div className="p-4 rounded-xl border border-dashed border-slate-300 bg-slate-50/60 text-sm text-slate-600 leading-relaxed wrap-anywhere">
              Belum ada kredit berjalan yang diisi. Klik <strong>Tambah kredit</strong> jika Anda
              memiliki cicilan aktif, atau langsung tekan hitung untuk melihat rasio dari tawaran
              baru saja.
            </div>
          ) : (
            <div className="space-y-3">
              {formState.credits.map((row, idx) => {
                const rv = getRowValidation(row.id);
                const rowHasError = Boolean(rv?.hasError);
                return (
                  <div
                    key={row.id}
                    className={`min-w-0 p-4 rounded-xl border transition-colors ${
                      rowHasError
                        ? 'border-rose-400 bg-rose-50/40'
                        : 'border-slate-200 bg-slate-50/40'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-3 min-w-0">
                      <div className="flex items-center gap-1.5 min-w-0 flex-1 text-xs">
                        <span className="font-semibold text-slate-600 shrink-0">
                          Kredit #{idx + 1}
                        </span>
                        {row.name.trim() !== '' && (
                          <>
                            <span aria-hidden="true" className="text-slate-400 shrink-0">
                              ·
                            </span>
                            <span
                              title={row.name}
                              className="min-w-0 truncate font-medium text-slate-800"
                            >
                              {row.name}
                            </span>
                          </>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => handleRemoveRow(row.id)}
                        aria-label={`Hapus baris kredit ${idx + 1}`}
                        className="min-h-[44px] min-w-[44px] px-3 py-2 rounded-lg text-xs font-medium text-slate-600 hover:text-rose-700 hover:bg-rose-50 inline-flex items-center justify-center gap-1 transition-colors cursor-pointer shrink-0 whitespace-nowrap"
                      >
                        <Trash2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        <span>Hapus</span>
                      </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1 mb-1">
                          <label
                            htmlFor={`credit-name-${row.id}`}
                            className="text-xs font-medium text-slate-700 truncate"
                          >
                            Nama kredit
                          </label>
                          <InfoPopover
                            label="Nama kredit"
                            description="Nama bebas, contoh: Motor atau Paylater A."
                            example={`Maksimal ${MAX_NAME_LENGTH} karakter. Contoh: Cicilan Motor, KPR Rumah, atau Paylater A.`}
                          />
                        </div>
                        <input
                          id={`credit-name-${row.id}`}
                          type="text"
                          maxLength={MAX_NAME_LENGTH}
                          value={row.name}
                          title={row.name || undefined}
                          onChange={(e) => handleUpdateRow(row.id, { name: e.target.value })}
                          placeholder="Contoh: Motor / Paylater"
                          className="w-full min-w-0 min-h-[44px] px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm text-slate-900 truncate focus:outline-none focus:ring-2 focus:ring-teal-600/30 focus:border-teal-700"
                        />
                        <p className="mt-1 text-[11px] text-slate-500 leading-relaxed wrap-anywhere">
                          Nama bebas, contoh: Motor atau Paylater A.
                        </p>
                      </div>

                      <div className="min-w-0">
                        <label
                          htmlFor={`credit-type-${row.id}`}
                          className="block text-xs font-medium text-slate-700 mb-1"
                        >
                          Jenis kredit
                        </label>
                        <select
                          id={`credit-type-${row.id}`}
                          value={row.type}
                          onChange={(e) =>
                            handleUpdateRow(row.id, { type: e.target.value as CreditType })
                          }
                          className="w-full min-w-0 min-h-[44px] px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600/30 focus:border-teal-700"
                        >
                          {CREDIT_TYPES.map((t) => (
                            <option key={t} value={t}>
                              {t}
                            </option>
                          ))}
                        </select>
                        <p className="mt-1 text-[11px] text-slate-500 leading-relaxed wrap-anywhere">
                          Pilih kategori kredit yang paling sesuai.
                        </p>
                      </div>

                      <div className="min-w-0">
                        <div className="flex items-center gap-1 mb-1">
                          <label
                            htmlFor={`credit-inst-${row.id}`}
                            className="text-xs font-medium text-slate-700"
                          >
                            Cicilan per bulan (Rp)
                          </label>
                          <InfoPopover
                            label="Cicilan per bulan (kredit)"
                            description="Jumlah yang Anda bayar tiap bulan untuk kredit ini."
                            example="Contoh: Cicilan motor Rp 1.100.000 per bulan → isi 1.100.000."
                          />
                        </div>
                        <input
                          id={`credit-inst-${row.id}`}
                          type="text"
                          inputMode="numeric"
                          value={formatCapacityInput(row.installmentRaw)}
                          onChange={(e) => {
                            handleUpdateRow(row.id, { installmentRaw: e.target.value });
                            setValidation(null);
                          }}
                          placeholder="Contoh: 1.100.000"
                          className={`w-full min-w-0 min-h-[44px] px-3 py-2 rounded-xl border text-sm font-mono tabular-nums text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600/30 focus:border-teal-700 ${
                            rv?.installmentError
                              ? 'border-rose-500 bg-white'
                              : 'border-slate-300 bg-white'
                          }`}
                        />
                        {rv?.installmentError && (
                          <p className="mt-1 text-xs font-semibold text-rose-700 wrap-anywhere">
                            {rv.installmentError}
                          </p>
                        )}
                        {!rv?.installmentError && rv?.installmentHint && (
                          <p className="mt-1 text-xs text-slate-500 wrap-anywhere">
                            {rv.installmentHint}
                          </p>
                        )}
                        <p className="mt-1 text-[11px] text-slate-500 leading-relaxed wrap-anywhere">
                          Jumlah yang Anda bayar tiap bulan untuk kredit ini.
                        </p>
                      </div>

                      <div className="min-w-0">
                        <div className="flex items-center gap-1 mb-1">
                          <label
                            htmlFor={`credit-rem-${row.id}`}
                            className="text-xs font-medium text-slate-700"
                          >
                            Sisa tenor (bulan)
                          </label>
                          <InfoPopover
                            label="Sisa tenor"
                            description="Berapa bulan lagi cicilan ini selesai. Boleh kosong."
                            example="Contoh: Cicilan berjalan masih tersisa 24 bulan → isi 24 (bilangan bulat 0–600)."
                          />
                        </div>
                        <input
                          id={`credit-rem-${row.id}`}
                          type="text"
                          inputMode="numeric"
                          value={row.remainingMonthsRaw}
                          onChange={(e) => {
                            handleUpdateRow(row.id, { remainingMonthsRaw: e.target.value });
                            setValidation(null);
                          }}
                          placeholder="0 - 600"
                          className={`w-full min-w-0 min-h-[44px] px-3 py-2 rounded-xl border text-sm font-mono tabular-nums text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600/30 focus:border-teal-700 ${
                            rv?.remainingMonthsError
                              ? 'border-rose-500 bg-white'
                              : 'border-slate-300 bg-white'
                          }`}
                        />
                        {rv?.remainingMonthsError && (
                          <p className="mt-1 text-xs font-semibold text-rose-700 wrap-anywhere">
                            {rv.remainingMonthsError}
                          </p>
                        )}
                        <p className="mt-1 text-[11px] text-slate-500 leading-relaxed wrap-anywhere">
                          Berapa bulan lagi cicilan ini selesai. Boleh kosong.
                        </p>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Submit Button */}
        <div>
          <button
            type="submit"
            className="w-full sm:w-auto min-h-[48px] px-6 py-3 rounded-xl bg-teal-700 hover:bg-teal-800 active:scale-[0.99] text-white text-base font-semibold inline-flex items-center justify-center gap-2 transition-all cursor-pointer"
          >
            <Calculator className="w-5 h-5 shrink-0" aria-hidden="true" />
            <span>Hitung kapasitas kredit</span>
          </button>
        </div>
      </form>

      {/* Results Block (Rendered immediately without waiting for summary) */}
      {result && (
        <div
          ref={resultAnchorRef}
          className="scroll-mt-20 pt-6 border-t border-slate-200 space-y-6 min-w-0"
        >
          {/* Status notes */}
          {(result.emptyCreditsNote || result.singlePaymentNote) && (
            <div className="space-y-2 wrap-anywhere">
              {result.emptyCreditsNote && (
                <p className="text-sm text-slate-600">{result.emptyCreditsNote}</p>
              )}
              {result.singlePaymentNote && (
                <p className="text-sm font-medium text-amber-900">
                  Tawaran baru: {result.singlePaymentNote}.
                </p>
              )}
            </div>
          )}

          {/* Before / After Hero Percentages & Horizontal Bar */}
          <div className="min-w-0 p-4 sm:p-5 rounded-2xl border border-slate-200 bg-slate-50/70 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="min-w-0">
                <div className="flex items-center gap-1">
                  <p className="text-xs font-medium text-slate-600 wrap-anywhere">
                    Rasio cicilan sebelum tawaran baru
                  </p>
                  <InfoPopover
                    label="Rasio cicilan terhadap penghasilan"
                    description="Berapa persen penghasilan yang habis untuk cicilan."
                    example="Contoh: Cicilan Rp 3.000.000 dari penghasilan Rp 10.000.000 = rasio 30,00%."
                  />
                </div>
                <p
                  className={`mt-1 font-bold font-mono tabular-nums text-slate-900 wrap-anywhere ${getAdaptiveNumericSizeClass(
                    result.beforePctDisplay,
                    'heroLarge',
                  )}`}
                >
                  {result.beforePctDisplay}
                </p>
                <p className="mt-1 text-xs text-slate-700 wrap-anywhere">{result.beforeBandLabel}</p>
              </div>

              <div className="min-w-0">
                <div className="flex items-center gap-1">
                  <p className="text-xs font-medium text-slate-600 wrap-anywhere">
                    {result.hasOffer ? 'Rasio cicilan sesudah tawaran baru' : 'Rasio cicilan aktif'}
                  </p>
                  <InfoPopover
                    label="Rasio cicilan terhadap penghasilan"
                    description="Berapa persen penghasilan yang habis untuk cicilan."
                    example="Membandingkan total cicilan bulanan (termasuk tawaran baru) terhadap penghasilan bersih bulanan."
                  />
                </div>
                <p
                  className={`mt-1 font-bold font-mono tabular-nums wrap-anywhere ${getAdaptiveNumericSizeClass(
                    result.afterPctDisplay,
                    'heroLarge',
                  )} ${
                    result.afterBandId === 'gt_100'
                      ? 'text-rose-700'
                      : result.afterBandId === 'gt_40_100'
                        ? 'text-amber-800'
                        : 'text-teal-800'
                  }`}
                >
                  {result.afterPctDisplay}
                </p>
                <p className="mt-1 text-xs font-medium text-slate-700 wrap-anywhere tabular-nums">
                  {result.afterBandLabel}
                  {result.exceedIncomeRupiah > 0
                    ? ` (melebihi penghasilan sebesar ${formatRupiah(result.exceedIncomeRupiah)})`
                    : ''}
                </p>
              </div>
            </div>

            {/* Horizontal Bar with Markers at 30%, 35%, 40% capped visually at 100% */}
            <div className="pt-2 space-y-2">
              <div className="relative h-5 w-full rounded-full bg-slate-200 overflow-hidden">
                {result.hasOffer ? (
                  <>
                    <div
                      className={`absolute inset-y-0 left-0 transition-all duration-200 ${
                        result.afterBandId === 'gt_100'
                          ? 'bg-rose-600'
                          : result.afterBandId === 'gt_40_100'
                            ? 'bg-amber-500'
                            : 'bg-teal-700'
                      }`}
                      style={{ width: `${activeBarWidth}%` }}
                      aria-label={`Rasio sesudah ${result.afterPctDisplay}`}
                    />
                    <div
                      className="absolute inset-y-0 left-0 bg-slate-900/25 border-r-2 border-slate-900/50"
                      style={{ width: `${beforeBarWidth}%` }}
                      aria-hidden="true"
                    />
                  </>
                ) : (
                  <div
                    className={`absolute inset-y-0 left-0 transition-all duration-200 ${
                      result.beforeBandId === 'gt_100'
                        ? 'bg-rose-600'
                        : result.beforeBandId === 'gt_40_100'
                          ? 'bg-amber-500'
                          : 'bg-teal-700'
                    }`}
                    style={{ width: `${activeBarWidth}%` }}
                    aria-label={`Rasio saat ini ${result.beforePctDisplay}`}
                  />
                )}

                {/* Marker ticks at 30%, 35%, 40% */}
                <div
                  className="absolute inset-y-0 w-0.5 bg-slate-900/60 z-10"
                  style={{ left: '30%' }}
                  aria-hidden="true"
                />
                <div
                  className="absolute inset-y-0 w-0.5 bg-slate-900/60 z-10"
                  style={{ left: '35%' }}
                  aria-hidden="true"
                />
                <div
                  className="absolute inset-y-0 w-0.5 bg-slate-900/60 z-10"
                  style={{ left: '40%' }}
                  aria-hidden="true"
                />
              </div>

              <div className="relative h-5 text-[11px] font-mono tabular-nums text-slate-600">
                <span className="absolute left-0">0%</span>
                <span className="absolute -translate-x-1/2" style={{ left: '30%' }}>
                  30%
                </span>
                <span className="absolute -translate-x-1/2" style={{ left: '35%' }}>
                  35%
                </span>
                <span className="absolute -translate-x-1/2" style={{ left: '40%' }}>
                  40%
                </span>
                <span className="absolute right-0">100%</span>
              </div>
            </div>
          </div>

          {/* Three Benchmark Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {result.benchmarksAfter.map((bm) => (
              <div
                key={bm.pct}
                className="min-w-0 p-4 rounded-xl border border-slate-200 bg-white space-y-2"
              >
                <div className="flex items-baseline justify-between gap-2">
                  <div className="flex items-center gap-1 min-w-0">
                    <h4 className="text-sm font-bold text-slate-900 wrap-anywhere">{bm.label}</h4>
                    <InfoPopover
                      label={`Garis patokan ${bm.pct}%`}
                      description="Patokan umum, bukan keputusan kredit."
                      example={`Batas ${bm.pct}% dipakai sebagai acuan pembanding rasio cicilan terhadap penghasilan [DSR], bukan keputusan persetujuan pinjaman.`}
                    />
                  </div>
                  <span
                    className={`text-xs font-semibold shrink-0 ${
                      bm.isWithinOrEqual ? 'text-teal-800' : 'text-rose-700'
                    }`}
                  >
                    {bm.notAboveText}
                  </span>
                </div>

                <p className="text-xs text-slate-600 leading-relaxed wrap-anywhere">
                  {bm.description}
                </p>

                <div className="pt-2 border-t border-slate-100 text-xs space-y-1">
                  <p className="text-slate-700 wrap-anywhere">
                    Status: <strong className="text-slate-900">{bm.statusText} {bm.pct}%</strong>
                  </p>
                  {bm.isWithinOrEqual ? (
                    <div className="flex items-center justify-between gap-1 text-slate-700">
                      <span className="wrap-anywhere min-w-0">
                        Sisa ruang:{' '}
                        <strong className="font-mono tabular-nums text-slate-900">
                          {formatRupiah(bm.headroomRupiah)}
                        </strong>
                      </span>
                      <InfoPopover
                        label="Sisa ruang"
                        description="Selisih rupiah antara total cicilan dan batas patokan 30/35/40%."
                        example={`Masih ada selisih ${formatRupiah(bm.headroomRupiah)} di bawah garis patokan ${bm.pct}%.`}
                      />
                    </div>
                  ) : (
                    <div className="flex items-center justify-between gap-1 text-rose-800">
                      <span className="wrap-anywhere min-w-0">
                        Kelebihan:{' '}
                        <strong className="font-mono tabular-nums">
                          {formatRupiah(bm.excessRupiah)}
                        </strong>
                      </span>
                      <InfoPopover
                        label="Kelebihan"
                        description="Selisih rupiah antara total cicilan dan batas patokan 30/35/40%."
                        example={`Total cicilan melewati garis patokan ${bm.pct}% sebesar ${formatRupiah(bm.excessRupiah)}.`}
                      />
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>

          {/* Summary Table */}
          <ScrollableTableContainer
            watchKey={`${result.totalWithOffer}-${result.income}-${result.afterPctDisplay}`}
          >
            <table className="w-full text-left border-collapse text-sm">
              <thead className="bg-slate-50 border-b border-slate-200">
                <tr>
                  <th
                    scope="col"
                    className="sticky left-0 z-20 bg-slate-50 border-r border-slate-200 py-2.5 px-3 sm:px-4 font-semibold text-slate-700 whitespace-nowrap min-w-[165px]"
                  >
                    Komponen Kapasitas Kredit
                  </th>
                  <th
                    scope="col"
                    className="py-2.5 px-3 sm:px-4 font-semibold text-slate-700 text-right whitespace-nowrap"
                  >
                    Nilai
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {[
                  {
                    label: 'Total cicilan berjalan',
                    val: formatRupiah(result.totalExisting),
                    strong: false,
                    danger: false,
                  },
                  {
                    label: 'Tawaran baru',
                    val: formatRupiah(result.offerAmount),
                    strong: false,
                    danger: false,
                  },
                  {
                    label: 'Total dengan tawaran',
                    val: formatRupiah(result.totalWithOffer),
                    strong: true,
                    danger: false,
                  },
                  {
                    label: 'Penghasilan',
                    val: formatRupiah(result.income),
                    strong: false,
                    danger: false,
                  },
                  {
                    label: 'Rasio sebelum',
                    val: result.beforePctDisplay,
                    strong: false,
                    danger: false,
                  },
                  {
                    label: 'Rasio sesudah',
                    val: result.afterPctDisplay,
                    strong: true,
                    danger: false,
                  },
                  ...result.benchmarksAfter.map((bm) => ({
                    label: bm.isWithinOrEqual
                      ? `Sisa ruang di ${bm.pct}%`
                      : `Kelebihan di atas ${bm.pct}%`,
                    val: bm.isWithinOrEqual
                      ? formatRupiah(bm.headroomRupiah)
                      : `+${formatRupiah(bm.excessRupiah)}`,
                    strong: false,
                    danger: !bm.isWithinOrEqual,
                  })),
                ].map((row) => (
                  <tr key={row.label} className="group hover:bg-slate-50/70">
                    <td className="sticky left-0 z-10 bg-white group-hover:bg-slate-50 border-r border-slate-100 py-2.5 px-3 sm:px-4 text-slate-700 whitespace-nowrap">
                      {row.label}
                    </td>
                    <td
                      className={`py-2.5 px-3 sm:px-4 text-right font-mono tabular-nums whitespace-nowrap ${getAdaptiveNumericSizeClass(
                        row.val,
                        'table',
                      )} ${
                        row.danger
                          ? 'font-medium text-rose-700'
                          : row.strong
                            ? 'font-semibold text-slate-900'
                            : 'font-medium text-slate-900'
                      }`}
                    >
                      {row.val}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </ScrollableTableContainer>

          {/* Neutral Gemini / Template Summary */}
          <div className="min-w-0 p-4 rounded-xl border border-slate-200 bg-slate-50">
            <h3 className="text-sm font-semibold text-slate-900">Ringkasan Kapasitas Kredit</h3>
            {summaryLoading ? (
              <div
                className="mt-2 space-y-2"
                aria-busy="true"
                aria-label="Menyusun ringkasan kapasitas kredit"
              >
                <p className="text-xs text-slate-500">Menyusun ringkasan kapasitas kredit...</p>
                <div className="h-3.5 bg-slate-200 rounded w-full animate-pulse" />
                <div className="h-3.5 bg-slate-200 rounded w-10/12 animate-pulse" />
              </div>
            ) : (
              <p className="mt-2 text-sm text-slate-700 leading-relaxed wrap-anywhere">{summary}</p>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
