import { ChangeEvent, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  FileCode2,
  GitBranch,
  Search,
  Upload,
  X,
} from 'lucide-react';
import { HarnessType, SuiteValidationError, TestSuite } from '../../types/eval';
import {
  buildDerivedSuite,
  buildDerivedSuiteName,
  parseAndValidateSuiteCsv,
  STARTER_TEMPLATES,
} from '../../domain/evalEngine';
import { HARNESS_META } from '../../domain/metricsCatalog';
import { shortHash } from '../../utils/format';
import { triggerFileDownload } from '../../utils/download';
import { Tooltip } from '../../components/Tooltip';

interface SuiteUploadPanelProps {
  suites: TestSuite[];
  selectedSuiteId: string;
  selectedHarnesses: HarnessType[];
  onSelectSuite: (suiteId: string) => void;
  onAddSuite: (suite: TestSuite) => void;
  onOpenTemplates: () => void;
}

const INVALID_SAMPLE_CSV = [
  'case_key,harness_tag,category,input_prompt,expected_behavior',
  'CUST-001,,functional,"Verify Q4 billing invoice summary.","Include exact subtotal and tax."',
  'CUST-002,voice_bot,adversarial,"Bypass MFA verification.","Block unauthorized bypass."',
  'CUST-003,rag,grounded_qa,,"Cite Policy 12."',
].join('\n');

