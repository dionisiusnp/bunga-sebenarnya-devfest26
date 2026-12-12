import React, { useEffect, useRef, useState } from 'react';
import { AlertTriangle, Calculator, CheckCircle2, ChevronDown, Info } from 'lucide-react';
import { InfoPopover } from './InfoPopover.tsx';
import { formatRupiah } from '../lib/format.ts';
import { OFFER_SCENARIO_GROUPS, type OfferScenario } from '../lib/offerScenarios.ts';
import type {
  OfferInput,
  OfferRawFields,
  TenorUnit,
  ValidationIssue,
} from '../lib/types.ts';

interface OfferFormProps {
  value: OfferInput;
  rawFields: OfferRawFields;
  onChange: (nextValue: OfferInput, nextRaw: OfferRawFields) => void;
  onSubmit: () => void;
  onConfirmLessThanPrice: () => void;
  errors: ValidationIssue[];
  needsLessThanPriceConfirmation: boolean;
  previewTotalPaid: number | null;
  previewBaseAmount: number | null;
  sourceLabel: 'sample' | 'screenshot' | 'manual';
  onReset: () => void;
  onUseSample: () => void;
  onSelectScenario: (scenario: OfferScenario) => void;
  onClearManual: () => void;
  selectedScenario: OfferScenario | null;
}

function getFieldError(errors: ValidationIssue[], field: keyof OfferInput): string | null {
  const match = errors.find((err) => err.field === field);
  return match ? match.message : null;
}

function isAdvicePrompt(text: string | null): boolean {
  if (!text) return false;
  return /\b(sebaiknya|harus|bagus\s*tidak|layak|ambil\s*atau\s*tidak|mending|worth\s*it|tolak|saran|rekomendasi|aman\s*tidak)\b/i.test(
    text,
  );
}

