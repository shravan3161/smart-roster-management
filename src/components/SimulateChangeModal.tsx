'use client';

import { useState } from 'react';
import { AlertCircle, Zap, X } from 'lucide-react';
import type { LeaveType, RosterDataset } from '@/types/roster';

interface SimulateChangeModalProps {
  open: boolean;
  onClose: () => void;
  dataset: RosterDataset;
  month: string;
  onApplyChange: (
    employeeId: string,
    startDate: string,
    endDate: string,
    type: LeaveType,
    reason: string
  ) => void;
}

export function SimulateChangeModal({
  open,
  onClose,
  dataset,
  month,
  onApplyChange,
}: SimulateChangeModalProps) {
  const [employeeId, setEmployeeId] = useState(
    dataset.employees.find((e) => !e.isPodLead)?.id ?? dataset.employees[0]?.id ?? ''
  );
  const [startDate, setStartDate] = useState(`${month}-10`);
  const [endDate, setEndDate] = useState(`${month}-11`);
  const [type, setType] = useState<LeaveType>('UNAVAILABLE');
  const [reason, setReason] = useState('Emergency sick leave');

  if (!open) return null;

  const applyPreset = (preset: 'single' | 'multi') => {
    if (preset === 'single') {
      // Ananya Sharma manages GlowAura (single-resource brand)
      setEmployeeId('emp-5');
      setStartDate(`${month}-10`);
      setEndDate(`${month}-11`);
      setType('UNAVAILABLE');
      setReason('Sudden medical leave (single-resource brand impact)');
    } else {
      // Nikhil Bansal shares UrbanKicks CS with Riya Chatterjee
      setEmployeeId('emp-16');
      setStartDate(`${month}-17`);
      setEndDate(`${month}-17`);
      setType('PLANNED_LEAVE');
      setReason('Personal leave (multi-employee brand resilience check)');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
      <div className="w-full max-w-lg rounded-xl bg-white shadow-xl border border-slate-200">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <div className="flex items-center gap-2">
            <Zap className="h-4 w-4 text-amber-600" />
            <h3 className="text-base font-semibold text-slate-900">
              Simulate Post-Generation Change
            </h3>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div className="rounded-lg bg-slate-50 border border-slate-200 p-3">
            <p className="text-xs font-medium text-slate-700 mb-2">
              Quick Demo Scenarios:
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => applyPreset('single')}
                className="rounded-md border border-rose-200 bg-rose-50 px-2.5 py-1 text-xs font-medium text-rose-700 hover:bg-rose-100"
              >
                1. Single-Resource Brand Unavailable
              </button>
              <button
                type="button"
                onClick={() => applyPreset('multi')}
                className="rounded-md border border-blue-200 bg-blue-50 px-2.5 py-1 text-xs font-medium text-blue-700 hover:bg-blue-100"
              >
                2. Multi-Employee Brand (1 of 2 Off)
              </button>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Employee
            </label>
            <select
              value={employeeId}
              onChange={(e) => setEmployeeId(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
            >
              {dataset.employees.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.name} ({e.role})
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Start Date
              </label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                End Date
              </label>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Change Type
              </label>
              <select
                value={type}
                onChange={(e) => setType(e.target.value as LeaveType)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="UNAVAILABLE">Sudden Unavailability</option>
                <option value="PLANNED_LEAVE">Approved Leave</option>
                <option value="COMP_OFF">Comp-Off</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Reason
              </label>
              <input
                type="text"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="flex items-start gap-2 rounded-lg bg-amber-50 border border-amber-200 p-3 text-xs text-amber-800">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <p>
              Applying this change updates the existing roster without rebuilding
              everyone else&apos;s schedule, re-validates coverage, and surfaces
              any new gaps with backup candidates.
            </p>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-slate-200 px-5 py-3.5 bg-slate-50 rounded-b-xl">
          <button
            onClick={onClose}
            className="rounded-lg border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
          >
            Cancel
          </button>
          <button
            onClick={() => {
              onApplyChange(employeeId, startDate, endDate, type, reason);
              onClose();
            }}
            className="rounded-lg bg-slate-900 px-4 py-1.5 text-xs font-medium text-white hover:bg-slate-700"
          >
            Apply Change & Validate Impact
          </button>
        </div>
      </div>
    </div>
  );
}
