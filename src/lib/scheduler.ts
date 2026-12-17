import type {
  AssignedWork,
  BackupSuggestion,
  Brand,
  BrandDayCoverage,
  BrandProcessRule,
  Conflict,
  Employee,
  GeneratedRoster,
  LeaveRecord,
  OperatingCalendarType,
  RosterDataset,
  RosterEntry,
} from '../types/roster.ts';

export function entryKey(date: string, employeeId: string): string {
  return `${date}::${employeeId}`;
}

export function getMonthDates(month: string): string[] {
  const [yearStr, monthStr] = month.split('-');
  const year = Number(yearStr);
  const mon = Number(monthStr);
  if (!year || !mon || mon < 1 || mon > 12) return [];
  const daysInMonth = new Date(Date.UTC(year, mon, 0)).getUTCDate();
  const dates: string[] = [];
  for (let d = 1; d <= daysInMonth; d++) {
    const dd = String(d).padStart(2, '0');
    dates.push(`${yearStr}-${monthStr}-${dd}`);
  }
  return dates;
}

export function getDayOfWeek(dateStr: string): number {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay(); // 0 = Sun .. 6 = Sat
}

export function getWeekIndex(dateStr: string): number {
  const day = Number(dateStr.split('-')[2]);
  return Math.floor((day - 1) / 7);
}

export function getEffectiveCalendar(
  brand: Brand,
  rule: BrandProcessRule
): OperatingCalendarType {
  return rule.operatingCalendarOverride ?? brand.operatingCalendar;
}

export function isRuleOperatingOnDate(
  brand: Brand,
  rule: BrandProcessRule,
  dateStr: string,
  holidayDates: Set<string>
): boolean {
  const cal = getEffectiveCalendar(brand, rule);
  if (cal === '365_DAYS') return true;
  if (cal === 'DAILY_EXCEPT_HOLIDAYS') return !holidayDates.has(dateStr);
  // NO_SUNDAYS_NO_HOLIDAYS
  return getDayOfWeek(dateStr) !== 0 && !holidayDates.has(dateStr);
}

export function getMinStaffForDate(
  rule: BrandProcessRule,
  dateStr: string
): number {
  const dow = getDayOfWeek(dateStr);
  return rule.daySpecificMinStaff?.[dow] ?? rule.minStaffRequired;
}

export function getEmployeeLeaveOnDate(
  employee: Employee,
  dateStr: string
): LeaveRecord | undefined {
  return employee.leaves.find(
    (lv) => lv.approved && lv.startDate <= dateStr && dateStr <= lv.endDate
  );
}

function getTargetOffDayForWeek(employee: Employee, weekIndex: number): number {
  if (employee.weeklyOffPattern === 'FIXED') {
    return employee.preferredOffDay;
  }
  return (employee.preferredOffDay + weekIndex) % 7;
}

/**
 * Finds ranked backup candidates for a given (date, brand, process) shortfall.
 * Prioritizes: same pod -> has process skill -> already working with spare capacity -> lowest brand load.
 */
