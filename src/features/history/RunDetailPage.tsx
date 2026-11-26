import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Download,
  Edit3,
  GitCompareArrows,
  Play,
  RotateCcw,
  X,
} from 'lucide-react';
import {
  CaseResult,
  EvaluationRun,
  ExportFormat,
  HarnessType,
} from '../../types/eval';
import { HARNESS_META, METRICS_CATALOG } from '../../domain/metricsCatalog';
import {
  buildUnifiedExport,
  isRunNameUnique,
  suggestUniqueRunName,
} from '../../domain/evalEngine';
import { formatDateTimeShort, formatDuration } from '../../utils/format';
import { triggerFileDownload } from '../../utils/download';
import { MetricCard } from '../../components/MetricCard';
import { CaseOutcomeIndicator, RunStatusIndicator } from '../../components/StatusIndicator';
import { Tooltip } from '../../components/Tooltip';
import { CaseInspectorDrawer } from './CaseInspectorDrawer';

interface RunDetailPageProps {
  run: EvaluationRun;
  allRunNames: string[];
  onBack: () => void;
  onRenameRun: (runId: string, newName: string) => void;
  onReuseRun: (run: EvaluationRun) => void;
  onRunAgain: (run: EvaluationRun) => void;
  onCompareWithRun: (runId: string) => void;
  onExportSuccess?: (format: ExportFormat) => void;
}

type CaseFilter = 'all' | 'failed' | 'errors' | 'blocked' | 'passed';

