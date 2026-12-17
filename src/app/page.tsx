'use client';

import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Building2,
  Calendar,
  Download,
  Layers,
  RefreshCw,
  RotateCcw,
  Settings,
  ShieldAlert,
  User,
  Users,
  Zap,
} from 'lucide-react';
import { DEFAULT_MONTH, SAMPLE_DATASET } from '@/data/sampleDataset';
import {
  applyBackupAssignment,
  entryKey,
  generateMonthlyRoster,
  getMonthDates,
  validateRoster,
} from '@/lib/scheduler';
import type {
  Employee,
  GeneratedRoster,
  LeaveType,
  RosterDataset,
  RosterEntry,
} from '@/types/roster';
import { RosterViews, type RosterViewMode } from '@/components/RosterViews';
import { ConflictsDrawer } from '@/components/ConflictsDrawer';
import { CellEditModal } from '@/components/CellEditModal';
import { SimulateChangeModal } from '@/components/SimulateChangeModal';
import { ManagementPanel } from '@/components/ManagementPanel';

const STORAGE_KEY = 'datastraw_smart_roster_v1';

type MainTab = RosterViewMode | 'manage';

export default function HomePage() {
  const [dataset, setDataset] = useState<RosterDataset>(SAMPLE_DATASET);
  const [month, setMonth] = useState<string>(DEFAULT_MONTH);
  const [roster, setRoster] = useState<GeneratedRoster>(() =>
    generateMonthlyRoster(SAMPLE_DATASET, DEFAULT_MONTH)
  );
  const [activeTab, setActiveTab] = useState<MainTab>('company');
  const [conflictsOpen, setConflictsOpen] = useState(false);
  const [simulateOpen, setSimulateOpen] = useState(false);
  const [editingCell, setEditingCell] = useState<{
    employee: Employee;
    date: string;
    entry: RosterEntry;
  } | null>(null);
  const [changeBanner, setChangeBanner] = useState<string | null>(null);
  const [hydrated, setHydrated] = useState(false);

  // Load saved state on mount
  useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      if (!active) return;
      try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw) as {
            dataset: RosterDataset;
            month: string;
            roster: GeneratedRoster;
          };
          if (parsed.dataset && parsed.roster && parsed.month) {
            setDataset(parsed.dataset);
            setMonth(parsed.month);
            setRoster(parsed.roster);
          }
        }
      } catch {
        // Ignore storage errors
      } finally {
        setHydrated(true);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  // Persist changes
  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ dataset, month, roster })
      );
    } catch {
      // Ignore quota errors
    }
  }, [dataset, month, roster, hydrated]);

  const handleGenerateRoster = (targetMonth = month, targetDataset = dataset) => {
    const next = generateMonthlyRoster(targetDataset, targetMonth);
    setRoster(next);
    setChangeBanner(null);
  };

  const handleMonthChange = (nextMonth: string) => {
    setMonth(nextMonth);
    handleGenerateRoster(nextMonth, dataset);
  };

  const handleUpdateDataset = (nextDataset: RosterDataset) => {
    setDataset(nextDataset);
    const nextEntries = { ...roster.entries };
    const dates = getMonthDates(month);
    for (const emp of nextDataset.employees) {
      for (const d of dates) {
        const k = entryKey(d, emp.id);
        if (!nextEntries[k]) {
          nextEntries[k] = {
            date: d,
            employeeId: emp.id,
            status: 'WORKING',
            assignedWork: [],
            isManualOverride: false,
          };
        }
      }
    }
    const revalidated = validateRoster(nextDataset, month, nextEntries);
    setRoster(revalidated);
  };

  const handleResetSample = () => {
    setDataset(SAMPLE_DATASET);
    setMonth(DEFAULT_MONTH);
    const fresh = generateMonthlyRoster(SAMPLE_DATASET, DEFAULT_MONTH);
    setRoster(fresh);
    setChangeBanner(null);
    localStorage.removeItem(STORAGE_KEY);
  };

  const handleSaveCell = (updatedEntry: RosterEntry) => {
    const nextEntries = {
      ...roster.entries,
      [entryKey(updatedEntry.date, updatedEntry.employeeId)]: updatedEntry,
    };
    const revalidated = validateRoster(dataset, month, nextEntries);
    setRoster(revalidated);
    setEditingCell(null);
  };

  const handleApplyBackup = (
    dateStr: string,
    employeeId: string,
    brandId: string,
    processId: string
  ) => {
    const updated = applyBackupAssignment(
      dataset,
      roster,
      dateStr,
      employeeId,
      brandId,
      processId
    );
    setRoster(updated);
  };

  const handleSimulateChange = (
    employeeId: string,
    startDate: string,
    endDate: string,
    type: LeaveType,
    reason: string
  ) => {
    const emp = dataset.employees.find((e) => e.id === employeeId);
    if (!emp) return;

    const newLeave = {
      id: `lv-sim-${Date.now()}`,
      startDate,
      endDate,
      type,
      reason,
      approved: true,
    };

    const nextDataset: RosterDataset = {
      ...dataset,
      employees: dataset.employees.map((e) =>
        e.id === employeeId ? { ...e, leaves: [...e.leaves, newLeave] } : e
      ),
    };

    // Update only the affected employee's entries in the date range
    const nextEntries = { ...roster.entries };
    const dates = getMonthDates(month);
    for (const d of dates) {
      if (d >= startDate && d <= endDate) {
        const key = entryKey(d, employeeId);
        nextEntries[key] = {
          date: d,
          employeeId,
          status: type,
          assignedWork: [],
          isManualOverride: true,
          note: reason,
        };
      }
    }

    const prevCritical = roster.stats.criticalConflicts;
    const revalidated = validateRoster(nextDataset, month, nextEntries);
    const delta = revalidated.stats.criticalConflicts - prevCritical;

    setDataset(nextDataset);
    setRoster(revalidated);
    setChangeBanner(
      `Updated ${emp.name} (${startDate} to ${endDate}): ${
        delta > 0
          ? `${delta} new critical coverage gap(s) detected.`
          : 'Remaining team maintained required coverage with 0 new critical gaps.'
      }`
    );
  };

  const handleExportCsv = () => {
    const dates = getMonthDates(month);
    const header = ['Employee', 'Pod', 'Role', ...dates].join(',');
    const podMap = new Map(dataset.pods.map((p) => [p.id, p.name]));
    const rows = dataset.employees.map((emp) => {
      const cells = dates.map((d) => {
        const e = roster.entries[entryKey(d, emp.id)];
        return e ? e.status : '';
      });
      return [
        `"${emp.name}"`,
        `"${podMap.get(emp.podId) ?? ''}"`,
        `"${emp.role}"`,
        ...cells,
      ].join(',');
    });
    const csv = [header, ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `roster-${month}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Header */}
      <header className="border-b border-slate-200 bg-white sticky top-0 z-30">
        <div className="mx-auto max-w-[1440px] px-4 sm:px-6 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-lg font-bold tracking-tight text-slate-900">
              Smart Roster Management System
            </h1>
            <p className="text-xs text-slate-500">
              Constraint-aware monthly scheduling across D2C brands, processes & pods
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5">
              <Calendar className="h-3.5 w-3.5 text-slate-500" />
              <input
                type="month"
                value={month}
                onChange={(e) => handleMonthChange(e.target.value)}
                className="text-xs font-medium text-slate-800 focus:outline-none"
              />
            </div>

            <button
              onClick={() => handleGenerateRoster()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-slate-700"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Generate Roster
            </button>

            <button
              onClick={() => setSimulateOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-medium text-amber-800 hover:bg-amber-100"
            >
              <Zap className="h-3.5 w-3.5" />
              Simulate Change
            </button>

            <button
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <Download className="h-3.5 w-3.5" />
              Export CSV
            </button>

            <button
              onClick={handleResetSample}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50"
              title="Reset to default sample dataset"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1440px] px-4 sm:px-6 py-4 space-y-4">
        {/* Compact KPI Summary Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
          <div className="rounded-lg border border-slate-200 bg-white px-3.5 py-2.5">
            <p className="text-[11px] font-medium text-slate-500">Operations Scale</p>
            <div className="mt-0.5 flex items-baseline gap-2">
              <span className="text-lg font-bold text-slate-900">
                {dataset.employees.length} Staff
              </span>
              <span className="text-xs text-slate-500">
                {dataset.brands.length} Brands • {dataset.pods.length} Pods
              </span>
            </div>
          </div>

          <div className="rounded-lg border border-slate-200 bg-white px-3.5 py-2.5">
            <p className="text-[11px] font-medium text-slate-500">Client Coverage</p>
            <div className="mt-0.5 flex items-baseline gap-2">
              <span className="text-lg font-bold text-emerald-600">
                {roster.stats.coveragePercent}%
              </span>
              <span className="text-xs text-slate-500">
                {roster.stats.coveredSlots}/{roster.stats.totalRequiredSlots} slots
              </span>
            </div>
          </div>

          <button
            onClick={() => setConflictsOpen(true)}
            className="text-left rounded-lg border border-rose-200 bg-rose-50/60 px-3.5 py-2.5 transition hover:bg-rose-50"
          >
            <div className="flex items-center justify-between">
              <p className="text-[11px] font-medium text-rose-700">Critical Conflicts</p>
              <ShieldAlert className="h-3.5 w-3.5 text-rose-600" />
            </div>
            <div className="mt-0.5 flex items-baseline gap-2">
              <span className="text-lg font-bold text-rose-700">
                {roster.stats.criticalConflicts}
              </span>
              <span className="text-xs text-rose-600">Inspect & resolve</span>
            </div>
          </button>

          <button
            onClick={() => setConflictsOpen(true)}
            className="text-left rounded-lg border border-amber-200 bg-amber-50/60 px-3.5 py-2.5 transition hover:bg-amber-50"
          >
            <div className="flex items-center justify-between">
              <p className="text-[11px] font-medium text-amber-800">Warnings & Overrides</p>
              <AlertTriangle className="h-3.5 w-3.5 text-amber-600" />
            </div>
            <div className="mt-0.5 flex items-baseline gap-2">
              <span className="text-lg font-bold text-amber-800">
                {roster.stats.warnings}
              </span>
              <span className="text-xs text-amber-700">Preference shifts</span>
            </div>
          </button>
        </div>

        {/* Post-generation Change Impact Banner */}
        {changeBanner && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-3 text-xs text-indigo-900">
            <span className="font-medium">{changeBanner}</span>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setConflictsOpen(true)}
                className="rounded-md bg-indigo-700 px-3 py-1 font-medium text-white hover:bg-indigo-800"
              >
                Inspect & Resolve
              </button>
              <button
                onClick={() => setChangeBanner(null)}
                className="text-indigo-700 hover:underline"
              >
                Dismiss
              </button>
            </div>
          </div>
        )}

        {/* Navigation Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
          <div className="flex flex-wrap gap-1.5">
            {[
              { id: 'company', label: 'Company-wide', icon: Users },
              { id: 'pod', label: 'Pod-wise', icon: Layers },
              { id: 'brand', label: 'Brand-wise', icon: Building2 },
              { id: 'process', label: 'Process-wise', icon: Layers },
              { id: 'employee', label: 'Employee-wise', icon: User },
              { id: 'manage', label: 'Team, Brands & Rules', icon: Settings },
            ].map((t) => {
              const Icon = t.icon;
              return (
                <button
                  key={t.id}
                  onClick={() => setActiveTab(t.id as MainTab)}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                    activeTab === t.id
                      ? 'bg-slate-900 text-white shadow-sm'
                      : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {t.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Active View */}
        {activeTab === 'manage' ? (
          <ManagementPanel dataset={dataset} onUpdateDataset={handleUpdateDataset} />
        ) : (
          <RosterViews
            viewMode={activeTab}
            dataset={dataset}
            roster={roster}
            onEditCell={(employee, date, entry) =>
              setEditingCell({ employee, date, entry })
            }
          />
        )}
      </main>

      {/* Modals & Drawers */}
      <ConflictsDrawer
        open={conflictsOpen}
        onClose={() => setConflictsOpen(false)}
        conflicts={roster.conflicts}
        dataset={dataset}
        onApplyBackup={handleApplyBackup}
      />

      {simulateOpen && (
        <SimulateChangeModal
          open={simulateOpen}
          onClose={() => setSimulateOpen(false)}
          dataset={dataset}
          month={month}
          onApplyChange={handleSimulateChange}
        />
      )}

      {editingCell && (
        <CellEditModal
          employee={editingCell.employee}
          date={editingCell.date}
          entry={editingCell.entry}
          dataset={dataset}
          onClose={() => setEditingCell(null)}
          onSave={handleSaveCell}
        />
      )}
    </div>
  );
}
