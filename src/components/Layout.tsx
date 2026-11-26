import { ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Activity,
  Bell,
  Check,
  ChevronRight,
  FileCode2,
  GitCompareArrows,
  History,
  LayoutDashboard,
  Menu,
  Moon,
  Play,
  Search,
  Sun,
  X,
} from 'lucide-react';
import { AppNotification, EvaluationRun, NavTab, TestSuite } from '../types/eval';
import { formatRelativeTime } from '../utils/format';
import { RunStatusIndicator } from './StatusIndicator';
import { Tooltip } from './Tooltip';

interface LayoutProps {
  activeTab: NavTab;
  selectedRunName?: string | null;
  onSelectTab: (tab: NavTab) => void;
  onOpenRunDetail: (runId: string) => void;
  onOpenTemplates: () => void;
  runs: EvaluationRun[];
  suites: TestSuite[];
  notifications: AppNotification[];
  onMarkAllRead: () => void;
  onNotificationClick: (notif: AppNotification) => void;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  children: ReactNode;
}

const NAV_ITEMS: {
  id: NavTab;
  label: string;
  shortLabel: string;
  icon: typeof LayoutDashboard;
}[] = [
  { id: 'dashboard', label: 'Dashboard', shortLabel: 'Dashboard', icon: LayoutDashboard },
  { id: 'run-eval', label: 'Run Evaluation', shortLabel: 'Run Eval', icon: Play },
  { id: 'history', label: 'Run History', shortLabel: 'History', icon: History },
  { id: 'compare', label: 'Compare Runs', shortLabel: 'Compare', icon: GitCompareArrows },
];

