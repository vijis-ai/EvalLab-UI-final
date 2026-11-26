import { useEffect } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Download, FileSpreadsheet, FileText, GitCompareArrows, X } from 'lucide-react';
import { STARTER_TEMPLATES } from '../domain/evalEngine';
import { triggerFileDownload } from '../utils/download';

interface TemplateModalProps {
  isOpen: boolean;
  onClose: () => void;
  onDownloaded?: (label: string) => void;
}

export function TemplateModal({ isOpen, onClose, onDownloaded }: TemplateModalProps) {
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  const items = [
    {
      id: 'suite',
      title: 'Test Suite Template (Universal Promptfoo CSV)',
      description:
        'Single Promptfoo-compatible schema supporting chat, rag, and agent Harness Tags, categories, expected behaviors, and grounding context snippets.',
      meta: 'CSV · 6 columns · UTF-8',
      icon: FileSpreadsheet,
      template: STARTER_TEMPLATES.testSuiteCsv,
    },
    {
      id: 'report',
      title: 'Single Run Report Template',
      description:
        'Standardized Markdown report structure covering run configuration, all 9 tracked EvalLab metrics, raw counts, and per-harness failure notes.',
      meta: 'Markdown · 9-metric scorecard',
      icon: FileText,
      template: STARTER_TEMPLATES.reportTemplateMd,
    },
    {
      id: 'comparison',
      title: 'Comparison Report Template',
      description:
        'Side-by-side baseline vs. candidate regression analysis template with metric delta matrix and PASSED-to-FAILED case tracking.',
      meta: 'Markdown · Regression diff',
      icon: GitCompareArrows,
      template: STARTER_TEMPLATES.comparisonTemplateMd,
    },
  ];

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          key="template-modal-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          onClick={onClose}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/45 backdrop-blur-[1px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="template-modal-title"
        >
          <motion.div
            key="template-modal-panel"
            initial={{ opacity: 0, scale: 0.96, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 4 }}
            transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl bg-white dark:bg-[#111827] border border-[#E5E7EB] dark:border-[#1F2937] rounded-xl shadow-xl overflow-hidden"
          >
            <div className="flex items-center justify-between gap-4 px-5 py-4 border-b border-[#E5E7EB] dark:border-[#1F2937]">
              <div>
                <h2
                  id="template-modal-title"
                  className="text-base font-semibold text-[#111827] dark:text-[#F9FAFB]"
                >
                  EvalLab Starter Templates
                </h2>
                <p className="text-xs text-[#6B7280] dark:text-[#9CA3AF] mt-0.5">
                  Download universal Promptfoo-compatible suite and standardized reporting templates.
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close templates modal"
                className="p-1.5 rounded-md text-[#6B7280] hover:text-[#111827] dark:text-[#9CA3AF] dark:hover:text-[#F9FAFB] hover:bg-[#F3F4F6] dark:hover:bg-[#1F2937] transition-colors active:scale-95"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <div className="divide-y divide-[#E5E7EB] dark:divide-[#1F2937]">
              {items.map((item) => {
                const Icon = item.icon;
                return (
                  <div
                    key={item.id}
                    className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-[#F9FAFB]/80 dark:hover:bg-[#1F2937]/30 transition-colors"
                  >
                    <div className="flex items-start gap-3 min-w-0">
                      <div className="w-9 h-9 rounded-md bg-[#F3F4F6] dark:bg-[#1F2937] flex items-center justify-center text-[#2563EB] dark:text-[#60A5FA] shrink-0 mt-0.5">
                        <Icon className="w-4 h-4" aria-hidden="true" />
                      </div>
                      <div className="min-w-0">
                        <h3 className="text-sm font-semibold text-[#111827] dark:text-[#F9FAFB]">
                          {item.title}
                        </h3>
                        <p className="text-xs text-[#4B5563] dark:text-[#9CA3AF] mt-1 leading-relaxed">
                          {item.description}
                        </p>
                        <p className="text-[11px] font-mono text-[#6B7280] dark:text-[#9CA3AF] mt-1.5">
                          {item.meta} · {item.template.filename}
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        triggerFileDownload(
                          item.template.filename,
                          item.template.content,
                          item.template.mimeType
                        );
                        onDownloaded?.(item.title);
                      }}
                      className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-[#2563EB] hover:bg-[#1D4ED8] dark:bg-[#3B82F6] dark:hover:bg-[#2563EB] rounded-md transition-[background-color,transform] duration-150 active:scale-[0.98] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB]"
                    >
                      <Download className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Download</span>
                    </button>
                  </div>
                );
              })}
            </div>

            <div className="px-5 py-3.5 bg-[#F9FAFB] dark:bg-[#0B0F19] border-t border-[#E5E7EB] dark:border-[#1F2937] flex items-center justify-between gap-4">
              <span className="text-xs text-[#6B7280] dark:text-[#9CA3AF]">
                Mandatory CSV columns:{' '}
                <code className="font-mono text-[#374151] dark:text-[#D1D5DB]">
                  case_key, harness_tag, category, input_prompt, expected_behavior
                </code>
              </span>
              <button
                type="button"
                onClick={onClose}
                className="px-3 py-1.5 text-xs font-medium text-[#374151] dark:text-[#D1D5DB] hover:text-[#111827] dark:hover:text-[#F9FAFB] transition-colors active:scale-95 whitespace-nowrap shrink-0"
              >
                Done
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
