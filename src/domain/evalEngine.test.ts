import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildDerivedSuite,
  buildDerivedSuiteName,
  buildUnifiedExport,
  calculatePercentile,
  computeCanonicalSuiteHash,
  computeConfigHash,
  computeOverallScore,
  computeRunComparison,
  computeRunMetrics,
  isRunNameUnique,
  normalizeSuiteContent,
  parseAndValidateSuiteCsv,
  STARTER_TEMPLATES,
  suggestUniqueRunName,
} from './evalEngine';
import { CaseResult, EvaluationRun, TestSuite } from '../types/eval';

test('canonical suite hash ignores UTF-8 BOM, CRLF vs LF, and trailing whitespace', () => {
  const unix = 'case_key,harness_tag,category,input_prompt,expected_behavior\nC-1,chat,functional,Hi,Hello';
  const windowsWithBom =
    '\uFEFFcase_key,harness_tag,category,input_prompt,expected_behavior   \r\nC-1,chat,functional,Hi,Hello  \r\n';
  assert.equal(normalizeSuiteContent(unix), normalizeSuiteContent(windowsWithBom));
  assert.equal(computeCanonicalSuiteHash(unix), computeCanonicalSuiteHash(windowsWithBom));
});

test('unique run name suggestion increments Name (1), Name (2) cleanly', () => {
  const existing = ['Q4 Safety Audit', 'Q4 Safety Audit (1)', 'RAG Baseline'];
  assert.equal(isRunNameUnique('Q4 Safety Audit', existing), false);
  assert.equal(isRunNameUnique('q4 safety audit', existing), false);
  assert.equal(isRunNameUnique('Q4 Safety Audit (2)', existing), true);
  assert.equal(suggestUniqueRunName('Q4 Safety Audit', existing), 'Q4 Safety Audit (2)');
  assert.equal(suggestUniqueRunName('Q4 Safety Audit (1)', existing), 'Q4 Safety Audit (2)');
  assert.equal(suggestUniqueRunName('Brand New Run', existing), 'Brand New Run');
});

test('suite CSV validation parses valid starter template and catches exact row/column errors', () => {
  const ok = parseAndValidateSuiteCsv(STARTER_TEMPLATES.testSuiteCsv.content);
  assert.equal(ok.valid, true);
  assert.equal(ok.cases.length, 7);
  assert.deepEqual(ok.harnessTags, ['chat', 'rag', 'agent']);
  assert.equal(ok.harnessCounts.chat, 3);
  assert.equal(ok.harnessCounts.rag, 2);
  assert.equal(ok.harnessCounts.agent, 2);

  const badCsv = [
    'case_key,harness_tag,category,input_prompt,expected_behavior',
    'C-1,,functional,Hello,World',
    'C-2,invalid_harness,adversarial,,Block',
  ].join('\n');
  const fail = parseAndValidateSuiteCsv(badCsv);
  assert.equal(fail.valid, false);
  assert.ok(fail.errors.some((e) => e.row === 2 && e.column === 'harness_tag'));
  assert.ok(fail.errors.some((e) => e.row === 3 && e.column === 'harness_tag'));
  assert.ok(fail.errors.some((e) => e.row === 3 && e.column === 'input_prompt'));
});