export function findBackupSuggestions(
  dataset: RosterDataset,
  entries: Record<string, RosterEntry>,
  dateStr: string,
  brand: Brand,
  processId: string,
  alreadyAssignedIds: Set<string>
): BackupSuggestion[] {
  const candidates: BackupSuggestion[] = [];

  for (const emp of dataset.employees) {
    if (alreadyAssignedIds.has(emp.id)) continue;
    const leave = getEmployeeLeaveOnDate(emp, dateStr);
    if (leave) continue;

    const entry = entries[entryKey(dateStr, emp.id)];
    const isWorking = entry ? entry.status === 'WORKING' : false;
    const isWeeklyOff = entry ? entry.status === 'WEEKLY_OFF' : false;
    if (!isWorking && !isWeeklyOff && entry?.status !== 'PUBLIC_HOLIDAY') {
      continue;
    }

    const currentBrands = new Set(
      (entry?.assignedWork ?? []).map((w) => w.brandId)
    );
    const hasCapacity = currentBrands.size < emp.maxConcurrentBrands;
    if (!hasCapacity) continue;

    const samePod = emp.podId === brand.podId;
    const hasProcessSkill = emp.skills.includes(processId);
    if (!hasProcessSkill && !emp.isPodLead) continue;

    const statusLabel = isWorking
      ? currentBrands.size === 0
        ? 'Available (on bench)'
        : `Working (${currentBrands.size}/${emp.maxConcurrentBrands} brands)`
      : entry?.status === 'PUBLIC_HOLIDAY'
        ? 'On public holiday (can cover if needed)'
        : 'On weekly off (can swap off day)';

    candidates.push({
      employeeId: emp.id,
      employeeName: emp.name,
      podId: emp.podId,
      samePod,
      hasProcessSkill,
      currentBrandLoad: currentBrands.size,
      reason: `${samePod ? 'Same pod' : 'Cross-pod'} • ${emp.role} • ${statusLabel}`,
    });
  }

  candidates.sort((a, b) => {
    if (a.samePod !== b.samePod) return a.samePod ? -1 : 1;
    const aEntry = entries[entryKey(dateStr, a.employeeId)];
    const bEntry = entries[entryKey(dateStr, b.employeeId)];
    const aWorking = aEntry?.status === 'WORKING' ? 0 : 1;
    const bWorking = bEntry?.status === 'WORKING' ? 0 : 1;
    if (aWorking !== bWorking) return aWorking - bWorking;
    if (a.currentBrandLoad !== b.currentBrandLoad) {
      return a.currentBrandLoad - b.currentBrandLoad;
    }
    return a.employeeName.localeCompare(b.employeeName);
  });

  return candidates.slice(0, 5);
}

/**
 * Deterministically generates a monthly roster for all employees,
 * respecting mandatory leaves, brand operating calendars, and weekly-off patterns.
 * When a mandatory coverage constraint conflicts with a preferred off day,
 * it attempts to shift the weekly off to a non-conflicting day in the same week
 * or flags an explicit conflict rather than silently generating an invalid roster.
 */
