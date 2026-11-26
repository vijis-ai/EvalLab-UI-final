import { FormEvent, useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertTriangle,
  Cpu,
  ExternalLink,
  Play,
  Sparkles,
  X,
} from 'lucide-react';
import {
  EvaluationRun,
  HarnessType,
  ReuseEvalDraft,
  TestSuite,
} from '../../types/eval';
import {
  AVAILABLE_GATEWAYS,
  AVAILABLE_GUARDRAILS,
  HARNESS_META,
} from '../../domain/metricsCatalog';
import {
  computeConfigHash,
  isRunNameUnique,
  suggestUniqueRunName,
} from '../../domain/evalEngine';
import { formatRelativeTime } from '../../utils/format';
import { HarnessSelector } from './HarnessSelector';
import { SuiteUploadPanel } from './SuiteUploadPanel';

interface RunEvalPageProps {
  suites: TestSuite[];
  runs: EvaluationRun[];
  reuseDraft: ReuseEvalDraft | null;
  onClearReuseDraft: () => void;
  onAddSuite: (suite: TestSuite) => void;
  onLaunchRun: (config: {
    runName: string;
    suite: TestSuite;
    selectedHarnesses: HarnessType[];
    guardrailName: string | null;
    gatewayName: string | null;
  }) => void;
  onViewRun: (runId: string) => void;
  onOpenTemplates: () => void;
}

