# Smart Roster Management System

A browser-based, constraint-aware monthly roster management application for D2C customer experience and operations teams managing multiple brands, processes, and operational pods.

## Key Features
- **Team, Brand & Process Management (`34` Employees, `20` Brands, `4` Pods):** Pre-seeded with realistic ~80% single-resource brands and ~20% multi-employee brands (separate and overlapping processes), plus full in-app CRUD for employees, brands, process rules, allocations, and public holidays without code changes.
- **Client-Specific Working Rules:** Supports `365_DAYS`, `DAILY_EXCEPT_HOLIDAYS`, and `NO_SUNDAYS_NO_HOLIDAYS` calendars at both brand and per-process override levels, plus day-of-week minimum staffing rules.
- **Deterministic Monthly Roster Generation:** Distinguishes mandatory client coverage and approved leaves/comp-offs from employee weekly-off preferences. Automatically shifts conflicting preferred off days when a zero-conflict day exists in the same week, or flags explicit coverage gaps.
- **Conflict Detection & Ranked Backup Recommendations:** Identifies `COVERAGE_GAP`, `INSUFFICIENT_STAFF`, `LEAVE_CONFLICT`, `OVERLAPPING_ASSIGNMENT`, and `PREFERENCE_OVERRIDDEN` issues with one-click backup assignment from available pod/cross-pod specialists.
- **5 Stakeholder Views + Inline Editing:** Company-wide, Pod-wise, Brand-wise, Process-wise, and Employee-wise views, with click-to-edit cells and instant re-validation.
- **Post-Generation Change Simulation & CSV Export:** Simulate sudden unavailability or mid-month leave without rebuilding the entire roster, inspect the coverage impact, and export schedules to CSV.

---

## Local Setup

```bash
npm install
npm test        # Run scheduler & validation unit tests
npm run build   # Production build & type check
npm run dev     # Start local server at http://localhost:3000
```

No environment variables are required; state is seeded from `src/data/sampleDataset.ts` and persisted in `localStorage` (with a **Reset** button in the header).

---

## Tell Us How You Think (Section 8)

### 1. How did you model employees, brands, processes, pods, and their relationships?
The domain is modeled cleanly in `src/types/roster.ts` as normalized entities:
- **Pods & Pod Leads (`Pod`):** Group employees and brands into operational units (`Alpha`, `Beta`, `Gamma`, `Delta`), each referencing a `leadEmployeeId`.
- **Employees (`Employee`):** Store pod membership, `weeklyOffPattern` (`FIXED` or `ROTATING`), `preferredOffDay`, `skills` (process IDs), `maxConcurrentBrands`, and `leaves[]` (`PLANNED_LEAVE`, `COMP_OFF`, `UNAVAILABLE`).
- **Brands & Process Rules (`Brand`, `BrandProcessRule`):** A brand defines a default `operatingCalendar`, while `BrandProcessRule` models each `(brandId, processId)` pair with an optional `operatingCalendarOverride`, `minStaffRequired`, and `daySpecificMinStaff` (e.g., higher Monday/weekend staffing).
- **Allocations (`Allocation`):** A many-to-many join linking `(employeeId, brandId, processId)`—allowing 1 employee to handle multiple processes/brands or multiple employees to share a single process.

### 2. How does your system generate a roster and determine whether it satisfies the required constraints?
`generateMonthlyRoster` (`src/lib/scheduler.ts`) runs a deterministic two-stage pipeline:
1. **Calendar & Leave Resolution:** Approved leaves/comp-offs are locked first as hard constraints. For each week, the generator evaluates the employee's preferred/rotating weekly-off day against all active `(brand, process)` rules. If taking that day off breaks minimum coverage and another day in the same week has lower/zero conflict (e.g., a Sunday or public holiday), the weekly off is shifted and a `PREFERENCE_OVERRIDDEN` warning is logged.
2. **Validation Pass (`validateRoster`):** Independently checks every `(date, brand, process)` slot against `minStaffRequired` and every `(date, employee)` entry for leave conflicts, inactive-status work, or brand overload. It never silently hides invalid states—every shortfall becomes a structured `Conflict` with `CRITICAL` or `WARNING` severity.

