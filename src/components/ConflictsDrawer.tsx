'use client';

import { useState } from 'react';
import { AlertTriangle, CheckCircle2, ShieldAlert, UserPlus, X } from 'lucide-react';
import type { Conflict, RosterDataset } from '@/types/roster';

interface ConflictsDrawerProps {
  open: boolean;
  onClose: () => void;
  conflicts: Conflict[];
  dataset: RosterDataset;
  onApplyBackup: (
    date: string,
    employeeId: string,
    brandId: string,
    processId: string
  ) => void;
}

export function ConflictsDrawer({
  open,
  onClose,
  conflicts,
  onApplyBackup,
}: ConflictsDrawerProps) {
  const [filter, setFilter] = useState<'ALL' | 'CRITICAL' | 'WARNING'>('ALL');

  if (!open) return null;

  const filtered = conflicts.filter((c) =>
    filter === 'ALL' ? true : c.severity === filter
  );
  const criticalCount = conflicts.filter((c) => c.severity === 'CRITICAL').length;
  const warningCount = conflicts.filter((c) => c.severity === 'WARNING').length;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/40 backdrop-blur-[1px]">
      <div className="flex h-full w-full max-w-xl flex-col bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">
              Conflicts & Validation ({conflicts.length})
            </h2>
            <p className="text-xs text-slate-500">
              Mandatory constraints vs. preference overrides with backup recommendations
            </p>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-800"
            aria-label="Close conflicts drawer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex items-center gap-2 border-b border-slate-200 bg-slate-50 px-5 py-2.5">
          {(['ALL', 'CRITICAL', 'WARNING'] as const).map((tab) => {
            const count =
              tab === 'ALL'
                ? conflicts.length
                : tab === 'CRITICAL'
                  ? criticalCount
                  : warningCount;
            return (
              <button
                key={tab}
                onClick={() => setFilter(tab)}
                className={`rounded-md px-3 py-1 text-xs font-medium transition ${
                  filter === tab
                    ? 'bg-slate-900 text-white'
                    : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
                }`}
              >
                {tab === 'ALL' ? 'All' : tab === 'CRITICAL' ? 'Critical' : 'Warnings'} ({count})
              </button>
            );
          })}
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-3">
          {filtered.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-center">
              <CheckCircle2 className="h-10 w-10 text-emerald-500 mb-2" />
              <p className="text-sm font-medium text-slate-800">
                No {filter === 'ALL' ? '' : filter.toLowerCase() + ' '}conflicts found
              </p>
              <p className="text-xs text-slate-500 mt-1">
                All mandatory client coverage and employee constraints are satisfied.
              </p>
            </div>
          ) : (
            filtered.map((c) => (
              <div
                key={c.id}
                className={`rounded-lg border p-4 ${
                  c.severity === 'CRITICAL'
                    ? 'border-rose-200 bg-rose-50/60'
                    : 'border-amber-200 bg-amber-50/60'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    {c.severity === 'CRITICAL' ? (
                      <ShieldAlert className="h-4 w-4 text-rose-600 shrink-0" />
                    ) : (
                      <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0" />
                    )}
                    <span className="text-sm font-semibold text-slate-900">
                      {c.title}
                    </span>
                  </div>
                  <span className="rounded bg-white px-2 py-0.5 text-[11px] font-mono text-slate-600 border border-slate-200 shrink-0">
                    {c.date}
                  </span>
                </div>

                <p className="mt-1.5 text-xs text-slate-700 leading-relaxed">
                  {c.description}
                </p>

                {c.suggestions.length > 0 && c.brandId && c.processId && (
                  <div className="mt-3 border-t border-slate-200/70 pt-2.5">
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 mb-2">
                      Recommended Backups
                    </p>
                    <div className="space-y-1.5">
                      {c.suggestions.slice(0, 3).map((sug) => (
                        <div
                          key={sug.employeeId}
                          className="flex items-center justify-between gap-2 rounded-md bg-white px-2.5 py-1.5 border border-slate-200"
                        >
                          <div className="min-w-0">
                            <p className="text-xs font-medium text-slate-800 truncate">
                              {sug.employeeName}
                            </p>
                            <p className="text-[11px] text-slate-500 truncate">
                              {sug.reason}
                            </p>
                          </div>
                          <button
                            onClick={() =>
                              onApplyBackup(
                                c.date,
                                sug.employeeId,
                                c.brandId!,
                                c.processId!
                              )
                            }
                            className="inline-flex items-center gap-1 rounded bg-slate-900 px-2.5 py-1 text-[11px] font-medium text-white hover:bg-slate-700 shrink-0"
                          >
                            <UserPlus className="h-3 w-3" />
                            Assign
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
