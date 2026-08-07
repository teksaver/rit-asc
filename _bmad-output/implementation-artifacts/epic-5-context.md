# Epic 5 Context: Refonte de la Planification (Issues #4 & #5)

<!-- Compiled from planning artifacts. Edit freely. Regenerate with compile-epic-context if planning docs change. -->

## Goal

Turn the Week view into the real cockpit for weekly planning: it must let the user see far enough ahead to plan a month, without ever losing sight of the Depot (backlog). This is Level 1 / Critical — without it, the Sunday-evening planning session (the tool's core promise) is blocked. The epic closes the two gaps reported by real-world testing: no way to browse future weeks, and no way to see/drag tasks from the Depot while looking at the Week view.

## Stories

- Story 5.1: Navigation Temporelle S+4 (Issue #4)
- Story 5.2: Affichage du Dépôt sur la Vue Semaine (Issue #5)
- Story 5.3: Assignation d'une Journée Type depuis la Vue Semaine

## Requirements & Constraints

- The user must be able to browse forward at least 4 weeks from the current week to plan ahead; navigation controls must be explicit (buttons or date picker), not implicit gestures.
- The Depot must be directly visible/reachable from the Week view to enable drag-and-drop weekly scheduling — no screen switching required.
- The app is a responsive PWA: layouts must adapt across mobile, tablet, and desktop, and work fully offline (local-first, IndexedDB).
- All interactive zones (including navigation controls) must have a minimum 44×44px hitbox.
- Touch gestures (drag-and-drop, swipe) must never interfere with baseline actions like tapping a button or a checkbox.
- Text contrast and Dynamic Type support must be preserved in any new UI.

## Technical Decisions

- **AD-2 (Planification Manuelle Isolée) governs navigation:** browsing future/current weeks is purely computational — the grid for a given week is calculated at render time. It must never create a `PlannedDay` as a side effect of navigation; a day with no existing `PlannedDay` simply renders empty.
- **Backward navigation is intentionally absent:** the current week is the earliest reachable point. This is a deliberate product decision (reversible) tied to "amnésie bienveillante" — the tool never confronts the user with unfinished past weeks. A "Today" control returns to the current week from any future week.
- Dates must be handled via native ISO APIs (e.g. `Intl.DateTimeFormat('en-CA')` for deterministic `YYYY-MM-DD` in local timezone) — no heavy date libraries, to avoid timezone/DST drift (AD-6).
- Assigning a task to a day is a write to `TASK.plannedDayId` (drag-and-drop from Depot to a day in the week grid).
- Assigning a Day Template to a date instantiates its Time Blocks into local storage as a new `PlannedDay`; this write only happens on an explicit user action, never autonomously (AD-2), and must work on future weeks reached via Story 5.1's navigation.
- Any Dexie write introduced here needs an `isBusy`/`isSubmitting` UI guard plus a schema-level uniqueness constraint (AD-7) to prevent duplicate writes from rapid taps or concurrent tabs.
- Task-list components built for the Week view should accept generic/polymorphic item formatting, anticipating routine clones that Epic 6 will introduce later — avoid hard-coding assumptions that only plain tasks appear in a day.
- Story 5.3 retires the standalone "Planification" tab/screen (`PlanningView.jsx` from Story 2.2): its day-template assignment capability, including week duplication, must be fully preserved but re-exposed from the Week view. No functionality may be lost in the move.

## UX & Interaction Patterns

- **Desktop:** Depot displayed side-by-side with the Week grid. **Mobile:** Depot reachable via a fluid drawer/modal, not a full navigation away from the week.
- Drag-and-drop is the primary interaction for moving a task from the Depot onto a specific day.
- Voice/tone stays non-punitive: no red "late" badges, no vocabulary implying failure, even for weeks with unplanned days.
- Information architecture returns to **4 tabs** after this epic: Aujourd'hui, Semaine, Dépôt, Configuration — the Week view becomes the single entry point for both weekly scheduling and Day Template assignment.

## Cross-Story Dependencies

- Story 5.3 (Day Template assignment from Week view) strictly depends on Story 5.1: it must work on the future weeks that 5.1's navigation makes reachable.
- Story 5.3 also depends on Story 5.2's Week-view/Depot layout work being in place, since both features live on the same screen and share its responsive (desktop side-by-side / mobile drawer) structure.
- Story 5.3 absorbs and must not regress functionality currently owned by the separate Planification tab (Story 2.2), including week duplication.
- The generic list-item formatting introduced in Story 5.1 is a forward dependency for Epic 6 (routines/Day Templates engine), which will render routine clones through the same components.
