import { Check } from 'lucide-react';
import { HarnessType, TestSuite } from '../../types/eval';
import { HARNESS_META } from '../../domain/metricsCatalog';

interface HarnessSelectorProps {
  selectedHarnesses: HarnessType[];
  selectedSuite: TestSuite | null;
  onChange: (harnesses: HarnessType[]) => void;
}

const HARNESS_ORDER: HarnessType[] = ['chat', 'rag', 'agent'];

export function HarnessSelector({
  selectedHarnesses,
  selectedSuite,
  onChange,
}: HarnessSelectorProps) {
  const toggleHarness = (harness: HarnessType) => {
    if (selectedHarnesses.includes(harness)) {
      onChange(selectedHarnesses.filter((h) => h !== harness));
    } else {
      const next = [...selectedHarnesses, harness];
      onChange(HARNESS_ORDER.filter((h) => next.includes(h)));
    }
  };

  return (
    <fieldset>
      <legend className="text-xs font-semibold text-[#111827] dark:text-[#F9FAFB] mb-1">
        Target Harnesses (1..N) <span className="text-[#DC2626] dark:text-[#F87171]">*</span>
      </legend>
      <p className="text-xs text-[#6B7280] dark:text-[#9CA3AF] mb-3">
        Multiple harnesses execute as a single unified evaluation run while preserving per-harness metric breakdowns.
      </p>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {HARNESS_ORDER.map((harness) => {
          const meta = HARNESS_META[harness];
          const isSelected = selectedHarnesses.includes(harness);
          const caseCount = selectedSuite ? selectedSuite.harnessCounts[harness] : 0;
          const isUnavailableInSuite = selectedSuite !== null && caseCount === 0;

          return (
            <button
              key={harness}
              type="button"
              role="checkbox"
              aria-checked={isSelected}
              disabled={isUnavailableInSuite}
              onClick={() => toggleHarness(harness)}
              className={`text-left p-3.5 rounded-lg border transition-[transform,border-color,background-color,box-shadow] duration-150 ease-out flex flex-col justify-between gap-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]/40 ${
                isUnavailableInSuite
                  ? 'opacity-45 cursor-not-allowed bg-[#F9FAFB] dark:bg-[#0B0F19] border-[#E5E7EB] dark:border-[#1F2937]'
                  : isSelected
                  ? 'bg-[#2563EB]/[0.06] dark:bg-[#3B82F6]/[0.12] border-[#2563EB] dark:border-[#3B82F6] hover:-translate-y-0.5 hover:shadow-xs active:scale-[0.985]'
                  : 'bg-white dark:bg-[#111827] border-[#E5E7EB] dark:border-[#1F2937] hover:border-[#9CA3AF] dark:hover:border-[#4B5563] hover:-translate-y-0.5 hover:shadow-xs active:scale-[0.985]'
              }`}
            >
              <div className="flex items-center justify-between gap-2 w-full">
                <span className="text-xs font-semibold text-[#111827] dark:text-[#F9FAFB]">
                  {meta.label}
                </span>
                <span
                  className={`w-4 h-4 rounded flex items-center justify-center border shrink-0 transition-[background-color,border-color,transform] duration-150 ${
                    isSelected
                      ? 'bg-[#2563EB] dark:bg-[#3B82F6] border-[#2563EB] dark:border-[#3B82F6] text-white scale-100'
                      : 'border-[#D1D5DB] dark:border-[#4B5563] bg-white dark:bg-[#0B0F19] scale-95'
                  }`}
                >
                  <Check
                    className={`w-3 h-3 transition-[opacity,transform] duration-150 ${
                      isSelected ? 'opacity-100 scale-100' : 'opacity-0 scale-50'
                    }`}
                    aria-hidden="true"
                  />
                </span>
              </div>

              <p className="text-[11px] text-[#6B7280] dark:text-[#9CA3AF] leading-relaxed">
                {meta.description}
              </p>

              <div className="pt-2 border-t border-[#E5E7EB] dark:border-[#1F2937] flex items-center justify-between text-[11px] font-mono tabular-nums">
                <span className="text-[#4B5563] dark:text-[#9CA3AF]">Matched cases</span>
                <span
                  className={
                    caseCount > 0
                      ? 'font-semibold text-[#111827] dark:text-[#F9FAFB]'
                      : 'text-[#9CA3AF]'
                  }
                >
                  {caseCount}
                </span>
              </div>
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}