export function generateMonthlyRoster(
  dataset: RosterDataset,
  month: string
): GeneratedRoster {
  const dates = getMonthDates(month);
  const holidayDates = new Set(dataset.holidays.map((h) => h.date));
  const brandMap = new Map(dataset.brands.map((b) => [b.id, b]));
  const ruleMap = new Map<string, BrandProcessRule>();
  for (const r of dataset.rules) {
    ruleMap.set(`${r.brandId}::${r.processId}`, r);
  }

  // Group allocations by employee
  const empAllocations = new Map<string, AssignedWork[]>();
  const allocCountByRule = new Map<string, number>();
  for (const al of dataset.allocations) {
    const list = empAllocations.get(al.employeeId) ?? [];
    list.push({ brandId: al.brandId, processId: al.processId });
    empAllocations.set(al.employeeId, list);
    const rk = `${al.brandId}::${al.processId}`;
    allocCountByRule.set(rk, (allocCountByRule.get(rk) ?? 0) + 1);
  }

  // Group dates into weeks (0..4)
  const weeksMap = new Map<number, string[]>();
  for (const d of dates) {
    const w = getWeekIndex(d);
    const arr = weeksMap.get(w) ?? [];
    arr.push(d);
    weeksMap.set(w, arr);
  }

  // Choose weekly off date per employee per week
  const chosenOffDate = new Map<string, Set<string>>(); // empId -> Set<dateStr>
  const preferenceNotes = new Map<string, string>(); // `${date}::${empId}` -> note

  for (const emp of dataset.employees) {
    const offSet = new Set<string>();
    const allocs = empAllocations.get(emp.id) ?? [];

    for (const [weekIdx, weekDates] of weeksMap.entries()) {
      // If employee already has a leave/comp-off this week, they still get their weekly off unless we pick a non-leave day
      const targetDow = getTargetOffDayForWeek(emp, weekIdx);
      const preferredDate = weekDates.find(
        (d) => getDayOfWeek(d) === targetDow && !getEmployeeLeaveOnDate(emp, d)
      );

      // Score each date in the week: lower score = fewer required brand/process slots broken
      const scoreDate = (d: string): number => {
        if (getEmployeeLeaveOnDate(emp, d)) return 1000;
        let penalty = 0;
        for (const a of allocs) {
          const brand = brandMap.get(a.brandId);
          const rule = ruleMap.get(`${a.brandId}::${a.processId}`);
          if (!brand || !rule) continue;
          if (!isRuleOperatingOnDate(brand, rule, d, holidayDates)) continue;

          const totalAssigned = allocCountByRule.get(`${a.brandId}::${a.processId}`) ?? 0;
          const minStaff = getMinStaffForDate(rule, d);
          // If removing this employee would drop below minStaff, heavy penalty
          if (totalAssigned - 1 < minStaff) {
            penalty += 50;
          } else {
            penalty += 1;
          }
        }
        return penalty;
      };

      if (preferredDate && scoreDate(preferredDate) === 0) {
        offSet.add(preferredDate);
      } else {
        // Look for a zero-conflict day in the same week (e.g., Sunday or public holiday)
        let bestDate = preferredDate ?? weekDates[0];
        let bestScore = scoreDate(bestDate);

        for (const d of weekDates) {
          const s = scoreDate(d);
          if (s < bestScore) {
            bestScore = s;
            bestDate = d;
          }
        }

        offSet.add(bestDate);
        if (preferredDate && bestDate !== preferredDate) {
          preferenceNotes.set(
            entryKey(preferredDate, emp.id),
            `Preferred weekly off (${preferredDate}) shifted to ${bestDate} to preserve client coverage`
          );
        }
      }
    }

    chosenOffDate.set(emp.id, offSet);
  }

  // Build entries
  const entries: Record<string, RosterEntry> = {};

  for (const dateStr of dates) {
    const isHoliday = holidayDates.has(dateStr);

    for (const emp of dataset.employees) {
      const key = entryKey(dateStr, emp.id);
      const leave = getEmployeeLeaveOnDate(emp, dateStr);
      const allocs = empAllocations.get(emp.id) ?? [];

      if (leave) {
        entries[key] = {
          date: dateStr,
          employeeId: emp.id,
          status: leave.type,
          assignedWork: [],
          isManualOverride: false,
          note: leave.reason,
        };
        continue;
      }

      if (chosenOffDate.get(emp.id)?.has(dateStr)) {
        entries[key] = {
          date: dateStr,
          employeeId: emp.id,
          status: 'WEEKLY_OFF',
          assignedWork: [],
          isManualOverride: false,
        };
        continue;
      }

      // Determine active work on this date
      const activeWork: AssignedWork[] = [];
      for (const a of allocs) {
        const brand = brandMap.get(a.brandId);
        const rule = ruleMap.get(`${a.brandId}::${a.processId}`);
        if (!brand || !rule) continue;
        if (isRuleOperatingOnDate(brand, rule, dateStr, holidayDates)) {
          activeWork.push(a);
        }
      }

      if (isHoliday && activeWork.length === 0) {
        entries[key] = {
          date: dateStr,
          employeeId: emp.id,
          status: 'PUBLIC_HOLIDAY',
          assignedWork: [],
          isManualOverride: false,
        };
        continue;
      }

      entries[key] = {
        date: dateStr,
        employeeId: emp.id,
        status: 'WORKING',
        assignedWork: activeWork,
        isManualOverride: false,
        note: preferenceNotes.get(key),
      };
    }
  }

  return validateRoster(dataset, month, entries);
}

/**
 * Validates any roster (generated or manually edited) and produces
 * coverage matrices, conflict diagnostics, and backup suggestions.
 */
