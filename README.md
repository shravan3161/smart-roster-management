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
The data model separates **organizational structure**, **client requirements**, and **individual availability** so changes to one never require rewriting the others:
- **Operational Pods & Pod Leads:** Employees and brands are grouped into pods, each overseen by a designated pod lead. This establishes clear ownership and a natural boundary for finding backup coverage.
- **Employees:** Each employee has a pod assignment, role, process skills, a weekly-off pattern (fixed or rotating), a preferred off day, a limit on concurrent brands, and a record of approved leaves, comp-offs, or unavailability.
- **Brands & Process Rules:** A brand defines a default operating calendar (365-day, daily except public holidays, or Sundays and public holidays off). Because different processes within the same brand can have different SLAs, each brand–process pair can override that calendar and specify minimum staffing—including higher requirements on specific days of the week.
- **Resource Allocations:** A flexible many-to-many mapping connects employees to specific brand–process pairs, supporting both single-resource brands (one person handling multiple processes) and multi-employee brands (shared or separate processes).

### 2. How does your system generate a roster and determine whether it satisfies the required constraints?
Roster creation uses a **two-stage deterministic pipeline**:
1. **Schedule Generation:** Approved leaves, comp-offs, and brand operating calendars are locked in first as non-negotiable constraints. For each week of the selected month, the scheduler evaluates each employee's preferred or rotating weekly-off day against the brands they support. If taking that day off would break client coverage and a conflict-free day exists in the same week (such as a Sunday or public holiday on a non-365 brand), the weekly off is automatically shifted and logged as a preference override.
2. **Independent Validation:** Rather than assuming a generated (or manually edited) roster is valid, a separate validation pass checks every required brand–process slot against its minimum staffing rule and every employee day against approved leaves and workload limits. Any violation is surfaced explicitly as a critical conflict or warning—never hidden.

### 3. How did you handle the difference between single-resource brands and brands with multiple employees?
The scheduler evaluates how removing an employee on a given day affects remaining coverage for each brand–process they support:
- **Single-resource brands (~80% of accounts):** There is no built-in redundancy. On schedules with Sundays and public holidays off, the employee's weekly off aligns naturally with the brand's non-operating days. On 365-day single-resource brands, the employee still receives their mandatory weekly off, and the system explicitly flags the resulting gap and recommends available backups.
- **Multi-employee brands (~20% of accounts):** Weekly offs are staggered across team members so minimum staffing is preserved on normal days, while peak days with higher staffing requirements are protected.

### 4. What happens when an employee manages all processes for a brand but is unavailable on a required working day?
Because that employee is the sole point of coverage, every process they own for that brand drops to zero coverage on the affected day(s). The validation engine immediately flags a critical coverage gap for each impacted brand–process and ranks eligible backup candidates—prioritizing employees in the same pod, with the required process skill, who are not on leave and have spare brand capacity. The operations manager can assign a backup in one click and watch the gap clear immediately.

### 5. How does your system handle conflicting requirements or insufficient staffing?
Requirements are separated into **mandatory constraints** (client operating calendars, minimum staffing, approved leaves/comp-offs) and **soft preferences** (preferred weekly-off days).
- When a preference conflicts with required client coverage, client coverage wins and the manager sees a warning explaining the shift.
- When mandatory requirements cannot be met with the assigned headcount (such as simultaneous leaves or a 365-day single-resource brand), the system surfaces critical insufficient-staffing or coverage-gap alerts with exact required vs. scheduled counts and suggested backups.

### 6. Which parts of the process did you automate, and which did you leave under human control? Why?
- **Automated:** Monthly calendar expansion, holiday and leave blocking, conflict-minimizing weekly-off placement, full-schedule validation, and ranking backup candidates.
- **Human Control:** Final approval of backup assignments, manual shift overrides, and structural changes to teams, brands, or rules. In real operations, choosing *who* should cover an account involves client context, burnout awareness, and team dynamics that a manager should confirm rather than having the system silently reassign people.

### 7. If the company doubled its team and brand count, what would you change about your solution?
- **Persistence & Collaboration:** Move from browser-local storage to a relational database with role-based access, concurrent editing protection, and an audit trail of roster changes.
- **Global Optimization:** Replace greedy per-employee weekly-off placement with a server-side constraint solver (such as integer/constraint programming) to balance fairness, weekend distribution, and cross-brand load globally across 70+ employees.
- **UI Scalability:** Add virtualized grid rendering and server-side filtering so large multi-pod monthly tables remain fast and responsive.

### 8. If you had one additional week to work on this, what would you improve first?
1. **Fairness & Fatigue Tracking:** Track rolling weekend and holiday shifts worked per employee so weekly offs and backup duties are distributed equitably over time.
2. **Pod-Lead Approval Workflow:** Introduce `Draft → Pod Lead Review → Published` states so pod leads can sign off on their pod before the company-wide roster is finalized.
3. **Automated Shift-Swap Suggestions:** Propose two-way weekly-off swaps between teammates on multi-employee brands before pulling in floaters.
