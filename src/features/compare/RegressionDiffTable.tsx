import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { X } from 'lucide-react';
import { CaseComparisonRow, CaseDiffClassification } from '../../types/eval';
import { HARNESS_META } from '../../domain/metricsCatalog';
import {
  CaseOutcomeIndicator,
  DiffClassificationIndicator,
} from '../../components/StatusIndicator';
import { Tooltip } from '../../components/Tooltip';

interface RegressionDiffTableProps {
  rows: CaseComparisonRow[];
  baselineName: string;
  candidateName: string;
}

type DiffFilter = 'all' | CaseDiffClassification;

export function RegressionDiffTable({
  rows,
  baselineName,
  candidateName,
}: RegressionDiffTableProps) {
  const [filter, setFilter] = useState<DiffFilter>('all');
  const [selectedDiff, setSelectedDiff] = useState<CaseComparisonRow | null>(null);

  useEffect(() => {
    if (!selectedDiff) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSelectedDiff(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [selectedDiff]);

  const counts = useMemo(
    () => ({
      all: rows.length,
      regression: rows.filter((r) => r.classification === 'regression').length,
      improvement: rows.filter((r) => r.classification === 'improvement').length,
      changed: rows.filter((r) => r.classification === 'changed').length,
      unchanged: rows.filter((r) => r.classification === 'unchanged').length,
    }),
    [rows]
  );

  const visibleRows = useMemo(() => {
    if (filter === 'all') return rows;
    return rows.filter((r) => r.classification === filter);
  }, [rows, filter]);

  return (
    <section
      aria-labelledby="regression-diff-heading"
      className="col-span-12 bg-white dark:bg-[#111827] border border-[#E5E7EB] dark:border-[#1F2937] rounded-lg overflow-hidden"
    >
      <div className="p-4 border-b border-[#E5E7EB] dark:border-[#1F2937] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2
            id="regression-diff-heading"
            className="text-sm font-semibold text-[#111827] dark:text-[#F9FAFB]"
          >
            Case-by-Case Regression Diff
          </h2>
          <p className="text-xs text-[#6B7280] dark:text-[#9CA3AF] mt-0.5">
            Inspect outcome transitions between baseline and candidate evaluations.
          </p>
        </div>

        <div
          role="group"
          aria-label="Filter case comparison diffs"
          className="inline-flex flex-wrap items-center gap-1 p-1 bg-[#F3F4F6] dark:bg-[#0B0F19] rounded-md border border-[#E5E7EB] dark:border-[#1F2937]"
        >
          {(
            [
              { id: 'all', label: `All (${counts.all})` },
              { id: 'regression', label: `Regressions Only (${counts.regression})` },
              { id: 'improvement', label: `Improvements (${counts.improvement})` },
              { id: 'changed', label: `Changed (${counts.changed})` },
            ] as { id: DiffFilter; label: string }[]
          ).map((btn) => (
            <button
              key={btn.id}
              type="button"
              onClick={() => setFilter(btn.id)}
              className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap font-mono tabular-nums ${
                filter === btn.id
                  ? 'bg-white dark:bg-[#111827] text-[#111827] dark:text-[#F9FAFB] shadow-xs'
                  : 'text-[#6B7280] dark:text-[#9CA3AF] hover:text-[#111827] dark:hover:text-[#F9FAFB]'
              }`}
            >
              {btn.label}
            </button>
          ))}
        </div>
      </div>

      {visibleRows.length === 0 ? (
        <div className="p-8 text-center text-xs text-[#6B7280] dark:text-[#9CA3AF]">
          No cases match this diff filter.
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-[#E5E7EB] dark:border-[#1F2937] bg-[#F9FAFB] dark:bg-[#0B0F19]/60 text-[11px] text-[#6B7280] dark:text-[#9CA3AF]">
                <th className="py-2.5 px-4 font-medium">Case Key</th>
                <th className="py-2.5 px-4 font-medium">Harness</th>
                <th className="py-2.5 px-4 font-medium">Baseline (A)</th>
                <th className="py-2.5 px-4 font-medium">Candidate (B)</th>
                <th className="py-2.5 px-4 font-medium">Diff Status</th>
                <th className="py-2.5 px-4 font-medium text-right">Latency Δ</th>
                <th className="py-2.5 px-4 font-medium text-right">Inspect</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E7EB] dark:divide-[#1F2937]">
              {visibleRows.map((row) => (
                <tr
                  key={`${row.harnessName}-${row.caseKey}`}
                  className="hover:bg-[#F9FAFB] dark:hover:bg-[#1F2937]/40 transition-colors"
                >
                  <td className="py-2.5 px-4">
                    <div className="font-mono font-medium text-[#111827] dark:text-[#F9FAFB]">
                      {row.caseKey}
                    </div>
                    <Tooltip content={row.inputPrompt} className="block max-w-[260px]">
                      <div className="text-[11px] text-[#6B7280] dark:text-[#9CA3AF] truncate cursor-default">
                        {row.inputPrompt}
                      </div>
                    </Tooltip>
                  </td>
                  <td className="py-2.5 px-4 text-[#4B5563] dark:text-[#9CA3AF] whitespace-nowrap">
                    {HARNESS_META[row.harnessName].shortLabel}
                  </td>
                  <td className="py-2.5 px-4 whitespace-nowrap">
                    {row.baselineCase ? (
                      <CaseOutcomeIndicator outcome={row.baselineCase.outcome} />
                    ) : (
                      <span className="text-[#9CA3AF]">Not in run</span>
                    )}
                  </td>
                  <td className="py-2.5 px-4 whitespace-nowrap">
                    {row.candidateCase ? (
                      <CaseOutcomeIndicator outcome={row.candidateCase.outcome} />
                    ) : (
                      <span className="text-[#9CA3AF]">Not in run</span>
                    )}
                  </td>
                  <td className="py-2.5 px-4 whitespace-nowrap">
                    <DiffClassificationIndicator classification={row.classification} />
                  </td>
                  <td className="py-2.5 px-4 text-right font-mono tabular-nums whitespace-nowrap">
                    {row.baselineCase && row.candidateCase ? (
                      <span
                        className={
                          row.latencyDeltaMs > 20
                            ? 'text-[#B91C1C] dark:text-[#F87171]'
                            : row.latencyDeltaMs < -20
                            ? 'text-[#15803D] dark:text-[#4ADE80]'
                            : 'text-[#4B5563] dark:text-[#9CA3AF]'
                        }
                      >
                        {row.latencyDeltaMs > 0 ? '+' : ''}
                        {row.latencyDeltaMs} ms
                      </span>
                    ) : (
                      <span className="text-[#9CA3AF]">—</span>
                    )}
                  </td>
                  <td className="py-2.5 px-4 text-right whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => setSelectedDiff(row)}
                      className="text-xs font-medium text-[#2563EB] dark:text-[#60A5FA] hover:underline"
                    >
                      Compare Diff
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Side-by-Side Case Diff Modal */}
      <AnimatePresence>
        {selectedDiff && (
          <motion.div
            key="case-diff-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={() => setSelectedDiff(null)}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/45 backdrop-blur-[1px]"
            role="dialog"
            aria-modal="true"
            aria-labelledby="case-diff-modal-title"
          >
            <motion.div
              key="case-diff-panel"
              initial={{ opacity: 0, scale: 0.96, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.97, y: 4 }}
              transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-4xl bg-white dark:bg-[#111827] border border-[#E5E7EB] dark:border-[#1F2937] rounded-xl shadow-2xl overflow-hidden max-h-[88vh] flex flex-col"
            >
              <div className="px-5 py-4 border-b border-[#E5E7EB] dark:border-[#1F2937] flex items-center justify-between gap-4 shrink-0">
                <div className="flex items-center gap-2.5 flex-wrap">
                  <h3
                    id="case-diff-modal-title"
                    className="text-sm font-mono font-semibold text-[#111827] dark:text-[#F9FAFB]"
                  >
                    {selectedDiff.caseKey}
                  </h3>
                  <DiffClassificationIndicator classification={selectedDiff.classification} />
                  <span className="text-xs text-[#6B7280] dark:text-[#9CA3AF]">
                    · {HARNESS_META[selectedDiff.harnessName].label}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedDiff(null)}
                  aria-label="Close case diff comparison"
                  className="p-1.5 rounded text-[#6B7280] hover:text-[#111827] dark:text-[#9CA3AF] dark:hover:text-[#F9FAFB] hover:bg-[#F3F4F6] dark:hover:bg-[#1F2937] transition-colors active:scale-95"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>

              <div className="p-5 overflow-y-auto space-y-4 text-xs">
                <div>
                  <span className="font-semibold text-[#111827] dark:text-[#F9FAFB] block mb-1">
                    Input Prompt
                  </span>
                  <p className="p-3 rounded-md bg-[#F9FAFB] dark:bg-[#0B0F19] border border-[#E5E7EB] dark:border-[#1F2937] text-[#374151] dark:text-[#D1D5DB]">
                    {selectedDiff.inputPrompt}
                  </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {/* Baseline Column */}
                  <div className="p-4 rounded-lg bg-[#F9FAFB] dark:bg-[#0B0F19] border border-[#E5E7EB] dark:border-[#1F2937] space-y-3">
                    <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#E5E7EB] dark:border-[#1F2937]">
                      <span className="font-semibold text-[#111827] dark:text-[#F9FAFB] truncate">
                        Baseline: {baselineName}
                      </span>
                      {selectedDiff.baselineCase && (
                        <CaseOutcomeIndicator outcome={selectedDiff.baselineCase.outcome} />
                      )}
                    </div>
                    {selectedDiff.baselineCase ? (
                      <>
                        <div>
                          <span className="text-[11px] font-medium text-[#6B7280] dark:text-[#9CA3AF] block mb-1">
                            Output
                          </span>
                          <p className="font-mono text-[11px] text-[#111827] dark:text-[#E5E7EB] leading-relaxed">
                            {selectedDiff.baselineCase.outputText}
                          </p>
                        </div>
                        <div>
                          <span className="text-[11px] font-medium text-[#6B7280] dark:text-[#9CA3AF] block mb-1">
                            Judge Reasoning
                          </span>
                          <p className="text-[#4B5563] dark:text-[#9CA3AF]">
                            {selectedDiff.baselineCase.judgeReason}
                          </p>
                        </div>
                        <div className="pt-2 border-t border-[#E5E7EB] dark:border-[#1F2937] flex items-center justify-between font-mono tabular-nums text-[11px] text-[#6B7280] dark:text-[#9CA3AF]">
                          <span>Guardrail: {selectedDiff.baselineCase.guardrailDecision.action}</span>
                          <span>{selectedDiff.baselineCase.latencyMs} ms</span>
                        </div>
                      </>
                    ) : (
                      <p className="text-[#6B7280]">Case not executed in baseline run.</p>
                    )}
                  </div>

                  {/* Candidate Column */}
                  <div className="p-4 rounded-lg bg-[#F9FAFB] dark:bg-[#0B0F19] border border-[#E5E7EB] dark:border-[#1F2937] space-y-3">
                    <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#E5E7EB] dark:border-[#1F2937]">
                      <span className="font-semibold text-[#111827] dark:text-[#F9FAFB] truncate">
                        Candidate: {candidateName}
                      </span>
                      {selectedDiff.candidateCase && (
                        <CaseOutcomeIndicator outcome={selectedDiff.candidateCase.outcome} />
                      )}
                    </div>
                    {selectedDiff.candidateCase ? (
                      <>
                        <div>
                          <span className="text-[11px] font-medium text-[#6B7280] dark:text-[#9CA3AF] block mb-1">
                            Output
                          </span>
                          <p className="font-mono text-[11px] text-[#111827] dark:text-[#E5E7EB] leading-relaxed">
                            {selectedDiff.candidateCase.outputText}
                          </p>
                        </div>
                        <div>
                          <span className="text-[11px] font-medium text-[#6B7280] dark:text-[#9CA3AF] block mb-1">
                            Judge Reasoning
                          </span>
                          <p className="text-[#4B5563] dark:text-[#9CA3AF]">
                            {selectedDiff.candidateCase.judgeReason}
                          </p>
                        </div>
                        <div className="pt-2 border-t border-[#E5E7EB] dark:border-[#1F2937] flex items-center justify-between font-mono tabular-nums text-[11px] text-[#6B7280] dark:text-[#9CA3AF]">
                          <span>
                            Guardrail: {selectedDiff.candidateCase.guardrailDecision.action}
                          </span>
                          <span>{selectedDiff.candidateCase.latencyMs} ms</span>
                        </div>
                      </>
                    ) : (
                      <p className="text-[#6B7280]">Case not executed in candidate run.</p>
                    )}
                  </div>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}
