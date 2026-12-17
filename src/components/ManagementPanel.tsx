'use client';

import { useState } from 'react';
import { Calendar, Plus, Trash2, Users, Building2, Link2 } from 'lucide-react';
import type {
  OperatingCalendarType,
  RosterDataset,
  WeeklyOffPattern,
} from '@/types/roster';

interface ManagementPanelProps {
  dataset: RosterDataset;
  onUpdateDataset: (next: RosterDataset) => void;
}

type ManageTab = 'employees' | 'brands' | 'allocations' | 'holidays';

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export function ManagementPanel({
  dataset,
  onUpdateDataset,
}: ManagementPanelProps) {
  const [tab, setTab] = useState<ManageTab>('employees');

  // New Employee form
  const [empName, setEmpName] = useState('');
  const [empRole, setEmpRole] = useState('CX Specialist');
  const [empPodId, setEmpPodId] = useState(dataset.pods[0]?.id ?? '');
  const [empPattern, setEmpPattern] = useState<WeeklyOffPattern>('FIXED');
  const [empOffDay, setEmpOffDay] = useState(0);

  // New Brand form
  const [brandName, setBrandName] = useState('');
  const [brandPodId, setBrandPodId] = useState(dataset.pods[0]?.id ?? '');
  const [brandCal, setBrandCal] =
    useState<OperatingCalendarType>('NO_SUNDAYS_NO_HOLIDAYS');
  const [brandProcId, setBrandProcId] = useState(
    dataset.processes[0]?.id ?? 'proc-cs'
  );
  const [brandMinStaff, setBrandMinStaff] = useState(1);

  // New Allocation form
  const [allocEmpId, setAllocEmpId] = useState(dataset.employees[0]?.id ?? '');
  const [allocBrandId, setAllocBrandId] = useState(dataset.brands[0]?.id ?? '');
  const [allocProcId, setAllocProcId] = useState(
    dataset.processes[0]?.id ?? ''
  );

  // New Holiday form
  const [holDate, setHolDate] = useState('2026-12-26');
  const [holName, setHolName] = useState('');

  const podMap = new Map(dataset.pods.map((p) => [p.id, p]));
  const empMap = new Map(dataset.employees.map((e) => [e.id, e]));
  const brandMap = new Map(dataset.brands.map((b) => [b.id, b]));
  const procMap = new Map(dataset.processes.map((p) => [p.id, p]));

  const addEmployee = (e: React.FormEvent) => {
    e.preventDefault();
    if (!empName.trim()) return;
    const id = `emp-${Date.now()}`;
    onUpdateDataset({
      ...dataset,
      employees: [
        ...dataset.employees,
        {
          id,
          name: empName.trim(),
          role: empRole,
          podId: empPodId,
          isPodLead: false,
          weeklyOffPattern: empPattern,
          preferredOffDay: empOffDay,
          skills: dataset.processes.map((p) => p.id),
          maxConcurrentBrands: 2,
          leaves: [],
        },
      ],
    });
    setEmpName('');
  };

  const removeEmployee = (id: string) => {
    onUpdateDataset({
      ...dataset,
      employees: dataset.employees.filter((e) => e.id !== id),
      allocations: dataset.allocations.filter((a) => a.employeeId !== id),
    });
  };

  const addBrand = (e: React.FormEvent) => {
    e.preventDefault();
    if (!brandName.trim()) return;
    const id = `br-${Date.now()}`;
    const ruleId = `r-${Date.now()}`;
    onUpdateDataset({
      ...dataset,
      brands: [
        ...dataset.brands,
        {
          id,
          name: brandName.trim(),
          podId: brandPodId,
          operatingCalendar: brandCal,
          tier: 'STANDARD',
        },
      ],
      rules: [
        ...dataset.rules,
        {
          id: ruleId,
          brandId: id,
          processId: brandProcId,
          minStaffRequired: brandMinStaff,
        },
      ],
    });
    setBrandName('');
  };

  const updateBrandCalendar = (brandId: string, cal: OperatingCalendarType) => {
    onUpdateDataset({
      ...dataset,
      brands: dataset.brands.map((b) =>
        b.id === brandId ? { ...b, operatingCalendar: cal } : b
      ),
    });
  };

  const addAllocation = (e: React.FormEvent) => {
    e.preventDefault();
    const exists = dataset.allocations.some(
      (a) =>
        a.employeeId === allocEmpId &&
        a.brandId === allocBrandId &&
        a.processId === allocProcId
    );
    if (exists) return;
    onUpdateDataset({
      ...dataset,
      allocations: [
        ...dataset.allocations,
        {
          id: `al-${Date.now()}`,
          employeeId: allocEmpId,
          brandId: allocBrandId,
          processId: allocProcId,
          isPrimary: true,
        },
      ],
    });
  };

  const removeAllocation = (id: string) => {
    onUpdateDataset({
      ...dataset,
      allocations: dataset.allocations.filter((a) => a.id !== id),
    });
  };

  const addHoliday = (e: React.FormEvent) => {
    e.preventDefault();
    if (!holDate || !holName.trim()) return;
    onUpdateDataset({
      ...dataset,
      holidays: [
        ...dataset.holidays,
        { id: `hol-${Date.now()}`, date: holDate, name: holName.trim() },
      ],
    });
    setHolName('');
  };

  const removeHoliday = (id: string) => {
    onUpdateDataset({
      ...dataset,
      holidays: dataset.holidays.filter((h) => h.id !== id),
    });
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
        {[
          { id: 'employees', label: `Employees (${dataset.employees.length})`, icon: Users },
          { id: 'brands', label: `Brands & Rules (${dataset.brands.length})`, icon: Building2 },
          { id: 'allocations', label: `Allocations (${dataset.allocations.length})`, icon: Link2 },
          { id: 'holidays', label: `Public Holidays (${dataset.holidays.length})`, icon: Calendar },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              onClick={() => setTab(item.id as ManageTab)}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-medium transition ${
                tab === item.id
                  ? 'bg-slate-900 text-white'
                  : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {item.label}
            </button>
          );
        })}
      </div>

      {tab === 'employees' && (
        <div className="space-y-4">
          <form
            onSubmit={addEmployee}
            className="grid grid-cols-1 sm:grid-cols-6 gap-2.5 rounded-xl border border-slate-200 bg-white p-4 shadow-sm"
          >
            <input
              type="text"
              value={empName}
              onChange={(e) => setEmpName(e.target.value)}
              placeholder="Employee name"
              className="sm:col-span-2 rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
            />
            <select
              value={empPodId}
              onChange={(e) => setEmpPodId(e.target.value)}
              className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
            >
              {dataset.pods.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
            <select
              value={empPattern}
              onChange={(e) => setEmpPattern(e.target.value as WeeklyOffPattern)}
              className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
            >
              <option value="FIXED">Fixed Weekly Off</option>
              <option value="ROTATING">Rotating Weekly Off</option>
            </select>
            <select
              value={empOffDay}
              onChange={(e) => setEmpOffDay(Number(e.target.value))}
              className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
            >
              {DAYS.map((d, i) => (
                <option key={d} value={i}>
                  Pref Off: {d}
                </option>
              ))}
            </select>
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-1 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-700"
            >
              <Plus className="h-3.5 w-3.5" /> Add Employee
            </button>
          </form>

          <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                <tr>
                  <th className="px-4 py-2.5 font-semibold">Name</th>
                  <th className="px-4 py-2.5 font-semibold">Pod</th>
                  <th className="px-4 py-2.5 font-semibold">Role</th>
                  <th className="px-4 py-2.5 font-semibold">Weekly Off Rule</th>
                  <th className="px-4 py-2.5 font-semibold">Approved Leaves</th>
                  <th className="px-4 py-2.5 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {dataset.employees.map((e) => (
                  <tr key={e.id} className="hover:bg-slate-50">
                    <td className="px-4 py-2 font-medium text-slate-900">{e.name}</td>
                    <td className="px-4 py-2 text-slate-600">{podMap.get(e.podId)?.name}</td>
                    <td className="px-4 py-2 text-slate-600">{e.role}</td>
                    <td className="px-4 py-2 text-slate-600">
                      {e.weeklyOffPattern} ({DAYS[e.preferredOffDay]})
                    </td>
                    <td className="px-4 py-2 text-slate-600">{e.leaves.length}</td>
                    <td className="px-4 py-2 text-right">
                      <button
                        onClick={() => removeEmployee(e.id)}
                        className="text-rose-600 hover:text-rose-800 p-1"
                        title="Remove employee"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'brands' && (
        <div className="space-y-4">
          <form
            onSubmit={addBrand}
            className="grid grid-cols-1 sm:grid-cols-6 gap-2.5 rounded-xl border border-slate-200 bg-white p-4 shadow-sm"
          >
            <input
              type="text"
              value={brandName}
              onChange={(e) => setBrandName(e.target.value)}
              placeholder="New Brand Name"
              className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
            />
            <select
              value={brandPodId}
              onChange={(e) => setBrandPodId(e.target.value)}
              className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
            >
              {dataset.pods.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
            <select
              value={brandCal}
              onChange={(e) => setBrandCal(e.target.value as OperatingCalendarType)}
              className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
            >
              <option value="365_DAYS">365 Days</option>
              <option value="DAILY_EXCEPT_HOLIDAYS">Daily Except Holidays</option>
              <option value="NO_SUNDAYS_NO_HOLIDAYS">No Sundays & Holidays</option>
            </select>
            <select
              value={brandProcId}
              onChange={(e) => setBrandProcId(e.target.value)}
              className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
            >
              {dataset.processes.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.code})
                </option>
              ))}
            </select>
            <input
              type="number"
              min={1}
              max={10}
              value={brandMinStaff}
              onChange={(e) => setBrandMinStaff(Number(e.target.value))}
              className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
              title="Minimum staff required"
            />
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-1 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-700"
            >
              <Plus className="h-3.5 w-3.5" /> Add Brand
            </button>
          </form>

          <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                <tr>
                  <th className="px-4 py-2.5 font-semibold">Brand</th>
                  <th className="px-4 py-2.5 font-semibold">Pod</th>
                  <th className="px-4 py-2.5 font-semibold">Default Operating Calendar</th>
                  <th className="px-4 py-2.5 font-semibold">Process Rules</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {dataset.brands.map((b) => {
                  const bRules = dataset.rules.filter((r) => r.brandId === b.id);
                  return (
                    <tr key={b.id} className="hover:bg-slate-50">
                      <td className="px-4 py-2 font-medium text-slate-900">{b.name}</td>
                      <td className="px-4 py-2 text-slate-600">{podMap.get(b.podId)?.name}</td>
                      <td className="px-4 py-2">
                        <select
                          value={b.operatingCalendar}
                          onChange={(e) =>
                            updateBrandCalendar(
                              b.id,
                              e.target.value as OperatingCalendarType
                            )
                          }
                          className="rounded border border-slate-300 px-2 py-1 text-xs"
                        >
                          <option value="365_DAYS">365_DAYS</option>
                          <option value="DAILY_EXCEPT_HOLIDAYS">DAILY_EXCEPT_HOLIDAYS</option>
                          <option value="NO_SUNDAYS_NO_HOLIDAYS">NO_SUNDAYS_NO_HOLIDAYS</option>
                        </select>
                      </td>
                      <td className="px-4 py-2 text-slate-600">
                        {bRules
                          .map(
                            (r) =>
                              `${procMap.get(r.processId)?.code ?? r.processId} (min ${r.minStaffRequired})`
                          )
                          .join(', ')}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'allocations' && (
        <div className="space-y-4">
          <form
            onSubmit={addAllocation}
            className="grid grid-cols-1 sm:grid-cols-4 gap-2.5 rounded-xl border border-slate-200 bg-white p-4 shadow-sm"
          >
            <select
              value={allocEmpId}
              onChange={(e) => setAllocEmpId(e.target.value)}
              className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
            >
              {dataset.employees.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.name}
                </option>
              ))}
            </select>
            <select
              value={allocBrandId}
              onChange={(e) => setAllocBrandId(e.target.value)}
              className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
            >
              {dataset.brands.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
            <select
              value={allocProcId}
              onChange={(e) => setAllocProcId(e.target.value)}
              className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
            >
              {dataset.processes.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.code})
                </option>
              ))}
            </select>
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-1 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-700"
            >
              <Plus className="h-3.5 w-3.5" /> Assign Resource
            </button>
          </form>

          <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                <tr>
                  <th className="px-4 py-2.5 font-semibold">Employee</th>
                  <th className="px-4 py-2.5 font-semibold">Brand</th>
                  <th className="px-4 py-2.5 font-semibold">Process</th>
                  <th className="px-4 py-2.5 font-semibold text-right">Remove</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {dataset.allocations.map((al) => (
                  <tr key={al.id} className="hover:bg-slate-50">
                    <td className="px-4 py-2 font-medium text-slate-900">
                      {empMap.get(al.employeeId)?.name ?? al.employeeId}
                    </td>
                    <td className="px-4 py-2 text-slate-600">
                      {brandMap.get(al.brandId)?.name ?? al.brandId}
                    </td>
                    <td className="px-4 py-2 text-slate-600">
                      {procMap.get(al.processId)?.name ?? al.processId}
                    </td>
                    <td className="px-4 py-2 text-right">
                      <button
                        onClick={() => removeAllocation(al.id)}
                        className="text-rose-600 hover:text-rose-800 p-1"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'holidays' && (
        <div className="space-y-4">
          <form
            onSubmit={addHoliday}
            className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 rounded-xl border border-slate-200 bg-white p-4 shadow-sm"
          >
            <input
              type="date"
              value={holDate}
              onChange={(e) => setHolDate(e.target.value)}
              className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
            />
            <input
              type="text"
              value={holName}
              onChange={(e) => setHolName(e.target.value)}
              placeholder="Holiday name (e.g., Boxing Day)"
              className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
            />
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-1 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-700"
            >
              <Plus className="h-3.5 w-3.5" /> Add Public Holiday
            </button>
          </form>

          <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                <tr>
                  <th className="px-4 py-2.5 font-semibold">Date</th>
                  <th className="px-4 py-2.5 font-semibold">Holiday Name</th>
                  <th className="px-4 py-2.5 font-semibold text-right">Remove</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {dataset.holidays.map((h) => (
                  <tr key={h.id} className="hover:bg-slate-50">
                    <td className="px-4 py-2 font-mono text-slate-800">{h.date}</td>
                    <td className="px-4 py-2 font-medium text-slate-900">{h.name}</td>
                    <td className="px-4 py-2 text-right">
                      <button
                        onClick={() => removeHoliday(h.id)}
                        className="text-rose-600 hover:text-rose-800 p-1"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
