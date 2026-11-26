/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, MotionConfig } from 'motion/react';
import { CheckCircle2, X } from 'lucide-react';
import {
  AppNotification,
  EvaluationRun,
  HarnessType,
  HealthServiceItem,
  NavTab,
  ReuseEvalDraft,
  TestSuite,
} from './types/eval';
import {
  createInitialHealthServices,
  createInitialNotifications,
  createInitialRuns,
  createInitialSuites,
} from './data/seedData';
import {
  buildHarnessExecutions,
  computeConfigHash,
  computeOverallScore,
  computeRunMetrics,
  simulateRunCaseResults,
  suggestUniqueRunName,
} from './domain/evalEngine';
import { Layout } from './components/Layout';
import { TemplateModal } from './components/TemplateModal';
import { DashboardPage } from './features/dashboard/DashboardPage';
import { RunEvalPage } from './features/run-eval/RunEvalPage';
import { HistoryPage } from './features/history/HistoryPage';
import { RunDetailPage } from './features/history/RunDetailPage';
import { ComparePage } from './features/compare/ComparePage';

export default function App() {
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    try {
      return localStorage.getItem('flex-evallab-theme') === 'dark' ? 'dark' : 'light';
    } catch {
      return 'light';
    }
  });

  const [activeTab, setActiveTab] = useState<NavTab>('dashboard');
  const [selectedRunId, setSelectedRunId] = useState<string | null>(null);
  const [compareBaselineId, setCompareBaselineId] = useState<string | null>(null);
  const [reuseDraft, setReuseDraft] = useState<ReuseEvalDraft | null>(null);
  const [templateModalOpen, setTemplateModalOpen] = useState(false);

  const [suites, setSuites] = useState<TestSuite[]>(() => createInitialSuites());
  const [runs, setRuns] = useState<EvaluationRun[]>(() => createInitialRuns(createInitialSuites()));
  const [healthServices, setHealthServices] = useState<HealthServiceItem[]>(() =>
    createInitialHealthServices()
  );
  const [isRefreshingHealth, setIsRefreshingHealth] = useState(false);
  const [notifications, setNotifications] = useState<AppNotification[]>(() =>
    createInitialNotifications(createInitialRuns(createInitialSuites()))
  );
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const activeTimersRef = useRef<number[]>([]);

  // Sync light/dark theme class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem('flex-evallab-theme', theme);
    } catch {
      // Ignore storage failures in restricted contexts
    }
  }, [theme]);

  // Clean up background simulation timers on unmount
  useEffect(() => {
    return () => {
      activeTimersRef.current.forEach((id) => window.clearInterval(id));
    };
  }, []);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
  }, []);

  useEffect(() => {
    if (!toastMessage) return;
    const t = window.setTimeout(() => setToastMessage(null), 4200);
    return () => window.clearTimeout(t);
  }, [toastMessage]);

  const handleSelectTab = useCallback((tab: NavTab) => {
    setActiveTab(tab);
    setSelectedRunId(null);
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  const handleOpenRunDetail = useCallback((runId: string) => {
    setActiveTab('history');
    setSelectedRunId(runId);
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  const handleRefreshHealth = useCallback(() => {
    setIsRefreshingHealth(true);
    window.setTimeout(() => {
      const nowIso = new Date().toISOString();
      setHealthServices((prev) =>
        prev.map((item) => ({
          ...item,
          status: 'HEALTHY',
          latencyMs: Math.max(6, item.latencyMs + Math.round((Math.random() - 0.5) * 6)),
          lastCheckedAt: nowIso,
        }))
      );
      setIsRefreshingHealth(false);
      showToast('System health checks re-validated (4 / 4 services healthy).');
    }, 450);
  }, [showToast]);

  const handleAddSuite = useCallback((suite: TestSuite) => {
    setSuites((prev) => [suite, ...prev]);
  }, []);

  /**
   * Launches a parallel background evaluation run with incremental progress
   * updates visible in the top bar Global Active Runs progress widget,
   * followed by completion notification and full 9-metric results.
   */
  const handleLaunchRun = useCallback(
    (config: {
      runName: string;
      suite: TestSuite;
      selectedHarnesses: HarnessType[];
      guardrailName: string | null;
      gatewayName: string | null;
    }) => {
      const runId = `run-${Date.now().toString(36)}`;
      const startedAt = new Date().toISOString();
      const simulatedCases = simulateRunCaseResults({
        runId,
        suite: config.suite,
        selectedHarnesses: config.selectedHarnesses,
        guardrailName: config.guardrailName,
        gatewayName: config.gatewayName,
        seedSalt: runId,
      });

      const emptyMetrics = computeRunMetrics([]);
      const totalCases = simulatedCases.length;

      const queuedRun: EvaluationRun = {
        id: runId,
        runName: config.runName,
        status: 'RUNNING',
        suiteId: config.suite.id,
        suiteName: config.suite.name,
        selectedHarnesses: config.selectedHarnesses,
        guardrailName: config.guardrailName,
        gatewayName: config.gatewayName,
        engineMode: 'Promptfoo (STANDARD)',
        configHash: computeConfigHash({
          suiteId: config.suite.id,
          selectedHarnesses: config.selectedHarnesses,
          guardrailName: config.guardrailName,
          gatewayName: config.gatewayName,
        }),
        totalCases,
        completedCases: Math.min(2, totalCases),
        overallScore: 0,
        summaryMetrics: emptyMetrics,
        harnessExecutions: [],
        caseResults: [],
        startedAt,
        finishedAt: null,
        durationSec: null,
      };

      setRuns((prev) => [queuedRun, ...prev]);
      showToast(`Launched "${config.runName}" (${totalCases} cases in background pool).`);

      let progress = Math.min(2, totalCases);
      const step = Math.max(2, Math.ceil(totalCases / 5));

      const intervalId = window.setInterval(() => {
        progress = Math.min(totalCases, progress + step);
        if (progress < totalCases) {
          setRuns((prev) =>
            prev.map((r) => (r.id === runId ? { ...r, completedCases: progress } : r))
          );
        } else {
          window.clearInterval(intervalId);
          const summaryMetrics = computeRunMetrics(simulatedCases);
          const harnessExecutions = buildHarnessExecutions(
            runId,
            config.selectedHarnesses,
            simulatedCases
          );
          const overallScore = computeOverallScore(summaryMetrics);
          const finishedAt = new Date().toISOString();
          const durationSec = Math.max(
            18,
            Math.round((new Date(finishedAt).getTime() - new Date(startedAt).getTime()) / 1000) + 24
          );

          setRuns((prev) =>
            prev.map((r) =>
              r.id === runId
                ? {
                    ...r,
                    status: 'COMPLETED',
                    completedCases: totalCases,
                    overallScore,
                    summaryMetrics,
                    harnessExecutions,
                    caseResults: simulatedCases,
                    finishedAt,
                    durationSec,
                  }
                : r
            )
          );

          setNotifications((prev) => [
            {
              id: `notif-${runId}`,
              runId,
              runName: config.runName,
              status: 'COMPLETED',
              message: `Completed ${totalCases} cases with ${summaryMetrics.pass_rate.value.toFixed(
                1
              )}% pass rate (Overall Score ${overallScore.toFixed(1)}).`,
              overallScore,
              timestamp: finishedAt,
              read: false,
            },
            ...prev,
          ]);
          showToast(`Evaluation "${config.runName}" completed — Score ${overallScore.toFixed(1)}.`);
        }
      }, 850);

      activeTimersRef.current.push(intervalId);
    },
    [showToast]
  );

  const handleRenameRun = useCallback(
    (runId: string, newName: string) => {
      setRuns((prev) => prev.map((r) => (r.id === runId ? { ...r, runName: newName } : r)));
      showToast(`Renamed evaluation run to "${newName}".`);
    },
    [showToast]
  );

  const handleReuseRun = useCallback((run: EvaluationRun) => {
    setReuseDraft({
      runName: run.runName,
      suiteId: run.suiteId,
      selectedHarnesses: run.selectedHarnesses,
      guardrailName: run.guardrailName,
      gatewayName: run.gatewayName,
    });
    setSelectedRunId(null);
    setActiveTab('run-eval');
  }, []);

  const handleRunAgain = useCallback(
    (run: EvaluationRun) => {
      const suite = suites.find((s) => s.id === run.suiteId) ?? suites[0];
      if (!suite) return;
      const existingNames = runs.map((r) => r.runName);
      const nextName = suggestUniqueRunName(run.runName, existingNames);
      handleLaunchRun({
        runName: nextName,
        suite,
        selectedHarnesses: run.selectedHarnesses,
        guardrailName: run.guardrailName,
        gatewayName: run.gatewayName,
      });
    },
    [suites, runs, handleLaunchRun]
  );

  const handleCompareWithRun = useCallback((runId: string) => {
    setCompareBaselineId(runId);
    setSelectedRunId(null);
    setActiveTab('compare');
  }, []);

  const handleMarkAllRead = useCallback(() => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
  }, []);

  const handleNotificationClick = useCallback((notif: AppNotification) => {
    setNotifications((prev) =>
      prev.map((n) => (n.id === notif.id ? { ...n, read: true } : n))
    );
    setActiveTab('history');
    setSelectedRunId(notif.runId);
  }, []);

  const selectedRun = useMemo(
    () => (selectedRunId ? runs.find((r) => r.id === selectedRunId) ?? null : null),
    [selectedRunId, runs]
  );

  const allRunNames = useMemo(() => runs.map((r) => r.runName), [runs]);

  const viewKey =
    activeTab === 'history' && selectedRun ? `run-detail-${selectedRun.id}` : activeTab;

  return (
    <MotionConfig reducedMotion="user">
      <Layout
        activeTab={activeTab}
        selectedRunName={selectedRun?.runName ?? null}
        onSelectTab={handleSelectTab}
        onOpenRunDetail={handleOpenRunDetail}
        onOpenTemplates={() => setTemplateModalOpen(true)}
        runs={runs}
        suites={suites}
        notifications={notifications}
        onMarkAllRead={handleMarkAllRead}
        onNotificationClick={handleNotificationClick}
        theme={theme}
        onToggleTheme={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
      >
        <AnimatePresence mode="wait">
          <motion.div
            key={viewKey}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
          >
            {activeTab === 'dashboard' && (
              <DashboardPage
                runs={runs}
                healthServices={healthServices}
                isRefreshingHealth={isRefreshingHealth}
                onRefreshHealth={handleRefreshHealth}
                onViewRun={handleOpenRunDetail}
                onNavigateRunEval={() => handleSelectTab('run-eval')}
                onNavigateHistory={() => handleSelectTab('history')}
                onNavigateCompare={() => handleSelectTab('compare')}
              />
            )}

            {activeTab === 'run-eval' && (
              <RunEvalPage
                suites={suites}
                runs={runs}
                reuseDraft={reuseDraft}
                onClearReuseDraft={() => setReuseDraft(null)}
                onAddSuite={handleAddSuite}
                onLaunchRun={handleLaunchRun}
                onViewRun={handleOpenRunDetail}
                onOpenTemplates={() => setTemplateModalOpen(true)}
              />
            )}

            {activeTab === 'history' && selectedRun && (
              <RunDetailPage
                run={selectedRun}
                allRunNames={allRunNames}
                onBack={() => setSelectedRunId(null)}
                onRenameRun={handleRenameRun}
                onReuseRun={handleReuseRun}
                onRunAgain={handleRunAgain}
                onCompareWithRun={handleCompareWithRun}
                onExportSuccess={(fmt) =>
                  showToast(`Exported ${selectedRun.runName} report as ${fmt.toUpperCase()}.`)
                }
              />
            )}

            {activeTab === 'history' && !selectedRun && (
              <HistoryPage
                runs={runs}
                onViewRun={handleOpenRunDetail}
                onReuseRun={handleReuseRun}
                onRunAgain={handleRunAgain}
                onRenameRun={handleRenameRun}
              />
            )}

            {activeTab === 'compare' && (
              <ComparePage
                runs={runs}
                initialBaselineId={compareBaselineId}
                onExportSuccess={(fmt) =>
                  showToast(`Exported run comparison report as ${fmt.toUpperCase()}.`)
                }
              />
            )}
          </motion.div>
        </AnimatePresence>
      </Layout>

      {/* Starter Templates Modal */}
      <TemplateModal
        isOpen={templateModalOpen}
        onClose={() => setTemplateModalOpen(false)}
        onDownloaded={(title) => showToast(`Downloaded ${title}.`)}
      />

      {/* Clean Non-Intrusive Toast Banner */}
      <AnimatePresence>
        {toastMessage && (
          <motion.div
            key="app-toast"
            role="status"
            aria-live="polite"
            initial={{ opacity: 0, y: 12, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.97 }}
            transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
            className="fixed bottom-5 right-5 z-50 max-w-sm bg-[#111827] dark:bg-[#F9FAFB] text-white dark:text-[#111827] px-4 py-3 rounded-lg shadow-lg border border-[#374151] dark:border-[#E5E7EB] flex items-center gap-2.5 text-xs font-medium"
          >
            <CheckCircle2 className="w-4 h-4 text-[#4ADE80] dark:text-[#16A34A] shrink-0" aria-hidden="true" />
            <span className="leading-snug">{toastMessage}</span>
            <button
              type="button"
              onClick={() => setToastMessage(null)}
              aria-label="Dismiss notification"
              className="ml-1 p-0.5 rounded opacity-75 hover:opacity-100 transition-opacity active:scale-95"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </MotionConfig>
  );
}
