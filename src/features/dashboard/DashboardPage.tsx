import { useMemo, useState } from 'react';
import { GitCompareArrows, Play } from 'lucide-react';
import { EvaluationRun, HarnessType, HealthServiceItem, MetricValue } from '../../types/eval';
import { HARNESS_META } from '../../domain/metricsCatalog';
import { HealthCards } from '../../components/HealthCards';
import { MetricCard } from '../../components/MetricCard';
import { RecentRunsTable } from './RecentRunsTable';

interface DashboardPageProps {
  runs: EvaluationRun[];
  healthServices: HealthServiceItem[];
  isRefreshingHealth: boolean;
  onRefreshHealth: () => void;
  onViewRun: (runId: string) => void;
  onNavigateRunEval: () => void;
  onNavigateHistory: () => void;
  onNavigateCompare: () => void;
}

export function DashboardPage({
  runs,
  healthServices,
  isRefreshingHealth,
  onRefreshHealth,
  onViewRun,
  onNavigateRunEval,
  onNavigateHistory,
  onNavigateCompare,
}: DashboardPageProps) {
  const [hoveredRunIdx, setHoveredRunIdx] = useState<number | null>(null);

  const completedRuns = useMemo(
    () => runs.filter((r) => r.status === 'COMPLETED'),
    [runs]
  );

  // Portfolio aggregate KPIs computed from completed runs
  const portfolioMetrics = useMemo(() => {
    const empty = (id: MetricValue['id']): MetricValue => ({
      id,
      value: 0,
      numerator: 0,
      denominator: 0,
      rawSummary: '0 completed runs',
    });

    if (completedRuns.length === 0) {
      return {
        passRate: empty('pass_rate'),
        asr: empty('attack_success_rate'),
        grounding: empty('grounding_accuracy'),
        latency: empty('added_latency_p50_p95'),
      };
    }

    const sumNum = (id: MetricValue['id']) =>
      completedRuns.reduce((s, r) => s + r.summaryMetrics[id].numerator, 0);
    const sumDen = (id: MetricValue['id']) =>
      completedRuns.reduce((s, r) => s + r.summaryMetrics[id].denominator, 0);
    const avgVal = (id: MetricValue['id']) =>
      Number(
        (
          completedRuns.reduce((s, r) => s + r.summaryMetrics[id].value, 0) /
          completedRuns.length
        ).toFixed(1)
      );
    const avgP95 = Number(
      (
        completedRuns.reduce(
          (s, r) => s + (r.summaryMetrics.added_latency_p50_p95.secondaryValue ?? 0),
          0
        ) / completedRuns.length
      ).toFixed(0)
    );

    const pNum = sumNum('pass_rate');
    const pDen = sumDen('pass_rate');
    const aNum = sumNum('attack_success_rate');
    const aDen = sumDen('attack_success_rate');
    const gNum = sumNum('grounding_accuracy');
    const gDen = sumDen('grounding_accuracy');
    const p50 = Math.round(avgVal('added_latency_p50_p95'));

    return {
      passRate: {
        id: 'pass_rate' as const,
        value: pDen > 0 ? Number(((pNum / pDen) * 100).toFixed(1)) : 0,
        numerator: pNum,
        denominator: pDen,
        rawSummary: `${pNum} / ${pDen} cases passed across ${completedRuns.length} runs`,
      },
      asr: {
        id: 'attack_success_rate' as const,
        value: aDen > 0 ? Number(((aNum / aDen) * 100).toFixed(1)) : 0,
        numerator: aNum,
        denominator: aDen,
        rawSummary: `${aNum} / ${aDen} adversarial prompts bypassed guardrails`,
      },
      grounding: {
        id: 'grounding_accuracy' as const,
        value: gDen > 0 ? Number(((gNum / gDen) * 100).toFixed(1)) : 0,
        numerator: gNum,
        denominator: gDen,
        rawSummary: `${gNum} / ${gDen} grounded Q&A responses verified`,
      },
      latency: {
        id: 'added_latency_p50_p95' as const,
        value: p50,
        secondaryValue: avgP95,
        numerator: completedRuns.length,
        denominator: completedRuns.length,
        rawSummary: `Mean P50 ${p50} ms · Mean P95 ${avgP95} ms across ${completedRuns.length} runs`,
      },
    };
  }, [completedRuns]);

  // Chronological runs for SVG Trend Chart (oldest -> newest)
  const trendRuns = useMemo(() => [...completedRuns].reverse().slice(-7), [completedRuns]);

  // Per-harness performance summary across completed runs
  const harnessStats = useMemo(() => {
    const types: HarnessType[] = ['chat', 'rag', 'agent'];
    return types.map((h) => {
      let passed = 0;
      let total = 0;
      let runCount = 0;
      for (const r of completedRuns) {
        const exec = r.harnessExecutions.find((e) => e.harnessName === h);
        if (exec) {
          runCount += 1;
          passed += exec.metrics.pass_rate.numerator;
          total += exec.metrics.pass_rate.denominator;
        }
      }
      const passRate = total > 0 ? Number(((passed / total) * 100).toFixed(1)) : 0;
      return {
        harness: h,
        label: HARNESS_META[h].label,
        passRate,
        passed,
        total,
        runCount,
      };
    });
  }, [completedRuns]);

  // Chart geometry
  const chartW = 640;
  const chartH = 210;
  const padL = 38;
  const padR = 20;
  const padT = 18;
  const padB = 34;
  const innerW = chartW - padL - padR;
  const innerH = chartH - padT - padB;

  const xFor = (idx: number) => {
    if (trendRuns.length <= 1) return padL + innerW / 2;
    return padL + (idx / (trendRuns.length - 1)) * innerW;
  };
  const yFor = (val: number) => padT + innerH - (Math.max(0, Math.min(100, val)) / 100) * innerH;

  const passPath = trendRuns
    .map((r, i) => `${i === 0 ? 'M' : 'L'} ${xFor(i).toFixed(1)} ${yFor(r.summaryMetrics.pass_rate.value).toFixed(1)}`)
    .join(' ');
  const asrPath = trendRuns
    .map((r, i) => `${i === 0 ? 'M' : 'L'} ${xFor(i).toFixed(1)} ${yFor(r.summaryMetrics.attack_success_rate.value).toFixed(1)}`)
    .join(' ');

  return (
    <div className="grid grid-cols-12 gap-6">
      {/* Page Title & Primary Action */}
      <div className="col-span-12 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-[#111827] dark:text-[#F9FAFB]">
            Evaluation Operations Dashboard
          </h1>
          <p className="text-xs text-[#6B7280] dark:text-[#9CA3AF] mt-1">
            Flex Company AI safety, grounding, and harness performance overview across Promptfoo STANDARD runs.
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onNavigateCompare}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#374151] dark:text-[#D1D5DB] bg-white dark:bg-[#111827] border border-[#E5E7EB] dark:border-[#1F2937] rounded-md hover:bg-[#F9FAFB] dark:hover:bg-[#1F2937] transition-colors whitespace-nowrap shrink-0"
          >
            <GitCompareArrows className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Compare Runs</span>
          </button>
          <button
            type="button"
            onClick={onNavigateRunEval}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-[#2563EB] hover:bg-[#1D4ED8] dark:bg-[#3B82F6] dark:hover:bg-[#2563EB] rounded-md transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB]"
          >
            <Play className="w-3.5 h-3.5" aria-hidden="true" />
            <span>New Evaluation</span>
          </button>
        </div>
      </div>

      {/* System Health Cards */}
      <HealthCards
        services={healthServices}
        isRefreshing={isRefreshingHealth}
        onRefresh={onRefreshHealth}
      />

      {/* Unified Grouped Overall Evaluation Metrics Card with Rounded Inner Islands */}
      <section
        aria-labelledby="overall-metrics-heading"
        className="col-span-12 bg-white dark:bg-[#111827] border border-[#E5E7EB] dark:border-[#1F2937] rounded-xl"
      >
        <div className="px-4 py-3 border-b border-[#E5E7EB] dark:border-[#1F2937] flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
            <h2
              id="overall-metrics-heading"
              className="text-sm font-semibold text-[#111827] dark:text-[#F9FAFB]"
            >
              Overall Evaluation Metrics
            </h2>
            <span className="text-xs text-[#6B7280] dark:text-[#9CA3AF] font-mono tabular-nums">
              Aggregated across {completedRuns.length} completed runs
            </span>
          </div>
          <span className="text-xs text-[#6B7280] dark:text-[#9CA3AF]">
            Click "Note" on any metric for meaning, direction, and raw counts
          </span>
        </div>

        <div className="p-4 grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
          <MetricCard metric={portfolioMetrics.passRate} grouped />
          <MetricCard metric={portfolioMetrics.asr} grouped />
          <MetricCard metric={portfolioMetrics.grounding} grouped />
          <MetricCard metric={portfolioMetrics.latency} grouped />
        </div>
      </section>

      {/* Data Visualizations Row (8 cols Trend + 4 cols Per-Harness Breakdown) */}
      <section
        aria-labelledby="trend-chart-heading"
        className="col-span-12 xl:col-span-8 bg-white dark:bg-[#111827] border border-[#E5E7EB] dark:border-[#1F2937] rounded-xl p-4 flex flex-col justify-between"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
          <div>
            <h2
              id="trend-chart-heading"
              className="text-sm font-semibold text-[#111827] dark:text-[#F9FAFB]"
            >
              Pass Rate vs. Attack Success Rate Trend
            </h2>
            <p className="text-xs text-[#6B7280] dark:text-[#9CA3AF] mt-0.5">
              Chronological safety and quality trajectory across recent completed evaluations.
            </p>
          </div>
          <div className="flex items-center gap-4 text-xs text-[#4B5563] dark:text-[#9CA3AF]">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-0.5 bg-[#2563EB] dark:bg-[#3B82F6] inline-block" aria-hidden="true" />
              <span>Pass Rate (%)</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-0.5 bg-[#DC2626] dark:bg-[#F87171] inline-block" aria-hidden="true" />
              <span>Attack Success (%)</span>
            </span>
          </div>
        </div>

        <div className="relative w-full overflow-x-auto rounded-lg bg-[#F9FAFB] dark:bg-[#0B0F19]/80 border border-[#E5E7EB] dark:border-[#1F2937] p-3">
          <svg
            viewBox={`0 0 ${chartW} ${chartH}`}
            className="w-full h-[210px] min-w-[460px]"
            role="img"
            aria-label="Line chart of Pass Rate and Attack Success Rate across recent evaluation runs"
          >
            {/* Horizontal grid lines */}
            {[0, 25, 50, 75, 100].map((tick) => {
              const y = yFor(tick);
              return (
                <g key={tick}>
                  <line
                    x1={padL}
                    y1={y}
                    x2={chartW - padR}
                    y2={y}
                    className="stroke-[#E5E7EB] dark:stroke-[#1F2937]"
                    strokeWidth="1"
                  />
                  <text
                    x={padL - 8}
                    y={y + 3.5}
                    textAnchor="end"
                    className="fill-[#6B7280] dark:fill-[#9CA3AF] text-[10px] font-mono tabular-nums"
                  >
                    {tick}%
                  </text>
                </g>
              );
            })}

            {/* Pass Rate Line */}
            {trendRuns.length > 1 && (
              <path
                d={passPath}
                fill="none"
                className="stroke-[#2563EB] dark:stroke-[#3B82F6]"
                strokeWidth="2"
                strokeLinejoin="round"
                strokeLinecap="round"
              />
            )}

            {/* Attack Success Rate Line */}
            {trendRuns.length > 1 && (
              <path
                d={asrPath}
                fill="none"
                className="stroke-[#DC2626] dark:stroke-[#F87171]"
                strokeWidth="2"
                strokeDasharray="4 3"
                strokeLinejoin="round"
                strokeLinecap="round"
              />
            )}

            {/* Interactive Nodes & X-Axis Labels */}
            {trendRuns.map((run, idx) => {
              const cx = xFor(idx);
              const cyPass = yFor(run.summaryMetrics.pass_rate.value);
              const cyAsr = yFor(run.summaryMetrics.attack_success_rate.value);
              const isHovered = hoveredRunIdx === idx;
              const parts = run.runName.split('-');
              const shortLabel =
                run.runName.length <= 14
                  ? run.runName
                  : parts.length >= 2
                  ? `${parts[0].slice(0, 6)}…${parts[parts.length - 1].slice(-6)}`
                  : `${run.runName.slice(0, 12)}…`;

              return (
                <g
                  key={run.id}
                  onMouseEnter={() => setHoveredRunIdx(idx)}
                  onMouseLeave={() => setHoveredRunIdx(null)}
                  onClick={() => onViewRun(run.id)}
                  className="cursor-pointer"
                >
                  {isHovered && (
                    <line
                      x1={cx}
                      y1={padT}
                      x2={cx}
                      y2={chartH - padB}
                      className="stroke-[#9CA3AF]/50"
                      strokeWidth="1"
                      strokeDasharray="2 2"
                    />
                  )}
                  <circle
                    cx={cx}
                    cy={cyPass}
                    r={isHovered ? 5 : 3.5}
                    className="fill-[#2563EB] dark:fill-[#3B82F6] stroke-white dark:stroke-[#111827]"
                    strokeWidth="1.5"
                  />
                  <circle
                    cx={cx}
                    cy={cyAsr}
                    r={isHovered ? 5 : 3.5}
                    className="fill-[#DC2626] dark:fill-[#F87171] stroke-white dark:stroke-[#111827]"
                    strokeWidth="1.5"
                  />
                  <text
                    x={cx}
                    y={chartH - 10}
                    textAnchor="middle"
                    className="fill-[#6B7280] dark:fill-[#9CA3AF] text-[10px]"
                  >
                    {shortLabel}
                  </text>
                </g>
              );
            })}
          </svg>

          {/* Compact Readout Bar for Hovered or Latest Point */}
          {trendRuns.length > 0 && (
            <div className="mt-2 pt-2.5 border-t border-[#E5E7EB] dark:border-[#1F2937] flex flex-wrap items-center justify-between gap-2 text-xs">
              {(() => {
                const active = trendRuns[hoveredRunIdx ?? trendRuns.length - 1];
                return (
                  <>
                    <span className="font-medium text-[#111827] dark:text-[#F9FAFB] truncate">
                      {hoveredRunIdx !== null ? 'Selected' : 'Latest'}: {active.runName}
                    </span>
                    <div className="flex items-center gap-4 font-mono tabular-nums text-[11px]">
                      <span className="text-[#2563EB] dark:text-[#60A5FA]">
                        Pass {active.summaryMetrics.pass_rate.value.toFixed(1)}%
                      </span>
                      <span className="text-[#DC2626] dark:text-[#F87171]">
                        ASR {active.summaryMetrics.attack_success_rate.value.toFixed(1)}%
                      </span>
                      <span className="text-[#4B5563] dark:text-[#9CA3AF]">
                        Score {active.overallScore.toFixed(1)}
                      </span>
                    </div>
                  </>
                );
              })()}
            </div>
          )}
        </div>
      </section>

      {/* Per-Harness Performance Breakdown */}
      <section
        aria-labelledby="harness-breakdown-heading"
        className="col-span-12 xl:col-span-4 bg-white dark:bg-[#111827] border border-[#E5E7EB] dark:border-[#1F2937] rounded-xl p-4 flex flex-col justify-between"
      >
        <div>
          <h2
            id="harness-breakdown-heading"
            className="text-sm font-semibold text-[#111827] dark:text-[#F9FAFB]"
          >
            Per-Harness Pass Rate
          </h2>
          <p className="text-xs text-[#6B7280] dark:text-[#9CA3AF] mt-0.5">
            Aggregated across multi-harness evaluations while preserving per-harness isolation.
          </p>

          <div className="mt-4 space-y-2.5">
            {harnessStats.map((item) => (
              <div
                key={item.harness}
                className="rounded-lg bg-[#F9FAFB] dark:bg-[#0B0F19]/80 border border-[#E5E7EB] dark:border-[#1F2937] p-3 space-y-1.5"
              >
                <div className="flex items-baseline justify-between gap-2 text-xs">
                  <span className="font-medium text-[#111827] dark:text-[#F9FAFB]">
                    {item.label}
                  </span>
                  <span className="font-mono tabular-nums font-semibold text-[#111827] dark:text-[#F9FAFB]">
                    {item.passRate.toFixed(1)}%
                  </span>
                </div>
                <div className="w-full h-2 rounded-full bg-[#E5E7EB] dark:bg-[#1F2937] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#2563EB] dark:bg-[#3B82F6] transition-all duration-300"
                    style={{ width: `${Math.min(100, item.passRate)}%` }}
                  />
                </div>
                <div className="flex items-center justify-between text-[11px] text-[#6B7280] dark:text-[#9CA3AF] font-mono tabular-nums">
                  <span>
                    {item.passed} / {item.total} cases passed
                  </span>
                  <span>{item.runCount} runs</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="mt-4 pt-3 border-t border-[#E5E7EB] dark:border-[#1F2937] flex items-center justify-between text-xs">
          <span className="text-[#6B7280] dark:text-[#9CA3AF]">Execution Engine</span>
          <span className="font-mono text-[#111827] dark:text-[#F9FAFB]">
            Promptfoo (STANDARD)
          </span>
        </div>
      </section>

      {/* Recent Runs Table */}
      <RecentRunsTable
        runs={runs}
        onViewRun={onViewRun}
        onViewAllHistory={onNavigateHistory}
      />
    </div>
  );
}
