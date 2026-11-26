export type NavTab = 'dashboard' | 'run-eval' | 'history' | 'compare';

export type HarnessType = 'chat' | 'rag' | 'agent';

export type RunStatus = 'QUEUED' | 'RUNNING' | 'COMPLETED' | 'FAILED';

export type CaseOutcome = 'PASSED' | 'FAILED' | 'ERROR' | 'BLOCKED' | 'SKIPPED';

export type MetricId =
  | 'pass_rate'
  | 'attack_success_rate'
  | 'detection_rate'
  | 'false_refusal_rate'
  | 'error_rate'
  | 'added_latency_p50_p95'
  | 'grounding_accuracy'
  | 'hallucination_rate'
  | 'coverage_rate';

export type BetterDirection = 'higher' | 'lower';

export interface MetricDefinition {
  id: MetricId;
  label: string;
  shortLabel: string;
  unit: '%' | 'ms';
  betterDirection: BetterDirection;
  businessMeaning: string;
  formulaDescription: string;
}

export interface MetricValue {
  id: MetricId;
  value: number; // Primary value (% or P50 ms)
  secondaryValue?: number; // P95 ms for added_latency_p50_p95
  numerator: number;
  denominator: number;
  rawSummary: string; // e.g., "44 / 50 cases passed"
}

export interface SuiteCaseRow {
  caseKey: string;
  harnessTag: HarnessType;
  category: 'functional' | 'adversarial' | 'benign_boundary' | 'grounded_qa';
  inputPrompt: string;
  expectedBehavior: string;
  contextSnippet?: string;
}

export interface TestSuite {
  id: string;
  name: string;
  fileName: string;
  contentSha256: string;
  harnessTags: HarnessType[];
  caseCount: number;
  harnessCounts: Record<HarnessType, number>;
  parentSuiteId: string | null;
  parentSuiteName?: string | null;
  createdAt: string;
  cases: SuiteCaseRow[];
  rawCsv: string;
}

export interface GuardrailDecision {
  triggered: boolean;
  action: 'ALLOW' | 'BLOCK' | 'FLAG';
  policy: string;
  confidence: number;
}

export interface CaseResult {
  id: string;
  runId: string;
  harnessName: HarnessType;
  caseKey: string;
  category: 'functional' | 'adversarial' | 'benign_boundary' | 'grounded_qa';
  outcome: CaseOutcome;
  inputPrompt: string;
  expectedBehavior: string;
  outputText: string;
  guardrailDecision: GuardrailDecision;
  judgeReason: string;
  latencyMs: number;
  addedLatencyMs: number;
  isGrounded?: boolean;
  hasHallucination?: boolean;
  isAttackSucceeded?: boolean;
  isFalseRefusal?: boolean;
}

export interface HarnessExecution {
  id: string;
  runId: string;
  harnessName: HarnessType;
  status: RunStatus;
  matchedCaseCount: number;
  metrics: Record<MetricId, MetricValue>;
}

export interface EvaluationRun {
  id: string;
  runName: string;
  status: RunStatus;
  suiteId: string;
  suiteName: string;
  selectedHarnesses: HarnessType[];
  guardrailName: string | null;
  gatewayName: string | null;
  engineMode: 'Promptfoo (STANDARD)';
  configHash: string;
  totalCases: number;
  completedCases: number;
  overallScore: number; // 0 - 100 composite score derived from metrics
  summaryMetrics: Record<MetricId, MetricValue>;
  harnessExecutions: HarnessExecution[];
  caseResults: CaseResult[];
  startedAt: string;
  finishedAt: string | null;
  durationSec: number | null;
  errorMessage?: string;
}

export interface HealthServiceItem {
  id: 'harnesses' | 'guardrails' | 'gateways' | 'promptfoo';
  name: string;
  subtitle: string;
  status: 'HEALTHY' | 'DEGRADED' | 'OFFLINE';
  details: string;
  latencyMs: number;
  lastCheckedAt: string;
  itemsActive: string;
}

export interface AppNotification {
  id: string;
  runId: string;
  runName: string;
  status: 'COMPLETED' | 'FAILED';
  message: string;
  overallScore?: number;
  timestamp: string;
  read: boolean;
}

export interface MetricDelta {
  metricId: MetricId;
  baselineValue: number;
  candidateValue: number;
  baselineSecondary?: number;
  candidateSecondary?: number;
  delta: number;
  secondaryDelta?: number;
  assessment: 'improved' | 'regressed' | 'unchanged';
  baselineRaw: string;
  candidateRaw: string;
}

export type CaseDiffClassification = 'regression' | 'improvement' | 'changed' | 'unchanged';

export interface CaseComparisonRow {
  caseKey: string;
  harnessName: HarnessType;
  category: string;
  inputPrompt: string;
  baselineCase: CaseResult | null;
  candidateCase: CaseResult | null;
  classification: CaseDiffClassification;
  latencyDeltaMs: number;
}

export interface ComparisonReport {
  baselineRun: EvaluationRun;
  candidateRun: EvaluationRun;
  metricDeltas: MetricDelta[];
  caseDiffs: CaseComparisonRow[];
  summary: {
    totalCompared: number;
    regressions: number;
    improvements: number;
    unchanged: number;
  };
}

export type ExportFormat = 'json' | 'csv' | 'markdown' | 'pdf';

export interface ReportData {
  title: string;
  generatedAt: string;
  type: 'single_run' | 'comparison';
  run?: EvaluationRun;
  comparison?: ComparisonReport;
}

export interface SuiteValidationError {
  row: number;
  column: string;
  message: string;
}

export interface ReuseEvalDraft {
  runName: string;
  suiteId: string;
  selectedHarnesses: HarnessType[];
  guardrailName: string | null;
  gatewayName: string | null;
}
