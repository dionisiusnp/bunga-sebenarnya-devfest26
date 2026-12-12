import React from 'react';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';

export interface DemoStepConfig {
  stepNumber: number;
  totalSteps: number;
  caption: string;
}

interface DemoStepperBarProps {
  step: DemoStepConfig;
  onPrev: () => void;
  onNext: () => void;
  onExit: () => void;
}

export function DemoStepperBar({
  step,
  onPrev,
  onNext,
  onExit,
}: DemoStepperBarProps) {
  const isFirst = step.stepNumber <= 1;
  const isLast = step.stepNumber >= step.totalSteps;

  return (
    <aside
      aria-label="Kontrol demo otomatis"
      className="fixed z-40 bottom-[max(1rem,env(safe-area-inset-bottom))] left-[max(0.75rem,env(safe-area-inset-left))] sm:bottom-[max(1.5rem,env(safe-area-inset-bottom))] sm:left-[max(1.5rem,env(safe-area-inset-left))] w-[min(24rem,calc(100vw-5.25rem))] sm:w-[min(30rem,calc(100vw-11rem))] bg-white border border-slate-300 rounded-2xl shadow-xl p-3 sm:p-4 space-y-2.5"
    >
      <div className="flex items-center justify-between gap-2 min-w-0">
        <span className="text-xs font-bold text-teal-800 whitespace-nowrap">
          Langkah {step.stepNumber} dari {step.totalSteps}
        </span>
        <span className="hidden sm:inline text-[11px] text-slate-500 whitespace-nowrap">
          Panah kiri/kanan · Esc keluar
        </span>
      </div>

      <p className="text-xs sm:text-sm text-slate-800 font-medium leading-snug wrap-anywhere">
        {step.caption}
      </p>

      <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
        <button
          type="button"
          onClick={onPrev}
          disabled={isFirst}
          className="min-h-[44px] px-2.5 sm:px-3 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 disabled:opacity-45 disabled:pointer-events-none text-xs font-semibold text-slate-800 inline-flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap"
        >
          <ChevronLeft className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Sebelumnya</span>
        </button>

        <button
          type="button"
          onClick={onNext}
          disabled={isLast}
          className="min-h-[44px] px-2.5 sm:px-3 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 disabled:opacity-45 disabled:pointer-events-none text-xs font-semibold text-white inline-flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap"
        >
          <span>Lanjut</span>
          <ChevronRight className="w-4 h-4 shrink-0" aria-hidden="true" />
        </button>

        <button
          type="button"
          onClick={onExit}
          className="min-h-[44px] px-2.5 sm:px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-medium text-slate-700 inline-flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap sm:ml-auto"
        >
          <X className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>Keluar demo</span>
        </button>
      </div>
    </aside>
  );
}