export function Layout({
  activeTab,
  selectedRunName,
  onSelectTab,
  onOpenRunDetail,
  onOpenTemplates,
  runs,
  suites,
  notifications,
  onMarkAllRead,
  onNotificationClick,
  theme,
  onToggleTheme,
  children,
}: LayoutProps) {
  const [sidebarHovered, setSidebarHovered] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [activeRunsOpen, setActiveRunsOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);

  const isDesktopExpanded = sidebarHovered;

  const searchRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const activeRunsRef = useRef<HTMLDivElement>(null);
  const notifRef = useRef<HTMLDivElement>(null);

  const activeRuns = useMemo(
    () => runs.filter((r) => r.status === 'RUNNING' || r.status === 'QUEUED'),
    [runs]
  );
  const unreadCount = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications]
  );

  // Global keyboard shortcut Cmd/Ctrl + K for search
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchInputRef.current?.focus();
        setSearchFocused(true);
      }
      if (e.key === 'Escape') {
        setSearchFocused(false);
        setActiveRunsOpen(false);
        setNotifOpen(false);
        setMobileNavOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Outside-click dismissal for dropdowns
  useEffect(() => {
    const onMouseDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (searchRef.current && !searchRef.current.contains(target)) setSearchFocused(false);
      if (activeRunsRef.current && !activeRunsRef.current.contains(target)) setActiveRunsOpen(false);
      if (notifRef.current && !notifRef.current.contains(target)) setNotifOpen(false);
    };
    document.addEventListener('mousedown', onMouseDown);
    return () => document.removeEventListener('mousedown', onMouseDown);
  }, []);

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return { matchedRuns: [], matchedSuites: [] };
    const matchedRuns = runs
      .filter(
        (r) =>
          r.runName.toLowerCase().includes(q) ||
          r.suiteName.toLowerCase().includes(q) ||
          (r.guardrailName?.toLowerCase().includes(q) ?? false) ||
          r.selectedHarnesses.some((h) => h.includes(q))
      )
      .slice(0, 5);
    const matchedSuites = suites
      .filter(
        (s) =>
          s.name.toLowerCase().includes(q) ||
          s.contentSha256.toLowerCase().includes(q)
      )
      .slice(0, 3);
    return { matchedRuns, matchedSuites };
  }, [searchQuery, runs, suites]);

  const currentTabLabel = NAV_ITEMS.find((i) => i.id === activeTab)?.label ?? 'Dashboard';

  // Aggregate active runs progress
  const totalActiveCases = activeRuns.reduce((sum, r) => sum + r.totalCases, 0);
  const completedActiveCases = activeRuns.reduce((sum, r) => sum + r.completedCases, 0);
  const activeProgressPct =
    totalActiveCases > 0 ? Math.round((completedActiveCases / totalActiveCases) * 100) : 0;

  // Show expanded horizontal labels on mobile drawer OR when desktop sidebar is hovered/pinned
  const showExpandedNav = mobileNavOpen || isDesktopExpanded;

  return (
    <div className="min-h-screen flex bg-[#F9FAFB] dark:bg-[#0B0F19] text-[#111827] dark:text-[#F9FAFB]">
      {/* Mobile Sidebar Backdrop */}
      <AnimatePresence>
        {mobileNavOpen && (
          <motion.div
            key="mobile-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            className="fixed inset-0 z-40 bg-black/40 backdrop-blur-[1px] lg:hidden"
            onClick={() => setMobileNavOpen(false)}
            aria-hidden="true"
          />
        )}
      </AnimatePresence>

      {/* Desktop Rail Spacer so hover-expand overlays cleanly without shifting content */}
      <div aria-hidden="true" className="hidden lg:block shrink-0 w-[84px]" />

      {/* Left Hover-Expandable Persistent Sidebar */}
      <aside
        aria-label="Primary Sidebar Navigation"
        onMouseEnter={() => setSidebarHovered(true)}
        onMouseLeave={() => setSidebarHovered(false)}
        className={`${
          mobileNavOpen ? 'fixed inset-y-0 left-0 z-50 flex w-[240px]' : 'hidden lg:flex lg:fixed lg:inset-y-0 lg:left-0 lg:z-40'
        } flex-col bg-white dark:bg-[#111827] border-r border-[#E5E7EB] dark:border-[#1F2937] shrink-0 lg:transition-[width,box-shadow] lg:duration-200 lg:ease-[cubic-bezier(0.22,1,0.36,1)] overflow-hidden ${
          !mobileNavOpen
            ? isDesktopExpanded
              ? 'lg:w-[240px] lg:shadow-xl'
              : 'lg:w-[84px] lg:shadow-none'
            : 'shadow-xl'
        }`}
      >
        {/* Brand Header */}
        <div
          className={`h-14 border-b border-[#E5E7EB] dark:border-[#1F2937] flex items-center shrink-0 ${
            showExpandedNav ? 'px-4 justify-between gap-2' : 'px-2 justify-center'
          }`}
        >
          <button
            type="button"
            onClick={() => {
              onSelectTab('dashboard');
              setMobileNavOpen(false);
              setSidebarHovered(false);
            }}
            aria-label="Flex EvalLab Home"
            className={`group flex items-center min-w-0 focus-visible:outline-2 focus-visible:outline-[#2563EB] rounded active:scale-[0.97] transition-transform duration-150 ${
              showExpandedNav ? 'gap-2.5 text-left' : 'flex-col justify-center gap-0.5'
            }`}
          >
            <div className="w-7 h-7 rounded-md bg-[#2563EB] dark:bg-[#3B82F6] text-white flex items-center justify-center font-bold text-xs tracking-tight shrink-0 transition-transform duration-150 group-hover:scale-105">
              Fx
            </div>
            {showExpandedNav ? (
              <div className="min-w-0 leading-tight">
                <span className="block text-sm font-bold tracking-tight text-[#111827] dark:text-[#F9FAFB] whitespace-nowrap">
                  Flex EvalLab
                </span>
              </div>
            ) : (
              <span className="text-[10px] font-bold tracking-tight text-[#111827] dark:text-[#F9FAFB] leading-none">
                EvalLab
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setMobileNavOpen(false)}
            aria-label="Close navigation menu"
            className="lg:hidden p-1.5 rounded text-[#6B7280] hover:text-[#111827] dark:text-[#9CA3AF] dark:hover:text-[#F9FAFB] transition-colors active:scale-95"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* 4 Locked Functional Tabs — Zero vertical shift between collapsed (icon + label below) and hover-expanded */}
        <nav aria-label="EvalLab Views" className="flex-1 px-2 py-3 space-y-1 overflow-y-auto overflow-x-hidden">
          <div className="h-5 px-2.5 flex items-center">
            <span
              className={`text-[11px] font-medium text-[#6B7280] dark:text-[#9CA3AF] whitespace-nowrap transition-opacity duration-150 ${
                showExpandedNav ? 'opacity-100' : 'opacity-0 select-none'
              }`}
              aria-hidden={!showExpandedNav}
            >
              Evaluation Workspace
            </span>
          </div>

          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onSelectTab(item.id);
                  setMobileNavOpen(false);
                  setSidebarHovered(false);
                }}
                aria-label={item.label}
                aria-current={isActive ? 'page' : undefined}
                className={`group w-full h-12 flex rounded-md font-medium whitespace-nowrap transition-[background-color,color,transform] duration-150 active:scale-[0.98] ${
                  showExpandedNav
                    ? 'flex-row items-center gap-3 px-3 text-sm'
                    : 'flex-col items-center justify-center gap-1 px-1 text-[10px] leading-tight'
                } ${
                  isActive
                    ? 'bg-[#2563EB]/10 dark:bg-[#3B82F6]/15 text-[#2563EB] dark:text-[#60A5FA]'
                    : 'text-[#4B5563] dark:text-[#9CA3AF] hover:bg-[#F3F4F6] dark:hover:bg-[#1F2937] hover:text-[#111827] dark:hover:text-[#F9FAFB]'
                } focus-visible:outline-2 focus-visible:outline-[#2563EB]`}
              >
                <Icon className="w-4 h-4 shrink-0 transition-transform duration-150 group-hover:scale-105" aria-hidden="true" />
                {showExpandedNav ? (
                  <span className="truncate">{item.label}</span>
                ) : (
                  <span className="truncate max-w-full">{item.shortLabel}</span>
                )}
              </button>
            );
          })}

          <div className="pt-3 mt-3 border-t border-[#E5E7EB] dark:border-[#1F2937] space-y-1">
            <div className="h-5 px-2.5 flex items-center">
              <span
                className={`text-[11px] font-medium text-[#6B7280] dark:text-[#9CA3AF] whitespace-nowrap transition-opacity duration-150 ${
                  showExpandedNav ? 'opacity-100' : 'opacity-0 select-none'
                }`}
                aria-hidden={!showExpandedNav}
              >
                Resources
              </span>
            </div>
            <button
              type="button"
              onClick={() => {
                onOpenTemplates();
                setMobileNavOpen(false);
                setSidebarHovered(false);
              }}
              aria-label="Templates"
              className={`group w-full h-12 flex rounded-md font-medium text-[#4B5563] dark:text-[#9CA3AF] hover:bg-[#F3F4F6] dark:hover:bg-[#1F2937] hover:text-[#111827] dark:hover:text-[#F9FAFB] whitespace-nowrap transition-[background-color,color,transform] duration-150 active:scale-[0.98] ${
                showExpandedNav
                  ? 'flex-row items-center gap-3 px-3 text-sm'
                  : 'flex-col items-center justify-center gap-1 px-1 text-[10px] leading-tight'
              } focus-visible:outline-2 focus-visible:outline-[#2563EB]`}
            >
              <FileCode2 className="w-4 h-4 shrink-0 transition-transform duration-150 group-hover:scale-105" aria-hidden="true" />
              <span className="truncate max-w-full">Templates</span>
            </button>
          </div>
        </nav>
      </aside>

      {/* Main Content Shell */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Header Bar */}
        <header className="sticky top-0 z-30 h-14 bg-white dark:bg-[#111827] border-b border-[#E5E7EB] dark:border-[#1F2937] px-4 sm:px-6 flex items-center justify-between gap-4 shrink-0">
          {/* Left: Mobile Trigger + Contextual Breadcrumb */}
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-1.5 -ml-1.5 rounded-md text-[#4B5563] dark:text-[#9CA3AF] hover:bg-[#F3F4F6] dark:hover:bg-[#1F2937]"
            >
              <Menu className="w-5 h-5" aria-hidden="true" />
            </button>

            <div className="flex items-center gap-1.5 text-sm min-w-0">
              <span className="text-[#6B7280] dark:text-[#9CA3AF] hidden sm:inline whitespace-nowrap">
                EvalLab
              </span>
              <ChevronRight
                className="w-3.5 h-3.5 text-[#9CA3AF] hidden sm:inline shrink-0"
                aria-hidden="true"
              />
              <button
                type="button"
                onClick={() => onSelectTab(activeTab)}
                className={`font-semibold truncate whitespace-nowrap ${
                  selectedRunName
                    ? 'text-[#6B7280] dark:text-[#9CA3AF] hover:text-[#111827] dark:hover:text-[#F9FAFB]'
                    : 'text-[#111827] dark:text-[#F9FAFB]'
                }`}
              >
                {currentTabLabel}
              </button>
              {selectedRunName && (
                <>
                  <ChevronRight className="w-3.5 h-3.5 text-[#9CA3AF] shrink-0" aria-hidden="true" />
                  <Tooltip content={selectedRunName} placement="bottom" className="min-w-0 flex">
                    <span className="font-semibold text-[#111827] dark:text-[#F9FAFB] truncate max-w-[160px] md:max-w-[260px]">
                      {selectedRunName}
                    </span>
                  </Tooltip>
                </>
              )}
            </div>
          </div>

          {/* Right: Global Search, Active Runs Widget, Notifications, Theme Toggle, Profile */}
          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            {/* Global Search */}
            <div ref={searchRef} className="relative hidden md:block">
              <div className="relative flex items-center">
                <Search
                  className="w-3.5 h-3.5 text-[#6B7280] dark:text-[#9CA3AF] absolute left-2.5 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  ref={searchInputRef}
                  type="search"
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setSearchFocused(true);
                  }}
                  onFocus={() => setSearchFocused(true)}
                  placeholder="Search runs or suites..."
                  aria-label="Global search runs and test suites"
                  className="w-52 lg:w-64 pl-8 pr-12 py-1.5 text-xs bg-[#F9FAFB] dark:bg-[#0B0F19] border border-[#E5E7EB] dark:border-[#1F2937] rounded-md text-[#111827] dark:text-[#F9FAFB] placeholder-[#6B7280] dark:placeholder-[#9CA3AF] focus:outline-none focus:border-[#2563EB] dark:focus:border-[#3B82F6] transition-colors"
                />
                <kbd className="absolute right-2 px-1.5 py-0.5 text-[10px] font-mono text-[#6B7280] dark:text-[#9CA3AF] border border-[#E5E7EB] dark:border-[#1F2937] rounded bg-white dark:bg-[#111827] pointer-events-none">
                  ⌘K
                </kbd>
              </div>

              <AnimatePresence>
                {searchFocused && searchQuery.trim().length > 0 && (
                  <motion.div
                    key="search-results"
                    role="listbox"
                    aria-label="Global search results"
                    initial={{ opacity: 0, y: -4, scale: 0.98 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: -4, scale: 0.98 }}
                    transition={{ duration: 0.14, ease: [0.22, 1, 0.36, 1] }}
                    className="absolute right-0 top-10 w-80 bg-white dark:bg-[#111827] border border-[#E5E7EB] dark:border-[#1F2937] rounded-lg shadow-lg overflow-hidden z-40 origin-top-right"
                  >
                    {searchResults.matchedRuns.length === 0 &&
                    searchResults.matchedSuites.length === 0 ? (
                      <div className="p-4 text-xs text-[#6B7280] dark:text-[#9CA3AF]">
                        No runs or test suites matched "{searchQuery}".
                      </div>
                    ) : (
                      <div className="divide-y divide-[#E5E7EB] dark:divide-[#1F2937]">
                        {searchResults.matchedRuns.length > 0 && (
                          <div className="p-2">
                            <div className="px-2 py-1 text-[11px] font-medium text-[#6B7280] dark:text-[#9CA3AF]">
                              Evaluation Runs
                            </div>
                            {searchResults.matchedRuns.map((r) => (
                              <button
                                key={r.id}
                                type="button"
                                onClick={() => {
                                  onOpenRunDetail(r.id);
                                  setSearchFocused(false);
                                  setSearchQuery('');
                                }}
                                className="w-full text-left px-2 py-1.5 rounded hover:bg-[#F3F4F6] dark:hover:bg-[#1F2937] transition-colors flex items-center justify-between gap-2"
                              >
                                <span className="text-xs font-medium text-[#111827] dark:text-[#F9FAFB] truncate">
                                  {r.runName}
                                </span>
                                <span className="font-mono tabular-nums text-[11px] text-[#6B7280] dark:text-[#9CA3AF] shrink-0">
                                  {r.status === 'COMPLETED' ? `${r.overallScore.toFixed(1)}` : r.status}
                                </span>
                              </button>
                            ))}
                          </div>
                        )}
                        {searchResults.matchedSuites.length > 0 && (
                          <div className="p-2">
                            <div className="px-2 py-1 text-[11px] font-medium text-[#6B7280] dark:text-[#9CA3AF]">
                              Test Suites
                            </div>
                            {searchResults.matchedSuites.map((s) => (
                              <button
                                key={s.id}
                                type="button"
                                onClick={() => {
                                  onSelectTab('run-eval');
                                  setSearchFocused(false);
                                  setSearchQuery('');
                                }}
                                className="w-full text-left px-2 py-1.5 rounded hover:bg-[#F3F4F6] dark:hover:bg-[#1F2937] transition-colors flex items-center justify-between gap-2"
                              >
                                <span className="text-xs font-medium text-[#111827] dark:text-[#F9FAFB] truncate">
                                  {s.name}
                                </span>
                                <span className="font-mono tabular-nums text-[11px] text-[#6B7280] dark:text-[#9CA3AF] shrink-0">
                                  {s.caseCount} cases
                                </span>
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Global Active Runs Progress Widget */}
            <div ref={activeRunsRef} className="relative">
              <button
                type="button"
                onClick={() => {
                  setActiveRunsOpen((o) => !o);
                  setNotifOpen(false);
                }}
                aria-expanded={activeRunsOpen}
                aria-label={`Active evaluation runs: ${activeRuns.length} running`}
                className="inline-flex items-center gap-2 px-2.5 py-1.5 text-xs font-medium rounded-md border border-[#E5E7EB] dark:border-[#1F2937] bg-[#F9FAFB] dark:bg-[#0B0F19] hover:bg-[#F3F4F6] dark:hover:bg-[#1F2937] hover:border-[#D1D5DB] dark:hover:border-[#374151] transition-[background-color,border-color,color,transform] duration-150 active:scale-[0.98] whitespace-nowrap shrink-0"
              >
                <Activity
                  className={`w-3.5 h-3.5 shrink-0 ${
                    activeRuns.length > 0
                      ? 'text-[#2563EB] dark:text-[#60A5FA] animate-pulse'
                      : 'text-[#6B7280] dark:text-[#9CA3AF]'
                  }`}
                  aria-hidden="true"
                />
                {activeRuns.length > 0 ? (
                  <>
                    <span className="text-[#111827] dark:text-[#F9FAFB] tabular-nums">
                      {activeRuns.length} Active
                    </span>
                    <span className="hidden sm:inline-flex items-center gap-1.5">
                      <span className="w-14 h-1.5 rounded-full bg-[#E5E7EB] dark:bg-[#1F2937] overflow-hidden">
                        <span
                          className="block h-full bg-[#2563EB] dark:bg-[#3B82F6] transition-[width] duration-300 ease-out"
                          style={{ width: `${activeProgressPct}%` }}
                        />
                      </span>
                      <span className="font-mono tabular-nums text-[11px] text-[#4B5563] dark:text-[#9CA3AF]">
                        {activeProgressPct}%
                      </span>
                    </span>
                  </>
                ) : (
                  <span className="text-[#4B5563] dark:text-[#9CA3AF] hidden sm:inline">
                    0 Active Runs
                  </span>
                )}
              </button>

              <AnimatePresence>
                {activeRunsOpen && (
                  <motion.div
                    key="active-runs-popover"
                    role="dialog"
                    aria-label="Global Active Runs Progress"
                    initial={{ opacity: 0, y: -4, scale: 0.98 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: -4, scale: 0.98 }}
                    transition={{ duration: 0.14, ease: [0.22, 1, 0.36, 1] }}
                    className="absolute right-0 top-10 w-80 bg-white dark:bg-[#111827] border border-[#E5E7EB] dark:border-[#1F2937] rounded-lg shadow-lg overflow-hidden z-40 origin-top-right"
                  >
                    <div className="px-4 py-3 border-b border-[#E5E7EB] dark:border-[#1F2937] flex items-center justify-between">
                      <span className="text-xs font-semibold text-[#111827] dark:text-[#F9FAFB]">
                        Active Evaluations (Max 3 Workers)
                      </span>
                      <span className="font-mono tabular-nums text-[11px] text-[#6B7280] dark:text-[#9CA3AF]">
                        {activeRuns.length} / 3
                      </span>
                    </div>

                    {activeRuns.length === 0 ? (
                      <div className="p-4 text-xs text-[#6B7280] dark:text-[#9CA3AF]">
                        <p>No background evaluations running right now.</p>
                        <button
                          type="button"
                          onClick={() => {
                            setActiveRunsOpen(false);
                            onSelectTab('run-eval');
                          }}
                          className="mt-2.5 text-xs font-medium text-[#2563EB] dark:text-[#60A5FA] hover:underline"
                        >
                          Configure & Launch Evaluation
                        </button>
                      </div>
                    ) : (
                      <div className="divide-y divide-[#E5E7EB] dark:divide-[#1F2937]">
                        {activeRuns.map((run) => {
                          const pct =
                            run.totalCases > 0
                              ? Math.round((run.completedCases / run.totalCases) * 100)
                              : 0;
                          return (
                            <div key={run.id} className="p-3.5 space-y-2">
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-xs font-medium text-[#111827] dark:text-[#F9FAFB] truncate">
                                  {run.runName}
                                </span>
                                <RunStatusIndicator status={run.status} />
                              </div>
                              <div className="w-full h-1.5 rounded-full bg-[#E5E7EB] dark:bg-[#1F2937] overflow-hidden">
                                <div
                                  className="h-full bg-[#2563EB] dark:bg-[#3B82F6] transition-[width] duration-300 ease-out"
                                  style={{ width: `${pct}%` }}
                                />
                              </div>
                              <div className="flex items-center justify-between text-[11px] text-[#6B7280] dark:text-[#9CA3AF] font-mono tabular-nums">
                                <span>
                                  {run.completedCases} / {run.totalCases} cases
                                </span>
                                <span>{pct}%</span>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Completion Notifications */}
            <div ref={notifRef} className="relative">
              <button
                type="button"
                onClick={() => {
                  setNotifOpen((o) => !o);
                  setActiveRunsOpen(false);
                }}
                aria-expanded={notifOpen}
                aria-label={`Notifications (${unreadCount} unread)`}
                className="relative p-2 rounded-md text-[#4B5563] dark:text-[#9CA3AF] hover:text-[#111827] dark:hover:text-[#F9FAFB] hover:bg-[#F3F4F6] dark:hover:bg-[#1F2937] transition-[background-color,color,transform] duration-150 active:scale-95"
              >
                <Bell className="w-4 h-4" aria-hidden="true" />
                {unreadCount > 0 && (
                  <span className="absolute top-1 right-1 min-w-[14px] h-[14px] px-1 rounded-full bg-[#2563EB] dark:bg-[#3B82F6] text-white text-[9px] font-mono font-semibold flex items-center justify-center tabular-nums">
                    {unreadCount}
                  </span>
                )}
              </button>

              <AnimatePresence>
                {notifOpen && (
                  <motion.div
                    key="notifications-popover"
                    role="dialog"
                    aria-label="Evaluation Notifications"
                    initial={{ opacity: 0, y: -4, scale: 0.98 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: -4, scale: 0.98 }}
                    transition={{ duration: 0.14, ease: [0.22, 1, 0.36, 1] }}
                    className="absolute right-0 top-10 w-80 sm:w-96 bg-white dark:bg-[#111827] border border-[#E5E7EB] dark:border-[#1F2937] rounded-lg shadow-lg overflow-hidden z-40 origin-top-right"
                  >
                    <div className="px-4 py-3 border-b border-[#E5E7EB] dark:border-[#1F2937] flex items-center justify-between">
                      <span className="text-xs font-semibold text-[#111827] dark:text-[#F9FAFB]">
                        Evaluation Notifications
                      </span>
                      {unreadCount > 0 && (
                        <button
                          type="button"
                          onClick={onMarkAllRead}
                          className="inline-flex items-center gap-1 text-[11px] font-medium text-[#2563EB] dark:text-[#60A5FA] hover:underline"
                        >
                          <Check className="w-3 h-3" aria-hidden="true" />
                          <span>Mark all read</span>
                        </button>
                      )}
                    </div>

                    {notifications.length === 0 ? (
                      <div className="p-4 text-xs text-[#6B7280] dark:text-[#9CA3AF]">
                        No notifications yet.
                      </div>
                    ) : (
                      <div className="max-h-80 overflow-y-auto divide-y divide-[#E5E7EB] dark:divide-[#1F2937]">
                        {notifications.map((n) => (
                          <button
                            key={n.id}
                            type="button"
                            onClick={() => {
                              onNotificationClick(n);
                              setNotifOpen(false);
                            }}
                            className={`w-full text-left px-4 py-3 hover:bg-[#F9FAFB] dark:hover:bg-[#1F2937]/60 transition-colors ${
                              !n.read ? 'bg-[#2563EB]/[0.04] dark:bg-[#3B82F6]/[0.08]' : ''
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-semibold text-[#111827] dark:text-[#F9FAFB] truncate">
                                {n.runName}
                              </span>
                              <span className="text-[11px] text-[#6B7280] dark:text-[#9CA3AF] font-mono tabular-nums shrink-0">
                                {formatRelativeTime(n.timestamp)}
                              </span>
                            </div>
                            <p className="text-xs text-[#4B5563] dark:text-[#9CA3AF] mt-1 leading-snug">
                              {n.message}
                            </p>
                          </button>
                        ))}
                      </div>
                    )}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Light / Dark Theme Toggle Switch */}
            <button
              type="button"
              role="switch"
              aria-checked={theme === 'dark'}
              onClick={onToggleTheme}
              aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-[#E5E7EB] dark:border-[#1F2937] bg-[#F9FAFB] dark:bg-[#0B0F19] hover:bg-[#F3F4F6] dark:hover:bg-[#1F2937] hover:border-[#D1D5DB] dark:hover:border-[#374151] text-xs font-medium text-[#374151] dark:text-[#D1D5DB] transition-[background-color,border-color,color,transform] duration-150 active:scale-[0.97] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#2563EB]"
            >
              {theme === 'dark' ? (
                <>
                  <Sun className="w-3.5 h-3.5 text-[#FBBF24]" aria-hidden="true" />
                  <span className="hidden sm:inline">Light</span>
                </>
              ) : (
                <>
                  <Moon className="w-3.5 h-3.5 text-[#4B5563]" aria-hidden="true" />
                  <span className="hidden sm:inline">Dark</span>
                </>
              )}
            </button>
          </div>
        </header>

        {/* Main 12-Column Responsive Workspace */}
        <main className="flex-1 p-6 max-w-[1600px] w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