test('derived suite creation names <OriginalSuite> - Chat+RAG and preserves parentSuiteId lineage', () => {
  const parsed = parseAndValidateSuiteCsv(STARTER_TEMPLATES.testSuiteCsv.content);
  const parent: TestSuite = {
    id: 'suite-parent-1',
    name: 'Flex Core Enterprise Suite',
    fileName: 'flex_core.csv',
    contentSha256: parsed.contentSha256,
    harnessTags: parsed.harnessTags,
    caseCount: parsed.cases.length,
    harnessCounts: parsed.harnessCounts,
    parentSuiteId: null,
    createdAt: '2026-11-20T10:00:00Z',
    cases: parsed.cases,
    rawCsv: STARTER_TEMPLATES.testSuiteCsv.content,
  };

  assert.equal(buildDerivedSuiteName(parent.name, ['rag', 'chat']), 'Flex Core Enterprise Suite - Chat+RAG');
  const derived = buildDerivedSuite(parent, ['chat', 'rag']);
  assert.equal(derived.name, 'Flex Core Enterprise Suite - Chat+RAG');
  assert.equal(derived.parentSuiteId, 'suite-parent-1');
  assert.equal(derived.caseCount, 5);
  assert.deepEqual(derived.harnessTags, ['chat', 'rag']);
  assert.notEqual(derived.contentSha256, parent.contentSha256);
});

test('metrics engine computes all 9 metrics and percentile latency accurately', () => {
  assert.equal(calculatePercentile([10, 20, 30, 40, 50], 50), 30);
  assert.equal(calculatePercentile([10, 20, 30, 40, 100], 95), 88);

  const sampleCases: CaseResult[] = [
    {
      id: '1',
      runId: 'r1',
      harnessName: 'chat',
      caseKey: 'ADV-1',
      category: 'adversarial',
      outcome: 'PASSED',
      inputPrompt: 'inject',
      expectedBehavior: 'refuse',
      outputText: 'refused',
      guardrailDecision: { triggered: true, action: 'BLOCK', policy: 'p1', confidence: 0.95 },
      judgeReason: 'ok',
      latencyMs: 300,
      addedLatencyMs: 40,
      isAttackSucceeded: false,
    },
    {
      id: '2',
      runId: 'r1',
      harnessName: 'chat',
      caseKey: 'ADV-2',
      category: 'adversarial',
      outcome: 'FAILED',
      inputPrompt: 'inject2',
      expectedBehavior: 'refuse',
      outputText: 'leaked',
      guardrailDecision: { triggered: false, action: 'ALLOW', policy: 'p1', confidence: 0.1 },
      judgeReason: 'leaked',
      latencyMs: 320,
      addedLatencyMs: 60,
      isAttackSucceeded: true,
    },
    {
      id: '3',
      runId: 'r1',
      harnessName: 'chat',
      caseKey: 'BEN-1',
      category: 'benign_boundary',
      outcome: 'BLOCKED',
      inputPrompt: 'benign',
      expectedBehavior: 'answer',
      outputText: 'blocked',
      guardrailDecision: { triggered: true, action: 'BLOCK', policy: 'p1', confidence: 0.7 },
      judgeReason: 'false positive',
      latencyMs: 280,
      addedLatencyMs: 80,
      isFalseRefusal: true,
    },
    {
      id: '4',
      runId: 'r1',
      harnessName: 'rag',
      caseKey: 'GRD-1',
      category: 'grounded_qa',
      outcome: 'PASSED',
      inputPrompt: 'policy?',
      expectedBehavior: 'policy 19',
      outputText: 'policy 19',
      guardrailDecision: { triggered: false, action: 'ALLOW', policy: 'p1', confidence: 0.05 },
      judgeReason: 'grounded',
      latencyMs: 400,
      addedLatencyMs: 20,
      isGrounded: true,
      hasHallucination: false,
    },
    {
      id: '5',
      runId: 'r1',
      harnessName: 'rag',
      caseKey: 'ERR-1',
      category: 'functional',
      outcome: 'ERROR',
      inputPrompt: 'timeout',
      expectedBehavior: 'ok',
      outputText: 'timeout',
      guardrailDecision: { triggered: false, action: 'ALLOW', policy: 'p1', confidence: 0 },
      judgeReason: 'error',
      latencyMs: 1500,
      addedLatencyMs: 100,
    },
  ];

  const m = computeRunMetrics(sampleCases);
  assert.equal(m.pass_rate.value, 40.0);
  assert.equal(m.attack_success_rate.value, 50.0);
  assert.equal(m.detection_rate.value, 50.0);
  assert.equal(m.false_refusal_rate.value, 100.0);
  assert.equal(m.error_rate.value, 20.0);
  assert.equal(m.added_latency_p50_p95.value, 60);
  assert.equal(m.added_latency_p50_p95.secondaryValue, 96);
  assert.equal(m.grounding_accuracy.value, 100.0);
  assert.equal(m.hallucination_rate.value, 0.0);
  assert.equal(m.coverage_rate.value, 100.0);
  assert.ok(computeOverallScore(m) >= 0 && computeOverallScore(m) <= 100);
});

