'use client';

import type { ShiftStatus } from '@/types/roster';

const SHIFT_STYLES: Record<
  ShiftStatus,
  { short: string; label: string; bg: string; text: string }
> = {
  WORKING: {
    short: 'W',
    label: 'Working',
    bg: 'bg-emerald-50 border-emerald-200',
    text: 'text-emerald-700',
  },
  WEEKLY_OFF: {
    short: 'WO',
    label: 'Weekly Off',
    bg: 'bg-slate-100 border-slate-200',
    text: 'text-slate-600',
  },
  PUBLIC_HOLIDAY: {
    short: 'PH',
    label: 'Public Holiday',
    bg: 'bg-sky-50 border-sky-200',
    text: 'text-sky-700',
  },
  PLANNED_LEAVE: {
    short: 'LV',
    label: 'Planned Leave',
    bg: 'bg-amber-50 border-amber-200',
    text: 'text-amber-700',
  },
  COMP_OFF: {
    short: 'CO',
    label: 'Comp-Off',
    bg: 'bg-purple-50 border-purple-200',
    text: 'text-purple-700',
  },
  UNAVAILABLE: {
    short: 'UA',
    label: 'Unavailable',
    bg: 'bg-rose-50 border-rose-200',
    text: 'text-rose-700',
  },
};

export function ShiftBadge({
  status,
  compact = false,
}: {
  status: ShiftStatus;
  compact?: boolean;
}) {
  const s = SHIFT_STYLES[status];
  return (
    <span
      className={`inline-flex items-center justify-center rounded border font-medium ${s.bg} ${s.text} ${
        compact ? 'px-1.5 py-0.5 text-[10px]' : 'px-2 py-0.5 text-xs'
      }`}
      title={s.label}
    >
      {compact ? s.short : s.label}
    </span>
  );
}

export function CoverageBadge({
  status,
  count,
  required,
}: {
  status: 'COVERED' | 'UNDERSTAFFED' | 'GAP' | 'OFF_DAY';
  count?: number;
  required?: number;
}) {
  if (status === 'OFF_DAY') {
    return (
      <span className="inline-flex items-center justify-center rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-400">
        OFF
      </span>
    );
  }
  if (status === 'GAP') {
    return (
      <span className="inline-flex items-center justify-center rounded border border-rose-300 bg-rose-100 px-1.5 py-0.5 text-[10px] font-bold text-rose-700">
        0/{required ?? 1}
      </span>
    );
  }
  if (status === 'UNDERSTAFFED') {
    return (
      <span className="inline-flex items-center justify-center rounded border border-amber-300 bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-800">
        {count}/{required}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center justify-center rounded border border-emerald-200 bg-emerald-50 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700">
      {count}/{required}
    </span>
  );
}