export function validateRoster(
  dataset: RosterDataset,
  month: string,
  entries: Record<string, RosterEntry>
): GeneratedRoster {
  const dates = getMonthDates(month);
  const holidayDates = new Set(dataset.holidays.map((h) => h.date));
  const brandMap = new Map(dataset.brands.map((b) => [b.id, b]));
  const processMap = new Map(dataset.processes.map((p) => [p.id, p]));
  const empMap = new Map(dataset.employees.map((e) => [e.id, e]));

  const conflicts: Conflict[] = [];
  const coverage: BrandDayCoverage[] = [];

  let totalRequiredSlots = 0;
  let coveredSlots = 0;

  // 1. Validate brand/process coverage on every day
  for (const dateStr of dates) {
    for (const rule of dataset.rules) {
      const brand = brandMap.get(rule.brandId);
      const proc = processMap.get(rule.processId);
      if (!brand || !proc) continue;

      const required = isRuleOperatingOnDate(brand, rule, dateStr, holidayDates);
      const minStaff = getMinStaffForDate(rule, dateStr);

      if (!required) {
        coverage.push({
          date: dateStr,
          brandId: brand.id,
          processId: proc.id,
          required: false,
          minStaff: 0,
          assignedEmployeeIds: [],
          status: 'OFF_DAY',
        });
        continue;
      }

      // Find all WORKING employees covering this (brandId, processId) on dateStr
      const assignedIds: string[] = [];
      for (const emp of dataset.employees) {
        const entry = entries[entryKey(dateStr, emp.id)];
        if (!entry || entry.status !== 'WORKING') continue;
        const coversThis = entry.assignedWork.some(
          (w) => w.brandId === brand.id && w.processId === proc.id
        );
        if (coversThis) {
          assignedIds.push(emp.id);
        }
      }

      totalRequiredSlots += 1;
      let status: BrandDayCoverage['status'] = 'COVERED';

      if (assignedIds.length === 0) {
        status = 'GAP';
        const suggestions = findBackupSuggestions(
          dataset,
          entries,
          dateStr,
          brand,
          proc.id,
          new Set(assignedIds)
        );
        conflicts.push({
          id: `conf-gap-${dateStr}-${brand.id}-${proc.id}`,
          date: dateStr,
          severity: 'CRITICAL',
          type: 'COVERAGE_GAP',
          brandId: brand.id,
          processId: proc.id,
          title: `${brand.name} (${proc.code}) has no coverage`,
          description: `${brand.name} requires at least ${minStaff} ${proc.name} specialist(s) on ${dateStr}, but 0 are scheduled.`,
          requiredCount: minStaff,
          actualCount: 0,
          suggestions,
        });
      } else if (assignedIds.length < minStaff) {
        status = 'UNDERSTAFFED';
        const suggestions = findBackupSuggestions(
          dataset,
          entries,
          dateStr,
          brand,
          proc.id,
          new Set(assignedIds)
        );
        conflicts.push({
          id: `conf-under-${dateStr}-${brand.id}-${proc.id}`,
          date: dateStr,
          severity: 'CRITICAL',
          type: 'INSUFFICIENT_STAFF',
          brandId: brand.id,
          processId: proc.id,
          title: `${brand.name} (${proc.code}) understaffed (${assignedIds.length}/${minStaff})`,
          description: `${brand.name} requires ${minStaff} specialist(s) for ${proc.name} on ${dateStr}, but only ${assignedIds.length} scheduled.`,
          requiredCount: minStaff,
          actualCount: assignedIds.length,
          suggestions,
        });
      } else {
        coveredSlots += 1;
      }

      coverage.push({
        date: dateStr,
        brandId: brand.id,
        processId: proc.id,
        required: true,
        minStaff,
        assignedEmployeeIds: assignedIds,
        status,
      });
    }

    // 2. Validate per-employee constraints on dateStr
    for (const emp of dataset.employees) {
      const entry = entries[entryKey(dateStr, emp.id)];
      if (!entry) continue;

      const approvedLeave = getEmployeeLeaveOnDate(emp, dateStr);
      if (approvedLeave && entry.status === 'WORKING') {
        conflicts.push({
          id: `conf-leave-${dateStr}-${emp.id}`,
          date: dateStr,
          severity: 'CRITICAL',
          type: 'LEAVE_CONFLICT',
          employeeId: emp.id,
          title: `${emp.name} scheduled during approved ${approvedLeave.type.replace('_', ' ')}`,
          description: `${emp.name} has an approved ${approvedLeave.type.toLowerCase()} (${approvedLeave.reason}) on ${dateStr}, but is marked WORKING.`,
          suggestions: [],
        });
      }

      if (entry.status !== 'WORKING' && entry.assignedWork.length > 0) {
        conflicts.push({
          id: `conf-offwork-${dateStr}-${emp.id}`,
          date: dateStr,
          severity: 'CRITICAL',
          type: 'OVERLAPPING_ASSIGNMENT',
          employeeId: emp.id,
          title: `${emp.name} has active brand work while ${entry.status.replace('_', ' ')}`,
          description: `${emp.name} is marked ${entry.status} on ${dateStr} but still has ${entry.assignedWork.length} assigned process(es).`,
          suggestions: [],
        });
      }

      if (entry.status === 'WORKING') {
        const distinctBrands = new Set(entry.assignedWork.map((w) => w.brandId));
        if (distinctBrands.size > emp.maxConcurrentBrands) {
          conflicts.push({
            id: `conf-overload-${dateStr}-${emp.id}`,
            date: dateStr,
            severity: 'WARNING',
            type: 'OVERLAPPING_ASSIGNMENT',
            employeeId: emp.id,
            title: `${emp.name} exceeds max concurrent brands (${distinctBrands.size}/${emp.maxConcurrentBrands})`,
            description: `${emp.name} is covering ${distinctBrands.size} brands on ${dateStr}, above their limit of ${emp.maxConcurrentBrands}.`,
            suggestions: [],
          });
        }

        if (entry.note && entry.note.includes('Preferred weekly off')) {
          conflicts.push({
            id: `conf-pref-${dateStr}-${emp.id}`,
            date: dateStr,
            severity: 'WARNING',
            type: 'PREFERENCE_OVERRIDDEN',
            employeeId: emp.id,
            title: `${emp.name} preferred weekly off shifted`,
            description: entry.note,
            suggestions: [],
          });
        }
      }
    }
  }

  const criticalConflicts = conflicts.filter((c) => c.severity === 'CRITICAL').length;
  const warnings = conflicts.filter((c) => c.severity === 'WARNING').length;
  const coveragePercent =
    totalRequiredSlots === 0
      ? 100
      : Math.round((coveredSlots / totalRequiredSlots) * 1000) / 10;

  // Verify empMap reference isn't unused
  void empMap;

  return {
    month,
    entries,
    conflicts,
    coverage,
    generatedAt: `${month}-01T00:00:00.000Z`,
    stats: {
      totalRequiredSlots,
      coveredSlots,
      coveragePercent,
      criticalConflicts,
      warnings,
    },
  };
}

/**
 * Assigns a backup employee to cover a specific (date, brandId, processId)
 * and re-validates the roster immediately.
 */
export function applyBackupAssignment(
  dataset: RosterDataset,
  roster: GeneratedRoster,
  dateStr: string,
  employeeId: string,
  brandId: string,
  processId: string
): GeneratedRoster {
  const key = entryKey(dateStr, employeeId);
  const existing = roster.entries[key];
  const updatedEntries = { ...roster.entries };

  const currentWork = existing?.assignedWork ?? [];
  const alreadyHas = currentWork.some(
    (w) => w.brandId === brandId && w.processId === processId
  );

  const brandName =
    dataset.brands.find((b) => b.id === brandId)?.name ?? brandId;

  updatedEntries[key] = {
    date: dateStr,
    employeeId,
    status: 'WORKING',
    assignedWork: alreadyHas
      ? currentWork
      : [...currentWork, { brandId, processId }],
    isManualOverride: true,
    note: `Assigned as backup coverage for ${brandName}`,
  };

  return validateRoster(dataset, roster.month, updatedEntries);
}
