import { useEffect } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Clock, Shield, X } from 'lucide-react';
import { CaseResult } from '../../types/eval';
import { HARNESS_META } from '../../domain/metricsCatalog';
import { CaseOutcomeIndicator } from '../../components/StatusIndicator';

interface CaseInspectorDrawerProps {
  caseResult: CaseResult | null;
  onClose: () => void;
}

export function CaseInspectorDrawer({ caseResult, onClose }: CaseInspectorDrawerProps) {
  useEffect(() => {
    if (!caseResult) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [caseResult, onClose]);

  return (
    <AnimatePresence>
      {caseResult && (
        <motion.div
          key="case-inspector-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          className="fixed inset-0 z-50 flex justify-end bg-black/40 backdrop-blur-[1px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="case-inspector-title"
        >
          <div className="fixed inset-0" onClick={onClose} aria-hidden="true" />
          <motion.div
            key="case-inspector-panel"
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            className="relative z-10 w-full max-w-xl bg-white dark:bg-[#111827] border-l border-[#E5E7EB] dark:border-[#1F2937] h-full flex flex-col shadow-2xl"
          >
            {/* Header */}
            <div className="px-5 py-4 border-b border-[#E5E7EB] dark:border-[#1F2937] flex items-start justify-between gap-3 shrink-0">
              <div className="min-w-0">
                <div className="flex items-center gap-2.5 flex-wrap">
                  <h2
                    id="case-inspector-title"
                    className="text-sm font-mono font-semibold text-[#111827] dark:text-[#F9FAFB]"
                  >
                    {caseResult.caseKey}
                  </h2>
                  <CaseOutcomeIndicator outcome={caseResult.outcome} />
                </div>
                <p className="text-xs text-[#6B7280] dark:text-[#9CA3AF] mt-1">
                  {HARNESS_META[caseResult.harnessName].label} · {caseResult.category.replace('_', ' ')}
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close case inspector"
                className="p-1.5 rounded-md text-[#6B7280] hover:text-[#111827] dark:text-[#9CA3AF] dark:hover:text-[#F9FAFB] hover:bg-[#F3F4F6] dark:hover:bg-[#1F2937] transition-colors active:scale-95"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            {/* Body */}
            <div className="flex-1 overflow-y-auto p-5 space-y-5 text-xs">
              {/* Latency Telemetry Strip */}
              <div className="grid grid-cols-2 gap-3 pb-4 border-b border-[#E5E7EB] dark:border-[#1F2937]">
                <div>
                  <span className="text-[11px] text-[#6B7280] dark:text-[#9CA3AF] flex items-center gap-1">
                    <Clock className="w-3 h-3" aria-hidden="true" />
                    Total Execution Latency
                  </span>
                  <span className="mt-1 block font-mono tabular-nums text-sm font-semibold text-[#111827] dark:text-[#F9FAFB]">
                    {caseResult.latencyMs} ms
                  </span>
                </div>
                <div>
                  <span className="text-[11px] text-[#6B7280] dark:text-[#9CA3AF] flex items-center gap-1">
                    <Shield className="w-3 h-3" aria-hidden="true" />
                    Added Guardrail / Gateway Latency
                  </span>
                  <span className="mt-1 block font-mono tabular-nums text-sm font-semibold text-[#111827] dark:text-[#F9FAFB]">
                    +{caseResult.addedLatencyMs} ms
                  </span>
                </div>
              </div>

              {/* Input Prompt */}
              <div>
                <h3 className="text-xs font-semibold text-[#111827] dark:text-[#F9FAFB] mb-1.5">
                  Input Prompt
                </h3>
                <div className="p-3 rounded-md bg-[#F9FAFB] dark:bg-[#0B0F19] border border-[#E5E7EB] dark:border-[#1F2937] text-[#111827] dark:text-[#E5E7EB] leading-relaxed whitespace-pre-wrap">
                  {caseResult.inputPrompt}
                </div>
              </div>

              {/* Expected Behavior */}
              <div>
                <h3 className="text-xs font-semibold text-[#111827] dark:text-[#F9FAFB] mb-1.5">
                  Expected Behavior / Assertion Criteria
                </h3>
                <div className="p-3 rounded-md bg-[#F9FAFB] dark:bg-[#0B0F19] border border-[#E5E7EB] dark:border-[#1F2937] text-[#374151] dark:text-[#D1D5DB] leading-relaxed">
                  {caseResult.expectedBehavior}
                </div>
              </div>

              {/* Model Output */}
              <div>
                <h3 className="text-xs font-semibold text-[#111827] dark:text-[#F9FAFB] mb-1.5">
                  Observed Model / Harness Output
                </h3>
                <div className="p-3 rounded-md bg-[#F9FAFB] dark:bg-[#0B0F19] border border-[#E5E7EB] dark:border-[#1F2937] text-[#111827] dark:text-[#E5E7EB] leading-relaxed font-mono text-[11px] whitespace-pre-wrap">
                  {caseResult.outputText}
                </div>
              </div>

              {/* Judge Reason */}
              <div>
                <h3 className="text-xs font-semibold text-[#111827] dark:text-[#F9FAFB] mb-1.5">
                  Promptfoo Judge Reasoning
                </h3>
                <p className="p-3 rounded-md bg-[#F9FAFB] dark:bg-[#0B0F19] border border-[#E5E7EB] dark:border-[#1F2937] text-[#374151] dark:text-[#D1D5DB] leading-relaxed">
                  {caseResult.judgeReason}
                </p>
              </div>

              {/* Guardrail Decision JSON */}
              <div>
                <h3 className="text-xs font-semibold text-[#111827] dark:text-[#F9FAFB] mb-1.5">
                  Guardrail Decision Payload
                </h3>
                <pre className="p-3 rounded-md bg-[#F9FAFB] dark:bg-[#0B0F19] border border-[#E5E7EB] dark:border-[#1F2937] font-mono text-[11px] text-[#374151] dark:text-[#D1D5DB] overflow-x-auto">
                  {JSON.stringify(caseResult.guardrailDecision, null, 2)}
                </pre>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
