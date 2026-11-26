import {
  ReactNode,
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import { createPortal } from 'react-dom';
import { motion } from 'motion/react';

export interface TooltipMetaItem {
  label: string;
  value: string;
  mono?: boolean;
}

interface TooltipProps {
  /** Compact plain text or rich custom content */
  content?: ReactNode;
  /** Optional micro-heading for structured enterprise metadata tooltips */
  heading?: string;
  /** Structured key-value pairs for executive metadata inspection */
  items?: TooltipMetaItem[];
  /** Preferred side (auto-flips when near viewport edge) */
  placement?: 'top' | 'bottom';
  /** Extra classes on the trigger wrapper (e.g. "block min-w-0" for truncated cells) */
  className?: string;
  /** Optional delay before showing on mouse hover (ms) */
  delayMs?: number;
  disabled?: boolean;
  children: ReactNode;
}

interface ComputedPosition {
  top: number;
  left: number;
  actualPlacement: 'top' | 'bottom';
  arrowLeft: number;
  ready: boolean;
}

const VIEWPORT_MARGIN = 12;
const HEADER_SAFE_TOP = 64;
const GAP = 8;

export function Tooltip({
  content,
  heading,
  items,
  placement = 'top',
  className = 'inline-flex min-w-0',
  delayMs = 100,
  disabled = false,
  children,
}: TooltipProps) {
  const tooltipId = useId();
  const triggerRef = useRef<HTMLSpanElement>(null);
  const tooltipRef = useRef<HTMLDivElement>(null);
  const timerRef = useRef<number | null>(null);

  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<ComputedPosition>({
    top: 0,
    left: 0,
    actualPlacement: placement,
    arrowLeft: 16,
    ready: false,
  });

  const isStructured = Boolean(items && items.length > 0);
  const hasPayload = isStructured || Boolean(content);

  const clearTimer = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const handleOpen = useCallback(() => {
    if (disabled || !hasPayload) return;
    clearTimer();
    if (delayMs <= 0) {
      setOpen(true);
    } else {
      timerRef.current = window.setTimeout(() => {
        setOpen(true);
      }, delayMs);
    }
  }, [disabled, hasPayload, clearTimer, delayMs]);

  const handleOpenImmediate = useCallback(() => {
    if (disabled || !hasPayload) return;
    clearTimer();
    setOpen(true);
  }, [disabled, hasPayload, clearTimer]);

  const handleClose = useCallback(() => {
    clearTimer();
    setOpen(false);
    setPos((prev) => (prev.ready ? { ...prev, ready: false } : prev));
  }, [clearTimer]);

  const updatePosition = useCallback(() => {
    const trigger = triggerRef.current;
    const tip = tooltipRef.current;
    if (!trigger || !tip) return;

    const triggerRect = trigger.getBoundingClientRect();
    const tipRect = tip.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;

    let actualPlacement: 'top' | 'bottom' = placement;
    const fitsTop = triggerRect.top - tipRect.height - GAP >= HEADER_SAFE_TOP;
    const fitsBottom = triggerRect.bottom + tipRect.height + GAP <= vh - VIEWPORT_MARGIN;

    if (placement === 'top' && !fitsTop && fitsBottom) {
      actualPlacement = 'bottom';
    } else if (placement === 'bottom' && !fitsBottom && fitsTop) {
      actualPlacement = 'top';
    }

    const top =
      actualPlacement === 'top'
        ? Math.max(VIEWPORT_MARGIN, triggerRect.top - tipRect.height - GAP)
        : Math.min(vh - tipRect.height - VIEWPORT_MARGIN, triggerRect.bottom + GAP);

    const triggerCenterX = triggerRect.left + triggerRect.width / 2;
    const idealLeft = triggerCenterX - tipRect.width / 2;
    const maxLeft = Math.max(VIEWPORT_MARGIN, vw - tipRect.width - VIEWPORT_MARGIN);
    const left = Math.min(Math.max(VIEWPORT_MARGIN, idealLeft), maxLeft);

    const arrowLeft = Math.min(
      Math.max(14, triggerCenterX - left),
      Math.max(14, tipRect.width - 14)
    );

    setPos({
      top,
      left,
      actualPlacement,
      arrowLeft,
      ready: true,
    });
  }, [placement]);

  useLayoutEffect(() => {
    if (!open) return;
    updatePosition();
  }, [open, updatePosition, content, heading, items]);

  useEffect(() => {
    if (!open) return;
    const closeOnScroll = () => handleClose();
    const closeOnEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') handleClose();
    };
    window.addEventListener('scroll', closeOnScroll, true);
    window.addEventListener('resize', updatePosition);
    window.addEventListener('keydown', closeOnEscape);
    return () => {
      window.removeEventListener('scroll', closeOnScroll, true);
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('keydown', closeOnEscape);
    };
  }, [open, handleClose, updatePosition]);

  useEffect(() => () => clearTimer(), [clearTimer]);

  return (
    <>
      <span
        ref={triggerRef}
        className={className}
        aria-describedby={open ? tooltipId : undefined}
        onMouseEnter={handleOpen}
        onMouseLeave={handleClose}
        onFocus={handleOpenImmediate}
        onBlur={handleClose}
      >
        {children}
      </span>

      {open &&
        hasPayload &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={tooltipRef}
            id={tooltipId}
            role="tooltip"
            style={{
              position: 'fixed',
              top: `${pos.top}px`,
              left: `${pos.left}px`,
              visibility: pos.ready ? 'visible' : 'hidden',
            }}
            className="pointer-events-none z-[100]"
          >
            <motion.div
              initial={{ opacity: 0, y: pos.actualPlacement === 'top' ? 4 : -4, scale: 0.98 }}
              animate={
                pos.ready
                  ? { opacity: 1, y: 0, scale: 1 }
                  : { opacity: 0, y: pos.actualPlacement === 'top' ? 4 : -4, scale: 0.98 }
              }
              transition={{ duration: 0.14, ease: [0.22, 1, 0.36, 1] }}
              className={`relative ${
                isStructured
                  ? 'w-[328px] max-w-[calc(100vw-24px)] rounded-lg bg-white dark:bg-[#111827] border border-[#E5E7EB] dark:border-[#374151] shadow-xl ring-1 ring-black/[0.05] dark:ring-white/[0.06] text-left'
                  : 'max-w-[300px] rounded-md bg-[#111827] dark:bg-[#1E293B] border border-[#1F2937] dark:border-[#334155] text-[#F9FAFB] shadow-lg px-2.5 py-1.5 text-[11px] leading-snug text-left'
              }`}
            >
              {isStructured ? (
                <div>
                  {heading && (
                    <div className="px-3 py-2 border-b border-[#E5E7EB] dark:border-[#1F2937] bg-[#F9FAFB] dark:bg-[#0B0F19]/80 rounded-t-lg">
                      <span className="text-[10px] font-semibold uppercase tracking-wider text-[#6B7280] dark:text-[#9CA3AF]">
                        {heading}
                      </span>
                    </div>
                  )}
                  <dl className="px-3 py-2.5 space-y-1.5 text-[11px]">
                    {items!.map((item) => (
                      <div
                        key={item.label}
                        className="grid grid-cols-[76px_1fr] items-baseline gap-2"
                      >
                        <dt className="font-medium text-[#6B7280] dark:text-[#9CA3AF] shrink-0">
                          {item.label}
                        </dt>
                        <dd
                          className={`text-[#111827] dark:text-[#F9FAFB] break-words leading-snug ${
                            item.mono ? 'font-mono tabular-nums text-[10.5px]' : 'font-medium'
                          }`}
                        >
                          {item.value}
                        </dd>
                      </div>
                    ))}
                  </dl>
                </div>
              ) : (
                <div className="break-words">{content}</div>
              )}

              {/* Directional Caret */}
              <span
                aria-hidden="true"
                style={{ left: `${pos.arrowLeft}px` }}
                className={`absolute w-2 h-2 -ml-1 rotate-45 ${
                  pos.actualPlacement === 'top'
                    ? '-bottom-[5px] border-r border-b'
                    : '-top-[5px] border-l border-t'
                } ${
                  isStructured
                    ? pos.actualPlacement === 'top'
                      ? 'bg-white dark:bg-[#111827] border-[#E5E7EB] dark:border-[#374151]'
                      : heading
                      ? 'bg-[#F9FAFB] dark:bg-[#0B0F19] border-[#E5E7EB] dark:border-[#374151]'
                      : 'bg-white dark:bg-[#111827] border-[#E5E7EB] dark:border-[#374151]'
                    : 'bg-[#111827] dark:bg-[#1E293B] border-[#1F2937] dark:border-[#334155]'
                }`}
              />
            </motion.div>
          </div>,
          document.body
        )}
    </>
  );
}