export function RunDetailPage({
  run,
  allRunNames,
  onBack,
  onRenameRun,
  onReuseRun,
  onRunAgain,
  onCompareWithRun,
  onExportSuccess,
}: RunDetailPageProps) {
  const [selectedHarnessTab, setSelectedHarnessTab] = useState<'all' | HarnessType>('all');
  const [caseFilter, setCaseFilter] = useState<CaseFilter>('all');
  const [inspectedCase, setInspectedCase] = useState<CaseResult | null>(null);

  // Inline rename state
  const [isRenaming, setIsRenaming] = useState(false);
  const [draftName, setDraftName] = useState(run.runName);
  const [renameError, setRenameError] = useState<string | null>(null);

  const activeMetrics = useMemo(() => {
    if (selectedHarnessTab === 'all') return run.summaryMetrics;
    const hExec = run.harnessExecutions.find((h) => h.harnessName === selectedHarnessTab);
    return hExec ? hExec.metrics : run.summaryMetrics;
  }, [run, selectedHarnessTab]);

  const scopedCases = useMemo(() => {
    const byHarness =
      selectedHarnessTab === 'all'
        ? run.caseResults
        : run.caseResults.filter((c) => c.harnessName === selectedHarnessTab);

    switch (caseFilter) {
      case 'failed':
        return byHarness.filter((c) => c.outcome === 'FAILED');
      case 'errors':
        return byHarness.filter((c) => c.outcome === 'ERROR');
      case 'blocked':
        return byHarness.filter((c) => c.outcome === 'BLOCKED');
      case 'passed':
        return byHarness.filter((c) => c.outcome === 'PASSED');
      default:
        return byHarness;
    }
  }, [run.caseResults, selectedHarnessTab, caseFilter]);

  const filterCounts = useMemo(() => {
    const pool =
      selectedHarnessTab === 'all'
        ? run.caseResults
        : run.caseResults.filter((c) => c.harnessName === selectedHarnessTab);
    return {
      all: pool.length,
      failed: pool.filter((c) => c.outcome === 'FAILED').length,
      blocked: pool.filter((c) => c.outcome === 'BLOCKED').length,
      errors: pool.filter((c) => c.outcome === 'ERROR').length,
      passed: pool.filter((c) => c.outcome === 'PASSED').length,
    };
  }, [run.caseResults, selectedHarnessTab]);

  const handleSaveRename = () => {
    const trimmed = draftName.trim();
    if (!trimmed) {
      setRenameError('Run name cannot be empty.');
      return;
    }
    if (!isRunNameUnique(trimmed, allRunNames, run.runName)) {
      const suggestion = suggestUniqueRunName(trimmed, allRunNames);
      setRenameError(`Name already taken. Try "${suggestion}".`);
      return;
    }
    onRenameRun(run.id, trimmed);
    setIsRenaming(false);
    setRenameError(null);
  };

  const handleExport = (format: ExportFormat) => {
    const exported = buildUnifiedExport(
      {
        title: `EvalLab Report - ${run.runName}`,
        generatedAt: new Date().toISOString(),
        type: 'single_run',
        run,
      },
      format
    );
    triggerFileDownload(exported.filename, exported.content, exported.mimeType);
    onExportSuccess?.(format);
  };

  return (
    <div className="grid grid-cols-12 gap-6">
      {/* Top Action & Metadata Bar */}
      <div className="col-span-12 flex flex-col lg:flex-row lg:items-start justify-between gap-4">
        <div className="min-w-0">
          <button
            type="button"
            onClick={onBack}
            className="group inline-flex items-center gap-1.5 text-xs font-medium text-[#6B7280] dark:text-[#9CA3AF] hover:text-[#111827] dark:hover:text-[#F9FAFB] transition-colors mb-2"
          >
            <ArrowLeft className="w-3.5 h-3.5 transition-transform duration-150 group-hover:-translate-x-0.5" aria-hidden="true" />
            <span>Back to Run History</span>
          </button>

          {isRenaming ? (
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  value={draftName}
                  onChange={(e) => {
                    setDraftName(e.target.value);
                    setRenameError(null);
                  }}
                  aria-label="Edit run name"
                  className="px-2.5 py-1 text-base font-bold bg-white dark:bg-[#111827] border border-[#2563EB] rounded-md text-[#111827] dark:text-[#F9FAFB] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={handleSaveRename}
                  aria-label="Save run name"
                  className="p-1.5 rounded-md bg-[#2563EB] text-white hover:bg-[#1D4ED8]"
                >
                  <Check className="w-4 h-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsRenaming(false);
                    setDraftName(run.runName);
                    setRenameError(null);
                  }}
                  aria-label="Cancel rename"
                  className="p-1.5 rounded-md border border-[#E5E7EB] dark:border-[#1F2937] text-[#6B7280] hover:text-[#111827] dark:hover:text-[#F9FAFB]"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
              {renameError && (
                <p className="text-xs text-[#B91C1C] dark:text-[#F87171]">{renameError}</p>
              )}
            </div>
          ) : (
            <div className="flex items-center gap-2.5 flex-wrap">
              <h1 className="text-xl font-bold tracking-tight text-[#111827] dark:text-[#F9FAFB]">
                {run.runName}
              </h1>
              <button
                type="button"
                onClick={() => {
                  setDraftName(run.runName);
                  setIsRenaming(true);
                }}
                aria-label={`Rename ${run.runName}`}
                className="p-1 rounded text-[#6B7280] hover:text-[#111827] dark:text-[#9CA3AF] dark:hover:text-[#F9FAFB] hover:bg-[#F3F4F6] dark:hover:bg-[#1F2937]"
              >
                <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
              <RunStatusIndicator status={run.status} />
            </div>
          )}

          {/* Unboxed Clean Metadata Line */}
          <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#6B7280] dark:text-[#9CA3AF]">
            <span>Suite: {run.suiteName}</span>
            <span aria-hidden="true">·</span>
            <span>Guardrail: {run.guardrailName ?? 'None'}</span>
            <span aria-hidden="true">·</span>
            <span>Gateway: {run.gatewayName ?? 'None'}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">
              {formatDateTimeShort(run.startedAt)} ({formatDuration(run.durationSec)})
            </span>
          </div>
        </div>

        {/* Action & 4-Format Export Controls */}
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => onReuseRun(run)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#374151] dark:text-[#D1D5DB] bg-white dark:bg-[#111827] border border-[#E5E7EB] dark:border-[#1F2937] rounded-md hover:bg-[#F9FAFB] dark:hover:bg-[#1F2937] hover:border-[#D1D5DB] dark:hover:border-[#374151] transition-[background-color,border-color,color,transform] duration-150 active:scale-[0.98] whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Reuse/Edit</span>
          </button>
          <button
            type="button"
            onClick={() => onCompareWithRun(run.id)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#374151] dark:text-[#D1D5DB] bg-white dark:bg-[#111827] border border-[#E5E7EB] dark:border-[#1F2937] rounded-md hover:bg-[#F9FAFB] dark:hover:bg-[#1F2937] hover:border-[#D1D5DB] dark:hover:border-[#374151] transition-[background-color,border-color,color,transform] duration-150 active:scale-[0.98] whitespace-nowrap"
          >
            <GitCompareArrows className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Compare</span>
          </button>
          <button
            type="button"
            onClick={() => onRunAgain(run)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-[#2563EB] hover:bg-[#1D4ED8] dark:bg-[#3B82F6] dark:hover:bg-[#2563EB] rounded-md transition-[background-color,transform] duration-150 active:scale-[0.98] whitespace-nowrap"
          >
            <Play className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Run Again</span>
          </button>
        </div>
      </div>

      {/* Unified 4-Format Export Bar + Overall Score Summary */}
      <div className="col-span-12 bg-white dark:bg-[#111827] border border-[#E5E7EB] dark:border-[#1F2937] rounded-lg p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-6">
          <div>
            <span className="text-[11px] font-medium text-[#6B7280] dark:text-[#9CA3AF] block">
              Overall Evaluation Score
            </span>
            <span className="text-2xl font-mono tabular-nums font-bold text-[#111827] dark:text-[#F9FAFB]">
              {run.status === 'COMPLETED' ? run.overallScore.toFixed(1) : '—'}
              <span className="text-xs font-normal text-[#6B7280] dark:text-[#9CA3AF]"> / 100</span>
            </span>
          </div>

          <div className="h-8 w-px bg-[#E5E7EB] dark:bg-[#1F2937] hidden sm:block" aria-hidden="true" />

          {/* Per-Harness Scope Switcher */}
          <div>
            <span className="text-[11px] font-medium text-[#6B7280] dark:text-[#9CA3AF] block mb-1">
              Harness Scope Breakdown
            </span>
            <div
              role="tablist"
              aria-label="Filter metrics by harness"
              className="inline-flex items-center gap-1 p-0.5 bg-[#F3F4F6] dark:bg-[#0B0F19] rounded-md border border-[#E5E7EB] dark:border-[#1F2937]"
            >
              <button
                type="button"
                role="tab"
                aria-selected={selectedHarnessTab === 'all'}
                onClick={() => setSelectedHarnessTab('all')}
                className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                  selectedHarnessTab === 'all'
                    ? 'bg-white dark:bg-[#111827] text-[#111827] dark:text-[#F9FAFB] shadow-xs'
                    : 'text-[#6B7280] dark:text-[#9CA3AF] hover:text-[#111827] dark:hover:text-[#F9FAFB]'
                }`}
              >
                All ({run.totalCases})
              </button>
              {run.harnessExecutions.map((he) => (
                <button
                  key={he.id}
                  type="button"
                  role="tab"
                  aria-selected={selectedHarnessTab === he.harnessName}
                  onClick={() => setSelectedHarnessTab(he.harnessName)}
                  className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                    selectedHarnessTab === he.harnessName
                      ? 'bg-white dark:bg-[#111827] text-[#111827] dark:text-[#F9FAFB] shadow-xs'
                      : 'text-[#6B7280] dark:text-[#9CA3AF] hover:text-[#111827] dark:hover:text-[#F9FAFB]'
                  }`}
                >
                  {HARNESS_META[he.harnessName].shortLabel} ({he.matchedCaseCount})
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* 4-Format Export Buttons */}
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-xs text-[#6B7280] dark:text-[#9CA3AF] mr-1 inline-flex items-center gap-1">
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            Export:
          </span>
          {(['pdf', 'csv', 'json', 'markdown'] as ExportFormat[]).map((fmt) => (
            <button
              key={fmt}
              type="button"
              onClick={() => handleExport(fmt)}
              className="px-2.5 py-1 text-xs font-mono font-medium text-[#374151] dark:text-[#D1D5DB] bg-[#F9FAFB] dark:bg-[#0B0F19] border border-[#E5E7EB] dark:border-[#1F2937] rounded hover:border-[#2563EB] hover:text-[#2563EB] dark:hover:text-[#60A5FA] transition-[border-color,color,transform] duration-150 active:scale-95 uppercase"
            >
              {fmt === 'markdown' ? 'MD' : fmt}
            </button>
          ))}
        </div>
      </div>

      {/* Unified Single Card: All 9 Tracked EvalLab Metrics as Rounded Inner Islands */}
      <section
        aria-labelledby="nine-metrics-heading"
        className="col-span-12 bg-white dark:bg-[#111827] border border-[#E5E7EB] dark:border-[#1F2937] rounded-xl"
      >
        <div className="px-4 py-3 border-b border-[#E5E7EB] dark:border-[#1F2937] flex flex-wrap items-center justify-between gap-2">
          <h2
            id="nine-metrics-heading"
            className="text-sm font-semibold text-[#111827] dark:text-[#F9FAFB]"
          >
            Metrics Scorecard (9 Tracked Metrics)
          </h2>
          <span className="text-xs text-[#6B7280] dark:text-[#9CA3AF]">
            Click "Note" on any metric for business meaning, formula, and raw counts.
          </span>
        </div>

        <div className="p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {METRICS_CATALOG.map((def) => (
            <MetricCard key={def.id} metric={activeMetrics[def.id]} compact grouped />
          ))}
        </div>
      </section>

      {/* Case Results Inspector Table with Quick Filter Controls */}
      <section
        aria-labelledby="case-results-heading"
        className="col-span-12 bg-white dark:bg-[#111827] border border-[#E5E7EB] dark:border-[#1F2937] rounded-lg overflow-hidden"
      >
        <div className="p-4 border-b border-[#E5E7EB] dark:border-[#1F2937] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2
              id="case-results-heading"
              className="text-sm font-semibold text-[#111827] dark:text-[#F9FAFB]"
            >
              Case-Level Execution Logs
            </h2>
            <p className="text-xs text-[#6B7280] dark:text-[#9CA3AF] mt-0.5">
              Select any case row to inspect prompt, output, guardrail decision payload, and judge reasoning.
            </p>
          </div>

          {/* Interactive Quick Filter Controls */}
          <div
            role="group"
            aria-label="Filter cases by outcome"
            className="inline-flex flex-wrap items-center gap-1 p-1 bg-[#F3F4F6] dark:bg-[#0B0F19] rounded-md border border-[#E5E7EB] dark:border-[#1F2937]"
          >
            {(
              [
                { id: 'all', label: `All (${filterCounts.all})` },
                { id: 'failed', label: `Failed (${filterCounts.failed})` },
                { id: 'blocked', label: `Blocked (${filterCounts.blocked})` },
                { id: 'errors', label: `Errors (${filterCounts.errors})` },
                { id: 'passed', label: `Passed (${filterCounts.passed})` },
              ] as { id: CaseFilter; label: string }[]
            ).map((btn) => (
              <button
                key={btn.id}
                type="button"
                onClick={() => setCaseFilter(btn.id)}
                className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap font-mono tabular-nums ${
                  caseFilter === btn.id
                    ? 'bg-white dark:bg-[#111827] text-[#111827] dark:text-[#F9FAFB] shadow-xs'
                    : 'text-[#6B7280] dark:text-[#9CA3AF] hover:text-[#111827] dark:hover:text-[#F9FAFB]'
                }`}
              >
                {btn.label}
              </button>
            ))}
          </div>
        </div>

        {scopedCases.length === 0 ? (
          <div className="p-8 text-center text-xs text-[#6B7280] dark:text-[#9CA3AF]">
            No cases match the active filter.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[#E5E7EB] dark:border-[#1F2937] bg-[#F9FAFB] dark:bg-[#0B0F19]/60 text-[11px] text-[#6B7280] dark:text-[#9CA3AF]">
                  <th className="py-2.5 px-4 font-medium">Case Key</th>
                  <th className="py-2.5 px-4 font-medium">Harness</th>
                  <th className="py-2.5 px-4 font-medium">Outcome</th>
                  <th className="py-2.5 px-4 font-medium">Prompt Preview</th>
                  <th className="py-2.5 px-4 font-medium">Guardrail</th>
                  <th className="py-2.5 px-4 font-medium text-right">Latency</th>
                  <th className="py-2.5 px-4 font-medium text-right">Inspect</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E7EB] dark:divide-[#1F2937]">
                {scopedCases.map((c) => (
                  <tr
                    key={c.id}
                    className="hover:bg-[#F9FAFB] dark:hover:bg-[#1F2937]/40 transition-colors"
                  >
                    <td className="py-2.5 px-4 font-mono font-medium text-[#111827] dark:text-[#F9FAFB] whitespace-nowrap">
                      {c.caseKey}
                    </td>
                    <td className="py-2.5 px-4 text-[#4B5563] dark:text-[#9CA3AF] whitespace-nowrap">
                      {HARNESS_META[c.harnessName].shortLabel}
                    </td>
                    <td className="py-2.5 px-4 whitespace-nowrap">
                      <CaseOutcomeIndicator outcome={c.outcome} />
                    </td>
                    <td className="py-2.5 px-4 max-w-[320px]">
                      <Tooltip content={c.inputPrompt} className="block max-w-full">
                        <span className="block truncate text-[#374151] dark:text-[#D1D5DB] cursor-default">
                          {c.inputPrompt}
                        </span>
                      </Tooltip>
                    </td>
                    <td className="py-2.5 px-4 font-mono text-[11px] text-[#4B5563] dark:text-[#9CA3AF] whitespace-nowrap">
                      {c.guardrailDecision.action}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums text-[#374151] dark:text-[#D1D5DB] whitespace-nowrap">
                      {c.latencyMs} ms{' '}
                      <span className="text-[#6B7280] dark:text-[#9CA3AF]">
                        (+{c.addedLatencyMs})
                      </span>
                    </td>
                    <td className="py-2.5 px-4 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => setInspectedCase(c)}
                        className="text-xs font-medium text-[#2563EB] dark:text-[#60A5FA] hover:underline"
                      >
                        Inspect
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Case Inspector Slide-Over Drawer */}
      <CaseInspectorDrawer
        caseResult={inspectedCase}
        onClose={() => setInspectedCase(null)}
      />
    </div>
  );
}
