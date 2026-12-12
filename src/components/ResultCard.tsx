import React from 'react';
import { AlertCircle, Info } from 'lucide-react';
import { formatPercent, formatRupiah } from '../lib/format.ts';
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
  const effectiveDisplay = result.effectiveOver1000Pct
    ? 'di atas 1.000% per tahun'
    : formatPercent(result.effectiveAnnualRatePct);

  return (
    <section
      aria-labelledby="result-heading"
      className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 shadow-xs space-y-6"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2 pb-4 border-b border-slate-100">
        <div>
          <h2 id="result-heading" className="text-xl font-bold text-slate-900">
            Hasil Perhitungan
          </h2>
          <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
            <span>
              {result.mode === 'monthly_installment'
                ? `Cicilan ${result.tenor} bulan`
                : result.tenorUnit === 'day'
                  ? `Tenor ${result.tenor} hari`
                  : `Tenor ${result.tenor} bulan`}
            </span>
            <span aria-hidden="true">·</span>
            <span>Dana diterima awal {formatRupiah(result.netReceived)}</span>
            {result.upfrontFee > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span>Biaya awal {formatRupiah(result.upfrontFee)}</span>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Primary KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/70">
          <p className="text-xs font-medium text-slate-600">Total dibayar</p>
          <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-slate-900">
            {formatRupiah(result.totalPaid)}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Dari nilai pokok {formatRupiah(result.baseAmount)}
          </p>
        </div>

        <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/70">
          <p className="text-xs font-medium text-slate-600">Biaya tambahan dibanding harga</p>
          <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-slate-900">
            {formatRupiah(result.extraCost)}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Selisih total bayar dengan nilai dasar
          </p>
        </div>

        {result.mode === 'monthly_installment' ? (
          <>
            <div className="p-4 rounded-xl border border-slate-200 bg-white">
              <p className="text-xs font-medium text-slate-600">Bunga nominal tahunan</p>
              <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-teal-800">
                {formatPercent(result.nominalAnnualRatePct ?? 0)}
              </p>
              <p className="mt-1 text-xs text-slate-500 font-mono tabular-nums">
                {formatPercent(result.perPeriodRatePct)} per bulan × 12
              </p>
            </div>

            <div className="p-4 rounded-xl border border-slate-200 bg-white">
              <p className="text-xs font-medium text-slate-600">Bunga efektif tahunan</p>
              <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-teal-800">
                {effectiveDisplay}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Disetahunkan dengan bunga majemuk
              </p>
            </div>
          </>
        ) : (
          <>
            <div className="p-4 rounded-xl border border-slate-200 bg-white">
              <p className="text-xs font-medium text-slate-600">
                {result.tenorUnit === 'day' ? 'Bunga per hari' : 'Bunga per bulan'}
              </p>
              <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-teal-800">
                {formatPercent(
                  result.tenorUnit === 'day'
                    ? result.dailyRatePct ?? result.perPeriodRatePct
                    : result.perPeriodRatePct,
                )}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Suku bunga per periode dari arus kas
              </p>
            </div>

            <div className="p-4 rounded-xl border border-slate-200 bg-white">
              <p className="text-xs font-medium text-slate-600">Bunga efektif tahunan</p>
              <p
                className={`mt-1 font-bold text-teal-800 ${
                  result.effectiveOver1000Pct
                    ? 'text-lg leading-snug'
                    : 'text-2xl font-mono tabular-nums'
                }`}
              >
                {effectiveDisplay}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                {result.tenorUnit === 'day'
                  ? 'Disetahunkan untuk 365 hari'
                  : 'Disetahunkan dengan bunga majemuk'}
              </p>
            </div>
          </>
        )}
      </div>

      {/* Plain-Indonesian Summary */}
      <div className="p-4 rounded-xl border border-slate-200 bg-slate-50">
        <h3 className="text-sm font-semibold text-slate-900">Ringkasan Angka</h3>
        {summaryLoading ? (
          <div className="mt-2 space-y-2" aria-busy="true" aria-label="Menyusun ringkasan angka">
            <p className="text-xs text-slate-500">Menyusun ringkasan angka...</p>
            <div className="h-3.5 bg-slate-200 rounded w-full animate-pulse" />
            <div className="h-3.5 bg-slate-200 rounded w-11/12 animate-pulse" />
            <div className="h-3.5 bg-slate-200 rounded w-4/5 animate-pulse" />
          </div>
        ) : (
          <p className="mt-2 text-sm text-slate-700 leading-relaxed">{summary}</p>
        )}
      </div>

      {/* Late Fee Note if present */}
      {result.lateFeeNote && (
        <div className="p-4 rounded-xl border border-amber-300 bg-amber-50/60 flex items-start gap-3">
          <AlertCircle className="w-5 h-5 text-amber-800 shrink-0 mt-0.5" aria-hidden="true" />
          <div>
            <h3 className="text-sm font-semibold text-amber-950">Catatan Denda Keterlambatan</h3>
            <p className="mt-1 text-sm text-amber-900 leading-relaxed">{result.lateFeeNote}</p>
          </div>
        </div>
      )}

      {/* Payment Schedule Table */}
      <div>
        <div className="flex items-center justify-between gap-2 mb-3">
          <h3 className="text-base font-bold text-slate-900">Jadwal Pembayaran</h3>
          <span className="text-xs text-slate-500 font-mono tabular-nums">
            {result.schedule.length} baris
          </span>
        </div>
        <div className="border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto max-h-96 overflow-y-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead className="bg-slate-50 border-b border-slate-200 sticky top-0 z-10">
                <tr>
                  <th scope="col" className="py-2.5 px-3 font-semibold text-slate-700 whitespace-nowrap">
                    Periode
                  </th>
                  <th scope="col" className="py-2.5 px-3 font-semibold text-slate-700 text-right whitespace-nowrap">
                    Pokok / Cicilan
                  </th>
                  <th scope="col" className="py-2.5 px-3 font-semibold text-slate-700 text-right whitespace-nowrap">
                    Biaya
                  </th>
                  <th scope="col" className="py-2.5 px-3 font-semibold text-slate-700 text-right whitespace-nowrap">
                    Total Bayar
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {result.schedule.map((row) => (
                  <tr key={row.period} className="hover:bg-slate-50/70">
                    <td className="py-2.5 px-3 text-slate-800 whitespace-nowrap">{row.label}</td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                      {formatRupiah(row.basePayment)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                      {formatRupiah(row.recurringFee)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums font-semibold text-slate-900 whitespace-nowrap">
                      {formatRupiah(row.totalPayment)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Assumptions List */}
      <div className="pt-2 border-t border-slate-100">
        <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 mb-2">
          <Info className="w-4 h-4 text-slate-500" aria-hidden="true" />
          <h3>Asumsi Perhitungan</h3>
        </div>
        <ul className="space-y-1.5 text-sm text-slate-600 list-disc pl-5 leading-relaxed">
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
            className="w-full min-h-[48px] px-4 py-3 rounded-xl border border-teal-700 bg-teal-50 hover:bg-teal-100 text-teal-900 text-sm font-semibold transition-colors cursor-pointer"
          >
            Cek kapasitas kredit dengan tawaran ini
          </button>
        </div>
      )}
    </section>
  );
}
