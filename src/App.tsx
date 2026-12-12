import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Camera,
  FileEdit,
  HelpCircle,
  Loader2,
  Play,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import { CreditCapacitySection } from './components/CreditCapacitySection.tsx';
import { DemoStepperBar, type DemoStepConfig } from './components/DemoStepperBar.tsx';
import { OfferForm } from './components/OfferForm.tsx';
import { ResultCard } from './components/ResultCard.tsx';
import { UsageGuideModal } from './components/UsageGuideModal.tsx';
import {
  calculateOffer,
  EMPTY_RAW_FIELDS,
  offerInputToRawFields,
  SAMPLE_OFFER,
  validateOfferForm,
} from './lib/calculator.ts';
import type { CapacityScenario } from './lib/capacity.ts';
import { OFFER_SCENARIO_GROUPS, type OfferScenario } from './lib/offerScenarios.ts';
import { buildDeterministicSummary } from './lib/summaryGuard.ts';
import type {
  CalculationResult,
  OfferInput,
  OfferRawFields,
  ValidationIssue,
} from './lib/types.ts';

const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024;
const ALLOWED_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);

const EMPTY_OFFER: OfferInput = {
  itemPrice: null,
  cashReceived: null,
  tenor: null,
  tenorUnit: 'month',
  installment: null,
  upfrontFee: null,
  recurringFee: null,
  singlePayment: false,
  totalRepayment: null,
  lateFeeNote: null,
};

const DEMO_STEPS: Array<
  DemoStepConfig & {
    kind: 'offer' | 'capacity';
    scenarioId: string;
  }
> = [
  {
    stepNumber: 1,
    totalSteps: 5,
    kind: 'offer',
    scenarioId: 'P2',
    caption:
      'P2 (Bunga kecil): cicilan Rp 520.000/bln terlihat ringan, bunga efektifnya 14,47%/thn.',
  },
  {
    stepNumber: 2,
    totalSteps: 5,
    kind: 'offer',
    scenarioId: 'P4',
    caption:
      'P4 (Cicilan besar): pokok Rp 10 juta selama 12 bulan, total bayar Rp 12 juta (efektif 41,30%/thn).',
  },
  {
    stepNumber: 3,
    totalSteps: 5,
    kind: 'offer',
    scenarioId: 'P6',
    caption:
      'P6 (Pinjol harian): terima Rp 800 ribu, kembali Rp 1,2 juta di hari ke-14 (di atas 1.000%/thn).',
  },
  {
    stepNumber: 4,
    totalSteps: 5,
    kind: 'capacity',
    scenarioId: 'S1',
    caption:
      'Kapasitas Kredit S1 (Aman): total semua cicilan 18,33% dari penghasilan, masih di bawah patokan 30%.',
  },
  {
    stepNumber: 5,
    totalSteps: 5,
    kind: 'capacity',
    scenarioId: 'S2',
    caption:
      'Kapasitas Kredit S2 (Mepet): setelah tawaran baru rasio naik jadi 40,63%, melewati batas 40%.',
  },
];

function findOfferScenarioById(id: string): OfferScenario | undefined {
  return OFFER_SCENARIO_GROUPS.flatMap((g) => g.items).find((s) => s.id === id);
}

function readFileAsBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== 'string') {
        reject(new Error('Gagal membaca berkas.'));
        return;
      }
      const commaIndex = reader.result.indexOf(',');
      resolve(commaIndex >= 0 ? reader.result.slice(commaIndex + 1) : reader.result);
    };
    reader.onerror = () => reject(new Error('Gagal membaca berkas dari perangkat.'));
    reader.readAsDataURL(file);
  });
}

function isAdviceQuestion(text: string): boolean {
  return /\b(sebaiknya|harus|bagus|layak|ambil|tolak|mending|worth\s*it|saran|rekomendasi|aman|pilih|setuju)\b/i.test(
    text,
  );
}

