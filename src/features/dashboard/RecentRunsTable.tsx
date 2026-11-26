import { ArrowRight } from 'lucide-react';
import { EvaluationRun } from '../../types/eval';
import { HARNESS_META } from '../../domain/metricsCatalog';
import { formatDuration, formatRelativeTime } from '../../utils/format';
import { RunStatusIndicator } from '../../components/StatusIndicator';
import { Tooltip } from '../../components/Tooltip';

interface RecentRunsTableProps {
  runs: EvaluationRun[];
  onViewRun: (runId: string) => void;
  onViewAllHistory: () => void;
}

export function RecentRunsTable({
  runs,
  onViewRun,
  onViewAllHistory,
}: RecentRunsTableProps) {
  const recent = runs.slice(0, 6);

  return (
    <section
      aria-labelledby="recent-runs-heading"
      className="col-span-12 bg-white dark:bg-[#111827] border border-[#E5E7EB] dark:border-[#1F2937] rounded-xl overflow-hidden"
    >
      <div className="px-4 py-3.5 border-b border-[#E5E7EB] dark:border-[#1F2937] flex items-center justify-between gap-4">
        <div>
          <h2
            id="recent-runs-heading"
            className="text-sm font-semibold text-[#111827] dark:text-[#F9FAFB]"
          >
            Recent Evaluation Runs
          </h2>
          <p className="text-xs text-[#6B7280] dark:text-[#9CA3AF] mt-0.5">
            Latest executions across Promptfoo STANDARD harnesses. Hover configurations to inspect full run metadata.
          </p>
        </div>

        <button
          type="button"
          onClick={onViewAllHistory}
          className="group inline-flex items-center gap-1.5 text-xs font-medium text-[#2563EB] dark:text-[#60A5FA] hover:underline whitespace-nowrap shrink-0 transition-colors"
        >
          <span>View all runs</span>
          <ArrowRight className="w-3.5 h-3.5 transition-transform duration-150 group-hover:translate-x-0.5" aria-hidden="true" />
        </button>
      </div>

      {recent.length === 0 ? (
        <div className="p-8 text-center text-xs text-[#6B7280] dark:text-[#9CA3AF]">
          No evaluation runs recorded yet. Launch your first evaluation from the Run Evaluation tab.
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#E5E7EB] dark:border-[#1F2937] bg-[#F9FAFB] dark:bg-[#0B0F19]/60 text-[11px] font-semibold text-[#6B7280] dark:text-[#9CA3AF]">
                <th className="py-2.5 px-4 font-medium">Run Name</th>
                <th className="py-2.5 px-4 font-medium">Status</th>
                <th className="py-2.5 px-4 font-medium">Run Time</th>
                <th className="py-2.5 px-4 font-medium">Configuration</th>
                <th className="py-2.5 px-4 font-medium text-right">Overall Score</th>
                <th className="py-2.5 px-4 font-medium text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E7EB] dark:divide-[#1F2937] text-xs">
              {recent.map((run) => {
                const harnessSummary = run.selectedHarnesses
                  .map((h) => HARNESS_META[h].shortLabel)
                  .join(' + ');

                return (
                  <tr
                    key={run.id}
                    className="hover:bg-[#F9FAFB] dark:hover:bg-[#1F2937]/40 transition-colors"
                  >
                    <td className="py-3 px-4 max-w-[220px]">
                      <Tooltip content={run.runName} className="block max-w-full">
                        <button
                          type="button"
                          onClick={() => onViewRun(run.id)}
                          className="font-semibold text-[#111827] dark:text-[#F9FAFB] hover:text-[#2563EB] dark:hover:text-[#60A5FA] truncate block max-w-full text-left"
                        >
                          {run.runName}
                        </button>
                      </Tooltip>
                      <Tooltip content={run.suiteName} className="block max-w-full">
                        <span className="text-[11px] text-[#6B7280] dark:text-[#9CA3AF] truncate block">
                          {run.suiteName}
                        </span>
                      </Tooltip>
                    </td>

                    <td className="py-3 px-4">
                      <RunStatusIndicator status={run.status} />
                      {run.status === 'RUNNING' && (
                        <div className="mt-1 font-mono tabular-nums text-[11px] text-[#6B7280] dark:text-[#9CA3AF]">
                          {run.completedCases} / {run.totalCases} cases
                        </div>
                      )}
                    </td>

                    <td className="py-3 px-4 whitespace-nowrap">
                      <div className="font-mono tabular-nums text-[#111827] dark:text-[#F9FAFB]">
                        {formatDuration(run.durationSec)}
                      </div>
                      <div className="text-[11px] text-[#6B7280] dark:text-[#9CA3AF] tabular-nums">
                        {formatRelativeTime(run.startedAt)}
                      </div>
                    </td>

                    <td className="py-3 px-4 max-w-[320px]">
                      <Tooltip
                        heading="Run Configuration"
                        items={[
                          { label: 'Suite', value: run.suiteName },
                          { label: 'Harnesses', value: harnessSummary },
                          { label: 'Guardrail', value: run.guardrailName ?? 'None' },
                          { label: 'Gateway', value: run.gatewayName ?? 'Direct Model' },
                        ]}
                        className="block min-w-0 cursor-default"
                      >
                        <div className="text-[#374151] dark:text-[#D1D5DB] truncate">
                          <span className="font-medium text-[#111827] dark:text-[#F9FAFB]">
                            {harnessSummary}
                          </span>
                          <span className="mx-1.5 text-[#9CA3AF]" aria-hidden="true">
                            ·
                          </span>
                          <span>{run.guardrailName ?? 'No Guardrail'}</span>
                          <span className="mx-1.5 text-[#9CA3AF]" aria-hidden="true">
                            ·
                          </span>
                          <span>{run.gatewayName ?? 'Direct Model'}</span>
                        </div>
                      </Tooltip>
                    </td>

                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      {run.status === 'COMPLETED' ? (
                        <div>
                          <span className="font-mono tabular-nums text-sm font-semibold text-[#111827] dark:text-[#F9FAFB]">
                            {run.overallScore.toFixed(1)}
                          </span>
                          <span className="text-[11px] text-[#6B7280] dark:text-[#9CA3AF] font-mono">
                            {' '}
                            / 100
                          </span>
                        </div>
                      ) : (
                        <span className="font-mono text-[#6B7280] dark:text-[#9CA3AF]">—</span>
                      )}
                    </td>

                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => onViewRun(run.id)}
                        className="text-xs font-medium text-[#2563EB] dark:text-[#60A5FA] hover:underline whitespace-nowrap"
                      >
                        View Details
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
