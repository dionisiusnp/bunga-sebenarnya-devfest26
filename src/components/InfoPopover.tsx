import React, { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { HelpCircle, X } from 'lucide-react';

interface InfoPopoverProps {
  label: string;
  description: string;
  example?: string;
}

export function InfoPopover({ label, description, example }: InfoPopoverProps) {
  const [open, setOpen] = useState(false);
  const [alignRight, setAlignRight] = useState(false);
  const [horizontalShift, setHorizontalShift] = useState(0);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const popoverRef = useRef<HTMLDivElement | null>(null);
  const popoverId = useId();

  useEffect(() => {
    if (!open) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        setOpen(false);
        triggerRef.current?.focus();
      }
    };

    const handlePointerDown = (event: PointerEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    document.addEventListener('pointerdown', handlePointerDown);

    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('pointerdown', handlePointerDown);
    };
  }, [open]);

  useLayoutEffect(() => {
    if (!open || !triggerRef.current || !popoverRef.current) {
      setHorizontalShift(0);
      return;
    }

    const triggerRect = triggerRef.current.getBoundingClientRect();
    const popWidth = Math.min(288, window.innerWidth - 32);
    const spaceRight = window.innerWidth - triggerRect.left;

    const shouldAlignRight = spaceRight < popWidth + 16 && triggerRect.right > popWidth + 16;
    setAlignRight(shouldAlignRight);

    // Measure actual overflow after alignment and shift within viewport padding (16px)
    const popRect = popoverRef.current.getBoundingClientRect();
    const margin = 16;
    let delta = 0;
    if (popRect.right > window.innerWidth - margin) {
      delta = window.innerWidth - margin - popRect.right;
    } else if (popRect.left < margin) {
      delta = margin - popRect.left;
    }
    setHorizontalShift(delta);
  }, [open]);

  return (
    <div ref={containerRef} className="relative inline-flex items-center shrink-0">
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-label={`Info ${label}`}
        aria-expanded={open}
        aria-controls={open ? popoverId : undefined}
        className="min-h-[44px] min-w-[44px] -my-2.5 -mr-2 inline-flex items-center justify-center rounded-full text-slate-500 hover:text-teal-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 cursor-pointer transition-colors"
      >
        <span
          aria-hidden="true"
          className={`w-5 h-5 rounded-full border inline-flex items-center justify-center transition-colors ${
            open
              ? 'border-teal-700 bg-teal-50 text-teal-800'
              : 'border-slate-300 bg-white text-slate-600'
          }`}
        >
          <HelpCircle className="w-3.5 h-3.5" />
        </span>
      </button>

      {open && (
        <div
          ref={popoverRef}
          id={popoverId}
          role="dialog"
          aria-label={`Penjelasan ${label}`}
          style={{
            transform: horizontalShift !== 0 ? `translateX(${horizontalShift}px)` : undefined,
          }}
          className={`absolute top-full mt-1.5 z-30 w-[min(18rem,calc(100vw-2rem))] rounded-xl border border-slate-200 bg-white p-3.5 shadow-lg text-left wrap-anywhere ${
            alignRight ? 'right-0' : 'left-0'
          }`}
        >
          <div className="flex items-start justify-between gap-2">
            <p className="text-xs font-semibold text-slate-900 leading-snug">{label}</p>
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                triggerRef.current?.focus();
              }}
              aria-label={`Tutup penjelasan ${label}`}
              className="min-h-[44px] min-w-[44px] -mt-2.5 -mr-2.5 inline-flex items-center justify-center rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
          <p className="mt-1 text-xs text-slate-700 leading-relaxed">{description}</p>
          {example && (
            <p className="mt-2 pt-2 border-t border-slate-100 text-xs text-slate-600 leading-relaxed">
              {example}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
