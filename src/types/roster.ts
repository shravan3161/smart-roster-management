export type OperatingCalendarType =
  | '365_DAYS'
  | 'DAILY_EXCEPT_HOLIDAYS'
  | 'NO_SUNDAYS_NO_HOLIDAYS';

export type WeeklyOffPattern = 'FIXED' | 'ROTATING';

export type LeaveType = 'PLANNED_LEAVE' | 'COMP_OFF' | 'UNAVAILABLE';

export type ShiftStatus =
  | 'WORKING'
  | 'WEEKLY_OFF'
  | 'PUBLIC_HOLIDAY'
  | 'PLANNED_LEAVE'
  | 'COMP_OFF'
  | 'UNAVAILABLE';

export type ConflictSeverity = 'CRITICAL' | 'WARNING';

export type ConflictType =
  | 'COVERAGE_GAP'
  | 'INSUFFICIENT_STAFF'
  | 'OVERLAPPING_ASSIGNMENT'
  | 'LEAVE_CONFLICT'
  | 'PREFERENCE_OVERRIDDEN'
  | 'CROSS_BRAND_IMPACT';

export interface Pod {
  id: string;
  name: string;
  description: string;
  leadEmployeeId: string;
}

export interface ProcessDefinition {
  id: string;
  code: string;
  name: string;
  color: string;
}

export interface LeaveRecord {
  id: string;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  type: LeaveType;
  reason: string;
  approved: boolean;
}

export interface Employee {
  id: string;
  name: string;
  role: string;
  podId: string;
  isPodLead: boolean;
  weeklyOffPattern: WeeklyOffPattern;
  preferredOffDay: number; // 0 = Sun ... 6 = Sat
  skills: string[]; // process IDs
  maxConcurrentBrands: number;
  leaves: LeaveRecord[];
}

export interface Brand {
  id: string;
  name: string;
  podId: string;
  operatingCalendar: OperatingCalendarType;
  tier: 'STANDARD' | 'HIGH_TOUCH';
}

export interface BrandProcessRule {
  id: string;
  brandId: string;
  processId: string;
  operatingCalendarOverride?: OperatingCalendarType;
  minStaffRequired: number;
  daySpecificMinStaff?: Record<number, number>; // dayOfWeek (0-6) -> minStaff
}

export interface Allocation {
  id: string;
  employeeId: string;
  brandId: string;
  processId: string;
  isPrimary: boolean;
}

export interface PublicHoliday {
  id: string;
  date: string; // YYYY-MM-DD
  name: string;
}

export interface AssignedWork {
  brandId: string;
  processId: string;
}

export interface RosterEntry {
  date: string; // YYYY-MM-DD
  employeeId: string;
  status: ShiftStatus;
  assignedWork: AssignedWork[];
  isManualOverride: boolean;
  note?: string;
}

export interface BackupSuggestion {
  employeeId: string;
  employeeName: string;
  podId: string;
  samePod: boolean;
  hasProcessSkill: boolean;
  currentBrandLoad: number;
  reason: string;
}

export interface Conflict {
  id: string;
  date: string; // YYYY-MM-DD
  severity: ConflictSeverity;
  type: ConflictType;
  brandId?: string;
  processId?: string;
  employeeId?: string;
  title: string;
  description: string;
  requiredCount?: number;
  actualCount?: number;
  suggestions: BackupSuggestion[];
}

export interface BrandDayCoverage {
  date: string;
  brandId: string;
  processId: string;
  required: boolean;
  minStaff: number;
  assignedEmployeeIds: string[];
  status: 'COVERED' | 'UNDERSTAFFED' | 'GAP' | 'OFF_DAY';
}

export interface RosterDataset {
  pods: Pod[];
  processes: ProcessDefinition[];
  employees: Employee[];
  brands: Brand[];
  rules: BrandProcessRule[];
  allocations: Allocation[];
  holidays: PublicHoliday[];
}

export interface GeneratedRoster {
  month: string; // YYYY-MM
  entries: Record<string, RosterEntry>; // key: `${date}::${employeeId}`
  conflicts: Conflict[];
  coverage: BrandDayCoverage[];
  generatedAt: string;
  stats: {
    totalRequiredSlots: number;
    coveredSlots: number;
    coveragePercent: number;
    criticalConflicts: number;
    warnings: number;
  };
}