export default function App() {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const resultSectionRef = useRef<HTMLDivElement | null>(null);
  const capacitySectionRef = useRef<HTMLDivElement | null>(null);
  const summaryAbortRef = useRef<AbortController | null>(null);
  const guideTriggerRef = useRef<HTMLButtonElement | null>(null);

  const [step, setStep] = useState<'home' | 'form'>('home');
  const [sourceLabel, setSourceLabel] = useState<'sample' | 'screenshot' | 'manual'>('manual');
  const [offerInput, setOfferInput] = useState<OfferInput>(EMPTY_OFFER);
  const [rawFields, setRawFields] = useState<OfferRawFields>(EMPTY_RAW_FIELDS);
  const [selectedScenario, setSelectedScenario] = useState<OfferScenario | null>(null);
  const [extracting, setExtracting] = useState(false);
  const [extractError, setExtractError] = useState<string | null>(null);

  const [errors, setErrors] = useState<ValidationIssue[]>([]);
  const [needsConfirmation, setNeedsConfirmation] = useState(false);
  const [previewTotals, setPreviewTotals] = useState<{
    totalPaid: number | null;
    baseAmount: number | null;
  }>({ totalPaid: null, baseAmount: null });

  const [result, setResult] = useState<CalculationResult | null>(null);
  const [summary, setSummary] = useState<string | null>(null);
  const [summaryLoading, setSummaryLoading] = useState(false);

  const [prefillCapacityOffer, setPrefillCapacityOffer] = useState<{
    amount: number;
    isSinglePayment: boolean;
    nonce: number;
  } | null>(null);
  const [loadCapacityScenario, setLoadCapacityScenario] = useState<{
    scenarioId: CapacityScenario['id'];
    scrollToResult?: boolean;
    nonce: number;
  } | null>(null);

  const [adviceQuery, setAdviceQuery] = useState('');
  const [checkedAdviceQuestion, setCheckedAdviceQuestion] = useState<string | null>(null);
  const [adviceEmptyHint, setAdviceEmptyHint] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const [demoStepIndex, setDemoStepIndex] = useState<number | null>(null);

  const clearCalculationState = () => {
    summaryAbortRef.current?.abort();
    summaryAbortRef.current = null;
    setErrors([]);
    setNeedsConfirmation(false);
    setPreviewTotals({ totalPaid: null, baseAmount: null });
    setResult(null);
    setSummary(null);
    setSummaryLoading(false);
  };

  const runCalculation = useCallback(async (input: OfferInput, shouldScroll = true) => {
    summaryAbortRef.current?.abort();
    const controller = new AbortController();
    summaryAbortRef.current = controller;

    const computed = calculateOffer(input);
    const fallbackSummary = buildDeterministicSummary(computed);
    setResult(computed);
    setErrors([]);
    setNeedsConfirmation(false);
    setSummaryLoading(true);
    setSummary(null);

    if (shouldScroll) {
      window.setTimeout(() => {
        resultSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 80);
    }

    const timeoutId = window.setTimeout(() => {
      controller.abort();
    }, 10_000);

    try {
      const response = await fetch('/api/summary', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ result: computed }),
        signal: controller.signal,
      });

      if (summaryAbortRef.current !== controller) {
        return;
      }

      if (!response.ok) {
        setSummary(fallbackSummary);
        return;
      }

      const data = (await response.json()) as { summary?: string };
      setSummary(data.summary?.trim() || fallbackSummary);
    } catch {
      if (summaryAbortRef.current === controller) {
        setSummary(fallbackSummary);
      }
    } finally {
      window.clearTimeout(timeoutId);
      if (summaryAbortRef.current === controller) {
        setSummaryLoading(false);
      }
    }
  }, []);

  const submitOfferFields = useCallback(
    (rawToCheck: OfferRawFields, inputToCheck: OfferInput, shouldScroll = true) => {
      const check = validateOfferForm(rawToCheck, inputToCheck);
      if (check.errors.length > 0) {
        summaryAbortRef.current?.abort();
        summaryAbortRef.current = null;
        setErrors(check.errors);
        setNeedsConfirmation(false);
        setPreviewTotals({ totalPaid: null, baseAmount: null });
        setResult(null);
        setSummary(null);
        setSummaryLoading(false);
        return;
      }

      if (check.needsLessThanPriceConfirmation) {
        summaryAbortRef.current?.abort();
        summaryAbortRef.current = null;
        setErrors([]);
        setNeedsConfirmation(true);
        setPreviewTotals({
          totalPaid: check.previewTotalPaid,
          baseAmount: check.previewBaseAmount,
        });
        setResult(null);
        setSummary(null);
        setSummaryLoading(false);
        return;
      }

      void runCalculation(check.parsedInput, shouldScroll);
    },
    [runCalculation],
  );

  const handleOpenManual = () => {
    clearCalculationState();
    setExtractError(null);
    setOfferInput(EMPTY_OFFER);
    setRawFields(EMPTY_RAW_FIELDS);
    setSelectedScenario(null);
    setSourceLabel('manual');
    setStep('form');
  };

  const handleUseSample = () => {
    clearCalculationState();
    setExtractError(null);
    setOfferInput({ ...SAMPLE_OFFER });
    setRawFields(offerInputToRawFields(SAMPLE_OFFER));
    setSelectedScenario(null);
    setSourceLabel('sample');
    setStep('form');
  };

  const handleReset = () => {
    clearCalculationState();
    setExtractError(null);
    setOfferInput(EMPTY_OFFER);
    setRawFields(EMPTY_RAW_FIELDS);
    setSelectedScenario(null);
    setStep('home');
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleClearManual = () => {
    clearCalculationState();
    setExtractError(null);
    setOfferInput({ ...EMPTY_OFFER, singlePayment: false, tenorUnit: 'month' });
    setRawFields(EMPTY_RAW_FIELDS);
    setSelectedScenario(null);
    setSourceLabel('manual');
  };

  const handleSelectScenario = useCallback(
    (scenario: OfferScenario, shouldScroll = true) => {
      setExtractError(null);
      const nextOffer: OfferInput = {
        ...EMPTY_OFFER,
        singlePayment: scenario.singlePayment,
        tenorUnit: scenario.tenorUnit,
      };
      const nextRaw: OfferRawFields = { ...scenario.rawFields };
      setOfferInput(nextOffer);
      setRawFields(nextRaw);
      setSelectedScenario(scenario);
      setSourceLabel('manual');
      setStep('form');
      submitOfferFields(nextRaw, nextOffer, shouldScroll);
    },
    [submitOfferFields],
  );

  const applyDemoStep = useCallback(
    (index: number) => {
      const target = DEMO_STEPS[index];
      if (!target) return;
      setDemoStepIndex(index);

      if (target.kind === 'offer') {
        const scenario = findOfferScenarioById(target.scenarioId);
        if (scenario) {
          handleSelectScenario(scenario, true);
        }
      } else {
        setLoadCapacityScenario((prev) => ({
          scenarioId: target.scenarioId as CapacityScenario['id'],
          scrollToResult: true,
          nonce: (prev?.nonce ?? 0) + 1,
        }));
      }
    },
    [handleSelectScenario],
  );

  const handleStartDemo = () => {
    setGuideOpen(false);
    applyDemoStep(0);
  };

  const handleExitDemo = useCallback(() => {
    setDemoStepIndex(null);
  }, []);

  // Keyboard navigation during guided demo (ArrowRight, ArrowLeft, Escape)
  useEffect(() => {
    if (demoStepIndex === null || guideOpen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      const active = document.activeElement;
      const isEditingField =
        active instanceof HTMLInputElement ||
        active instanceof HTMLTextAreaElement ||
        active instanceof HTMLSelectElement;

      if (event.key === 'Escape') {
        event.preventDefault();
        handleExitDemo();
        return;
      }

      if (isEditingField) return;

      if (event.key === 'ArrowRight') {
        event.preventDefault();
        if (demoStepIndex < DEMO_STEPS.length - 1) {
          applyDemoStep(demoStepIndex + 1);
        }
      } else if (event.key === 'ArrowLeft') {
        event.preventDefault();
        if (demoStepIndex > 0) {
          applyDemoStep(demoStepIndex - 1);
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [demoStepIndex, guideOpen, applyDemoStep, handleExitDemo]);

  const handleTryOfferP2FromGuide = () => {
    const p2 = findOfferScenarioById('P2');
    setGuideOpen(false);
    if (p2) {
      handleSelectScenario(p2, true);
    }
  };

  const handleTryCapacityS2FromGuide = () => {
    setGuideOpen(false);
    setLoadCapacityScenario((prev) => ({
      scenarioId: 'S2',
      scrollToResult: false,
      nonce: (prev?.nonce ?? 0) + 1,
    }));
    window.setTimeout(() => {
      capacitySectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 60);
  };

  const handleFileSelected = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setExtractError(null);

    if (!ALLOWED_TYPES.has(file.type)) {
      setExtractError(
        'Format berkas ditolak. Unggah tangkapan layar berformat JPG, PNG, atau WebP.',
      );
      event.target.value = '';
      return;
    }

    if (file.size > MAX_FILE_SIZE_BYTES) {
      setExtractError(
        'Ukuran berkas melebihi batas 5 MB. Kompres atau potong gambar terlebih dahulu.',
      );
      event.target.value = '';
      return;
    }

    clearCalculationState();
    setExtracting(true);

    try {
      const imageBase64 = await readFileAsBase64(file);
      const response = await fetch('/api/extract', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageBase64,
          mimeType: file.type,
        }),
      });

      const payload = (await response.json()) as {
        extracted?: OfferInput;
        error?: string;
      };

      if (!response.ok || !payload.extracted) {
        setExtractError(
          payload.error ||
            'Gagal membaca angka dari tangkapan layar. Silakan isi data penawaran secara manual.',
        );
        return;
      }

      setOfferInput(payload.extracted);
      setRawFields(offerInputToRawFields(payload.extracted));
      setSelectedScenario(null);
      setSourceLabel('screenshot');
      setStep('form');
    } catch {
      setExtractError(
        'Koneksi ke layanan pembacaan gambar gagal. Silakan isi data penawaran secara manual.',
      );
    } finally {
      setExtracting(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleFormChange = (nextValue: OfferInput, nextRaw: OfferRawFields) => {
    setOfferInput(nextValue);
    setRawFields(nextRaw);
    if (errors.length > 0 || needsConfirmation) {
      setErrors([]);
      setNeedsConfirmation(false);
    }
  };

  const handleSubmitForm = () => {
    submitOfferFields(rawFields, offerInput, true);
  };

  const handleConfirmLessThanPrice = () => {
    const check = validateOfferForm(rawFields, offerInput);
    if (check.errors.length > 0) {
      setErrors(check.errors);
      setNeedsConfirmation(false);
      setResult(null);
      return;
    }
    void runCalculation(check.parsedInput, true);
  };

  const runAdviceCheck = (rawText: string) => {
    const trimmed = rawText.trim();
    if (!trimmed) {
      setCheckedAdviceQuestion(null);
      setAdviceEmptyHint(true);
      return;
    }
    setAdviceEmptyHint(false);
    setCheckedAdviceQuestion(trimmed);
  };

  const handleAdviceCheckSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    runAdviceCheck(adviceQuery);
  };

  const handleCheckCapacityFromOffer = (computed: CalculationResult) => {
    setPrefillCapacityOffer((prev) => ({
      amount: computed.periodicPayment,
      isSinglePayment: computed.singlePayment,
      nonce: (prev?.nonce ?? 0) + 1,
    }));
    window.setTimeout(() => {
      capacitySectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 50);
  };

  const activeDemoStep = demoStepIndex !== null ? DEMO_STEPS[demoStepIndex] : null;

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      {/* Compact Top Bar (3 zones) */}
      <header className="sticky top-0 z-30 min-h-14 bg-white/90 backdrop-blur-md border-b border-slate-200">
        <div className="max-w-6xl mx-auto min-h-14 px-3 sm:px-6 py-1.5 flex flex-wrap items-center justify-between gap-2 sm:gap-6">
          <a
            href="#kalkulator"
            onClick={(e) => {
              e.preventDefault();
              handleReset();
            }}
            className="text-sm min-[375px]:text-base sm:text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            Bunga Sebenarnya
          </a>

          <nav
            aria-label="Navigasi utama"
            className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600"
          >
            <a
              href="#kalkulator"
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              Kalkulator
            </a>
            <a
              href="#kapasitas-kredit"
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              Kapasitas Kredit
            </a>
            <a
              href="#cara-kerja"
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              Cara Kerja
            </a>
            <a
              href="#batas-alat"
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              Batas Alat
            </a>
          </nav>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={handleStartDemo}
              className="min-h-[44px] px-2.5 sm:px-3.5 py-2 text-[11px] min-[375px]:text-xs sm:text-sm font-semibold text-teal-900 border border-teal-700 bg-teal-50 hover:bg-teal-100 rounded-xl inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Play className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Demo otomatis</span>
            </button>
            <button
              type="button"
              onClick={handleUseSample}
              className="min-h-[44px] px-2.5 sm:px-4 py-2 text-[11px] min-[375px]:text-xs sm:text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Coba contoh
            </button>
          </div>
        </div>
      </header>

      <main
        id="kalkulator"
        className={`flex-1 max-w-6xl w-full min-w-0 mx-auto px-4 sm:px-6 pt-6 sm:pt-10 space-y-8 ${
          activeDemoStep ? 'pb-44 sm:pb-32' : 'pb-24'
        }`}
      >
        {/* Privacy & Disclaimer Notice */}
        <div className="min-w-0 bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 flex items-start gap-3">
          <ShieldAlert className="w-5 h-5 text-teal-800 shrink-0 mt-0.5" aria-hidden="true" />
          <p className="text-sm sm:text-base font-medium text-slate-800 leading-relaxed wrap-anywhere min-w-0">
            Alat hitung, bukan saran keuangan. Potong nama dan nomor sebelum mengunggah.
          </p>
        </div>

        {step === 'home' ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left / Main Choice Card */}
            <section className="lg:col-span-7 min-w-0 bg-white border border-slate-200 rounded-2xl p-4 sm:p-8 shadow-xs space-y-6">
              <div className="space-y-2 min-w-0">
                <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 wrap-anywhere">
                  Lihat biaya dan bunga asli dari penawaran cicilan atau pinjaman
                </h1>
                <p className="text-sm sm:text-base text-slate-600 leading-relaxed max-w-2xl wrap-anywhere">
                  Unggah tangkapan layar penawaran cicilan, paylater, atau pinjaman online, atau
                  masukkan angkanya langsung untuk melihat total yang dibayar dan bunga efektif
                  tahunannya.
                </p>
              </div>

              {/* Hidden File Input */}
              <input
                ref={fileInputRef}
                type="file"
                accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
                onChange={handleFileSelected}
                className="sr-only"
                id="screenshot-upload"
              />

              {/* Two Primary Choices */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <button
                  type="button"
                  disabled={extracting}
                  onClick={() => fileInputRef.current?.click()}
                  className="min-w-0 min-h-[124px] p-5 rounded-2xl border border-teal-700 bg-teal-700 hover:bg-teal-800 active:scale-[0.99] text-white text-left flex flex-col justify-between gap-3 transition-all cursor-pointer disabled:opacity-70"
                >
                  <div className="flex items-center justify-between gap-2 w-full min-w-0">
                    {extracting ? (
                      <Loader2 className="w-6 h-6 animate-spin shrink-0" aria-hidden="true" />
                    ) : (
                      <Camera className="w-6 h-6 shrink-0" aria-hidden="true" />
                    )}
                    <span className="text-xs font-medium text-teal-100 text-right wrap-anywhere">
                      JPG, PNG, WebP · maks 5 MB
                    </span>
                  </div>
                  <div className="min-w-0">
                    <p className="text-base font-bold wrap-anywhere">
                      {extracting ? 'Membaca gambar...' : 'Unggah tangkapan layar'}
                    </p>
                    <p className="mt-1 text-xs text-teal-100 leading-relaxed wrap-anywhere">
                      Angka diekstrak ke formulir konfirmasi dan gambar tidak disimpan.
                    </p>
                  </div>
                </button>

                <button
                  type="button"
                  disabled={extracting}
                  onClick={handleOpenManual}
                  className="min-w-0 min-h-[124px] p-5 rounded-2xl border border-slate-300 bg-white hover:bg-slate-50 active:scale-[0.99] text-slate-900 text-left flex flex-col justify-between gap-3 transition-all cursor-pointer disabled:opacity-60"
                >
                  <div className="flex items-center justify-between gap-2 w-full min-w-0">
                    <FileEdit className="w-6 h-6 text-slate-700 shrink-0" aria-hidden="true" />
                    <span className="text-xs font-medium text-slate-500">Tanpa gambar</span>
                  </div>
                  <div className="min-w-0">
                    <p className="text-base font-bold wrap-anywhere">Isi manual</p>
                    <p className="mt-1 text-xs text-slate-600 leading-relaxed wrap-anywhere">
                      Ketik harga barang, tenor, cicilan, dan biaya tambahan sendiri.
                    </p>
                  </div>
                </button>
              </div>

              {/* Sample button */}
              <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
                <p className="text-xs sm:text-sm text-slate-600 wrap-anywhere">
                  Ingin langsung menguji cara kerjanya?
                </p>
                <button
                  type="button"
                  onClick={handleUseSample}
                  className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-300 bg-slate-50 hover:bg-slate-100 text-sm font-semibold text-slate-800 inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Sparkles className="w-4 h-4 text-teal-700 shrink-0" aria-hidden="true" />
                  Coba contoh
                </button>
              </div>

              {/* Extraction Error + Manual Fallback */}
              {extractError && (
                <div
                  role="alert"
                  className="p-4 rounded-xl border border-rose-300 bg-rose-50 text-rose-950 space-y-3 wrap-anywhere"
                >
                  <div className="flex items-start gap-2.5">
                    <AlertCircle className="w-5 h-5 text-rose-700 shrink-0 mt-0.5" aria-hidden="true" />
                    <div className="text-sm leading-relaxed min-w-0">
                      <p className="font-semibold">Tidak dapat memproses gambar</p>
                      <p className="mt-1">{extractError}</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleOpenManual}
                    className="min-h-[44px] px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-medium transition-colors cursor-pointer"
                  >
                    Lanjut isi manual
                  </button>
                </div>
              )}
            </section>

            {/* Right / Reference & Method Overview */}
            <aside
              id="cara-kerja"
              className="lg:col-span-5 min-w-0 bg-white border border-slate-200 rounded-2xl p-4 sm:p-6 space-y-5"
            >
              <h2 className="text-lg font-bold text-slate-900">Yang Anda dapatkan</h2>
              <ol className="space-y-4 text-sm text-slate-600 leading-relaxed wrap-anywhere">
                <li>
                  <span className="font-semibold text-slate-900 block">
                    01. Konfirmasi angka sebelum hitung
                  </span>
                  Kolom kosong ditandai jelas agar Anda bisa memeriksa biaya admin, biaya rutin,
                  dan tenor sebelum kalkulasi dijalankan.
                </li>
                <li>
                  <span className="font-semibold text-slate-900 block">
                    02. Hitungan matematis deterministik
                  </span>
                  Suku bunga dihitung dari arus kas bersih (bukan tebakan) menggunakan metode
                  biseksi, termasuk pengurangan biaya awal di muka.
                </li>
                <li>
                  <span className="font-semibold text-slate-900 block">
                    03. Jadwal pembayaran lengkap &amp; fakta netral
                  </span>
                  Menampilkan total pembayaran, selisih biaya dalam Rupiah, bunga nominal dan
                  efektif tahunan, serta tabel pembayaran per periode.
                </li>
              </ol>
            </aside>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-6 min-w-0 space-y-4">
              {/* Allow quick re-upload from form view too */}
              <input
                ref={fileInputRef}
                type="file"
                accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
                onChange={handleFileSelected}
                className="sr-only"
                id="screenshot-reupload"
              />
              {extractError && (
                <div
                  role="alert"
                  className="p-4 rounded-xl border border-rose-300 bg-rose-50 text-rose-950 flex items-start gap-2.5 text-sm wrap-anywhere"
                >
                  <AlertCircle className="w-5 h-5 text-rose-700 shrink-0 mt-0.5" aria-hidden="true" />
                  <span className="min-w-0">{extractError}</span>
                </div>
              )}

              <OfferForm
                value={offerInput}
                rawFields={rawFields}
                onChange={handleFormChange}
                onSubmit={handleSubmitForm}
                onConfirmLessThanPrice={handleConfirmLessThanPrice}
                errors={errors}
                needsLessThanPriceConfirmation={needsConfirmation}
                previewTotalPaid={previewTotals.totalPaid}
                previewBaseAmount={previewTotals.baseAmount}
                sourceLabel={sourceLabel}
                onReset={handleReset}
                onUseSample={handleUseSample}
                onSelectScenario={(sc) => handleSelectScenario(sc, true)}
                onClearManual={handleClearManual}
                selectedScenario={selectedScenario}
              />

              <div className="flex flex-wrap items-center justify-between gap-3 px-1">
                <button
                  type="button"
                  disabled={extracting}
                  onClick={() => fileInputRef.current?.click()}
                  className="min-h-[44px] px-3 py-2 text-sm font-medium text-teal-800 hover:text-teal-900 inline-flex items-center gap-2 cursor-pointer"
                >
                  {extracting ? (
                    <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />
                  ) : (
                    <Camera className="w-4 h-4 shrink-0" aria-hidden="true" />
                  )}
                  <span>{extracting ? 'Membaca gambar...' : 'Unggah gambar lain'}</span>
                </button>
              </div>
            </div>

            <div ref={resultSectionRef} className="lg:col-span-6 min-w-0 scroll-mt-20">
              {result ? (
                <ResultCard
                  result={result}
                  summary={summary}
                  summaryLoading={summaryLoading}
                  onCheckCapacity={handleCheckCapacityFromOffer}
                />
              ) : (
                <div className="min-w-0 bg-white border border-slate-200 rounded-2xl p-4 sm:p-6 text-sm text-slate-600 space-y-3 wrap-anywhere">
                  <h2 className="text-lg font-bold text-slate-900">Menunggu tombol Hitung</h2>
                  <p className="leading-relaxed">
                    Periksa angka pada formulir konfirmasi. Perhitungan hanya berjalan setelah Anda
                    menekan tombol <strong className="text-slate-900">Hitung</strong>, atau langsung
                    pilih salah satu dari <strong className="text-slate-900">Pilih skenario contoh</strong>.
                  </p>
                  <p className="text-xs text-slate-500 leading-relaxed">
                    Untuk cicilan bulanan, biaya awal dikurangkan dari dana yang diterima pada
                    periode awal (t=0), sedangkan biaya rutin ditambahkan ke cicilan tiap bulan.
                  </p>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Kapasitas Kredit Section (usable standalone or connected from an offer) */}
        <div ref={capacitySectionRef} className="min-w-0 scroll-mt-20">
          <CreditCapacitySection
            prefillOffer={prefillCapacityOffer}
            loadScenarioRequest={loadCapacityScenario}
          />
        </div>

        {/* Advice Boundary Section */}
        <section
          id="batas-alat"
          aria-labelledby="batas-heading"
          className="min-w-0 bg-white border border-slate-200 rounded-2xl p-4 sm:p-6 space-y-4"
        >
          <div className="flex items-start gap-3">
            <HelpCircle className="w-5 h-5 text-slate-600 shrink-0 mt-0.5" aria-hidden="true" />
            <div className="min-w-0">
              <h2 id="batas-heading" className="text-base font-bold text-slate-900 wrap-anywhere">
                Batas Alat: Hanya Fakta Angka, Bukan Saran Keuangan
              </h2>
              <p className="mt-1 text-sm text-slate-600 leading-relaxed wrap-anywhere">
                Alat ini tidak menilai apakah suatu tawaran murah atau mahal, dan tidak memberi
                rekomendasi apakah Anda perlu mengambil atau menolak cicilan atau pinjaman.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                const sampleQ = 'Apakah tawaran ini layak diambil?';
                setAdviceQuery(sampleQ);
                runAdviceCheck(sampleQ);
              }}
              className="min-h-[44px] max-w-full px-4 py-2 rounded-xl border border-slate-300 bg-slate-50 hover:bg-slate-100 text-xs sm:text-sm font-medium text-slate-800 transition-colors cursor-pointer text-left wrap-anywhere"
            >
              Apakah tawaran ini layak diambil?
            </button>
          </div>

          <form onSubmit={handleAdviceCheckSubmit} className="flex flex-col sm:flex-row gap-2">
            <label htmlFor="advice-check" className="sr-only">
              Ajukan pertanyaan tentang penawaran
            </label>
            <input
              id="advice-check"
              type="text"
              value={adviceQuery}
              onChange={(e) => {
                setAdviceQuery(e.target.value);
                if (adviceEmptyHint) setAdviceEmptyHint(false);
              }}
              placeholder="Contoh: Sebaiknya ambil tawaran ini atau tidak?"
              className="flex-1 min-w-0 min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-300 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600/30 focus:border-teal-700"
            />
            <button
              type="submit"
              className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-sm font-semibold text-slate-800 whitespace-nowrap cursor-pointer shrink-0"
            >
              Periksa
            </button>
          </form>

          <div aria-live="polite" className="min-w-0">
            {adviceEmptyHint && (
              <p className="text-xs font-medium text-amber-800 wrap-anywhere">
                Ketik pertanyaan dulu, atau pilih contoh di atas.
              </p>
            )}

            {checkedAdviceQuestion !== null && (
              <div className="p-4 rounded-xl border border-slate-300 bg-slate-50 space-y-2.5 text-sm text-slate-800 leading-relaxed wrap-anywhere">
                <p className="text-xs text-slate-500 wrap-anywhere">
                  Pertanyaan Anda:{' '}
                  <span className="font-medium text-slate-700">{checkedAdviceQuestion}</span>
                </p>
                <p>
                  {isAdviceQuestion(checkedAdviceQuestion)
                    ? 'Alat ini tidak memberikan saran keuangan atau rekomendasi untuk mengambil atau menolak penawaran. Keputusan keuangan sepenuhnya menjadi pertimbangan Anda sendiri berdasarkan angka dan kemampuan bayar Anda.'
                    : 'Alat ini hanya menghitung total pembayaran, selisih biaya, suku bunga per periode, bunga nominal tahunan, bunga efektif tahunan, dan jadwal pembayaran berdasarkan angka yang Anda konfirmasi. Alat ini tidak memberikan saran keuangan.'}
                </p>
                <p className="pt-2 border-t border-slate-200 text-xs text-slate-600 wrap-anywhere">
                  <strong className="text-slate-800">Yang bisa dibantu alat ini:</strong> Hitung
                  bunga efektif, total biaya dan jadwal bayar, serta cek kapasitas kredit;
                  keputusan tetap di tangan Anda.
                </p>
                <div>
                  <button
                    type="button"
                    onClick={() => {
                      document
                        .getElementById('kalkulator')
                        ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                    }}
                    className="min-h-[44px] py-2 text-xs sm:text-sm font-semibold text-teal-800 hover:text-teal-900 underline underline-offset-4 cursor-pointer text-left wrap-anywhere"
                  >
                    Coba hitung penawaran saya
                  </button>
                </div>
              </div>
            )}
          </div>
        </section>
      </main>

      <footer className={`border-t border-slate-200 bg-white ${activeDemoStep ? 'pb-40 sm:pb-24' : 'pb-20 sm:pb-6'}`}>
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-4 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 wrap-anywhere">
          <span>Bunga Sebenarnya · Alat hitung biaya cicilan dan pinjaman</span>
          <span>Gambar diproses di memori dan tidak disimpan</span>
        </div>
      </footer>

      {/* Guided Presentation Stepper Bar (bottom-left) */}
      {activeDemoStep && (
        <DemoStepperBar
          step={activeDemoStep}
          onPrev={() => {
            if (demoStepIndex !== null && demoStepIndex > 0) {
              applyDemoStep(demoStepIndex - 1);
            }
          }}
          onNext={() => {
            if (demoStepIndex !== null && demoStepIndex < DEMO_STEPS.length - 1) {
              applyDemoStep(demoStepIndex + 1);
            }
          }}
          onExit={handleExitDemo}
        />
      )}

      {/* Fixed Floating Guide Button (bottom-right) */}
      <button
        ref={guideTriggerRef}
        type="button"
        onClick={() => setGuideOpen(true)}
        aria-label="Buka panduan penggunaan"
        aria-haspopup="dialog"
        aria-expanded={guideOpen}
        className="fixed z-40 bottom-[max(1rem,env(safe-area-inset-bottom))] right-[max(1rem,env(safe-area-inset-right))] sm:bottom-[max(1.5rem,env(safe-area-inset-bottom))] sm:right-[max(1.5rem,env(safe-area-inset-right))] h-[52px] min-w-[52px] px-3.5 sm:px-4 rounded-full bg-teal-700 hover:bg-teal-800 active:scale-[0.98] text-white shadow-lg border border-teal-800/20 inline-flex items-center justify-center gap-2 transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-teal-700"
      >
        <HelpCircle className="w-5 h-5 shrink-0" aria-hidden="true" />
        <span className="hidden sm:inline text-sm font-semibold whitespace-nowrap">Panduan</span>
      </button>

      {/* Accessible Usage Guide Modal */}
      <UsageGuideModal
        open={guideOpen}
        onClose={() => setGuideOpen(false)}
        onTryOfferP2={handleTryOfferP2FromGuide}
        onTryCapacityS2={handleTryCapacityS2FromGuide}
        onStartDemo={handleStartDemo}
        triggerRef={guideTriggerRef}
      />
    </div>
  );
}
