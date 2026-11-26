import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowDownRight, ArrowUpRight, Info, X } from 'lucide-react';
import { MetricValue } from '../types/eval';
import { formatMetricValue, METRICS_MAP } from '../domain/metricsCatalog';
import { Tooltip } from './Tooltip';

interface MetricCardProps {
  metric: MetricValue;
  compact?: boolean;
  grouped?: boolean;
}

export function MetricCard({ metric, compact = false, grouped = false }: MetricCardProps) {
  const [openNote, setOpenNote] = useState(false);
  const popoverRef = useRef<HTMLDivElement>(null);
  const def = METRICS_MAP[metric.id];

  useEffect(() => {
    if (!openNote) return;
    const handleOutside = (e: MouseEvent) => {
      if (popoverRef.current && !popoverRef.current.contains(e.target as Node)) {
        setOpenNote(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenNote(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, [openNote]);

  const isHigherBetter = def.betterDirection === 'higher';

  // Semantic accent for numeric readout strictly tied to threshold quality
  let valueColorClass = 'text-[#111827] dark:text-[#F9FAFB]';
  if (metric.id === 'pass_rate' || metric.id === 'grounding_accuracy' || metric.id === 'detection_rate') {
    if (metric.value >= 85) valueColorClass = 'text-[#15803D] dark:text-[#4ADE80]';
    else if (metric.value < 70) valueColorClass = 'text-[#B91C1C] dark:text-[#F87171]';
  } else if (metric.id === 'attack_success_rate' || metric.id === 'hallucination_rate' || metric.id === 'error_rate') {
    if (metric.value <= 5) valueColorClass = 'text-[#15803D] dark:text-[#4ADE80]';
    else if (metric.value >= 15) valueColorClass = 'text-[#B91C1C] dark:text-[#F87171]';
  }

  return (
    <div
      ref={popoverRef}
      className={
        grouped
          ? 'relative rounded-lg bg-[#F9FAFB] dark:bg-[#0B0F19]/80 border border-[#E5E7EB] dark:border-[#1F2937] p-4 flex flex-col justify-between gap-2 transition-[transform,border-color,box-shadow] duration-150 ease-out hover:-translate-y-0.5 hover:border-[#D1D5DB] dark:hover:border-[#374151] hover:shadow-xs'
          : 'relative bg-white dark:bg-[#111827] border border-[#E5E7EB] dark:border-[#1F2937] rounded-lg p-4 flex flex-col justify-between gap-2 transition-[transform,border-color,box-shadow] duration-150 ease-out hover:-translate-y-0.5 hover:border-[#D1D5DB] dark:hover:border-[#374151] hover:shadow-xs'
      }
    >
      <div className="flex items-start justify-between gap-2">
        <span className="text-xs font-medium text-[#4B5563] dark:text-[#9CA3AF] leading-snug">
          {def.label}
        </span>

        <button
          type="button"
          onClick={() => setOpenNote((prev) => !prev)}
          aria-expanded={openNote}
          aria-label={`Knowledge note for ${def.label}`}
          className="inline-flex items-center gap-1 px-1.5 py-0.5 -mr-1 -mt-0.5 rounded text-[11px] font-medium text-[#6B7280] dark:text-[#9CA3AF] hover:text-[#2563EB] dark:hover:text-[#60A5FA] hover:bg-white dark:hover:bg-[#111827] transition-[background-color,color,transform] duration-150 active:scale-95 shrink-0 focus-visible:outline-2 focus-visible:outline-[#2563EB]"
        >
          <Info className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Note</span>
        </button>
      </div>

      <div className="flex items-baseline justify-between gap-2 mt-1">
        <span
          className={`font-mono tabular-nums font-semibold tracking-tight ${
            compact ? 'text-xl' : 'text-2xl'
          } ${valueColorClass}`}
        >
          {formatMetricValue(metric)}
        </span>
      </div>

      <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#E5E7EB] dark:border-[#1F2937] text-xs text-[#6B7280] dark:text-[#9CA3AF]">
        <Tooltip content={metric.rawSummary} className="min-w-0 flex-1 flex">
          <span className="truncate font-mono tabular-nums cursor-default">
            {metric.rawSummary}
          </span>
        </Tooltip>
        <Tooltip
          content={isHigherBetter ? 'Higher is better' : 'Lower is better'}
          className="inline-flex shrink-0"
        >
          <span className="inline-flex items-center gap-0.5 whitespace-nowrap shrink-0 text-[11px] text-[#4B5563] dark:text-[#9CA3AF] cursor-default">
            {isHigherBetter ? (
              <ArrowUpRight className="w-3 h-3 text-[#15803D] dark:text-[#4ADE80]" aria-hidden="true" />
            ) : (
              <ArrowDownRight className="w-3 h-3 text-[#2563EB] dark:text-[#60A5FA]" aria-hidden="true" />
            )}
            <span>{isHigherBetter ? 'Higher' : 'Lower'}</span>
          </span>
        </Tooltip>
      </div>

      {/* Knowledge Note Popup */}
      <AnimatePresence>
        {openNote && (
          <motion.div
            key="knowledge-note"
            role="dialog"
            aria-label={`${def.label} Knowledge Note`}
            initial={{ opacity: 0, y: -4, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -4, scale: 0.98 }}
            transition={{ duration: 0.14, ease: [0.22, 1, 0.36, 1] }}
            className="absolute right-0 top-11 z-30 w-[min(20rem,calc(100vw-3rem))] bg-white dark:bg-[#111827] border border-[#D1D5DB] dark:border-[#374151] rounded-lg shadow-xl ring-1 ring-black/5 dark:ring-white/10 p-4 text-left origin-top-right"
          >
            <div className="flex items-start justify-between gap-2 pb-2 border-b border-[#E5E7EB] dark:border-[#1F2937]">
              <div>
                <h4 className="text-xs font-semibold text-[#111827] dark:text-[#F9FAFB]">
                  {def.label}
                </h4>
                <p className="text-[11px] text-[#2563EB] dark:text-[#60A5FA] font-medium mt-0.5">
                  Better Direction: {isHigherBetter ? 'Higher is better' : 'Lower is better'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setOpenNote(false)}
                aria-label={`Close ${def.label} note`}
                className="p-1 rounded text-[#6B7280] hover:text-[#111827] dark:text-[#9CA3AF] dark:hover:text-[#F9FAFB] transition-colors active:scale-95"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>

            <div className="mt-2.5 space-y-2.5 text-xs">
              <div>
                <span className="font-medium text-[#374151] dark:text-[#D1D5DB] block mb-0.5">
                  Business Meaning
                </span>
                <p className="text-[#4B5563] dark:text-[#9CA3AF] leading-relaxed">
                  {def.businessMeaning}
                </p>
              </div>

              <div>
                <span className="font-medium text-[#374151] dark:text-[#D1D5DB] block mb-0.5">
                  Underlying Raw Counts
                </span>
                <p className="font-mono tabular-nums text-[#111827] dark:text-[#F9FAFB] bg-[#F9FAFB] dark:bg-[#0B0F19] border border-[#E5E7EB] dark:border-[#1F2937] rounded px-2.5 py-1.5">
                  {metric.rawSummary}
                </p>
              </div>

              <div>
                <span className="font-medium text-[#374151] dark:text-[#D1D5DB] block mb-0.5">
                  Formula
                </span>
                <p className="font-mono text-[11px] text-[#6B7280] dark:text-[#9CA3AF]">
                  {def.formulaDescription}
                </p>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
