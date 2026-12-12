import React from 'react';
import { AlertCircle, Info } from 'lucide-react';
import { InfoPopover } from './InfoPopover.tsx';
import { ScrollableTableContainer } from './ScrollableTableContainer.tsx';
import {
  formatPercent,
  formatRupiah,
  getAdaptiveNumericSizeClass,
} from '../lib/format.ts';
import type { CalculationResult } from '../lib/types.ts';

interface ResultCardProps {
  result: CalculationResult;
  summary: string | null;
  summaryLoading: boolean;
  onCheckCapacity?: (result: CalculationResult) => void;
}

export function ResultCard({
  result,
  summary,
  summaryLoading,
  onCheckCapacity,
}: ResultCardProps) {
  const totalPaidStr = formatRupiah(result.totalPaid);
  const extraCostStr = formatRupiah(result.extraCost);
  const nominalRateStr = formatPercent(result.nominalAnnualRatePct ?? 0);
  const perPeriodRateValue =
    result.tenorUnit === 'day'
      ? result.dailyRatePct ?? result.perPeriodRatePct
      : result.perPeriodRatePct;
  const periodRateStr = formatPercent(perPeriodRateValue);

  const effectiveDisplay = result.effectiveOver1000Pct
    ? 'di atas 1.000% per tahun'
    : formatPercent(result.effectiveAnnualRatePct);

  return (
    <section
      aria-labelledby="result-heading"
      className="min-w-0 bg-white border border-slate-200 rounded-2xl p-4 sm:p-6 shadow-xs space-y-6"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2 pb-4 border-b border-slate-100">
        <div className="min-w-0">
          <h2 id="result-heading" className="text-xl font-bold text-slate-900 wrap-anywhere">
            Hasil Perhitungan
          </h2>
          <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500 wrap-anywhere">
            <span>
              {result.mode === 'monthly_installment'
                ? `Cicilan ${result.tenor} bulan`
                : result.tenorUnit === 'day'
                  ? `Tenor ${result.tenor} hari`
                  : `Tenor ${result.tenor} bulan`}
            </span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">Dana diterima awal {formatRupiah(result.netReceived)}</span>
            {result.upfrontFee > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">Biaya awal {formatRupiah(result.upfrontFee)}</span>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Primary KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="min-w-0 p-4 rounded-xl border border-slate-200 bg-slate-50/70">
          <div className="flex items-center justify-between gap-1">
            <p className="text-xs font-medium text-slate-600 wrap-anywhere">Total dibayar</p>
            <InfoPopover
              label="Total dibayar"
              description="Jumlah seluruh uang yang keluar dari Anda sampai lunas."
              example="Termasuk biaya awal di muka, seluruh cicilan, dan biaya tambahan rutin tiap periode."
            />
          </div>
          <p
            className={`mt-1 font-bold font-mono tabular-nums text-slate-900 wrap-anywhere ${getAdaptiveNumericSizeClass(
              totalPaidStr,
              'hero',
            )}`}
          >
            {totalPaidStr}
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums wrap-anywhere">
            Dari nilai pokok {formatRupiah(result.baseAmount)}
          </p>
        </div>

        <div className="min-w-0 p-4 rounded-xl border border-slate-200 bg-slate-50/70">
          <div className="flex items-center justify-between gap-1">
            <p className="text-xs font-medium text-slate-600 wrap-anywhere">
              Biaya tambahan dibanding harga
            </p>
            <InfoPopover
              label="Biaya tambahan"
              description="Selisih total dibayar dengan harga/pokok; itu biaya bunga dan admin dalam rupiah."
              example="Contoh: Jika harga Rp 3.000.000 dan total dibayar Rp 3.120.000, biaya tambahannya Rp 120.000."
            />
          </div>
          <p
            className={`mt-1 font-bold font-mono tabular-nums text-slate-900 wrap-anywhere ${getAdaptiveNumericSizeClass(
              extraCostStr,
              'hero',
            )}`}
          >
            {extraCostStr}
          </p>
          <p className="mt-1 text-xs text-slate-500 wrap-anywhere">
            Selisih total bayar dengan nilai dasar
          </p>
        </div>

        {result.mode === 'monthly_installment' ? (
          <>
            <div className="min-w-0 p-4 rounded-xl border border-slate-200 bg-white">
              <div className="flex items-center justify-between gap-1">
                <p className="text-xs font-medium text-slate-600 wrap-anywhere">
                  Bunga nominal tahunan
                </p>
                <InfoPopover
                  label="Bunga nominal tahunan"
                  description="Bunga per bulan dikali 12, belum memperhitungkan bunga berbunga."
                  example="Contoh: Jika bunga per bulan 1,13%, bunga nominal tahunan = 1,13% × 12 = 13,59%."
                />
              </div>
              <p
                className={`mt-1 font-bold font-mono tabular-nums text-teal-800 wrap-anywhere ${getAdaptiveNumericSizeClass(
                  nominalRateStr,
                  'hero',
                )}`}
              >
                {nominalRateStr}
              </p>
              <p className="mt-1 text-xs text-slate-500 font-mono tabular-nums wrap-anywhere">
                {formatPercent(result.perPeriodRatePct)} per bulan × 12
              </p>
            </div>

            <div className="min-w-0 p-4 rounded-xl border border-slate-200 bg-white">
              <div className="flex items-center justify-between gap-1">
                <p className="text-xs font-medium text-slate-600 wrap-anywhere">
                  Bunga efektif tahunan
                </p>
                <InfoPopover
                  label="Bunga efektif tahunan"
                  description="Bunga sebenarnya per tahun; paling pas untuk membandingkan antar tawaran."
                  example="Memperhitungkan bunga berbunga [majemuk] dalam setahun serta potongan biaya admin di awal."
                />
              </div>
              <p
                className={`mt-1 font-bold font-mono tabular-nums text-teal-800 wrap-anywhere ${getAdaptiveNumericSizeClass(
                  effectiveDisplay,
                  'hero',
                )}`}
              >
                {effectiveDisplay}
              </p>
              <p className="mt-1 text-xs text-slate-500 wrap-anywhere">
                Disetahunkan dengan bunga majemuk
              </p>
            </div>
          </>
        ) : (
          <>
            <div className="min-w-0 p-4 rounded-xl border border-slate-200 bg-white">
              <div className="flex items-center justify-between gap-1">
                <p className="text-xs font-medium text-slate-600 wrap-anywhere">
                  {result.tenorUnit === 'day' ? 'Bunga per hari' : 'Bunga per bulan'}
                </p>
                <InfoPopover
                  label={result.tenorUnit === 'day' ? 'Bunga per hari' : 'Bunga per bulan'}
                  description={
                    result.tenorUnit === 'day'
                      ? 'Persentase bunga rata-rata setiap hari dari dana bersih yang Anda terima sampai pelunasan.'
                      : 'Persentase bunga per bulan dari dana bersih yang Anda terima sampai pelunasan.'
                  }
                  example="Contoh: Terima Rp 800.000 lalu bayar Rp 1.200.000 dalam 14 hari → sekitar 2,94% per hari."
                />
              </div>
              <p
                className={`mt-1 font-bold font-mono tabular-nums text-teal-800 wrap-anywhere ${getAdaptiveNumericSizeClass(
                  periodRateStr,
                  'hero',
                )}`}
              >
                {periodRateStr}
              </p>
              <p className="mt-1 text-xs text-slate-500 wrap-anywhere">
                Suku bunga per periode dari arus kas
              </p>
            </div>

            <div className="min-w-0 p-4 rounded-xl border border-slate-200 bg-white">
              <div className="flex items-center justify-between gap-1">
                <p className="text-xs font-medium text-slate-600 wrap-anywhere">
                  Bunga efektif tahunan
                </p>
                <InfoPopover
                  label="Bunga efektif tahunan"
                  description="Bunga sebenarnya per tahun; paling pas untuk membandingkan antar tawaran."
                  example="Memperhitungkan bunga berbunga [majemuk] selama 365 hari atau 12 bulan."
                />
              </div>
              <p
                className={`mt-1 font-bold text-teal-800 wrap-anywhere ${
                  result.effectiveOver1000Pct
                    ? getAdaptiveNumericSizeClass(effectiveDisplay, 'hero')
                    : `font-mono tabular-nums ${getAdaptiveNumericSizeClass(
                        effectiveDisplay,
                        'hero',
                      )}`
                }`}
              >
                {effectiveDisplay}
              </p>
              <p className="mt-1 text-xs text-slate-500 wrap-anywhere">
                {result.tenorUnit === 'day'
                  ? 'Disetahunkan untuk 365 hari'
                  : 'Disetahunkan dengan bunga majemuk'}
              </p>
            </div>
          </>
        )}
      </div>

      {/* Plain-Indonesian Summary */}
      <div className="min-w-0 p-4 rounded-xl border border-slate-200 bg-slate-50">
        <h3 className="text-sm font-semibold text-slate-900">Ringkasan Angka</h3>
        {summaryLoading ? (
          <div className="mt-2 space-y-2" aria-busy="true" aria-label="Menyusun ringkasan angka">
            <p className="text-xs text-slate-500">Menyusun ringkasan angka...</p>
            <div className="h-3.5 bg-slate-200 rounded w-full animate-pulse" />
            <div className="h-3.5 bg-slate-200 rounded w-11/12 animate-pulse" />
            <div className="h-3.5 bg-slate-200 rounded w-4/5 animate-pulse" />
          </div>
        ) : (
          <p className="mt-2 text-sm text-slate-700 leading-relaxed wrap-anywhere">{summary}</p>
        )}
      </div>

      {/* Late Fee Note if present */}
      {result.lateFeeNote && (
        <div className="min-w-0 p-4 rounded-xl border border-amber-300 bg-amber-50/60 flex items-start gap-3">
          <AlertCircle className="w-5 h-5 text-amber-800 shrink-0 mt-0.5" aria-hidden="true" />
          <div className="min-w-0">
            <h3 className="text-sm font-semibold text-amber-950">Catatan Denda Keterlambatan</h3>
            <p className="mt-1 text-sm text-amber-900 leading-relaxed wrap-anywhere">
              {result.lateFeeNote}
            </p>
          </div>
        </div>
      )}

      {/* Payment Schedule Table */}
      <div className="min-w-0 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-base font-bold text-slate-900">Jadwal Pembayaran</h3>
          <span className="text-xs text-slate-500 font-mono tabular-nums shrink-0">
            {result.schedule.length} baris
          </span>
        </div>

        <ScrollableTableContainer
          maxHeightClass="max-h-96 overflow-y-auto"
          watchKey={`${result.schedule.length}-${result.totalPaid}`}
        >
          <table className="w-full text-left border-collapse text-sm">
            <thead className="bg-slate-50 border-b border-slate-200 sticky top-0 z-20">
              <tr>
                <th
                  scope="col"
                  className="sticky left-0 z-30 bg-slate-50 border-r border-slate-200 py-2.5 px-3 font-semibold text-slate-700 whitespace-nowrap"
                >
                  Periode
                </th>
                <th
                  scope="col"
                  className="py-2.5 px-3 font-semibold text-slate-700 text-right whitespace-nowrap"
                >
                  Pokok / Cicilan
                </th>
                <th
                  scope="col"
                  className="py-2.5 px-3 font-semibold text-slate-700 text-right whitespace-nowrap"
                >
                  Biaya
                </th>
                <th
                  scope="col"
                  className="py-2.5 px-3 font-semibold text-slate-700 text-right whitespace-nowrap"
                >
                  Total Bayar
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {result.schedule.map((row) => {
                const baseStr = formatRupiah(row.basePayment);
                const feeStr = formatRupiah(row.recurringFee);
                const totalStr = formatRupiah(row.totalPayment);
                return (
                  <tr key={row.period} className="group hover:bg-slate-50/70">
                    <td className="sticky left-0 z-10 bg-white group-hover:bg-slate-50 border-r border-slate-100 py-2.5 px-3 text-slate-800 whitespace-nowrap">
                      {row.label}
                    </td>
                    <td
                      className={`py-2.5 px-3 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap ${getAdaptiveNumericSizeClass(
                        baseStr,
                        'table',
                      )}`}
                    >
                      {baseStr}
                    </td>
                    <td
                      className={`py-2.5 px-3 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap ${getAdaptiveNumericSizeClass(
                        feeStr,
                        'table',
                      )}`}
                    >
                      {feeStr}
                    </td>
                    <td
                      className={`py-2.5 px-3 text-right font-mono tabular-nums font-semibold text-slate-900 whitespace-nowrap ${getAdaptiveNumericSizeClass(
                        totalStr,
                        'table',
                      )}`}
                    >
                      {totalStr}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </ScrollableTableContainer>
      </div>

      {/* Assumptions List */}
      <div className="pt-2 border-t border-slate-100 min-w-0">
        <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 mb-2">
          <Info className="w-4 h-4 text-slate-500 shrink-0" aria-hidden="true" />
          <h3>Asumsi Perhitungan</h3>
        </div>
        <ul className="space-y-1.5 text-sm text-slate-600 list-disc pl-5 leading-relaxed wrap-anywhere">
          {result.assumptions.map((item, idx) => (
            <li key={idx}>{item}</li>
          ))}
        </ul>
      </div>

      {onCheckCapacity && (
        <div className="pt-3 border-t border-slate-100">
          <button
            type="button"
            onClick={() => onCheckCapacity(result)}
            className="w-full min-h-[48px] px-4 py-3 rounded-xl border border-teal-700 bg-teal-50 hover:bg-teal-100 text-teal-900 text-sm font-semibold transition-colors cursor-pointer wrap-anywhere"
          >
            Cek kapasitas kredit dengan tawaran ini
          </button>
        </div>
      )}
    </section>
  );
}