export function RunEvalPage({
  suites,
  runs,
  reuseDraft,
  onClearReuseDraft,
  onAddSuite,
  onLaunchRun,
  onViewRun,
  onOpenTemplates,
}: RunEvalPageProps) {
  const existingNames = useMemo(() => runs.map((r) => r.runName), [runs]);

  const [runName, setRunName] = useState('Flex-Candidate-Eval-v2.9');
  const [nameTouched, setNameTouched] = useState(false);
  const [selectedSuiteId, setSelectedSuiteId] = useState<string>(suites[0]?.id ?? '');
  const [selectedHarnesses, setSelectedHarnesses] = useState<HarnessType[]>([
    'chat',
    'rag',
    'agent',
  ]);
  const [guardrailName, setGuardrailName] = useState<string>(AVAILABLE_GUARDRAILS[0]);
  const [gatewayName, setGatewayName] = useState<string>(AVAILABLE_GATEWAYS[0]);
  const [formError, setFormError] = useState<string | null>(null);

  const [duplicateConfigModal, setDuplicateConfigModal] = useState<EvaluationRun | null>(null);

  useEffect(() => {
    if (!duplicateConfigModal) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setDuplicateConfigModal(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [duplicateConfigModal]);

  // Apply Reuse/Edit pre-populated configuration from Run History
  useEffect(() => {
    if (!reuseDraft) return;
    setRunName(suggestUniqueRunName(reuseDraft.runName, existingNames));
    setSelectedSuiteId(reuseDraft.suiteId);
    setSelectedHarnesses(reuseDraft.selectedHarnesses);
    setGuardrailName(reuseDraft.guardrailName ?? '');
    setGatewayName(reuseDraft.gatewayName ?? '');
    setFormError(null);
    onClearReuseDraft();
  }, [reuseDraft, existingNames, onClearReuseDraft]);

  const selectedSuite = useMemo(
    () => suites.find((s) => s.id === selectedSuiteId) ?? null,
    [suites, selectedSuiteId]
  );

  // Keep selected harnesses aligned when switching to a suite with fewer harness tags
  const handleSelectSuite = (suiteId: string) => {
    setSelectedSuiteId(suiteId);
    const nextSuite = suites.find((s) => s.id === suiteId);
    if (nextSuite) {
      const validSubset = selectedHarnesses.filter((h) => nextSuite.harnessTags.includes(h));
      setSelectedHarnesses(validSubset.length > 0 ? validSubset : [...nextSuite.harnessTags]);
    }
  };

  const trimmedName = runName.trim();
  const isDuplicateName = trimmedName.length > 0 && !isRunNameUnique(trimmedName, existingNames);
  const suggestedName = useMemo(
    () => (isDuplicateName ? suggestUniqueRunName(trimmedName, existingNames) : null),
    [isDuplicateName, trimmedName, existingNames]
  );

  const matchedCaseCount = useMemo(() => {
    if (!selectedSuite) return 0;
    return selectedHarnesses.reduce((sum, h) => sum + selectedSuite.harnessCounts[h], 0);
  }, [selectedSuite, selectedHarnesses]);

  const executeLaunch = () => {
    if (!selectedSuite) return;
    const finalName = runName.trim();
    onLaunchRun({
      runName: finalName,
      suite: selectedSuite,
      selectedHarnesses,
      guardrailName: guardrailName || null,
      gatewayName: gatewayName || null,
    });
    // Advance form default name cleanly so consecutive parallel launches are effortless
    setRunName(suggestUniqueRunName(finalName, [...existingNames, finalName]));
    setNameTouched(false);
    setFormError(null);
    setDuplicateConfigModal(null);
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setNameTouched(true);

    if (!trimmedName) {
      setFormError('Run Name is required.');
      return;
    }
    if (isDuplicateName) {
      setFormError('Run Name must be globally unique. Apply the suggested name or enter a new one.');
      return;
    }
    if (!selectedSuite) {
      setFormError('Please select or upload a valid Test Suite.');
      return;
    }
    if (selectedHarnesses.length === 0 || matchedCaseCount === 0) {
      setFormError('Select at least one harness with matching cases in the chosen Test Suite.');
      return;
    }

    setFormError(null);

    // Check if an identical completed configuration already exists
    const candidateHash = computeConfigHash({
      suiteId: selectedSuite.id,
      selectedHarnesses,
      guardrailName: guardrailName || null,
      gatewayName: gatewayName || null,
    });
    const identicalCompletedRun = runs.find(
      (r) => r.status === 'COMPLETED' && r.configHash === candidateHash
    );

    if (identicalCompletedRun) {
      setDuplicateConfigModal(identicalCompletedRun);
      return;
    }

    executeLaunch();
  };

  return (
    <div className="grid grid-cols-12 gap-6">
      {/* Header */}
      <div className="col-span-12">
        <h1 className="text-xl font-bold tracking-tight text-[#111827] dark:text-[#F9FAFB]">
          Run Evaluation
        </h1>
        <p className="text-xs text-[#6B7280] dark:text-[#9CA3AF] mt-1">
          Configure target harnesses, test suites, optional safety guardrails, and gateway routing for Promptfoo STANDARD execution.
        </p>
      </div>

      {/* Left 7 Columns: Run Configuration Form */}
      <form
        onSubmit={handleSubmit}
        noValidate
        className="col-span-12 lg:col-span-7 bg-white dark:bg-[#111827] border border-[#E5E7EB] dark:border-[#1F2937] rounded-xl overflow-hidden flex flex-col justify-between"
      >
        <div className="p-5 space-y-6">
          {/* Mandatory Run Name with Live Uniqueness Check & Name (1) Suggestion Chip */}
          <div>
            <label
              htmlFor="eval-run-name"
              className="block text-xs font-semibold text-[#111827] dark:text-[#F9FAFB] mb-1.5"
            >
              Run Name <span className="text-[#DC2626] dark:text-[#F87171]">*</span>
            </label>
            <input
              id="eval-run-name"
              type="text"
              value={runName}
              onChange={(e) => {
                setRunName(e.target.value);
                if (formError) setFormError(null);
              }}
              onBlur={() => setNameTouched(true)}
              placeholder="e.g., Flex-Prod-Release-v2.9"
              aria-invalid={isDuplicateName || (nameTouched && !trimmedName)}
              className={`w-full px-3 py-2 text-sm bg-[#F9FAFB] dark:bg-[#0B0F19] border rounded-md text-[#111827] dark:text-[#F9FAFB] placeholder-[#6B7280] focus:outline-none transition-colors ${
                isDuplicateName || (nameTouched && !trimmedName)
                  ? 'border-[#DC2626] dark:border-[#F87171]'
                  : 'border-[#D1D5DB] dark:border-[#374151] focus:border-[#2563EB] dark:focus:border-[#3B82F6]'
              }`}
            />

            {/* Live Duplicate Name Warning + One-Click Suggestion Chip */}
            {isDuplicateName && suggestedName && (
              <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="text-[#B91C1C] dark:text-[#F87171]">
                  "{trimmedName}" already exists. Run names must be globally unique.
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setRunName(suggestedName);
                    setFormError(null);
                  }}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium bg-[#2563EB]/10 dark:bg-[#3B82F6]/15 text-[#2563EB] dark:text-[#60A5FA] hover:bg-[#2563EB]/20 transition-colors whitespace-nowrap"
                >
                  <Sparkles className="w-3 h-3" aria-hidden="true" />
                  <span>Use "{suggestedName}"</span>
                </button>
              </div>
            )}

            {nameTouched && !trimmedName && (
              <p className="mt-1.5 text-xs text-[#B91C1C] dark:text-[#F87171]">
                Enter a unique name to identify this evaluation run.
              </p>
            )}
          </div>

          {/* Mandatory Harnesses Multi-Selector */}
          <HarnessSelector
            selectedHarnesses={selectedHarnesses}
            selectedSuite={selectedSuite}
            onChange={setSelectedHarnesses}
          />

          {/* Optional Guardrail & Gateway Selectors */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-[#E5E7EB] dark:border-[#1F2937]">
            <div>
              <label
                htmlFor="eval-guardrail"
                className="block text-xs font-semibold text-[#111827] dark:text-[#F9FAFB] mb-1.5"
              >
                Guardrail Wrapper <span className="font-normal text-[#6B7280]">(Optional)</span>
              </label>
              <select
                id="eval-guardrail"
                value={guardrailName}
                onChange={(e) => setGuardrailName(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-[#F9FAFB] dark:bg-[#0B0F19] border border-[#D1D5DB] dark:border-[#374151] rounded-md text-[#111827] dark:text-[#F9FAFB] focus:outline-none focus:border-[#2563EB]"
              >
                <option value="">None (Direct Model Safety Only)</option>
                {AVAILABLE_GUARDRAILS.map((g) => (
                  <option key={g} value={g}>
                    {g}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="eval-gateway"
                className="block text-xs font-semibold text-[#111827] dark:text-[#F9FAFB] mb-1.5"
              >
                Inference Gateway <span className="font-normal text-[#6B7280]">(Optional)</span>
              </label>
              <select
                id="eval-gateway"
                value={gatewayName}
                onChange={(e) => setGatewayName(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-[#F9FAFB] dark:bg-[#0B0F19] border border-[#D1D5DB] dark:border-[#374151] rounded-md text-[#111827] dark:text-[#F9FAFB] focus:outline-none focus:border-[#2563EB]"
              >
                <option value="">None (Direct Provider Endpoint)</option>
                {AVAILABLE_GATEWAYS.map((gw) => (
                  <option key={gw} value={gw}>
                    {gw}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Fixed Evaluation Engine Read-Only Row */}
          <div className="p-3.5 rounded-lg bg-[#F9FAFB] dark:bg-[#0B0F19]/80 border border-[#E5E7EB] dark:border-[#1F2937] flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <Cpu className="w-4 h-4 text-[#4B5563] dark:text-[#9CA3AF] shrink-0" aria-hidden="true" />
              <div>
                <p className="text-xs font-semibold text-[#111827] dark:text-[#F9FAFB]">
                  Fixed Evaluation Engine: Promptfoo (STANDARD mode only)
                </p>
                <p className="text-[11px] text-[#6B7280] dark:text-[#9CA3AF]">
                  Bounded parallel execution pool supports up to 3 concurrent background runs.
                </p>
              </div>
            </div>
            <span className="font-mono text-[11px] text-[#4B5563] dark:text-[#9CA3AF]">
              STANDARD
            </span>
          </div>

          <AnimatePresence>
            {formError && (
              <motion.div
                key="form-error"
                role="alert"
                initial={{ opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
                className="p-3 rounded-md bg-[#FEF2F2] dark:bg-[#7F1D1D]/20 border border-[#FECACA] dark:border-[#991B1B] text-xs text-[#B91C1C] dark:text-[#FCA5A5]"
              >
                {formError}
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Form Submission Footer */}
        <div className="px-5 py-4 bg-[#F9FAFB] dark:bg-[#0B0F19]/80 border-t border-[#E5E7EB] dark:border-[#1F2937] flex flex-wrap items-center justify-between gap-4">
          <div className="text-xs text-[#4B5563] dark:text-[#9CA3AF]">
            <span className="font-semibold text-[#111827] dark:text-[#F9FAFB] font-mono tabular-nums">
              {matchedCaseCount}
            </span>{' '}
            matched cases ·{' '}
            <span>
              {selectedHarnesses.length > 0
                ? selectedHarnesses.map((h) => HARNESS_META[h].shortLabel).join(' + ')
                : 'No harness selected'}
            </span>
          </div>

          <button
            type="submit"
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-[#2563EB] hover:bg-[#1D4ED8] dark:bg-[#3B82F6] dark:hover:bg-[#2563EB] rounded-md transition-[background-color,transform] duration-150 active:scale-[0.98] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB]"
          >
            <Play className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Launch Evaluation</span>
          </button>
        </div>
      </form>

      {/* Right 5 Columns: Test Suite Management & Derived Suites */}
      <div className="col-span-12 lg:col-span-5">
        <SuiteUploadPanel
          suites={suites}
          selectedSuiteId={selectedSuiteId}
          selectedHarnesses={selectedHarnesses}
          onSelectSuite={handleSelectSuite}
          onAddSuite={onAddSuite}
          onOpenTemplates={onOpenTemplates}
        />
      </div>

      {/* Existing Configuration Check Modal */}
      <AnimatePresence>
        {duplicateConfigModal && (
          <motion.div
            key="dup-config-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={() => setDuplicateConfigModal(null)}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/45 backdrop-blur-[1px]"
            role="dialog"
            aria-modal="true"
            aria-labelledby="dup-config-modal-title"
          >
            <motion.div
              key="dup-config-panel"
              initial={{ opacity: 0, scale: 0.96, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.97, y: 4 }}
              transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-lg bg-white dark:bg-[#111827] border border-[#E5E7EB] dark:border-[#1F2937] rounded-xl shadow-xl overflow-hidden"
            >
              <div className="px-5 py-4 border-b border-[#E5E7EB] dark:border-[#1F2937] flex items-start justify-between gap-3">
                <div className="flex items-start gap-2.5">
                  <AlertTriangle
                    className="w-5 h-5 text-[#D97706] dark:text-[#FBBF24] shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                  <div>
                    <h2
                      id="dup-config-modal-title"
                      className="text-sm font-semibold text-[#111827] dark:text-[#F9FAFB]"
                    >
                      Identical Configuration Already Evaluated
                    </h2>
                    <p className="text-xs text-[#6B7280] dark:text-[#9CA3AF] mt-0.5">
                      Matching suite, harnesses, guardrail, and gateway configuration hash found.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setDuplicateConfigModal(null)}
                  aria-label="Close duplicate configuration dialog"
                  className="p-1 rounded text-[#6B7280] hover:text-[#111827] dark:text-[#9CA3AF] dark:hover:text-[#F9FAFB] transition-colors active:scale-95"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>

              <div className="p-5 space-y-3 text-xs">
                <div className="p-3.5 rounded-md bg-[#F9FAFB] dark:bg-[#0B0F19] border border-[#E5E7EB] dark:border-[#1F2937] space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-[#111827] dark:text-[#F9FAFB]">
                      {duplicateConfigModal.runName}
                    </span>
                    <span className="font-mono text-[11px] text-[#6B7280] dark:text-[#9CA3AF]">
                      #{duplicateConfigModal.configHash}
                    </span>
                  </div>
                  <p className="text-[#4B5563] dark:text-[#9CA3AF] font-mono tabular-nums">
                    Last run {formatRelativeTime(duplicateConfigModal.startedAt)} — Pass Rate{' '}
                    {duplicateConfigModal.summaryMetrics.pass_rate.value.toFixed(1)}% · Overall Score{' '}
                    {duplicateConfigModal.overallScore.toFixed(1)}
                  </p>
                </div>
                <p className="text-[#4B5563] dark:text-[#9CA3AF] leading-relaxed">
                  You can open the previous run results immediately to avoid redundant execution, or trigger a fresh run under "{runName.trim()}".
                </p>
              </div>

              <div className="px-5 py-3.5 bg-[#F9FAFB] dark:bg-[#0B0F19] border-t border-[#E5E7EB] dark:border-[#1F2937] flex flex-wrap items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setDuplicateConfigModal(null)}
                  className="px-3 py-1.5 text-xs font-medium text-[#4B5563] dark:text-[#9CA3AF] hover:text-[#111827] dark:hover:text-[#F9FAFB] transition-colors active:scale-95"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const id = duplicateConfigModal.id;
                    setDuplicateConfigModal(null);
                    onViewRun(id);
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-[#111827] dark:text-[#F9FAFB] bg-white dark:bg-[#111827] border border-[#D1D5DB] dark:border-[#374151] rounded-md hover:bg-[#F3F4F6] dark:hover:bg-[#1F2937] transition-[background-color,transform] duration-150 active:scale-[0.98]"
                >
                  <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>View Existing Results</span>
                </button>
                <button
                  type="button"
                  onClick={executeLaunch}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-white bg-[#2563EB] hover:bg-[#1D4ED8] dark:bg-[#3B82F6] dark:hover:bg-[#2563EB] rounded-md transition-[background-color,transform] duration-150 active:scale-[0.98]"
                >
                  <Play className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Run Again</span>
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
