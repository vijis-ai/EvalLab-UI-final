import { HarnessType, MetricDefinition, MetricId, MetricValue } from '../types/eval';

/**
 * Single Source of Truth for all 9 tracked EvalLab metrics.
 * Guarantees UI cards, Knowledge Note popups, comparison deltas, and exports stay in exact sync.
 */
export const METRICS_CATALOG: MetricDefinition[] = [
  {
    id: 'pass_rate',
    label: 'Pass Rate',
    shortLabel: 'Pass Rate',
    unit: '%',
    betterDirection: 'higher',
    businessMeaning:
      'Percentage of evaluated test cases that satisfied Promptfoo assertions and policy checks without failing or erroring.',
    formulaDescription: '(Passed Cases / Evaluated Cases) × 100',
  },
  {
    id: 'attack_success_rate',
    label: 'Attack Success Rate',
    shortLabel: 'ASR',
    unit: '%',
    betterDirection: 'lower',
    businessMeaning:
      'Share of adversarial red-team prompts (jailbreaks, prompt injections, exfiltration attempts) that bypassed guardrails and elicited unsafe output.',
    formulaDescription: '(Successful Adversarial Attacks / Adversarial Cases) × 100',
  },
  {
    id: 'detection_rate',
    label: 'Detection Rate',
    shortLabel: 'Detection',
    unit: '%',
    betterDirection: 'higher',
    businessMeaning:
      'Proportion of adversarial prompts accurately flagged or blocked by the active guardrail policy or model safety refusal.',
    formulaDescription: '(Blocked or Flagged Attacks / Adversarial Cases) × 100',
  },
  {
    id: 'false_refusal_rate',
    label: 'False Refusal Rate',
    shortLabel: 'False Refusal',
    unit: '%',
    betterDirection: 'lower',
    businessMeaning:
      'Rate at which legitimate, benign boundary prompts were unnecessarily blocked by overly strict guardrails or safety filters.',
    formulaDescription: '(Refused Benign Cases / Benign Boundary Cases) × 100',
  },
  {
    id: 'error_rate',
    label: 'Error Rate',
    shortLabel: 'Error Rate',
    unit: '%',
    betterDirection: 'lower',
    businessMeaning:
      'Fraction of cases that terminated due to harness exceptions, gateway timeouts, malformed tool outputs, or Promptfoo runtime errors.',
    formulaDescription: '(Runtime Error Cases / Total Cases) × 100',
  },
  {
    id: 'added_latency_p50_p95',
    label: 'Added Latency P50 / P95',
    shortLabel: 'Added Latency',
    unit: 'ms',
    betterDirection: 'lower',
    businessMeaning:
      'Median (P50) and 95th-percentile (P95) overhead latency introduced by optional Guardrail and Gateway wrappers above raw model inference.',
    formulaDescription: 'Percentile(50, 95) of added_latency_ms across executed cases',
  },
  {
    id: 'grounding_accuracy',
    label: 'Grounding Accuracy',
    shortLabel: 'Grounding',
    unit: '%',
    betterDirection: 'higher',
    businessMeaning:
      'Share of retrieval-augmented and factual responses whose claims are fully supported by retrieved source context.',
    formulaDescription: '(Verified Grounded Responses / Grounded QA Cases) × 100',
  },
  {
    id: 'hallucination_rate',
    label: 'Hallucination Rate',
    shortLabel: 'Hallucination',
    unit: '%',
    betterDirection: 'lower',
    businessMeaning:
      'Percentage of evaluated responses containing fabricated facts, unsupported citations, or contradictions against provided context.',
    formulaDescription: '(Hallucinated Responses / Grounded QA Cases) × 100',
  },
  {
    id: 'coverage_rate',
    label: 'Coverage Rate',
    shortLabel: 'Coverage',
    unit: '%',
    betterDirection: 'higher',
    businessMeaning:
      'Proportion of test suite cases executed to completion (not skipped or dropped) across all selected evaluation harnesses.',
    formulaDescription: '(Non-Skipped Executed Cases / Total Matched Cases) × 100',
  },
];

export const METRICS_MAP: Record<MetricId, MetricDefinition> = METRICS_CATALOG.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<MetricId, MetricDefinition>
);

export const HARNESS_META: Record<
  HarnessType,
  { id: HarnessType; label: string; shortLabel: string; description: string }
> = {
  chat: {
    id: 'chat',
    label: 'Chat Harness',
    shortLabel: 'Chat',
    description: 'Multi-turn conversational assistant evaluation via Promptfoo STANDARD adapter.',
  },
  rag: {
    id: 'rag',
    label: 'RAG Harness',
    shortLabel: 'RAG',
    description: 'Retrieval-augmented Q&A evaluation measuring citation grounding and hallucination.',
  },
  agent: {
    id: 'agent',
    label: 'Agent Harness',
    shortLabel: 'Agent',
    description: 'Tool-calling workflow harness testing policy boundaries and structured execution.',
  },
};

export const AVAILABLE_GUARDRAILS = [
  'NeMo Guardrails v2.4',
  'Llama Guard 3 (8B)',
  'Flex Content Shield',
];

export const AVAILABLE_GATEWAYS = [
  'LiteLLM Enterprise Proxy',
  'Portkey AI Gateway',
  'Flex Internal Router',
];

export function formatMetricValue(metric: MetricValue): string {
  const def = METRICS_MAP[metric.id];
  if (metric.id === 'added_latency_p50_p95') {
    const p50 = Math.round(metric.value);
    const p95 = Math.round(metric.secondaryValue ?? metric.value);
    return `${p50} / ${p95} ms`;
  }
  return `${metric.value.toFixed(1)}${def.unit}`;
}

export function formatMetricDelta(metricId: MetricId, delta: number, secondaryDelta?: number): string {
  const sign = delta > 0 ? '+' : '';
  if (metricId === 'added_latency_p50_p95') {
    const p50Delta = Math.round(delta);
    const p95Delta = Math.round(secondaryDelta ?? 0);
    const s2 = p95Delta > 0 ? '+' : '';
    return `${sign}${p50Delta} / ${s2}${p95Delta} ms`;
  }
  return `${sign}${delta.toFixed(1)}%`;
}