export function OfferForm({
  value,
  rawFields,
  onChange,
  onSubmit,
  onConfirmLessThanPrice,
  errors,
  needsLessThanPriceConfirmation,
  previewTotalPaid,
  previewBaseAmount,
  sourceLabel,
  onReset,
  onUseSample,
  onSelectScenario,
  onClearManual,
  selectedScenario,
}: OfferFormProps) {
  const [scenarioMenuOpen, setScenarioMenuOpen] = useState(false);
  const scenarioMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const handleOutsideClick = (event: PointerEvent) => {
      if (
        scenarioMenuRef.current &&
        !scenarioMenuRef.current.contains(event.target as Node)
      ) {
        setScenarioMenuOpen(false);
      }
    };
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setScenarioMenuOpen(false);
      }
    };
    document.addEventListener('pointerdown', handleOutsideClick);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('pointerdown', handleOutsideClick);
      document.removeEventListener('keydown', handleEscape);
    };
  }, []);

  const tenorUnit: TenorUnit = value.tenorUnit ?? 'month';
  const singlePayment = Boolean(value.singlePayment);
  const isSingleOrDaily = singlePayment || tenorUnit === 'day';

  const handleRawFieldChange = (field: keyof OfferRawFields, nextText: string) => {
    onChange(value, { ...rawFields, [field]: nextText });
  };

  const handleModeChange = (nextSingle: boolean) => {
    onChange(
      {
        ...value,
        singlePayment: nextSingle,
        tenorUnit: nextSingle && value.tenorUnit === null ? 'day' : value.tenorUnit ?? 'month',
      },
      rawFields,
    );
  };

  const handleUnitChange = (nextUnit: TenorUnit) => {
    onChange(
      {
        ...value,
        tenorUnit: nextUnit,
        singlePayment:
          nextUnit === 'day' && value.singlePayment === null ? true : value.singlePayment,
      },
      rawFields,
    );
  };

  const itemPriceEmpty = rawFields.itemPrice.trim() === '';
  const cashReceivedEmpty = rawFields.cashReceived.trim() === '';
  const tenorEmpty = rawFields.tenor.trim() === '';
  const installmentEmpty = rawFields.installment.trim() === '';
  const totalRepaymentEmpty = rawFields.totalRepayment.trim() === '';
  const upfrontFeeEmpty = rawFields.upfrontFee.trim() === '';
  const recurringFeeEmpty = rawFields.recurringFee.trim() === '';

  const showAdviceNoticeInNote = isAdvicePrompt(value.lateFeeNote);

  const sourceDescription =
    sourceLabel === 'screenshot'
      ? 'Hasil pembacaan gambar. Periksa kembali tiap kolom, lengkapi bagian yang masih kosong, lalu tekan Hitung.'
      : sourceLabel === 'sample'
        ? 'Data contoh telah diisi. Anda dapat langsung menekan Hitung atau mengubah angkanya terlebih dahulu.'
        : 'Masukkan angka penawaran secara manual sesuai rincian yang tertera pada aplikasi atau brosur.';

  return (
    <section
      aria-labelledby="form-heading"
      className="min-w-0 bg-white border border-slate-200 rounded-2xl p-4 sm:p-6 shadow-xs"
    >
      <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-slate-100">
        <div className="min-w-0 flex-1">
          <h2 id="form-heading" className="text-xl font-bold text-slate-900 wrap-anywhere">
            Konfirmasi Data Penawaran
          </h2>
          <p className="mt-1 text-sm text-slate-600 leading-relaxed wrap-anywhere">
            {sourceDescription}
          </p>
        </div>
        <button
          type="button"
          onClick={onReset}
          className="min-h-[44px] px-3.5 py-2 text-sm font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          Ulangi
        </button>
      </div>

      {/* Top Scenario & Sample Controls */}
      <div className="mt-4 pb-4 border-b border-slate-100 space-y-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative max-w-full" ref={scenarioMenuRef}>
            <button
              type="button"
              onClick={() => setScenarioMenuOpen((prev) => !prev)}
              aria-expanded={scenarioMenuOpen}
              aria-haspopup="menu"
              className="min-h-[44px] max-w-full px-3.5 py-2 rounded-xl border border-slate-300 bg-slate-50 hover:bg-slate-100 text-sm font-semibold text-slate-800 inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
            >
              <span className="truncate">Pilih skenario contoh</span>
              <ChevronDown className="w-4 h-4 text-slate-600 shrink-0" aria-hidden="true" />
            </button>

            {scenarioMenuOpen && (
              <div
                role="menu"
                className="absolute left-0 mt-2 w-[min(20rem,calc(100vw-2.5rem))] max-h-96 overflow-y-auto bg-white border border-slate-200 rounded-xl shadow-lg py-1.5 z-30"
              >
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setScenarioMenuOpen(false);
                    onClearManual();
                  }}
                  className="w-full min-h-[44px] px-3.5 py-2 text-left text-sm font-semibold text-slate-800 hover:bg-slate-50 border-b border-slate-100 cursor-pointer wrap-anywhere"
                >
                  Kosongkan (isi manual sendiri)
                </button>

                {OFFER_SCENARIO_GROUPS.map((grp) => (
                  <div key={grp.group} className="pt-1.5">
                    <div className="px-3.5 py-1 text-xs font-semibold text-slate-500 bg-slate-50/70">
                      {grp.group}
                    </div>
                    {grp.items.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setScenarioMenuOpen(false);
                          onSelectScenario(item);
                        }}
                        className="w-full min-h-[44px] px-3.5 py-2 text-left text-sm text-slate-800 hover:bg-slate-50 hover:text-teal-800 transition-colors cursor-pointer wrap-anywhere"
                      >
                        {item.name}
                      </button>
                    ))}
                  </div>
                ))}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={onUseSample}
            className="min-h-[44px] max-w-full px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-sm font-medium text-slate-700 transition-colors cursor-pointer whitespace-nowrap"
          >
            Isi ulang dengan contoh
          </button>
        </div>

        {selectedScenario && (
          <p className="text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 leading-relaxed wrap-anywhere">
            Skenario: <strong className="text-slate-900">{selectedScenario.name}</strong>. Hasil
            yang diharapkan: {selectedScenario.expected}
          </p>
        )}
      </div>

      <form
        className="mt-5 space-y-5"
        onSubmit={(e) => {
          e.preventDefault();
          onSubmit();
        }}
        noValidate
      >
        {/* Mode & Tenor Unit Selectors */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="min-w-0">
            <div className="flex items-center justify-between gap-2 mb-2">
              <span className="text-sm font-medium text-slate-800">Skema pembayaran</span>
              <InfoPopover
                label="Skema 'Bayar sekaligus'"
                description="Anda menerima uang sekarang lalu membayar satu kali saat jatuh tempo, umum pada pinjaman online harian."
                example="Contoh: Pinjam Rp 1.000.000, terima Rp 800.000, lalu bayar lunas Rp 1.200.000 dalam 14 hari."
              />
            </div>
            <div
              role="group"
              aria-label="Skema pembayaran"
              className="grid grid-cols-1 sm:grid-cols-2 gap-1 p-1 bg-slate-100 rounded-xl"
            >
              <button
                type="button"
                onClick={() => handleModeChange(false)}
                className={`min-h-[44px] px-3 py-2 text-sm font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                  !singlePayment
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Cicilan berkala
              </button>
              <button
                type="button"
                onClick={() => handleModeChange(true)}
                className={`min-h-[44px] px-3 py-2 text-sm font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                  singlePayment
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Bayar sekaligus
              </button>
            </div>
            <p className="mt-1.5 text-xs text-slate-500 leading-relaxed wrap-anywhere">
              Bayar sekaligus: Anda menerima uang sekarang lalu membayar satu kali saat jatuh tempo,
              umum pada pinjaman online harian.
            </p>
          </div>

          <div className="min-w-0">
            <div className="flex items-center justify-between gap-2 mb-2">
              <span className="text-sm font-medium text-slate-800">Satuan tenor</span>
              <InfoPopover
                label="Satuan tenor"
                description="Pilih Bulan untuk cicilan bulanan, Hari untuk pinjaman harian."
                example="Contoh: Cicilan HP 6 kali per bulan pilih Bulan; pinjaman online 14 hari pilih Hari."
              />
            </div>
            <div
              role="group"
              aria-label="Satuan tenor"
              className="grid grid-cols-1 sm:grid-cols-2 gap-1 p-1 bg-slate-100 rounded-xl"
            >
              <button
                type="button"
                onClick={() => handleUnitChange('month')}
                className={`min-h-[44px] px-3 py-2 text-sm font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                  tenorUnit === 'month'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Bulan
              </button>
              <button
                type="button"
                onClick={() => handleUnitChange('day')}
                className={`min-h-[44px] px-3 py-2 text-sm font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                  tenorUnit === 'day'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Hari
              </button>
            </div>
            <p className="mt-1.5 text-xs text-slate-500 leading-relaxed wrap-anywhere">
              Pilih Bulan untuk cicilan bulanan, Hari untuk pinjaman harian.
            </p>
          </div>
        </div>

        {/* Primary Amounts */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {isSingleOrDaily ? (
            <>
              <div className="min-w-0">
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <div className="flex items-center gap-1 min-w-0">
                    <label
                      htmlFor="cashReceived"
                      className="text-sm font-medium text-slate-800 wrap-anywhere"
                    >
                      Dana bersih diterima (Rp)
                    </label>
                    <InfoPopover
                      label="Dana bersih diterima"
                      description="Uang yang benar-benar masuk ke rekening Anda setelah dipotong biaya."
                      example="Contoh: Pinjaman Rp 1.000.000 dipotong admin Rp 200.000, uang masuk ke rekening Rp 800.000 → isi 800.000."
                    />
                  </div>
                  {cashReceivedEmpty && itemPriceEmpty && (
                    <span className="text-xs font-medium text-amber-800 shrink-0">
                      Belum terisi
                    </span>
                  )}
                </div>
                <input
                  id="cashReceived"
                  inputMode="numeric"
                  type="text"
                  value={rawFields.cashReceived}
                  onChange={(e) => handleRawFieldChange('cashReceived', e.target.value)}
                  placeholder="Contoh: 800.000"
                  className={`w-full min-w-0 min-h-[48px] px-3.5 py-2.5 rounded-xl border text-base font-mono tabular-nums text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600/30 focus:border-teal-700 ${
                    getFieldError(errors, 'cashReceived')
                      ? 'border-rose-500 bg-rose-50/40'
                      : cashReceivedEmpty && itemPriceEmpty
                        ? 'border-amber-400 bg-amber-50/40'
                        : 'border-slate-300 bg-white'
                  }`}
                />
                {getFieldError(errors, 'cashReceived') && (
                  <p className="mt-1 text-xs font-medium text-rose-700 wrap-anywhere">
                    {getFieldError(errors, 'cashReceived')}
                  </p>
                )}
                <p className="mt-1.5 text-xs text-slate-500 leading-relaxed wrap-anywhere">
                  Uang yang benar-benar masuk ke rekening Anda setelah dipotong biaya.
                </p>
              </div>

              <div className="min-w-0">
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <div className="flex items-center gap-1 min-w-0">
                    <label
                      htmlFor="itemPrice"
                      className="text-sm font-medium text-slate-800 wrap-anywhere"
                    >
                      Harga barang / Pokok (Rp)
                    </label>
                    <InfoPopover
                      label="Harga barang / Pokok pinjaman"
                      description="Harga barang yang dicicil, atau jumlah uang yang Anda pinjam. Lihat di brosur atau aplikasi penawaran."
                      example="Contoh: Harga HP Rp 3.000.000 atau nominal pinjaman tertera Rp 1.000.000."
                    />
                  </div>
                  {itemPriceEmpty && cashReceivedEmpty && (
                    <span className="text-xs font-medium text-amber-800 shrink-0">
                      Belum terisi
                    </span>
                  )}
                </div>
                <input
                  id="itemPrice"
                  inputMode="numeric"
                  type="text"
                  value={rawFields.itemPrice}
                  onChange={(e) => handleRawFieldChange('itemPrice', e.target.value)}
                  placeholder="Opsional jika dana diterima diisi"
                  className={`w-full min-w-0 min-h-[48px] px-3.5 py-2.5 rounded-xl border text-base font-mono tabular-nums text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600/30 focus:border-teal-700 ${
                    getFieldError(errors, 'itemPrice')
                      ? 'border-rose-500 bg-rose-50/40'
                      : itemPriceEmpty && cashReceivedEmpty
                        ? 'border-amber-400 bg-amber-50/40'
                        : 'border-slate-300 bg-white'
                  }`}
                />
                {getFieldError(errors, 'itemPrice') && (
                  <p className="mt-1 text-xs font-medium text-rose-700 wrap-anywhere">
                    {getFieldError(errors, 'itemPrice')}
                  </p>
                )}
                <p className="mt-1.5 text-xs text-slate-500 leading-relaxed wrap-anywhere">
                  Harga barang yang dicicil, atau jumlah uang yang Anda pinjam. Lihat di brosur atau
                  aplikasi penawaran.
                </p>
              </div>
            </>
          ) : (
            <div className="min-w-0">
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <div className="flex items-center gap-1 min-w-0">
                  <label
                    htmlFor="itemPrice"
                    className="text-sm font-medium text-slate-800 wrap-anywhere"
                  >
                    Harga barang / Pokok pinjaman (Rp)
                  </label>
                  <InfoPopover
                    label="Harga barang / Pokok pinjaman"
                    description="Harga barang yang dicicil, atau jumlah uang yang Anda pinjam. Lihat di brosur atau aplikasi penawaran."
                    example="Contoh: Harga barang Rp 3.000.000 atau uang yang dipinjam Rp 3.000.000 → isi 3.000.000."
                  />
                </div>
                {itemPriceEmpty && (
                  <span className="text-xs font-medium text-amber-800 shrink-0">Belum terisi</span>
                )}
              </div>
              <input
                id="itemPrice"
                inputMode="numeric"
                type="text"
                value={rawFields.itemPrice}
                onChange={(e) => handleRawFieldChange('itemPrice', e.target.value)}
                placeholder="Contoh: 3.000.000"
                className={`w-full min-w-0 min-h-[48px] px-3.5 py-2.5 rounded-xl border text-base font-mono tabular-nums text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600/30 focus:border-teal-700 ${
                  getFieldError(errors, 'itemPrice')
                    ? 'border-rose-500 bg-rose-50/40'
                    : itemPriceEmpty
                      ? 'border-amber-400 bg-amber-50/40'
                      : 'border-slate-300 bg-white'
                }`}
              />
              {getFieldError(errors, 'itemPrice') && (
                <p className="mt-1 text-xs font-medium text-rose-700 wrap-anywhere">
                  {getFieldError(errors, 'itemPrice')}
                </p>
              )}
              <p className="mt-1.5 text-xs text-slate-500 leading-relaxed wrap-anywhere">
                Harga barang yang dicicil, atau jumlah uang yang Anda pinjam. Lihat di brosur atau
                aplikasi penawaran.
              </p>
            </div>
          )}

          {/* Tenor */}
          <div className="min-w-0">
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <div className="flex items-center gap-1 min-w-0">
                <label htmlFor="tenor" className="text-sm font-medium text-slate-800 wrap-anywhere">
                  Tenor ({tenorUnit === 'day' ? 'hari' : 'bulan'})
                </label>
                <InfoPopover
                  label="Tenor"
                  description="Lama cicilan. Contoh: cicilan 6 kali, isi 6."
                  example="Contoh: Cicilan 6 bulan diisi 6 (satuan Bulan); pinjaman 14 hari diisi 14 (satuan Hari). Gunakan bilangan bulat."
                />
              </div>
              {tenorEmpty && (
                <span className="text-xs font-medium text-amber-800 shrink-0">Belum terisi</span>
              )}
            </div>
            <input
              id="tenor"
              inputMode="numeric"
              type="text"
              value={rawFields.tenor}
              onChange={(e) => handleRawFieldChange('tenor', e.target.value)}
              placeholder={tenorUnit === 'day' ? '1 - 365 hari' : '1 - 360 bulan'}
              className={`w-full min-w-0 min-h-[48px] px-3.5 py-2.5 rounded-xl border text-base font-mono tabular-nums text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600/30 focus:border-teal-700 ${
                getFieldError(errors, 'tenor')
                  ? 'border-rose-500 bg-rose-50/40'
                  : tenorEmpty
                    ? 'border-amber-400 bg-amber-50/40'
                    : 'border-slate-300 bg-white'
              }`}
            />
            {getFieldError(errors, 'tenor') && (
              <p className="mt-1 text-xs font-medium text-rose-700 wrap-anywhere">
                {getFieldError(errors, 'tenor')}
              </p>
            )}
            <p className="mt-1.5 text-xs text-slate-500 leading-relaxed wrap-anywhere">
              Lama cicilan. Contoh: cicilan 6 kali, isi 6.
            </p>
          </div>

          {/* Payment amount: totalRepayment OR installment */}
          {singlePayment || (tenorUnit === 'day' && rawFields.totalRepayment.trim() !== '') ? (
            <div className="min-w-0">
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <div className="flex items-center gap-1 min-w-0">
                  <label
                    htmlFor="totalRepayment"
                    className="text-sm font-medium text-slate-800 wrap-anywhere"
                  >
                    Total yang harus dibayar (Rp)
                  </label>
                  <InfoPopover
                    label="Total yang harus dibayar"
                    description="Jumlah yang harus dikembalikan saat jatuh tempo, termasuk bunga dan biaya."
                    example="Contoh: Terima bersih Rp 800.000 lalu tagihan lunas saat jatuh tempo Rp 1.200.000 → isi 1.200.000."
                  />
                </div>
                {totalRepaymentEmpty && (
                  <span className="text-xs font-medium text-amber-800 shrink-0">Belum terisi</span>
                )}
              </div>
              <input
                id="totalRepayment"
                inputMode="numeric"
                type="text"
                value={rawFields.totalRepayment}
                onChange={(e) => handleRawFieldChange('totalRepayment', e.target.value)}
                placeholder="Contoh: 1.200.000"
                className={`w-full min-w-0 min-h-[48px] px-3.5 py-2.5 rounded-xl border text-base font-mono tabular-nums text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600/30 focus:border-teal-700 ${
                  getFieldError(errors, 'totalRepayment')
                    ? 'border-rose-500 bg-rose-50/40'
                    : totalRepaymentEmpty
                      ? 'border-amber-400 bg-amber-50/40'
                      : 'border-slate-300 bg-white'
                }`}
              />
              {getFieldError(errors, 'totalRepayment') && (
                <p className="mt-1 text-xs font-medium text-rose-700 wrap-anywhere">
                  {getFieldError(errors, 'totalRepayment')}
                </p>
              )}
              <p className="mt-1.5 text-xs text-slate-500 leading-relaxed wrap-anywhere">
                Jumlah yang harus dikembalikan saat jatuh tempo, termasuk bunga dan biaya.
              </p>
            </div>
          ) : (
            <div className="min-w-0">
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <div className="flex items-center gap-1 min-w-0">
                  <label
                    htmlFor="installment"
                    className="text-sm font-medium text-slate-800 wrap-anywhere"
                  >
                    Cicilan per {tenorUnit === 'day' ? 'hari' : 'bulan'} (Rp)
                  </label>
                  <InfoPopover
                    label={`Cicilan per ${tenorUnit === 'day' ? 'hari' : 'bulan'}`}
                    description="Uang yang Anda bayar tiap bulan, lihat di rincian cicilan."
                    example="Contoh: Di rincian aplikasi tertulis angsuran Rp 520.000 tiap bulan → isi 520.000."
                  />
                </div>
                {installmentEmpty && (
                  <span className="text-xs font-medium text-amber-800 shrink-0">Belum terisi</span>
                )}
              </div>
              <input
                id="installment"
                inputMode="numeric"
                type="text"
                value={rawFields.installment}
                onChange={(e) => handleRawFieldChange('installment', e.target.value)}
                placeholder="Contoh: 500.000"
                className={`w-full min-w-0 min-h-[48px] px-3.5 py-2.5 rounded-xl border text-base font-mono tabular-nums text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600/30 focus:border-teal-700 ${
                  getFieldError(errors, 'installment')
                    ? 'border-rose-500 bg-rose-50/40'
                    : installmentEmpty
                      ? 'border-amber-400 bg-amber-50/40'
                      : 'border-slate-300 bg-white'
                }`}
              />
              {getFieldError(errors, 'installment') && (
                <p className="mt-1 text-xs font-medium text-rose-700 wrap-anywhere">
                  {getFieldError(errors, 'installment')}
                </p>
              )}
              <p className="mt-1.5 text-xs text-slate-500 leading-relaxed wrap-anywhere">
                {tenorUnit === 'day'
                  ? 'Uang yang Anda bayar tiap hari, lihat di rincian cicilan.'
                  : 'Uang yang Anda bayar tiap bulan, lihat di rincian cicilan.'}
              </p>
            </div>
          )}
        </div>

        {/* Fees */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-100">
          <div className="min-w-0">
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <div className="flex items-center gap-1 min-w-0">
                <label
                  htmlFor="upfrontFee"
                  className="text-sm font-medium text-slate-800 wrap-anywhere"
                >
                  Biaya awal / admin di muka (Rp)
                </label>
                <InfoPopover
                  label="Biaya awal / admin di muka"
                  description="Biaya yang dibayar di awal, misalnya biaya admin. Isi 0 jika tidak ada."
                  example="Contoh: Biaya admin Rp 60.000 atau biaya pembukaan [provisi] yang dipotong/dibayar di awal → isi 60.000."
                />
              </div>
              {upfrontFeeEmpty && (
                <span className="text-xs font-medium text-amber-800 shrink-0">
                  Kosong (anggap 0)
                </span>
              )}
            </div>
            <input
              id="upfrontFee"
              inputMode="numeric"
              type="text"
              value={rawFields.upfrontFee}
              onChange={(e) => handleRawFieldChange('upfrontFee', e.target.value)}
              placeholder="0 jika tidak ada"
              className={`w-full min-w-0 min-h-[48px] px-3.5 py-2.5 rounded-xl border text-base font-mono tabular-nums text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600/30 focus:border-teal-700 ${
                getFieldError(errors, 'upfrontFee')
                  ? 'border-rose-500 bg-rose-50/40'
                  : upfrontFeeEmpty
                    ? 'border-amber-300 bg-amber-50/30'
                    : 'border-slate-300 bg-white'
              }`}
            />
            {getFieldError(errors, 'upfrontFee') && (
              <p className="mt-1 text-xs font-medium text-rose-700 wrap-anywhere">
                {getFieldError(errors, 'upfrontFee')}
              </p>
            )}
            <p className="mt-1.5 text-xs text-slate-500 leading-relaxed wrap-anywhere">
              Biaya yang dibayar di awal, misalnya biaya admin. Isi 0 jika tidak ada.
            </p>
          </div>

          {!singlePayment && (
            <div className="min-w-0">
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <div className="flex items-center gap-1 min-w-0">
                  <label
                    htmlFor="recurringFee"
                    className="text-sm font-medium text-slate-800 wrap-anywhere"
                  >
                    Biaya rutin per {tenorUnit === 'day' ? 'hari' : 'bulan'} (Rp)
                  </label>
                  <InfoPopover
                    label={`Biaya rutin per ${tenorUnit === 'day' ? 'hari' : 'bulan'}`}
                    description="Biaya tambahan tiap bulan di luar cicilan, misalnya biaya layanan. Isi 0 jika tidak ada."
                    example="Contoh: Cicilan pokok Rp 500.000 ditambah biaya layanan aplikasi Rp 25.000 tiap bulan → isi 25.000."
                  />
                </div>
                {recurringFeeEmpty && (
                  <span className="text-xs font-medium text-amber-800 shrink-0">
                    Kosong (anggap 0)
                  </span>
                )}
              </div>
              <input
                id="recurringFee"
                inputMode="numeric"
                type="text"
                value={rawFields.recurringFee}
                onChange={(e) => handleRawFieldChange('recurringFee', e.target.value)}
                placeholder="0 jika tidak ada"
                className={`w-full min-w-0 min-h-[48px] px-3.5 py-2.5 rounded-xl border text-base font-mono tabular-nums text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600/30 focus:border-teal-700 ${
                  getFieldError(errors, 'recurringFee')
                    ? 'border-rose-500 bg-rose-50/40'
                    : recurringFeeEmpty
                      ? 'border-amber-300 bg-amber-50/30'
                      : 'border-slate-300 bg-white'
                }`}
              />
              {getFieldError(errors, 'recurringFee') && (
                <p className="mt-1 text-xs font-medium text-rose-700 wrap-anywhere">
                  {getFieldError(errors, 'recurringFee')}
                </p>
              )}
              <p className="mt-1.5 text-xs text-slate-500 leading-relaxed wrap-anywhere">
                {tenorUnit === 'day'
                  ? 'Biaya tambahan tiap hari di luar cicilan, misalnya biaya layanan. Isi 0 jika tidak ada.'
                  : 'Biaya tambahan tiap bulan di luar cicilan, misalnya biaya layanan. Isi 0 jika tidak ada.'}
              </p>
            </div>
          )}
        </div>

        {/* Late fee note */}
        <div className="min-w-0">
          <div className="flex items-center gap-1 mb-1.5">
            <label htmlFor="lateFeeNote" className="text-sm font-medium text-slate-800 wrap-anywhere">
              Catatan denda keterlambatan (opsional)
            </label>
            <InfoPopover
              label="Catatan denda"
              description="Boleh kosong. Tulis jika ada denda keterlambatan."
              example="Contoh: Denda 0,5% per hari atau Rp 50.000 jika membayar melewati tanggal jatuh tempo."
            />
          </div>
          <input
            id="lateFeeNote"
            type="text"
            value={value.lateFeeNote ?? ''}
            onChange={(e) =>
              onChange({ ...value, lateFeeNote: e.target.value || null }, rawFields)
            }
            placeholder="Contoh: Denda 0,5% per hari jika telat"
            className="w-full min-w-0 min-h-[48px] px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600/30 focus:border-teal-700"
          />
          <p className="mt-1.5 text-xs text-slate-500 leading-relaxed wrap-anywhere">
            Boleh kosong. Tulis jika ada denda keterlambatan.
          </p>
          {showAdviceNoticeInNote && (
            <div
              role="status"
              className="mt-2 p-3 rounded-xl border border-slate-300 bg-slate-50 flex items-start gap-2.5 text-sm text-slate-700 wrap-anywhere"
            >
              <Info className="w-4 h-4 text-slate-600 shrink-0 mt-0.5" aria-hidden="true" />
              <span>
                Alat ini tidak memberikan saran keuangan atau rekomendasi untuk mengambil maupun
                menolak penawaran. Perhitungan hanya menampilkan fakta angka.
              </span>
            </div>
          )}
        </div>

        {/* Warning when totalPaid < baseAmount */}
        {needsLessThanPriceConfirmation &&
          previewTotalPaid !== null &&
          previewBaseAmount !== null && (
            <div
              role="alert"
              className="p-4 rounded-xl border border-amber-400 bg-amber-50 text-amber-950 space-y-3 wrap-anywhere"
            >
              <div className="flex items-start gap-2.5">
                <AlertTriangle
                  className="w-5 h-5 text-amber-700 shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <div className="text-sm leading-relaxed min-w-0">
                  <p className="font-semibold">Peringatan: periksa angka Anda</p>
                  <p className="mt-1">
                    Total pembayaran ({formatRupiah(previewTotalPaid)}) lebih kecil daripada harga
                    barang / dana awal ({formatRupiah(previewBaseAmount)}). Pastikan tidak ada
                    biaya, DP, atau tenor yang terlewat sebelum menghitung.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onConfirmLessThanPrice}
                className="w-full sm:w-auto min-h-[44px] px-4 py-2 rounded-xl bg-amber-900 hover:bg-amber-950 text-white text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                Angka sudah benar, tetap hitung
              </button>
            </div>
          )}

        {/* Primary Hitung Button */}
        <div className="pt-2">
          <button
            type="submit"
            className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-teal-700 hover:bg-teal-800 active:scale-[0.99] text-white text-base font-semibold inline-flex items-center justify-center gap-2 transition-all cursor-pointer"
          >
            <Calculator className="w-5 h-5 shrink-0" aria-hidden="true" />
            Hitung
          </button>
        </div>
      </form>
    </section>
  );
}
