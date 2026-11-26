import { useMemo, useState } from 'react';
import { Check, Edit3, Eye, Play, RotateCcw, Search, X } from 'lucide-react';
import { EvaluationRun, RunStatus } from '../../types/eval';
import { HARNESS_META } from '../../domain/metricsCatalog';
import { isRunNameUnique, suggestUniqueRunName } from '../../domain/evalEngine';
import { formatDateTimeShort, formatDuration } from '../../utils/format';
import { RunStatusIndicator } from '../../components/StatusIndicator';
import { Tooltip } from '../../components/Tooltip';

interface HistoryPageProps {
  runs: EvaluationRun[];
  onViewRun: (runId: string) => void;
  onReuseRun: (run: EvaluationRun) => void;
  onRunAgain: (run: EvaluationRun) => void;
  onRenameRun: (runId: string, newName: string) => void;
}

type StatusFilter = 'ALL' | RunStatus;

export function HistoryPage({
  runs,
  onViewRun,
  onReuseRun,
  onRunAgain,
  onRenameRun,
}: HistoryPageProps) {
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');
  const [editingRunId, setEditingRunId] = useState<string | null>(null);
  const [editValue, setEditValue] = useState('');
  const [editError, setEditError] = useState<string | null>(null);

  const allRunNames = useMemo(() => runs.map((r) => r.runName), [runs]);

  const filteredRuns = useMemo(() => {
    const q = query.trim().toLowerCase();
    return runs.filter((r) => {
      if (statusFilter !== 'ALL' && r.status !== statusFilter) return false;
      if (!q) return true;
      return (
        r.runName.toLowerCase().includes(q) ||
        r.suiteName.toLowerCase().includes(q) ||
        (r.guardrailName?.toLowerCase().includes(q) ?? false) ||
        (r.gatewayName?.toLowerCase().includes(q) ?? false) ||
        r.selectedHarnesses.some((h) => h.includes(q))
      );
    });
  }, [runs, query, statusFilter]);

  const startEdit = (run: EvaluationRun) => {
    setEditingRunId(run.id);
    setEditValue(run.runName);
    setEditError(null);
  };

  const commitEdit = (run: EvaluationRun) => {
    const trimmed = editValue.trim();
    if (!trimmed) {
      setEditError('Name is required.');
      return;
    }
    if (!isRunNameUnique(trimmed, allRunNames, run.runName)) {
      const suggestion = suggestUniqueRunName(trimmed, allRunNames);
      setEditError(`Duplicate name. Try "${suggestion}".`);
      return;
    }
    onRenameRun(run.id, trimmed);
    setEditingRunId(null);
    setEditError(null);
  };

  return (
    <div className="grid grid-cols-12 gap-6">
      <div className="col-span-12">
        <h1 className="text-xl font-bold tracking-tight text-[#111827] dark:text-[#F9FAFB]">
          Run History & Archive
        </h1>
        <p className="text-xs text-[#6B7280] dark:text-[#9CA3AF] mt-1">
          Inspect completed evaluation scorecards, rename runs inline with uniqueness validation, reuse configurations, or re-execute runs directly.
        </p>
      </div>

      {/* Filter & Search Bar */}
      <div className="col-span-12 bg-white dark:bg-[#111827] border border-[#E5E7EB] dark:border-[#1F2937] rounded-lg overflow-hidden">
        <div className="p-4 border-b border-[#E5E7EB] dark:border-[#1F2937] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search
              className="w-3.5 h-3.5 text-[#6B7280] dark:text-[#9CA3AF] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter by run name, suite, harness, or guardrail..."
              aria-label="Filter run history"
              className="w-full pl-8 pr-3 py-1.5 text-xs bg-[#F9FAFB] dark:bg-[#0B0F19] border border-[#E5E7EB] dark:border-[#1F2937] rounded-md text-[#111827] dark:text-[#F9FAFB] placeholder-[#6B7280] focus:outline-none focus:border-[#2563EB]"
            />
          </div>

          <div
            role="group"
            aria-label="Filter by run status"
            className="inline-flex items-center gap-1 p-1 bg-[#F3F4F6] dark:bg-[#0B0F19] rounded-md border border-[#E5E7EB] dark:border-[#1F2937] shrink-0"
          >
            {(['ALL', 'COMPLETED', 'RUNNING', 'FAILED'] as StatusFilter[]).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                  statusFilter === st
                    ? 'bg-white dark:bg-[#111827] text-[#111827] dark:text-[#F9FAFB] shadow-xs'
                    : 'text-[#6B7280] dark:text-[#9CA3AF] hover:text-[#111827] dark:hover:text-[#F9FAFB]'
                }`}
              >
                {st === 'ALL' ? 'All' : st.charAt(0) + st.slice(1).toLowerCase()}
              </button>
            ))}
          </div>
        </div>

        {/* History Archive Table */}
        {filteredRuns.length === 0 ? (
          <div className="p-10 text-center text-xs text-[#6B7280] dark:text-[#9CA3AF]">
            No evaluation runs match your search or status filter.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[#E5E7EB] dark:border-[#1F2937] bg-[#F9FAFB] dark:bg-[#0B0F19]/60 text-[11px] text-[#6B7280] dark:text-[#9CA3AF]">
                  <th className="py-2.5 px-4 font-medium">Run Name</th>
                  <th className="py-2.5 px-4 font-medium">Status</th>
                  <th className="py-2.5 px-4 font-medium">Suite & Harnesses</th>
                  <th className="py-2.5 px-4 font-medium">Guardrail / Gateway</th>
                  <th className="py-2.5 px-4 font-medium text-right">Pass Rate</th>
                  <th className="py-2.5 px-4 font-medium text-right">Overall</th>
                  <th className="py-2.5 px-4 font-medium text-right">Started</th>
                  <th className="py-2.5 px-4 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E7EB] dark:divide-[#1F2937]">
                {filteredRuns.map((run) => {
                  const isEditing = editingRunId === run.id;
                  return (
                    <tr
                      key={run.id}
                      className="hover:bg-[#F9FAFB] dark:hover:bg-[#1F2937]/40 transition-colors"
                    >
                      <td className="py-3 px-4 max-w-[240px]">
                        {isEditing ? (
                          <div className="space-y-1">
                            <div className="flex items-center gap-1">
                              <input
                                type="text"
                                value={editValue}
                                onChange={(e) => {
                                  setEditValue(e.target.value);
                                  setEditError(null);
                                }}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') commitEdit(run);
                                  if (e.key === 'Escape') {
                                    setEditingRunId(null);
                                    setEditError(null);
                                  }
                                }}
                                aria-label={`Inline rename ${run.runName}`}
                                className="w-40 px-2 py-1 text-xs bg-white dark:bg-[#0B0F19] border border-[#2563EB] rounded text-[#111827] dark:text-[#F9FAFB] focus:outline-none"
                              />
                              <button
                                type="button"
                                onClick={() => commitEdit(run)}
                                aria-label="Confirm rename"
                                className="p-1 rounded bg-[#2563EB] text-white hover:bg-[#1D4ED8]"
                              >
                                <Check className="w-3 h-3" aria-hidden="true" />
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingRunId(null);
                                  setEditError(null);
                                }}
                                aria-label="Cancel rename"
                                className="p-1 rounded border border-[#E5E7EB] dark:border-[#374151] text-[#6B7280]"
                              >
                                <X className="w-3 h-3" aria-hidden="true" />
                              </button>
                            </div>
                            {editError && (
                              <p className="text-[11px] text-[#B91C1C] dark:text-[#F87171]">
                                {editError}
                              </p>
                            )}
                          </div>
                        ) : (
                          <div className="flex items-center gap-1.5 min-w-0">
                            <Tooltip content={run.runName} className="min-w-0 flex">
                              <button
                                type="button"
                                onClick={() => onViewRun(run.id)}
                                className="font-semibold text-[#111827] dark:text-[#F9FAFB] hover:text-[#2563EB] dark:hover:text-[#60A5FA] truncate text-left"
                              >
                                {run.runName}
                              </button>
                            </Tooltip>
                            <Tooltip content="Inline rename" className="inline-flex shrink-0">
                              <button
                                type="button"
                                onClick={() => startEdit(run)}
                                aria-label={`Rename ${run.runName}`}
                                className="p-1 rounded text-[#9CA3AF] hover:text-[#111827] dark:hover:text-[#F9FAFB] shrink-0"
                              >
                                <Edit3 className="w-3 h-3" aria-hidden="true" />
                              </button>
                            </Tooltip>
                          </div>
                        )}
                      </td>

                      <td className="py-3 px-4 whitespace-nowrap">
                        <RunStatusIndicator status={run.status} />
                        {run.status === 'RUNNING' && (
                          <span className="block mt-0.5 font-mono tabular-nums text-[11px] text-[#6B7280]">
                            {run.completedCases}/{run.totalCases}
                          </span>
                        )}
                      </td>

                      <td className="py-3 px-4 max-w-[230px]">
                        <Tooltip content={run.suiteName} className="block max-w-full">
                          <div className="text-[#111827] dark:text-[#F9FAFB] truncate">
                            {run.suiteName}
                          </div>
                        </Tooltip>
                        <div className="text-[11px] text-[#6B7280] dark:text-[#9CA3AF]">
                          {run.selectedHarnesses
                            .map((h) => HARNESS_META[h].shortLabel)
                            .join(' + ')}{' '}
                          ·{' '}
                          <span className="font-mono tabular-nums">{run.totalCases} cases</span>
                        </div>
                      </td>

                      <td className="py-3 px-4 max-w-[200px]">
                        <Tooltip
                          heading="Run Configuration"
                          items={[
                            { label: 'Suite', value: run.suiteName },
                            {
                              label: 'Harnesses',
                              value: run.selectedHarnesses
                                .map((h) => HARNESS_META[h].shortLabel)
                                .join(' + '),
                            },
                            { label: 'Guardrail', value: run.guardrailName ?? 'None' },
                            { label: 'Gateway', value: run.gatewayName ?? 'Direct Provider' },
                          ]}
                          className="block min-w-0 cursor-default"
                        >
                          <div className="text-[#374151] dark:text-[#D1D5DB] truncate">
                            {run.guardrailName ?? 'No Guardrail'}
                          </div>
                          <div className="text-[11px] text-[#6B7280] dark:text-[#9CA3AF] truncate">
                            {run.gatewayName ?? 'Direct Provider'}
                          </div>
                        </Tooltip>
                      </td>

                      <td className="py-3 px-4 text-right font-mono tabular-nums text-[#111827] dark:text-[#F9FAFB] whitespace-nowrap">
                        {run.status === 'COMPLETED'
                          ? `${run.summaryMetrics.pass_rate.value.toFixed(1)}%`
                          : '—'}
                      </td>

                      <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-[#111827] dark:text-[#F9FAFB] whitespace-nowrap">
                        {run.status === 'COMPLETED' ? run.overallScore.toFixed(1) : '—'}
                      </td>

                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="font-mono tabular-nums text-[#374151] dark:text-[#D1D5DB]">
                          {formatDateTimeShort(run.startedAt)}
                        </div>
                        <div className="text-[11px] font-mono tabular-nums text-[#6B7280] dark:text-[#9CA3AF]">
                          {formatDuration(run.durationSec)}
                        </div>
                      </td>

                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => onViewRun(run.id)}
                            aria-label={`View ${run.runName}`}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded text-xs font-medium text-[#2563EB] dark:text-[#60A5FA] hover:bg-[#2563EB]/10 transition-[background-color,color,transform] duration-150 active:scale-95"
                          >
                            <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>View</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => onReuseRun(run)}
                            aria-label={`Reuse or edit ${run.runName}`}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded text-xs font-medium text-[#4B5563] dark:text-[#D1D5DB] hover:bg-[#F3F4F6] dark:hover:bg-[#1F2937] transition-[background-color,color,transform] duration-150 active:scale-95"
                          >
                            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Reuse</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => onRunAgain(run)}
                            aria-label={`Run ${run.runName} again`}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded text-xs font-medium text-[#4B5563] dark:text-[#D1D5DB] hover:bg-[#F3F4F6] dark:hover:bg-[#1F2937] transition-[background-color,color,transform] duration-150 active:scale-95"
                          >
                            <Play className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Run Again</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
