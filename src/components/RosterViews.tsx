'use client';

import { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import type {
  BrandDayCoverage,
  Employee,
  GeneratedRoster,
  RosterDataset,
  RosterEntry,
} from '@/types/roster';
import { entryKey, getDayOfWeek, getMonthDates } from '@/lib/scheduler';
import { CoverageBadge, ShiftBadge } from './StatusBadge';

export type RosterViewMode =
  | 'company'
  | 'pod'
  | 'brand'
  | 'process'
  | 'employee';

interface RosterViewsProps {
  viewMode: RosterViewMode;
  dataset: RosterDataset;
  roster: GeneratedRoster;
  onEditCell: (employee: Employee, date: string, entry: RosterEntry) => void;
}

const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export function RosterViews({
  viewMode,
  dataset,
  roster,
  onEditCell,
}: RosterViewsProps) {
  const [search, setSearch] = useState('');
  const [selectedPodId, setSelectedPodId] = useState<string>('ALL');
  const [weekFilter, setWeekFilter] = useState<'ALL' | 0 | 1 | 2 | 3 | 4>('ALL');
  const [selectedEmployeeId, setSelectedEmployeeId] = useState<string>(
    dataset.employees[4]?.id ?? dataset.employees[0]?.id ?? ''
  );

  const allDates = useMemo(() => getMonthDates(roster.month), [roster.month]);
  const dates = useMemo(() => {
    if (weekFilter === 'ALL') return allDates;
    return allDates.slice(weekFilter * 7, (weekFilter + 1) * 7);
  }, [allDates, weekFilter]);
  const holidayMap = useMemo(
    () => new Map(dataset.holidays.map((h) => [h.date, h.name])),
    [dataset.holidays]
  );
  const podMap = useMemo(
    () => new Map(dataset.pods.map((p) => [p.id, p])),
    [dataset.pods]
  );
  const brandMap = useMemo(
    () => new Map(dataset.brands.map((b) => [b.id, b])),
    [dataset.brands]
  );
  const procMap = useMemo(
    () => new Map(dataset.processes.map((p) => [p.id, p])),
    [dataset.processes]
  );
  const empMap = useMemo(
    () => new Map(dataset.employees.map((e) => [e.id, e])),
    [dataset.employees]
  );

  // Build quick lookup for conflicts per cell
  const empConflictDates = useMemo(() => {
    const map = new Set<string>();
    for (const c of roster.conflicts) {
      if (c.employeeId) map.add(`${c.date}::${c.employeeId}`);
    }
    return map;
  }, [roster.conflicts]);

  const coverageMap = useMemo(() => {
    const map = new Map<string, BrandDayCoverage>();
    for (const cov of roster.coverage) {
      map.set(`${cov.date}::${cov.brandId}::${cov.processId}`, cov);
    }
    return map;
  }, [roster.coverage]);

  const renderWeekControls = () => (
    <div className="inline-flex items-center rounded-lg border border-slate-200 bg-white p-0.5">
      {[
        { id: 'ALL' as const, label: 'Full Month' },
        { id: 0 as const, label: 'W1' },
        { id: 1 as const, label: 'W2' },
        { id: 2 as const, label: 'W3' },
        { id: 3 as const, label: 'W4' },
        { id: 4 as const, label: 'W5' },
      ].map((w) => (
        <button
          key={String(w.id)}
          onClick={() => setWeekFilter(w.id)}
          className={`rounded-md px-2 py-1 text-[11px] font-medium transition ${
            weekFilter === w.id
              ? 'bg-slate-900 text-white'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          {w.label}
        </button>
      ))}
    </div>
  );

  const renderDateHeaders = () =>
    dates.map((d) => {
      const dow = getDayOfWeek(d);
      const dayNum = d.slice(8);
      const hol = holidayMap.get(d);
      const isSun = dow === 0;
      return (
        <th
          key={d}
          title={hol ? `Holiday: ${hol}` : `${d} (${DAY_NAMES[dow]})`}
          className={`min-w-[44px] border-b border-r border-slate-200 px-1 py-2 text-center text-[10px] font-semibold ${
            hol
              ? 'bg-sky-50 text-sky-700'
              : isSun
                ? 'bg-slate-100 text-slate-500'
                : 'bg-slate-50 text-slate-600'
          }`}
        >
          <div>{dayNum}</div>
          <div className="font-normal text-[9px]">{DAY_NAMES[dow]}</div>
        </th>
      );
    });

  const renderEmployeeRow = (emp: Employee) => {
    const pod = podMap.get(emp.podId);
    const empAllocs = dataset.allocations.filter((a) => a.employeeId === emp.id);
    const brandNames = Array.from(
      new Set(empAllocs.map((a) => brandMap.get(a.brandId)?.name ?? a.brandId))
    );

    return (
      <tr key={emp.id} className="hover:bg-slate-50/70">
        <td className="sticky left-0 z-10 min-w-[210px] border-b border-r border-slate-200 bg-white px-3 py-2">
          <div className="flex items-center justify-between gap-1">
            <span className="text-xs font-semibold text-slate-900 truncate">
              {emp.name}
            </span>
            {emp.isPodLead && (
              <span className="rounded bg-indigo-50 px-1.5 py-0.5 text-[9px] font-semibold text-indigo-700 border border-indigo-200">
                LEAD
              </span>
            )}
          </div>
          <div className="text-[10px] text-slate-500 truncate">
            {pod?.name} • {brandNames.length > 0 ? brandNames.join(', ') : 'Floater / Lead'}
          </div>
        </td>
        {dates.map((d) => {
          const key = entryKey(d, emp.id);
          const entry = roster.entries[key];
          if (!entry) return <td key={d} className="border-b border-r border-slate-200" />;
          const hasConflict = empConflictDates.has(key);
          return (
            <td
              key={d}
              onClick={() => onEditCell(emp, d, entry)}
              title={`${emp.name} • ${d}: ${entry.status}${
                entry.assignedWork.length
                  ? ' (' +
                    entry.assignedWork
                      .map(
                        (w) =>
                          `${brandMap.get(w.brandId)?.name ?? w.brandId}:${procMap.get(w.processId)?.code ?? w.processId}`
                      )
                      .join(', ') +
                    ')'
                  : ''
              }`}
              className={`cursor-pointer border-b border-r border-slate-200 p-1 text-center transition hover:bg-slate-100 ${
                hasConflict ? 'ring-1 ring-inset ring-rose-400 bg-rose-50/40' : ''
              }`}
            >
              <ShiftBadge status={entry.status} compact />
              {entry.isManualOverride && (
                <div className="mt-0.5 text-[8px] font-bold text-indigo-600">•</div>
              )}
            </td>
          );
        })}
      </tr>
    );
  };

  // 1. COMPANY-WIDE VIEW
  if (viewMode === 'company') {
    const filteredEmployees = dataset.employees.filter((e) => {
      if (selectedPodId !== 'ALL' && e.podId !== selectedPodId) return false;
      if (search && !e.name.toLowerCase().includes(search.toLowerCase())) return false;
      return true;
    });

    return (
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search employee..."
                className="rounded-lg border border-slate-300 bg-white pl-8 pr-3 py-1.5 text-xs focus:border-slate-900 focus:outline-none"
              />
            </div>
            <select
              value={selectedPodId}
              onChange={(e) => setSelectedPodId(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs"
            >
              <option value="ALL">All Pods ({dataset.employees.length})</option>
              {dataset.pods.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
            {renderWeekControls()}
          </div>
          <div className="flex flex-wrap items-center gap-2.5 text-[11px] text-slate-500">
            <span><strong className="text-emerald-700">W</strong> Working</span>
            <span><strong className="text-slate-500">WO</strong> Off</span>
            <span><strong className="text-sky-600">PH</strong> Holiday</span>
            <span><strong className="text-amber-700">LV</strong> Leave</span>
            <span><strong className="text-purple-700">CO</strong> Comp-Off</span>
          </div>
        </div>

        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
          <table className="w-full border-collapse text-left">
            <thead>
              <tr>
                <th className="sticky left-0 z-20 border-b border-r border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700">
                  Employee ({filteredEmployees.length})
                </th>
                {renderDateHeaders()}
              </tr>
            </thead>
            <tbody>{filteredEmployees.map(renderEmployeeRow)}</tbody>
          </table>
        </div>
      </div>
    );
  }

  // 2. POD-WISE VIEW
  if (viewMode === 'pod') {
    return (
      <div className="space-y-6">
        {dataset.pods.map((pod) => {
          const members = dataset.employees.filter((e) => e.podId === pod.id);
          const lead = empMap.get(pod.leadEmployeeId);
          const podBrands = dataset.brands.filter((b) => b.podId === pod.id);
          return (
            <div
              key={pod.id}
              className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-4 py-3">
                <div>
                  <h3 className="text-sm font-semibold text-slate-900">
                    {pod.name}{' '}
                    <span className="font-normal text-slate-500">
                      — {pod.description}
                    </span>
                  </h3>
                  <p className="text-xs text-slate-600 mt-0.5">
                    Pod Lead: <span className="font-medium">{lead?.name ?? 'Unassigned'}</span> •{' '}
                    {members.length} members • {podBrands.length} brands
                  </p>
                </div>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left">
                  <thead>
                    <tr>
                      <th className="sticky left-0 z-20 border-b border-r border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700">
                        Pod Member
                      </th>
                      {renderDateHeaders()}
                    </tr>
                  </thead>
                  <tbody>{members.map(renderEmployeeRow)}</tbody>
                </table>
              </div>
            </div>
          );
        })}
      </div>
    );
  }

  // 3. BRAND-WISE VIEW
  if (viewMode === 'brand') {
    const filteredBrands = dataset.brands.filter((b) =>
      search ? b.name.toLowerCase().includes(search.toLowerCase()) : true
    );

    return (
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search brand..."
                className="rounded-lg border border-slate-300 bg-white pl-8 pr-3 py-1.5 text-xs focus:border-slate-900 focus:outline-none"
              />
            </div>
            {renderWeekControls()}
          </div>
          <div className="flex items-center gap-3 text-xs text-slate-600">
            <span className="inline-flex items-center gap-1">
              <CoverageBadge status="COVERED" count={1} required={1} /> Covered
            </span>
            <span className="inline-flex items-center gap-1">
              <CoverageBadge status="UNDERSTAFFED" count={1} required={2} /> Understaffed
            </span>
            <span className="inline-flex items-center gap-1">
              <CoverageBadge status="GAP" count={0} required={1} /> Gap
            </span>
            <span className="inline-flex items-center gap-1">
              <CoverageBadge status="OFF_DAY" /> Non-Operating
            </span>
          </div>
        </div>

        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
          <table className="w-full border-collapse text-left">
            <thead>
              <tr>
                <th className="sticky left-0 z-20 min-w-[230px] border-b border-r border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700">
                  Brand & Process Rule
                </th>
                {renderDateHeaders()}
              </tr>
            </thead>
            <tbody>
              {filteredBrands.map((brand) => {
                const brandRules = dataset.rules.filter((r) => r.brandId === brand.id);
                return brandRules.map((rule) => {
                  const proc = procMap.get(rule.processId);
                  const cal = rule.operatingCalendarOverride ?? brand.operatingCalendar;
                  return (
                    <tr key={rule.id} className="hover:bg-slate-50/70">
                      <td className="sticky left-0 z-10 border-b border-r border-slate-200 bg-white px-3 py-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-slate-900">
                            {brand.name}
                          </span>
                          <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-700">
                            {proc?.code}
                          </span>
                        </div>
                        <div className="text-[10px] text-slate-500">
                          {cal.replaceAll('_', ' ')} • Min {rule.minStaffRequired}
                        </div>
                      </td>
                      {dates.map((d) => {
                        const cov = coverageMap.get(`${d}::${brand.id}::${rule.processId}`);
                        if (!cov) {
                          return (
                            <td key={d} className="border-b border-r border-slate-200" />
                          );
                        }
                        const names = cov.assignedEmployeeIds
                          .map((id) => empMap.get(id)?.name ?? id)
                          .join(', ');
                        return (
                          <td
                            key={d}
                            title={
                              cov.status === 'OFF_DAY'
                                ? `${brand.name} (${proc?.code}) non-operating on ${d}`
                                : `${brand.name} (${proc?.code}) on ${d}: ${names || 'NONE'}`
                            }
                            className="border-b border-r border-slate-200 p-1 text-center"
                          >
                            <CoverageBadge
                              status={cov.status}
                              count={cov.assignedEmployeeIds.length}
                              required={cov.minStaff}
                            />
                          </td>
                        );
                      })}
                    </tr>
                  );
                });
              })}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  // 4. PROCESS-WISE VIEW
  if (viewMode === 'process') {
    return (
      <div className="space-y-6">
        {dataset.processes.map((proc) => {
          const procRules = dataset.rules.filter((r) => r.processId === proc.id);
          return (
            <div
              key={proc.id}
              className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden"
            >
              <div className="border-b border-slate-200 bg-slate-50 px-4 py-3 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span
                    className="h-2.5 w-2.5 rounded-full"
                    style={{ backgroundColor: proc.color }}
                  />
                  <h3 className="text-sm font-semibold text-slate-900">
                    {proc.name} ({proc.code})
                  </h3>
                </div>
                <span className="text-xs text-slate-500">
                  {procRules.length} brand operations
                </span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left">
                  <thead>
                    <tr>
                      <th className="sticky left-0 z-20 min-w-[200px] border-b border-r border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700">
                        Brand
                      </th>
                      {renderDateHeaders()}
                    </tr>
                  </thead>
                  <tbody>
                    {procRules.map((rule) => {
                      const brand = brandMap.get(rule.brandId);
                      return (
                        <tr key={rule.id} className="hover:bg-slate-50/70">
                          <td className="sticky left-0 z-10 border-b border-r border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-900">
                            {brand?.name ?? rule.brandId}
                          </td>
                          {dates.map((d) => {
                            const cov = coverageMap.get(
                              `${d}::${rule.brandId}::${proc.id}`
                            );
                            if (!cov) {
                              return (
                                <td
                                  key={d}
                                  className="border-b border-r border-slate-200"
                                />
                              );
                            }
                            return (
                              <td
                                key={d}
                                className="border-b border-r border-slate-200 p-1 text-center"
                              >
                                <CoverageBadge
                                  status={cov.status}
                                  count={cov.assignedEmployeeIds.length}
                                  required={cov.minStaff}
                                />
                              </td>
                            );
                          })}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          );
        })}
      </div>
    );
  }

  // 5. EMPLOYEE-WISE VIEW
  const activeEmp = empMap.get(selectedEmployeeId) ?? dataset.employees[0];
  if (!activeEmp) return null;

  const empEntries = dates.map((d) => roster.entries[entryKey(d, activeEmp.id)]).filter(Boolean);
  const workingDays = empEntries.filter((e) => e.status === 'WORKING').length;
  const weeklyOffs = empEntries.filter((e) => e.status === 'WEEKLY_OFF').length;
  const leavesCount = empEntries.filter(
    (e) =>
      e.status === 'PLANNED_LEAVE' ||
      e.status === 'COMP_OFF' ||
      e.status === 'UNAVAILABLE'
  ).length;
  const holidaysCount = empEntries.filter((e) => e.status === 'PUBLIC_HOLIDAY').length;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex items-center gap-3">
          <label className="text-xs font-medium text-slate-600">Select Employee:</label>
          <select
            value={activeEmp.id}
            onChange={(e) => setSelectedEmployeeId(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-900"
          >
            {dataset.employees.map((e) => (
              <option key={e.id} value={e.id}>
                {e.name} — {podMap.get(e.podId)?.name} ({e.role})
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap gap-3 text-xs">
          <span className="rounded-md bg-emerald-50 border border-emerald-200 px-2.5 py-1 font-medium text-emerald-700">
            Working: {workingDays}d
          </span>
          <span className="rounded-md bg-slate-100 border border-slate-200 px-2.5 py-1 font-medium text-slate-700">
            Weekly Offs: {weeklyOffs}d
          </span>
          <span className="rounded-md bg-sky-50 border border-sky-200 px-2.5 py-1 font-medium text-sky-700">
            Holidays: {holidaysCount}d
          </span>
          <span className="rounded-md bg-amber-50 border border-amber-200 px-2.5 py-1 font-medium text-amber-700">
            Leaves/Comp-Off: {leavesCount}d
          </span>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-7 gap-2.5">
        {dates.map((d) => {
          const entry = roster.entries[entryKey(d, activeEmp.id)];
          if (!entry) return null;
          const dow = getDayOfWeek(d);
          const hol = holidayMap.get(d);
          const hasConflict = empConflictDates.has(`${d}::${activeEmp.id}`);
          return (
            <div
              key={d}
              onClick={() => onEditCell(activeEmp, d, entry)}
              className={`cursor-pointer rounded-xl border bg-white p-3 transition hover:shadow-md ${
                hasConflict ? 'border-rose-300 ring-1 ring-rose-200' : 'border-slate-200'
              }`}
            >
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-semibold text-slate-800">
                  {d.slice(8)} {DAY_NAMES[dow]}
                </span>
                <ShiftBadge status={entry.status} compact />
              </div>
              {hol && (
                <p className="text-[10px] font-medium text-sky-600 mb-1 truncate">
                  {hol}
                </p>
              )}
              <div className="space-y-1">
                {entry.assignedWork.length > 0 ? (
                  entry.assignedWork.map((w) => (
                    <div
                      key={`${w.brandId}-${w.processId}`}
                      className="rounded bg-slate-50 border border-slate-200 px-1.5 py-0.5 text-[10px] text-slate-700 truncate"
                    >
                      {brandMap.get(w.brandId)?.name} ({procMap.get(w.processId)?.code})
                    </div>
                  ))
                ) : (
                  <p className="text-[10px] text-slate-400">
                    {entry.status === 'WORKING' ? 'Bench / Standby' : entry.note ?? 'Off'}
                  </p>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