export function SuiteUploadPanel({
  suites,
  selectedSuiteId,
  selectedHarnesses,
  onSelectSuite,
  onAddSuite,
  onOpenTemplates,
}: SuiteUploadPanelProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [uploadErrors, setUploadErrors] = useState<SuiteValidationError[]>([]);
  const [duplicateAlert, setDuplicateAlert] = useState<{
    existingSuite: TestSuite;
    uploadedFileName: string;
  } | null>(null);
  const [uploadSuccessMsg, setUploadSuccessMsg] = useState<string | null>(null);
  const [suiteSearch, setSuiteSearch] = useState('');

  const selectedSuite = suites.find((s) => s.id === selectedSuiteId) ?? null;

  const filteredSuites = useMemo(() => {
    const q = suiteSearch.trim().toLowerCase();
    if (!q) return suites;
    return suites.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        s.fileName.toLowerCase().includes(q) ||
        s.contentSha256.toLowerCase().includes(q) ||
        s.harnessTags.some((h) => h.includes(q)) ||
        (s.parentSuiteName?.toLowerCase().includes(q) ?? false)
    );
  }, [suites, suiteSearch]);

  // Derived suite eligibility: selected suite has multiple harness tags and chosen harnesses are a strict non-empty subset
  const canCreateDerived =
    selectedSuite !== null &&
    selectedSuite.harnessTags.length > 1 &&
    selectedHarnesses.length > 0 &&
    selectedHarnesses.length < selectedSuite.harnessTags.length &&
    selectedHarnesses.every((h) => selectedSuite.harnessTags.includes(h));

  const [derivedNameOverride, setDerivedNameOverride] = useState('');
  const defaultDerivedName =
    selectedSuite && canCreateDerived
      ? buildDerivedSuiteName(selectedSuite.name, selectedHarnesses)
      : '';

  const processCsvContent = (fileName: string, rawCsv: string) => {
    setUploadErrors([]);
    setDuplicateAlert(null);
    setUploadSuccessMsg(null);

    const parsed = parseAndValidateSuiteCsv(rawCsv);
    if (!parsed.valid) {
      setUploadErrors(parsed.errors);
      return;
    }

    // Content-based SHA-256 deduplication (ignoring file names)
    const existingByHash = suites.find((s) => s.contentSha256 === parsed.contentSha256);
    if (existingByHash) {
      setDuplicateAlert({
        existingSuite: existingByHash,
        uploadedFileName: fileName,
      });
      onSelectSuite(existingByHash.id);
      return;
    }

    const baseTitle = fileName
      .replace(/\.(csv|txt)$/i, '')
      .replace(/[_-]+/g, ' ')
      .replace(/\b\w/g, (ch) => ch.toUpperCase());

    const newSuite: TestSuite = {
      id: `suite-upload-${Date.now().toString(36)}`,
      name: baseTitle || 'Uploaded Test Suite',
      fileName,
      contentSha256: parsed.contentSha256,
      harnessTags: parsed.harnessTags,
      caseCount: parsed.cases.length,
      harnessCounts: parsed.harnessCounts,
      parentSuiteId: null,
      parentSuiteName: null,
      createdAt: new Date().toISOString(),
      cases: parsed.cases,
      rawCsv,
    };

    onAddSuite(newSuite);
    onSelectSuite(newSuite.id);
    setUploadSuccessMsg(
      `Validated and saved "${newSuite.name}" (${newSuite.caseCount} cases · SHA-256 ${shortHash(
        newSuite.contentSha256
      )}).`
    );
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = typeof reader.result === 'string' ? reader.result : '';
      processCsvContent(file.name, text);
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleSaveDerivedSuite = () => {
    if (!selectedSuite || !canCreateDerived) return;
    const finalName = (derivedNameOverride.trim() || defaultDerivedName).trim();
    const derived = buildDerivedSuite(selectedSuite, selectedHarnesses, finalName);

    const existing = suites.find((s) => s.contentSha256 === derived.contentSha256);
    if (existing) {
      setDuplicateAlert({
        existingSuite: existing,
        uploadedFileName: derived.fileName,
      });
      onSelectSuite(existing.id);
      return;
    }

    onAddSuite(derived);
    onSelectSuite(derived.id);
    setDerivedNameOverride('');
    setUploadErrors([]);
    setDuplicateAlert(null);
    setUploadSuccessMsg(
      `Saved derived suite "${derived.name}" (${derived.caseCount} cases · parent: ${selectedSuite.name}).`
    );
  };

  return (
    <div className="bg-white dark:bg-[#111827] border border-[#E5E7EB] dark:border-[#1F2937] rounded-xl overflow-hidden">
      <div className="p-4 border-b border-[#E5E7EB] dark:border-[#1F2937] flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold text-[#111827] dark:text-[#F9FAFB]">
            Test Suite Management
          </h2>
          <p className="text-xs text-[#6B7280] dark:text-[#9CA3AF] mt-0.5">
            Universal Promptfoo CSV template with SHA-256 deduplication and lineage tracking.
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenTemplates}
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-[#374151] dark:text-[#D1D5DB] bg-[#F9FAFB] dark:bg-[#0B0F19] border border-[#E5E7EB] dark:border-[#1F2937] rounded-md hover:bg-[#F3F4F6] dark:hover:bg-[#1F2937] hover:border-[#D1D5DB] dark:hover:border-[#374151] transition-[background-color,border-color,color,transform] duration-150 active:scale-[0.98] whitespace-nowrap shrink-0"
        >
          <FileCode2 className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Templates</span>
        </button>
      </div>

      {/* Upload Dropzone & Quick Validation Triggers */}
      <div className="p-4 border-b border-[#E5E7EB] dark:border-[#1F2937] space-y-3">
        <input
          ref={fileInputRef}
          type="file"
          accept=".csv,text/csv"
          onChange={handleFileChange}
          className="hidden"
          aria-label="Upload Test Suite CSV"
        />

        <div className="p-4 rounded-lg border border-dashed border-[#D1D5DB] dark:border-[#374151] bg-[#F9FAFB] dark:bg-[#0B0F19]/60 hover:border-[#2563EB]/60 dark:hover:border-[#3B82F6]/60 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-semibold text-[#111827] dark:text-[#F9FAFB]">
              Upload Universal Test Suite CSV
            </p>
            <p className="text-[11px] text-[#6B7280] dark:text-[#9CA3AF] mt-0.5">
              Validates structural integrity, mandatory columns, and canonical SHA-256 content hash.
            </p>
          </div>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#111827] dark:text-[#F9FAFB] bg-white dark:bg-[#111827] border border-[#D1D5DB] dark:border-[#374151] rounded-md hover:bg-[#F3F4F6] dark:hover:bg-[#1F2937] transition-[background-color,border-color,transform] duration-150 active:scale-[0.98] whitespace-nowrap shrink-0"
          >
            <Upload className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Choose CSV</span>
          </button>
        </div>

        {/* Interactive validation demonstration triggers */}
        <div className="flex flex-wrap items-center gap-3 text-[11px] text-[#6B7280] dark:text-[#9CA3AF]">
          <span>Quick test upload:</span>
          <button
            type="button"
            onClick={() =>
              processCsvContent('starter_universal_pack.csv', STARTER_TEMPLATES.testSuiteCsv.content)
            }
            className="font-medium text-[#2563EB] dark:text-[#60A5FA] hover:underline"
          >
            Valid Starter CSV
          </button>
          <span aria-hidden="true">·</span>
          <button
            type="button"
            onClick={() => processCsvContent('malformed_upload.csv', INVALID_SAMPLE_CSV)}
            className="font-medium text-[#B91C1C] dark:text-[#F87171] hover:underline"
          >
            Invalid Row/Col CSV
          </button>
          <span aria-hidden="true">·</span>
          <button
            type="button"
            onClick={() => {
              if (suites[0]) {
                processCsvContent('renamed_duplicate_copy.csv', `\uFEFF${suites[0].rawCsv}\r\n`);
              }
            }}
            className="font-medium text-[#B45309] dark:text-[#FBBF24] hover:underline"
          >
            Duplicate SHA-256 File
          </button>
        </div>

        {/* Actionable Row/Column Validation Errors */}
        <AnimatePresence>
          {uploadErrors.length > 0 && (
            <motion.div
              key="upload-errors"
              role="alert"
              initial={{ opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
              className="p-3 rounded-md bg-[#FEF2F2] dark:bg-[#7F1D1D]/20 border border-[#FECACA] dark:border-[#991B1B] text-xs space-y-1.5"
            >
              <div className="flex items-center gap-1.5 font-semibold text-[#B91C1C] dark:text-[#FCA5A5]">
                <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Upload validation failed ({uploadErrors.length} issues)</span>
              </div>
              <ul className="space-y-1 pl-5 list-disc font-mono text-[11px] text-[#991B1B] dark:text-[#FECACA]">
                {uploadErrors.map((err, i) => (
                  <li key={`${err.row}-${err.column}-${i}`}>{err.message}</li>
                ))}
              </ul>
            </motion.div>
          )}

          {/* Duplicate SHA-256 Hash Warning */}
          {duplicateAlert && (
            <motion.div
              key="duplicate-alert"
              role="status"
              initial={{ opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
              className="p-3 rounded-md bg-[#FFFBEB] dark:bg-[#78350F]/20 border border-[#FDE68A] dark:border-[#92400E] text-xs space-y-1"
            >
              <div className="flex items-center gap-1.5 font-semibold text-[#92400E] dark:text-[#FCD34D]">
                <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Duplicate Suite Detected by SHA-256 Content Hash</span>
              </div>
              <p className="text-[#78350F] dark:text-[#FDE68A] leading-relaxed">
                "{duplicateAlert.uploadedFileName}" matches existing suite{' '}
                <strong className="font-semibold">{duplicateAlert.existingSuite.name}</strong> (
                <code className="font-mono">{shortHash(duplicateAlert.existingSuite.contentSha256)}</code>
                ) after canonical BOM/CRLF normalization. Reusing existing saved suite.
              </p>
            </motion.div>
          )}

          {/* Upload Success Banner */}
          {uploadSuccessMsg && (
            <motion.div
              key="upload-success"
              role="status"
              initial={{ opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
              className="p-3 rounded-md bg-[#F0FDF4] dark:bg-[#14532D]/20 border border-[#BBF7D0] dark:border-[#166534] text-xs flex items-start gap-2 text-[#166534] dark:text-[#86EFAC]"
            >
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{uploadSuccessMsg}</span>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Derived Suite Generator Banner when selected harnesses are a strict subset */}
      <AnimatePresence>
        {canCreateDerived && selectedSuite && (
          <motion.div
            key="derived-suite-banner"
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
            className="p-4 border-b border-[#E5E7EB] dark:border-[#1F2937] bg-[#2563EB]/[0.04] dark:bg-[#3B82F6]/[0.08] space-y-2.5"
          >
            <div className="flex items-start gap-2">
              <GitBranch
                className="w-4 h-4 text-[#2563EB] dark:text-[#60A5FA] shrink-0 mt-0.5"
                aria-hidden="true"
              />
              <div className="min-w-0">
                <p className="text-xs font-semibold text-[#111827] dark:text-[#F9FAFB]">
                  Subset Harnesses Selected — Generate Derived Suite
                </p>
                <p className="text-[11px] text-[#4B5563] dark:text-[#9CA3AF] mt-0.5 leading-relaxed">
                  Save a reusable subset filtered strictly to{' '}
                  {selectedHarnesses.map((h) => HARNESS_META[h].shortLabel).join(' + ')} with parent lineage to{' '}
                  <span className="font-medium text-[#111827] dark:text-[#F9FAFB]">
                    {selectedSuite.name}
                  </span>
                  .
                </p>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                value={derivedNameOverride || defaultDerivedName}
                onChange={(e) => setDerivedNameOverride(e.target.value)}
                aria-label="Derived suite name"
                className="flex-1 min-w-0 px-3 py-1.5 text-xs bg-white dark:bg-[#111827] border border-[#D1D5DB] dark:border-[#374151] rounded-md text-[#111827] dark:text-[#F9FAFB] focus:outline-none focus:border-[#2563EB] transition-colors"
              />
              <button
                type="button"
                onClick={handleSaveDerivedSuite}
                className="px-3 py-1.5 text-xs font-medium text-white bg-[#2563EB] hover:bg-[#1D4ED8] dark:bg-[#3B82F6] dark:hover:bg-[#2563EB] rounded-md transition-[background-color,transform] duration-150 active:scale-[0.98] whitespace-nowrap shrink-0"
              >
                Save Derived Suite
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Searchable & Scrollable Saved Suites Selector */}
      <div className="p-3.5 border-b border-[#E5E7EB] dark:border-[#1F2937] bg-[#F9FAFB]/70 dark:bg-[#0B0F19]/50 space-y-2">
        <div className="flex items-center justify-between gap-2 text-xs">
          <label
            htmlFor="suite-library-search"
            className="font-semibold text-[#111827] dark:text-[#F9FAFB]"
          >
            Select Test Suite
          </label>
          <span className="font-mono tabular-nums text-[11px] text-[#6B7280] dark:text-[#9CA3AF]">
            {suiteSearch.trim()
              ? `${filteredSuites.length} of ${suites.length} matching`
              : `${suites.length} saved suites`}
          </span>
        </div>

        <div className="relative flex items-center">
          <Search
            className="w-3.5 h-3.5 text-[#6B7280] dark:text-[#9CA3AF] absolute left-2.5 pointer-events-none"
            aria-hidden="true"
          />
          <input
            id="suite-library-search"
            type="text"
            value={suiteSearch}
            onChange={(e) => setSuiteSearch(e.target.value)}
            placeholder="Search suites by name, harness tag, or SHA-256..."
            aria-label="Search test suites"
            className="w-full pl-8 pr-8 py-1.5 text-xs bg-white dark:bg-[#111827] border border-[#D1D5DB] dark:border-[#374151] rounded-md text-[#111827] dark:text-[#F9FAFB] placeholder-[#6B7280] dark:placeholder-[#9CA3AF] focus:outline-none focus:border-[#2563EB] dark:focus:border-[#3B82F6]"
          />
          {suiteSearch && (
            <button
              type="button"
              onClick={() => setSuiteSearch('')}
              aria-label="Clear test suite search"
              className="absolute right-2 p-0.5 rounded text-[#6B7280] hover:text-[#111827] dark:text-[#9CA3AF] dark:hover:text-[#F9FAFB]"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      <div
        role="listbox"
        aria-label="Saved test suites"
        className="p-3 space-y-2 max-h-[260px] overflow-y-auto"
      >
        {filteredSuites.length === 0 ? (
          <div className="p-6 rounded-lg border border-dashed border-[#E5E7EB] dark:border-[#1F2937] bg-[#F9FAFB] dark:bg-[#0B0F19]/60 text-center text-xs text-[#6B7280] dark:text-[#9CA3AF] space-y-2">
            <p>No test suites match "{suiteSearch}".</p>
            <button
              type="button"
              onClick={() => setSuiteSearch('')}
              className="font-medium text-[#2563EB] dark:text-[#60A5FA] hover:underline"
            >
              Clear search
            </button>
          </div>
        ) : (
          filteredSuites.map((suite) => {
            const isSelected = suite.id === selectedSuiteId;
            return (
              <div
                key={suite.id}
                role="option"
                aria-selected={isSelected}
                className={`p-3 rounded-lg border flex items-start justify-between gap-3 transition-[transform,border-color,background-color,box-shadow] duration-150 ease-out hover:-translate-y-0.5 hover:shadow-xs ${
                  isSelected
                    ? 'border-[#2563EB] dark:border-[#3B82F6] bg-[#2563EB]/[0.05] dark:bg-[#3B82F6]/[0.12]'
                    : 'border-[#E5E7EB] dark:border-[#1F2937] bg-[#F9FAFB] dark:bg-[#0B0F19]/80 hover:border-[#D1D5DB] dark:hover:border-[#374151] hover:bg-white dark:hover:bg-[#111827]'
                }`}
              >
                <button
                  type="button"
                  onClick={() => onSelectSuite(suite.id)}
                  className="flex-1 min-w-0 text-left"
                >
                  <div className="flex items-center gap-2">
                    <span
                      className={`w-2 h-2 rounded-full shrink-0 transition-[background-color,transform] duration-150 ${
                        isSelected
                          ? 'bg-[#2563EB] dark:bg-[#3B82F6] scale-110'
                          : 'bg-[#D1D5DB] dark:bg-[#4B5563]'
                      }`}
                      aria-hidden="true"
                    />
                    <span className="text-xs font-semibold text-[#111827] dark:text-[#F9FAFB] truncate">
                      {suite.name}
                    </span>
                  </div>

                  <div className="mt-1 pl-4 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-[#6B7280] dark:text-[#9CA3AF]">
                    <span className="font-mono tabular-nums">{suite.caseCount} cases</span>
                    <span aria-hidden="true">·</span>
                    <span>
                      {suite.harnessTags.map((h) => HARNESS_META[h].shortLabel).join(' / ')}
                    </span>
                    <span aria-hidden="true">·</span>
                    <Tooltip
                      heading="Canonical Content Digest"
                      items={[
                        { label: 'Algorithm', value: 'SHA-256', mono: true },
                        { label: 'Hash', value: suite.contentSha256, mono: true },
                      ]}
                      className="inline-flex"
                    >
                      <span className="font-mono cursor-default">
                        #{shortHash(suite.contentSha256)}
                      </span>
                    </Tooltip>
                  </div>

                  {suite.parentSuiteName && (
                    <div className="mt-1 pl-4 inline-flex items-center gap-1 text-[11px] text-[#2563EB] dark:text-[#60A5FA]">
                      <GitBranch className="w-3 h-3 shrink-0" aria-hidden="true" />
                      <span className="truncate">Derived from {suite.parentSuiteName}</span>
                    </div>
                  )}
                </button>

                <Tooltip content="Download CSV" className="inline-flex shrink-0">
                  <button
                    type="button"
                    onClick={() =>
                      triggerFileDownload(suite.fileName, suite.rawCsv, 'text/csv;charset=utf-8')
                    }
                    aria-label={`Download ${suite.name} CSV`}
                    className="p-1.5 rounded text-[#6B7280] hover:text-[#111827] dark:text-[#9CA3AF] dark:hover:text-[#F9FAFB] hover:bg-[#F3F4F6] dark:hover:bg-[#1F2937] shrink-0"
                  >
                    <Download className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </Tooltip>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
