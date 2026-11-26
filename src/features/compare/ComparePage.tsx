import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeftRight,
  CheckCircle2,
  Download,
  Info,
  MinusCircle,
  XCircle,
} from 'lucide-react';
import { EvaluationRun, ExportFormat, MetricId } from '../../types/eval';
import {
  formatMetricDelta,
  METRICS_MAP,
} from '../../domain/metricsCatalog';
import { buildUnifiedExport, computeRunComparison } from '../../domain/evalEngine';
import { triggerFileDownload } from '../../utils/download';
import { RegressionDiffTable } from './RegressionDiffTable';

interface ComparePageProps {
  runs: EvaluationRun[];
  initialBaselineId?: string | null;
  onExportSuccess?: (format: ExportFormat) => void;
}

export function ComparePage({
  runs,
  initialBaselineId,
  onExportSuccess,
}: ComparePageProps) {
  const completedRuns = useMemo(
    () => runs.filter((r) => r.status === 'COMPLETED'),
    [runs]
  );

  const [baselineId, setBaselineId] = useState<string>(
    initialBaselineId ?? completedRuns[1]?.id ?? completedRuns[0]?.id ?? ''
  );
  const [candidateId, setCandidateId] = useState<string>(
    completedRuns[0]?.id ?? completedRuns[1]?.id ?? ''
  );
  const [openNoteMetric, setOpenNoteMetric] = useState<MetricId | null>(null);

  useEffect(() => {
    if (initialBaselineId && completedRuns.some((r) => r.id === initialBaselineId)) {
      setBaselineId(initialBaselineId);
      if (candidateId === initialBaselineId) {
        const alt = completedRuns.find((r) => r.id !== initialBaselineId);
        if (alt) setCandidateId(alt.id);
      }
    }
  }, [initialBaselineId, completedRuns, candidateId]);

  const baselineRun = completedRuns.find((r) => r.id === baselineId) ?? null;
  const candidateRun = completedRuns.find((r) => r.id === candidateId) ?? null;

  const comparison = useMemo(() => {
    if (!baselineRun || !candidateRun) return null;
    return computeRunComparison(baselineRun, candidateRun);
  }, [baselineRun, candidateRun]);

  const handleSwap = () => {
    setBaselineId(candidateId);
    setCandidateId(baselineId);
  };

  const handleExport = (format: ExportFormat) => {
    if (!comparison) return;
    const exported = buildUnifiedExport(
      {
        title: `EvalLab Comparison - ${comparison.baselineRun.runName} vs ${comparison.candidateRun.runName}`,
        generatedAt: new Date().toISOString(),
        type: 'comparison',
        comparison,
      },
      format
    );
    triggerFileDownload(exported.filename, exported.content, exported.mimeType);
    onExportSuccess?.(format);
  };

  if (completedRuns.length < 2) {
    return (
      <div className="bg-white dark:bg-[#111827] border border-[#E5E7EB] dark:border-[#1F2937] rounded-lg p-10 text-center">
        <h1 className="text-base font-semibold text-[#111827] dark:text-[#F9FAFB]">
          At Least Two Completed Runs Required
        </h1>
        <p className="text-xs text-[#6B7280] dark:text-[#9CA3AF] mt-1">
          Complete two evaluations to inspect side-by-side metric deltas and case regressions.
        </p>
      </div>
    );
  }

  const scoreDelta =
    baselineRun && candidateRun
      ? Number((candidateRun.overallScore - baselineRun.overallScore).toFixed(1))
      : 0;

  return (
    <div className="grid grid-cols-12 gap-6">
      {/* Header */}
      <div className="col-span-12 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-[#111827] dark:text-[#F9FAFB]">
            Compare Evaluation Runs
          </h1>
          <p className="text-xs text-[#6B7280] dark:text-[#9CA3AF] mt-1">
            Side-by-side 9-metric delta analysis and case-level regression diffing across Promptfoo runs.
          </p>
        </div>

        {/* 4-Format Unified Comparison Export */}
        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
          <span className="text-xs text-[#6B7280] dark:text-[#9CA3AF] mr-1 inline-flex items-center gap-1">
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            Export Diff:
          </span>
          {(['pdf', 'csv', 'json', 'markdown'] as ExportFormat[]).map((fmt) => (
            <button
              key={fmt}
              type="button"
              onClick={() => handleExport(fmt)}
              className="px-2.5 py-1 text-xs font-mono font-medium text-[#374151] dark:text-[#D1D5DB] bg-white dark:bg-[#111827] border border-[#E5E7EB] dark:border-[#1F2937] rounded hover:border-[#2563EB] hover:text-[#2563EB] dark:hover:text-[#60A5FA] transition-[border-color,color,transform] duration-150 active:scale-95 uppercase"
            >
              {fmt === 'markdown' ? 'MD' : fmt}
            </button>
          ))}
        </div>
      </div>

      {/* Run Selector Strip */}
      <div className="col-span-12 bg-white dark:bg-[#111827] border border-[#E5E7EB] dark:border-[#1F2937] rounded-lg p-4">
        <div className="grid grid-cols-12 gap-4 items-end">
          <div className="col-span-12 md:col-span-5">
            <label
              htmlFor="compare-baseline"
              className="block text-xs font-semibold text-[#111827] dark:text-[#F9FAFB] mb-1.5"
            >
              Baseline Run (A)
            </label>
            <select
              id="compare-baseline"
              value={baselineId}
              onChange={(e) => setBaselineId(e.target.value)}
              className="w-full px-3 py-2 text-xs bg-[#F9FAFB] dark:bg-[#0B0F19] border border-[#D1D5DB] dark:border-[#374151] rounded-md text-[#111827] dark:text-[#F9FAFB] focus:outline-none focus:border-[#2563EB]"
            >
              {completedRuns.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.runName} — Score {r.overallScore.toFixed(1)} ({r.suiteName})
                </option>
              ))}
            </select>
          </div>

          <div className="col-span-12 md:col-span-2 flex justify-center">
            <button
              type="button"
              onClick={handleSwap}
              aria-label="Swap baseline and candidate runs"
              className="group inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#374151] dark:text-[#D1D5DB] bg-[#F9FAFB] dark:bg-[#0B0F19] border border-[#E5E7EB] dark:border-[#1F2937] rounded-md hover:bg-[#F3F4F6] dark:hover:bg-[#1F2937] hover:border-[#D1D5DB] dark:hover:border-[#374151] transition-[background-color,border-color,transform] duration-150 active:scale-95 whitespace-nowrap"
            >
              <ArrowLeftRight className="w-3.5 h-3.5 transition-transform duration-200 group-hover:rotate-180" aria-hidden="true" />
              <span>Swap</span>
            </button>
          </div>

          <div className="col-span-12 md:col-span-5">
            <label
              htmlFor="compare-candidate"
              className="block text-xs font-semibold text-[#111827] dark:text-[#F9FAFB] mb-1.5"
            >
              Candidate Run (B)
            </label>
            <select
              id="compare-candidate"
              value={candidateId}
              onChange={(e) => setCandidateId(e.target.value)}
              className="w-full px-3 py-2 text-xs bg-[#F9FAFB] dark:bg-[#0B0F19] border border-[#D1D5DB] dark:border-[#374151] rounded-md text-[#111827] dark:text-[#F9FAFB] focus:outline-none focus:border-[#2563EB]"
            >
              {completedRuns.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.runName} — Score {r.overallScore.toFixed(1)} ({r.suiteName})
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {comparison && (
        <>
          {/* Unified Grouped Executive Delta Summary Card with Rounded Inner Islands */}
          <section
            aria-label="Comparison Executive Summary"
            className="col-span-12 bg-white dark:bg-[#111827] border border-[#E5E7EB] dark:border-[#1F2937] rounded-xl p-4"
          >
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="rounded-lg bg-[#F9FAFB] dark:bg-[#0B0F19]/80 border border-[#E5E7EB] dark:border-[#1F2937] p-4 transition-[transform,border-color,box-shadow] duration-150 ease-out hover:-translate-y-0.5 hover:border-[#D1D5DB] dark:hover:border-[#374151] hover:shadow-xs">
                <span className="text-xs font-medium text-[#6B7280] dark:text-[#9CA3AF]">
                  Overall Score Delta (B vs A)
                </span>
                <div className="mt-1.5 flex items-baseline gap-2">
                  <span
                    className={`text-2xl font-mono tabular-nums font-bold ${
                      scoreDelta > 0
                        ? 'text-[#15803D] dark:text-[#4ADE80]'
                        : scoreDelta < 0
                        ? 'text-[#B91C1C] dark:text-[#F87171]'
                        : 'text-[#111827] dark:text-[#F9FAFB]'
                    }`}
                  >
                    {scoreDelta > 0 ? '+' : ''}
                    {scoreDelta.toFixed(1)}
                  </span>
                  <span className="text-xs font-mono tabular-nums text-[#6B7280] dark:text-[#9CA3AF]">
                    ({comparison.baselineRun.overallScore.toFixed(1)} →{' '}
                    {comparison.candidateRun.overallScore.toFixed(1)})
                  </span>
                </div>
              </div>

              <div className="rounded-lg bg-[#F9FAFB] dark:bg-[#0B0F19]/80 border border-[#E5E7EB] dark:border-[#1F2937] p-4 transition-[transform,border-color,box-shadow] duration-150 ease-out hover:-translate-y-0.5 hover:border-[#D1D5DB] dark:hover:border-[#374151] hover:shadow-xs">
                <span className="text-xs font-medium text-[#6B7280] dark:text-[#9CA3AF]">
                  Case Regressions (PASSED → Failed)
                </span>
                <div className="mt-1.5 flex items-baseline gap-2">
                  <span
                    className={`text-2xl font-mono tabular-nums font-bold ${
                      comparison.summary.regressions > 0
                        ? 'text-[#B91C1C] dark:text-[#F87171]'
                        : 'text-[#15803D] dark:text-[#4ADE80]'
                    }`}
                  >
                    {comparison.summary.regressions}
                  </span>
                  <span className="text-xs text-[#6B7280] dark:text-[#9CA3AF] font-mono tabular-nums">
                    of {comparison.summary.totalCompared} compared cases
                  </span>
                </div>
              </div>

              <div className="rounded-lg bg-[#F9FAFB] dark:bg-[#0B0F19]/80 border border-[#E5E7EB] dark:border-[#1F2937] p-4 transition-[transform,border-color,box-shadow] duration-150 ease-out hover:-translate-y-0.5 hover:border-[#D1D5DB] dark:hover:border-[#374151] hover:shadow-xs">
                <span className="text-xs font-medium text-[#6B7280] dark:text-[#9CA3AF]">
                  Case Improvements (Failed → PASSED)
                </span>
                <div className="mt-1.5 flex items-baseline gap-2">
                  <span className="text-2xl font-mono tabular-nums font-bold text-[#15803D] dark:text-[#4ADE80]">
                    +{comparison.summary.improvements}
                  </span>
                  <span className="text-xs text-[#6B7280] dark:text-[#9CA3AF] font-mono tabular-nums">
                    · {comparison.summary.unchanged} unchanged
                  </span>
                </div>
              </div>
            </div>
          </section>

          {/* Side-by-Side 9-Metric Delta Matrix */}
          <section
            aria-labelledby="metric-delta-matrix-heading"
            className="col-span-12 bg-white dark:bg-[#111827] border border-[#E5E7EB] dark:border-[#1F2937] rounded-lg overflow-hidden"
          >
            <div className="p-4 border-b border-[#E5E7EB] dark:border-[#1F2937]">
              <h2
                id="metric-delta-matrix-heading"
                className="text-sm font-semibold text-[#111827] dark:text-[#F9FAFB]"
              >
                Side-by-Side Metric Delta Matrix (9 Tracked Metrics)
              </h2>
              <p className="text-xs text-[#6B7280] dark:text-[#9CA3AF] mt-0.5">
                Improvement vs. regression assessment strictly follows each metric's configured better direction.
              </p>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-[#E5E7EB] dark:border-[#1F2937] bg-[#F9FAFB] dark:bg-[#0B0F19]/60 text-[11px] text-[#6B7280] dark:text-[#9CA3AF]">
                    <th className="py-2.5 px-4 font-medium">Metric</th>
                    <th className="py-2.5 px-4 font-medium">Direction</th>
                    <th className="py-2.5 px-4 font-medium text-right">
                      Baseline (A)
                    </th>
                    <th className="py-2.5 px-4 font-medium text-right">
                      Candidate (B)
                    </th>
                    <th className="py-2.5 px-4 font-medium text-right">Delta</th>
                    <th className="py-2.5 px-4 font-medium">Visual Comparison</th>
                    <th className="py-2.5 px-4 font-medium text-right">Assessment</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5E7EB] dark:divide-[#1F2937]">
                  {comparison.metricDeltas.map((d) => {
                    const def = METRICS_MAP[d.metricId];
                    const isLatency = d.metricId === 'added_latency_p50_p95';
                    const baseLabel = isLatency
                      ? `${Math.round(d.baselineValue)} / ${Math.round(d.baselineSecondary ?? 0)} ms`
                      : `${d.baselineValue.toFixed(1)}%`;
                    const candLabel = isLatency
                      ? `${Math.round(d.candidateValue)} / ${Math.round(d.candidateSecondary ?? 0)} ms`
                      : `${d.candidateValue.toFixed(1)}%`;

                    const barScaleMax = isLatency
                      ? Math.max(100, d.baselineValue, d.candidateValue)
                      : 100;
                    const basePct = Math.min(100, (d.baselineValue / barScaleMax) * 100);
                    const candPct = Math.min(100, (d.candidateValue / barScaleMax) * 100);

                    return (
                      <tr
                        key={d.metricId}
                        className="hover:bg-[#F9FAFB] dark:hover:bg-[#1F2937]/40 transition-colors"
                      >
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-1.5">
                            <span className="font-semibold text-[#111827] dark:text-[#F9FAFB]">
                              {def.label}
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                setOpenNoteMetric((cur) =>
                                  cur === d.metricId ? null : d.metricId
                                )
                              }
                              aria-label={`Knowledge note for ${def.label}`}
                              className="p-0.5 rounded text-[#6B7280] hover:text-[#2563EB] dark:text-[#9CA3AF] dark:hover:text-[#60A5FA]"
                            >
                              <Info className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                          </div>
                          <AnimatePresence>
                            {openNoteMetric === d.metricId && (
                              <motion.div
                                key={`note-${d.metricId}`}
                                initial={{ opacity: 0, y: -4 }}
                                animate={{ opacity: 1, y: 0 }}
                                exit={{ opacity: 0, y: -4 }}
                                transition={{ duration: 0.14, ease: [0.22, 1, 0.36, 1] }}
                                className="mt-2 p-2.5 rounded bg-[#F9FAFB] dark:bg-[#0B0F19] border border-[#E5E7EB] dark:border-[#1F2937] text-[11px] text-[#4B5563] dark:text-[#9CA3AF] max-w-md space-y-1"
                              >
                                <p>{def.businessMeaning}</p>
                                <p className="font-mono text-[#111827] dark:text-[#E5E7EB]">
                                  A: {d.baselineRaw} · B: {d.candidateRaw}
                                </p>
                              </motion.div>
                            )}
                          </AnimatePresence>
                        </td>

                        <td className="py-3 px-4 text-[#6B7280] dark:text-[#9CA3AF] whitespace-nowrap">
                          {def.betterDirection === 'higher' ? 'Higher is better' : 'Lower is better'}
                        </td>

                        <td className="py-3 px-4 text-right font-mono tabular-nums text-[#4B5563] dark:text-[#9CA3AF] whitespace-nowrap">
                          {baseLabel}
                        </td>

                        <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-[#111827] dark:text-[#F9FAFB] whitespace-nowrap">
                          {candLabel}
                        </td>

                        <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold whitespace-nowrap">
                          <span
                            className={
                              d.assessment === 'improved'
                                ? 'text-[#15803D] dark:text-[#4ADE80]'
                                : d.assessment === 'regressed'
                                ? 'text-[#B91C1C] dark:text-[#F87171]'
                                : 'text-[#6B7280] dark:text-[#9CA3AF]'
                            }
                          >
                            {formatMetricDelta(d.metricId, d.delta, d.secondaryDelta)}
                          </span>
                        </td>

                        <td className="py-3 px-4 min-w-[140px]">
                          <div className="space-y-1">
                            <div className="w-full h-1.5 rounded-full bg-[#E5E7EB] dark:bg-[#1F2937] overflow-hidden">
                              <div
                                className="h-full bg-[#9CA3AF] dark:bg-[#6B7280] transition-[width] duration-300 ease-out"
                                style={{ width: `${basePct}%` }}
                              />
                            </div>
                            <div className="w-full h-1.5 rounded-full bg-[#E5E7EB] dark:bg-[#1F2937] overflow-hidden">
                              <div
                                className={`h-full transition-[width] duration-300 ease-out ${
                                  d.assessment === 'improved'
                                    ? 'bg-[#16A34A] dark:bg-[#22C55E]'
                                    : d.assessment === 'regressed'
                                    ? 'bg-[#DC2626] dark:bg-[#EF4444]'
                                    : 'bg-[#2563EB] dark:bg-[#3B82F6]'
                                }`}
                                style={{ width: `${candPct}%` }}
                              />
                            </div>
                          </div>
                        </td>

                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          {d.assessment === 'improved' ? (
                            <span className="inline-flex items-center gap-1 text-xs font-medium text-[#15803D] dark:text-[#4ADE80]">
                              <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Improved</span>
                            </span>
                          ) : d.assessment === 'regressed' ? (
                            <span className="inline-flex items-center gap-1 text-xs font-medium text-[#B91C1C] dark:text-[#F87171]">
                              <XCircle className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Regressed</span>
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-xs font-medium text-[#6B7280] dark:text-[#9CA3AF]">
                              <MinusCircle className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Unchanged</span>
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>

          {/* Case-by-Case Regression Diff Table */}
          <RegressionDiffTable
            rows={comparison.caseDiffs}
            baselineName={comparison.baselineRun.runName}
            candidateName={comparison.candidateRun.runName}
          />
        </>
      )}
    </div>
  );
}