### 3. How did you handle the difference between single-resource brands and brands with multiple employees?
In `generateMonthlyRoster`, each candidate off day is scored by checking `totalAssigned - 1 < minStaff`.
- For **multi-employee brands** (e.g., `UrbanKicks`, `PureBotanics`, `VoltGear`), weekly offs can be staggered across team members on non-peak days without dropping below `minStaffRequired`.
- For **single-resource brands** (`totalAssigned === 1`), on `NO_SUNDAYS_NO_HOLIDAYS` calendars the employee's Sunday off aligns naturally with the brand's off day. On `365_DAYS` single-resource brands (e.g., `VelvetMist`, `StridePro`, `ChargeX`), the employee still receives their mandatory weekly off, and the validator explicitly flags the resulting `COVERAGE_GAP` with ranked backup floaters/pod peers.

### 4. What happens when an employee manages all processes for a brand but is unavailable on a required working day?
When a single-resource employee is on `PLANNED_LEAVE`, `COMP_OFF`, or `UNAVAILABLE` (or takes a weekly off on a `365_DAYS` brand), all processes they own for that brand drop to `0/1` coverage. `validateRoster` immediately emits `CRITICAL` `COVERAGE_GAP` conflicts for each affected `(date, brand, process)` and runs `findBackupSuggestions` to rank eligible replacements (prioritizing same-pod availability, matching process skill, bench/low brand load, and no leave conflict). The manager can resolve the gap in one click from the Conflicts Drawer.

### 5. How does your system handle conflicting requirements or insufficient staffing?
Constraints are strictly tiered:
- **Hard Constraints:** Approved leaves/comp-offs, brand operating calendars, and minimum staffing.
- **Soft Constraints:** Employee `preferredOffDay`.
When a soft preference conflicts with mandatory client coverage, the scheduler overrides the preference if a better day exists in the week and logs a `WARNING`. When hard constraints conflict with available headcount (insufficient staffing), the system surfaces `INSUFFICIENT_STAFF` or `COVERAGE_GAP` `CRITICAL` alerts with exact counts (`actual/required`) and backup candidates.

### 6. Which parts of the process did you automate, and which did you leave under human control? Why?
- **Automated:** Monthly calendar expansion, leave/holiday blocking, weekly-off placement & conflict-minimizing shifts, full-matrix validation, and ranked backup candidate discovery.
- **Human Control:** Final approval of backup assignments, overriding shifts/allocations via inline cell editing, adding/removing brands/rules, and deciding how to handle `CRITICAL` gaps (e.g., pulling a floater vs. swapping a pod lead). Operational exceptions often involve client context that a manager should confirm before publishing.

### 7. If the company doubled its team and brand count, what would you change about your solution?
- Move state from client `localStorage` to a relational database (PostgreSQL via Prisma/Supabase) with optimistic locking and audit logs for roster edits.
- Run roster generation on the server (or background worker) and replace greedy weekly-off scoring with an **ILP/CP-SAT constraint solver** (e.g., OR-Tools) to optimize fairness and cross-brand load balancing globally across 70+ employees.
- Add virtualized table rendering for the Company-wide grid so 70+ rows × 31 columns stay 60fps.

### 8. If you had one additional week to work on this, what would you improve first?
1. **Multi-objective fairness scoring:** Track rolling monthly weekend/holiday work counts per employee to balance weekly offs fairly.
2. **Pod Lead Approval Workflow:** Draft -> Pod Lead Review -> Operations Manager Published states with diff history.
3. **Automated Swap Suggestions:** Suggest 2-way weekly-off swaps between employees on multi-resource brands before pulling in floaters.
