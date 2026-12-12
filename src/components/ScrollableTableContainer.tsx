import React, { useEffect, useRef, useState } from 'react';

interface ScrollableTableContainerProps {
  children: React.ReactNode;
  maxHeightClass?: string;
  watchKey?: string | number;
}

export function ScrollableTableContainer({
  children,
  maxHeightClass = '',
  watchKey,
}: ScrollableTableContainerProps) {
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const [needsHorizontalScroll, setNeedsHorizontalScroll] = useState(false);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;

    const checkOverflow = () => {
      const isNarrow = window.innerWidth < 768;
      const overflows = el.scrollWidth > el.clientWidth + 1;
      setNeedsHorizontalScroll(isNarrow && overflows);
    };

    checkOverflow();

    const observer =
      typeof ResizeObserver !== 'undefined' ? new ResizeObserver(checkOverflow) : null;
    observer?.observe(el);
    window.addEventListener('resize', checkOverflow);

    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', checkOverflow);
    };
  }, [watchKey]);

  return (
    <div className="min-w-0 space-y-1.5">
      {needsHorizontalScroll && (
        <p className="md:hidden text-xs text-slate-500">
          Geser ke samping untuk melihat semua kolom
        </p>
      )}
      <div className="min-w-0 border border-slate-200 rounded-xl overflow-hidden bg-white">
        <div
          ref={scrollRef}
          className={`w-full overflow-x-auto ${maxHeightClass}`}
          tabIndex={0}
          aria-label="Tabel dapat digeser ke samping jika layar sempit"
        >
          {children}
        </div>
      </div>
    </div>
  );
}