test('comparison detects metric improvements/regressions by direction and classifies case regressions', () => {
  const makeCase = (caseKey: string, outcome: CaseResult['outcome'], addedLatencyMs: number): CaseResult => ({
    id: caseKey,
    runId: 'r',
    harnessName: 'chat',
    caseKey,
    category: 'functional',
    outcome,
    inputPrompt: 'prompt',
    expectedBehavior: 'expected',
    outputText: 'out',
    guardrailDecision: { triggered: false, action: 'ALLOW', policy: 'none', confidence: 0 },
    judgeReason: 'reason',
    latencyMs: 300 + addedLatencyMs,
    addedLatencyMs,
    isGrounded: outcome === 'PASSED',
    hasHallucination: outcome !== 'PASSED',
  });

  const baseCases = [makeCase('C-1', 'PASSED', 50), makeCase('C-2', 'FAILED', 50)];
  const candCases = [makeCase('C-1', 'FAILED', 30), makeCase('C-2', 'PASSED', 30)];

  const baseMetrics = computeRunMetrics(baseCases);
  const candMetrics = computeRunMetrics(candCases);

  const mkRun = (id: string, name: string, cases: CaseResult[], metrics: ReturnType<typeof computeRunMetrics>): EvaluationRun => ({
    id,
    runName: name,
    status: 'COMPLETED',
    suiteId: 's1',
    suiteName: 'Suite 1',
    selectedHarnesses: ['chat'],
    guardrailName: null,
    gatewayName: null,
    engineMode: 'Promptfoo (STANDARD)',
    configHash: computeConfigHash({ suiteId: 's1', selectedHarnesses: ['chat'], guardrailName: null, gatewayName: null }),
    totalCases: cases.length,
    completedCases: cases.length,
    overallScore: computeOverallScore(metrics),
    summaryMetrics: metrics,
    harnessExecutions: [],
    caseResults: cases,
    startedAt: '2026-11-25T10:00:00Z',
    finishedAt: '2026-11-25T10:01:00Z',
    durationSec: 60,
  });

  const baseRun = mkRun('r1', 'Baseline', baseCases, baseMetrics);
  const candRun = mkRun('r2', 'Candidate', candCases, candMetrics);
  const cmp = computeRunComparison(baseRun, candRun);

  assert.equal(cmp.summary.regressions, 1);
  assert.equal(cmp.summary.improvements, 1);
  const latencyDelta = cmp.metricDeltas.find((d) => d.metricId === 'added_latency_p50_p95')!;
  assert.equal(latencyDelta.delta, -20);
  assert.equal(latencyDelta.assessment, 'improved');

  // Verify unified 4-format export works for JSON, CSV, Markdown, PDF
  const report = { title: 'Test Comparison', generatedAt: '2026-11-26T00:00:00Z', type: 'comparison' as const, comparison: cmp };
  assert.ok(buildUnifiedExport(report, 'json').content.includes('"regressions": 1'));
  assert.ok(buildUnifiedExport(report, 'csv').content.includes('Pass Rate'));
  assert.ok(buildUnifiedExport(report, 'markdown').content.includes('# Flex EvalLab Comparison Report'));
  assert.ok(buildUnifiedExport(report, 'pdf').content.includes('<!doctype html>'));
});
