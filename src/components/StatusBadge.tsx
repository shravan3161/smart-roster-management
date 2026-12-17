'use client';

import type { ShiftStatus } from '@/types/roster';

const SHIFT_STYLES: Record<
  ShiftStatus,
  { short: string; label: string; bg: string; text: string }
> = {
  WORKING: {
    short: 'W',
    label: 'Working',
    bg: 'bg-emerald-50/60',
    text: 'text-emerald-700',
  },
  WEEKLY_OFF: {
    short: 'WO',
    label: 'Weekly Off',
    bg: 'bg-slate-100/80',
    text: 'text-slate-400',
  },
  PUBLIC_HOLIDAY: {
    short: 'PH',
    label: 'Public Holiday',
    bg: 'bg-sky-50',
    text: 'text-sky-600',
  },
  PLANNED_LEAVE: {
    short: 'LV',
    label: 'Planned Leave',
    bg: 'bg-amber-100/80',
    text: 'text-amber-800',
  },
  COMP_OFF: {
    short: 'CO',
    label: 'Comp-Off',
    bg: 'bg-purple-100/80',
    text: 'text-purple-700',
  },
  UNAVAILABLE: {
    short: 'UA',
    label: 'Unavailable',
    bg: 'bg-rose-100',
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
  if (compact) {
    return (
      <span
        className={`inline-flex h-6 w-8 items-center justify-center rounded text-[10px] font-semibold ${s.bg} ${s.text}`}
        title={s.label}
      >
        {s.short}
      </span>
    );
  }
  return (
    <span
      className={`inline-flex items-center justify-center rounded-md px-2 py-0.5 text-xs font-medium ${s.bg} ${s.text}`}
      title={s.label}
    >
      {s.label}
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
      <span className="inline-flex h-6 w-8 items-center justify-center text-[11px] text-slate-300">
        —
      </span>
    );
  }
  if (status === 'GAP') {
    return (
      <span className="inline-flex h-6 w-9 items-center justify-center rounded bg-rose-100 text-[10px] font-bold text-rose-700">
        0/{required ?? 1}
      </span>
    );
  }
  if (status === 'UNDERSTAFFED') {
    return (
      <span className="inline-flex h-6 w-9 items-center justify-center rounded bg-amber-100 text-[10px] font-bold text-amber-800">
        {count}/{required}
      </span>
    );
  }
  return (
    <span className="inline-flex h-6 w-9 items-center justify-center rounded bg-emerald-50/70 text-[10px] font-medium text-emerald-700">
      {count}/{required}
    </span>
  );
}
