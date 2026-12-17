import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_MONTH, SAMPLE_DATASET } from '../data/sampleDataset.ts';
import {
  applyBackupAssignment,
  entryKey,
  generateMonthlyRoster,
  getDayOfWeek,
  isRuleOperatingOnDate,
  validateRoster,
} from './scheduler.ts';

describe('Sample Dataset & Scheduler Engine', () => {
  it('meets team size and 80/20 brand staffing structure', () => {
    assert.ok(SAMPLE_DATASET.employees.length >= 30, 'Should have >= 30 employees');
    assert.equal(SAMPLE_DATASET.pods.length, 4);

    const employeesPerBrand = new Map<string, Set<string>>();
    for (const al of SAMPLE_DATASET.allocations) {
      const set = employeesPerBrand.get(al.brandId) ?? new Set();
      set.add(al.employeeId);
      employeesPerBrand.set(al.brandId, set);
    }

    let singleEmpBrands = 0;
    let multiEmpBrands = 0;
    for (const b of SAMPLE_DATASET.brands) {
      const count = employeesPerBrand.get(b.id)?.size ?? 0;
      if (count === 1) singleEmpBrands++;
      else if (count >= 2) multiEmpBrands++;
    }

    assert.equal(singleEmpBrands, 16);
    assert.equal(multiEmpBrands, 4);
  });

  it('respects brand and process operating calendar overrides', () => {
    const holidaySet = new Set(SAMPLE_DATASET.holidays.map((h) => h.date));
    const luxeGlow = SAMPLE_DATASET.brands.find((b) => b.id === 'br-17')!;
    const csRule = SAMPLE_DATASET.rules.find(
      (r) => r.brandId === 'br-17' && r.processId === 'proc-cs'
    )!;
    const ndrRule = SAMPLE_DATASET.rules.find(
      (r) => r.brandId === 'br-17' && r.processId === 'proc-ndr'
    )!;

    // 2026-12-20 is a Sunday, 2026-12-25 is Christmas (public holiday)
    assert.equal(getDayOfWeek('2026-12-20'), 0);
    assert.equal(isRuleOperatingOnDate(luxeGlow, csRule, '2026-12-20', holidaySet), true);
    assert.equal(isRuleOperatingOnDate(luxeGlow, csRule, '2026-12-25', holidaySet), true);
    assert.equal(isRuleOperatingOnDate(luxeGlow, ndrRule, '2026-12-20', holidaySet), false);
    assert.equal(isRuleOperatingOnDate(luxeGlow, ndrRule, '2026-12-25', holidaySet), false);
  });

  it('generates monthly roster, detects single-resource gaps, and resolves with backup', () => {
    const roster = generateMonthlyRoster(SAMPLE_DATASET, DEFAULT_MONTH);
    assert.equal(Object.keys(roster.entries).length, SAMPLE_DATASET.employees.length * 31);
    assert.ok(roster.conflicts.length > 0, 'Should detect realistic conflicts');

    // emp-5 (GlowAura) has planned leave on 2026-12-14 -> should create a COVERAGE_GAP
    const glowGap = roster.conflicts.find(
      (c) =>
        c.date === '2026-12-14' &&
        c.brandId === 'br-1' &&
        c.type === 'COVERAGE_GAP'
    );
    assert.ok(glowGap, 'GlowAura should have a coverage gap on 2026-12-14');
    assert.ok(glowGap.suggestions.length > 0, 'Should suggest backup candidates');

    // Apply top backup suggestion and verify that specific gap is resolved
    const backup = glowGap.suggestions[0];
    const updated = applyBackupAssignment(
      SAMPLE_DATASET,
      roster,
      '2026-12-14',
      backup.employeeId,
      'br-1',
      'proc-cs'
    );
    const stillGap = updated.conflicts.find(
      (c) =>
        c.date === '2026-12-14' &&
        c.brandId === 'br-1' &&
        c.processId === 'proc-cs' &&
        c.type === 'COVERAGE_GAP'
    );
    assert.equal(stillGap, undefined);
  });

  it('flags manual override scheduling an employee during approved leave', () => {
    const roster = generateMonthlyRoster(SAMPLE_DATASET, DEFAULT_MONTH);
    const key = entryKey('2026-12-14', 'emp-5');
    const tampered = {
      ...roster.entries,
      [key]: {
        ...roster.entries[key],
        status: 'WORKING' as const,
        assignedWork: [{ brandId: 'br-1', processId: 'proc-cs' }],
        isManualOverride: true,
      },
    };
    const validated = validateRoster(SAMPLE_DATASET, DEFAULT_MONTH, tampered);
    const leaveConflict = validated.conflicts.find(
      (c) => c.date === '2026-12-14' && c.employeeId === 'emp-5' && c.type === 'LEAVE_CONFLICT'
    );
    assert.ok(leaveConflict, 'Should flag LEAVE_CONFLICT when working on approved leave');
  });
});
