import { motion } from 'motion/react';
import {
  CheckCircle2,
  Cpu,
  Layers,
  Network,
  RefreshCw,
  ShieldCheck,
  AlertTriangle,
} from 'lucide-react';
import { HealthServiceItem } from '../types/eval';
import { formatDateTimeShort } from '../utils/format';
import { Tooltip } from './Tooltip';

interface HealthCardsProps {
  services: HealthServiceItem[];
  isRefreshing: boolean;
  onRefresh: () => void;
}

const ICON_MAP = {
  harnesses: Layers,
  guardrails: ShieldCheck,
  gateways: Network,
  promptfoo: Cpu,
};

export function HealthCards({ services, isRefreshing, onRefresh }: HealthCardsProps) {
  const latestChecked = services[0]?.lastCheckedAt;
  const healthyCount = services.filter((s) => s.status === 'HEALTHY').length;

  return (
    <section
      aria-labelledby="system-health-heading"
      className="col-span-12 bg-white dark:bg-[#111827] border border-[#E5E7EB] dark:border-[#1F2937] rounded-xl overflow-hidden"
    >
      <div className="px-4 py-3 border-b border-[#E5E7EB] dark:border-[#1F2937] flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
          <h2
            id="system-health-heading"
            className="text-sm font-semibold text-[#111827] dark:text-[#F9FAFB]"
          >
            System Health
          </h2>
          <span className="text-xs text-[#6B7280] dark:text-[#9CA3AF]">
            <span className="font-mono tabular-nums text-[#15803D] dark:text-[#4ADE80] font-medium">
              {healthyCount} / {services.length} healthy
            </span>
            <span className="mx-1.5" aria-hidden="true">
              ·
            </span>
            Validated at startup · Last verified{' '}
            <span className="font-mono tabular-nums">
              {latestChecked ? formatDateTimeShort(latestChecked) : '—'}
            </span>
          </span>
        </div>

        <button
          type="button"
          onClick={onRefresh}
          disabled={isRefreshing}
          className="inline-flex items-center gap-2 px-3 py-1.5 text-xs font-medium text-[#374151] dark:text-[#D1D5DB] bg-[#F9FAFB] dark:bg-[#0B0F19] border border-[#E5E7EB] dark:border-[#1F2937] rounded-md hover:bg-[#F3F4F6] dark:hover:bg-[#1F2937] hover:border-[#D1D5DB] dark:hover:border-[#374151] transition-[background-color,border-color,color,transform] duration-150 active:scale-[0.98] disabled:opacity-60 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB]"
        >
          <RefreshCw
            className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`}
            aria-hidden="true"
          />
          <span>{isRefreshing ? 'Validating...' : 'Refresh Health'}</span>
        </button>
      </div>

      <div className="p-4 grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
        {services.map((service, idx) => {
          const Icon = ICON_MAP[service.id];
          const isHealthy = service.status === 'HEALTHY';

          return (
            <motion.div
              key={service.id}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.2, delay: idx * 0.04, ease: [0.22, 1, 0.36, 1] }}
              className="group rounded-lg bg-[#F9FAFB] dark:bg-[#0B0F19]/80 border border-[#E5E7EB] dark:border-[#1F2937] p-4 flex flex-col justify-between gap-3 transition-[transform,border-color,box-shadow] duration-150 ease-out hover:-translate-y-0.5 hover:border-[#D1D5DB] dark:hover:border-[#374151] hover:shadow-xs"
            >
              <div className="flex items-start justify-between gap-2.5">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-8 h-8 rounded-md bg-white dark:bg-[#111827] border border-[#E5E7EB] dark:border-[#1F2937] flex items-center justify-center text-[#374151] dark:text-[#D1D5DB] shrink-0 transition-transform duration-150 group-hover:scale-105">
                    <Icon className="w-4 h-4" aria-hidden="true" />
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-sm font-semibold text-[#111827] dark:text-[#F9FAFB] truncate">
                      {service.name}
                    </h3>
                    <p className="text-xs text-[#6B7280] dark:text-[#9CA3AF] truncate">
                      {service.subtitle}
                    </p>
                  </div>
                </div>

                {isHealthy ? (
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-[#15803D] dark:text-[#4ADE80] whitespace-nowrap shrink-0">
                    <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Healthy</span>
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-[#B45309] dark:text-[#FBBF24] whitespace-nowrap shrink-0">
                    <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Degraded</span>
                  </span>
                )}
              </div>

              <div className="flex items-center justify-between gap-2 text-xs pt-2 border-t border-[#E5E7EB] dark:border-[#1F2937]">
                <Tooltip
                  heading={`${service.name} Service`}
                  items={[
                    { label: 'Status', value: isHealthy ? 'Healthy' : 'Degraded' },
                    { label: 'Details', value: service.details },
                    { label: 'Latency', value: `${service.latencyMs} ms`, mono: true },
                  ]}
                  className="min-w-0 flex"
                >
                  <span className="text-[#4B5563] dark:text-[#9CA3AF] truncate cursor-default">
                    {service.itemsActive}
                  </span>
                </Tooltip>
                <span className="font-mono tabular-nums text-[#6B7280] dark:text-[#9CA3AF] shrink-0">
                  {service.latencyMs} ms
                </span>
              </div>
            </motion.div>
          );
        })}
      </div>
    </section>
  );
}
