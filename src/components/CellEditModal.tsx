'use client';

import { useState } from 'react';
import { X } from 'lucide-react';
import type {
  AssignedWork,
  Employee,
  RosterDataset,
  RosterEntry,
  ShiftStatus,
} from '@/types/roster';

interface CellEditModalProps {
  employee: Employee;
  date: string;
  entry: RosterEntry;
  dataset: RosterDataset;
  onClose: () => void;
  onSave: (updated: RosterEntry) => void;
}

const STATUS_OPTIONS: { value: ShiftStatus; label: string }[] = [
  { value: 'WORKING', label: 'Working' },
  { value: 'WEEKLY_OFF', label: 'Weekly Off' },
  { value: 'PUBLIC_HOLIDAY', label: 'Public Holiday' },
  { value: 'PLANNED_LEAVE', label: 'Planned Leave' },
  { value: 'COMP_OFF', label: 'Comp-Off' },
  { value: 'UNAVAILABLE', label: 'Unavailable' },
];

export function CellEditModal({
  employee,
  date,
  entry,
  dataset,
  onClose,
  onSave,
}: CellEditModalProps) {
  const [status, setStatus] = useState<ShiftStatus>(entry.status);
  const [assignedWork, setAssignedWork] = useState<AssignedWork[]>(
    entry.assignedWork
  );
  const [note, setNote] = useState(entry.note ?? '');
  const [selectedBrandId, setSelectedBrandId] = useState(
    dataset.brands[0]?.id ?? ''
  );
  const [selectedProcessId, setSelectedProcessId] = useState(
    dataset.processes[0]?.id ?? ''
  );

  const brandMap = new Map(dataset.brands.map((b) => [b.id, b]));
  const procMap = new Map(dataset.processes.map((p) => [p.id, p]));

  const handleStatusChange = (next: ShiftStatus) => {
    setStatus(next);
    if (next !== 'WORKING') {
      setAssignedWork([]);
    } else if (assignedWork.length === 0) {
      // Restore primary allocations
      const primary = dataset.allocations
        .filter((a) => a.employeeId === employee.id)
        .map((a) => ({ brandId: a.brandId, processId: a.processId }));
      setAssignedWork(primary);
    }
  };

  const addWork = () => {
    if (!selectedBrandId || !selectedProcessId) return;
    const exists = assignedWork.some(
      (w) => w.brandId === selectedBrandId && w.processId === selectedProcessId
    );
    if (!exists) {
      setAssignedWork([
        ...assignedWork,
        { brandId: selectedBrandId, processId: selectedProcessId },
      ]);
    }
  };

  const removeWork = (idx: number) => {
    setAssignedWork(assignedWork.filter((_, i) => i !== idx));
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
      <div className="w-full max-w-md rounded-xl bg-white shadow-xl border border-slate-200">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <div>
            <h3 className="text-base font-semibold text-slate-900">
              Edit Schedule: {employee.name}
            </h3>
            <p className="text-xs text-slate-500">
              {date} • {employee.role}
            </p>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4 p-5">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Shift Status
            </label>
            <select
              value={status}
              onChange={(e) => handleStatusChange(e.target.value as ShiftStatus)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
            >
              {STATUS_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          {status === 'WORKING' && (
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Assigned Brands & Processes
              </label>
              <div className="space-y-1.5 mb-2.5 max-h-36 overflow-y-auto">
                {assignedWork.length === 0 ? (
                  <p className="text-xs text-slate-400 italic">
                    On bench (no active brand assignments for this day)
                  </p>
                ) : (
                  assignedWork.map((w, idx) => (
                    <div
                      key={`${w.brandId}-${w.processId}`}
                      className="flex items-center justify-between rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs"
                    >
                      <span className="font-medium text-slate-800">
                        {brandMap.get(w.brandId)?.name ?? w.brandId} —{' '}
                        <span className="text-slate-600">
                          {procMap.get(w.processId)?.code ?? w.processId}
                        </span>
                      </span>
                      <button
                        onClick={() => removeWork(idx)}
                        className="text-rose-600 hover:text-rose-800 text-[11px] font-medium"
                      >
                        Remove
                      </button>
                    </div>
                  ))
                )}
              </div>

              <div className="flex gap-2">
                <select
                  value={selectedBrandId}
                  onChange={(e) => setSelectedBrandId(e.target.value)}
                  className="flex-1 rounded-md border border-slate-300 px-2 py-1.5 text-xs"
                >
                  {dataset.brands.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
                </select>
                <select
                  value={selectedProcessId}
                  onChange={(e) => setSelectedProcessId(e.target.value)}
                  className="w-28 rounded-md border border-slate-300 px-2 py-1.5 text-xs"
                >
                  {dataset.processes.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.code}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={addWork}
                  className="rounded-md bg-slate-800 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-700"
                >
                  Add
                </button>
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Manager Note (Optional)
            </label>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="e.g., Covering for Ananya's leave"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
            />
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
            onClick={() =>
              onSave({
                date,
                employeeId: employee.id,
                status,
                assignedWork,
                isManualOverride: true,
                note: note || undefined,
              })
            }
            className="rounded-lg bg-slate-900 px-4 py-1.5 text-xs font-medium text-white hover:bg-slate-700"
          >
            Save & Re-Validate
          </button>
        </div>
      </div>
    </div>
  );
}
