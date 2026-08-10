# Epic 5 Context: Refonte de la Planification (Issues #4 & #5)

<!-- Compiled from planning artifacts. Edit freely. Regenerate with compile-epic-context if planning docs change. -->

## Goal

Turn the Week view into the real cockpit for weekly planning: the user must be able to look far enough ahead to plan a month without ever losing sight of the Depot (backlog), and must be able to structure those weeks — assigning Day Templates — from that same screen. This is Level 1 / Critical: without it, the Sunday-evening planning session that is the tool's core promise is blocked. The epic has since absorbed the two quality gaps that the planning docs mandate but no story owned — visual accessibility (contrast + Dynamic Type) and real cross-browser/cross-screen validation — plus a hygiene story on async submission state, so that the Week view is not just feature-complete but actually usable and reliable.

## Stories

<!-- Titres seuls, volontairement sans statut : `sprint-status.yaml` en est la source de vérité
     et un statut recopié ici se périme silencieusement. -->

- Story 5.1: Navigation Temporelle S+4 (Issue #4)
- Story 5.2: Affichage du Dépôt sur la Vue Semaine (Issue #5)
- Story 5.3: Chore — Assainissement des états de soumission et erreurs UI
- Story 5.4: Assignation d'une Journée Type depuis la Vue Semaine
- Story 5.5: Accessibilité Visuelle (Contrastes & Dynamic Type)
- Story 5.6: Validation de la Compatibilité Multi-Navigateurs et Écrans

## Requirements & Constraints

- Forward browsing of at least 4 weeks from the current week, driven by explicit controls (buttons or date picker), never by an implicit gesture alone.
- The Depot must stay visible or one gesture away from the Week grid so tasks can be dragged onto days without leaving the screen.
- Day Template assignment must be reachable from the Week view and must work on the future weeks navigation exposes.
- The product is a responsive, offline-capable PWA storing everything locally; every layout must hold from phone to desktop, and core flows (input, planning, drag & drop, swipe) must behave identically on Chrome, Safari, Firefox and Edge.
- **Accessibility floor (drives Story 5.5, applies to every story here):**
  - Text must meet WCAG AA contrast against its actual background; the visual language is dark text on light surfaces.
  - Font sizes must be expressed in relative units (`rem`/`em`) so the app inherits the OS/browser Dynamic Type or zoom setting; enlarging text must not break layout or truncate content.
  - Every interactive target — navigation controls, checkboxes, drag handles — needs a minimum 44×44 px hitbox.
  - Advanced touch gestures (drag & drop, swipe) must never steal a plain tap on a button or checkbox.
  - Emphasis and hierarchy come from size and weight, not from color alone — and never from alarm colors (see UX section).
- Async UI must stay unblockable: a failed local write must not leave a control permanently locked, and elements locked during a save must announce it (`aria-busy`).

## Technical Decisions

- **AD-2 (isolated manual planning) governs navigation:** a week's grid is computed at render time. Navigating must never create a `PlannedDay` as a side effect; a day with no stored `PlannedDay` simply renders empty. Instantiating a Day Template onto a date is a write, and it happens only on an explicit user action.
- **No backward navigation:** the current week is the earliest reachable point, a deliberate product decision tied to *amnésie bienveillante* (reversible if user feedback demands it). A "Today" control returns from any future week.
- **Dates (AD-6):** use native ISO APIs (e.g. `Intl.DateTimeFormat('en-CA')` for a deterministic local `YYYY-MM-DD`); no heavy date library, to avoid timezone/DST drift.
- **Writes (AD-7):** every Dexie write pairs a UI busy guard with a schema-level uniqueness constraint, so rapid taps or a second tab cannot produce duplicates. Busy guards must be scoped to the affected block or template, not to the whole view.
- **Storage boundary (AD-1):** business data lives in Dexie only; LocalStorage is limited to non-critical UI preferences. Any schema change is additive and versioned (AD-5).
- **Reactivity:** UI updates flow from reactive Dexie queries rather than manual refetch/state syncing.
- Task-list rendering in the Week view should accept generic/polymorphic item formatting, so Epic 6's routine clones can reuse the same components without special-casing.
- Retiring the standalone Planification screen must preserve all of its capability — week duplication included — re-exposed from the Week view.
- Complex business logic is written test-first (AD-8). Note that `jsdom` cannot validate real touch behaviour; drag & drop and swipe need verification on at least one real mobile browser.

## UX & Interaction Patterns

- **Desktop:** Depot side-by-side with the Week grid. **Mobile:** Depot in a fluid drawer/modal, never a full navigation away.
- Drag & drop is the primary way to move a task from the Depot onto a day; swipe-right opens enrichment, swipe-left closes it or returns an assigned task to the Depot.
- **Information architecture is exactly 4 tabs** — Aujourd'hui, Semaine, Dépôt, Configuration. The Week view becomes the single entry point for both weekly scheduling and Day Template assignment.
- Tone is non-punitive: no "late" wording, no red badges, no failure vocabulary, even for weeks left unplanned. Empty slots read as invitations ("Quartier libre"), not gaps.
- Visual language: calm, flat, generous spacing, soft rounded cards, desaturated accents; a single density for all screen sizes (no user-facing density setting). Red is reserved out of the palette for missed work — so error/contrast fixes must not introduce alarm colors as a side effect.

## Cross-Story Dependencies

- Story 5.4 depends on 5.1 (must work on the future weeks navigation reaches) and on 5.2's Week-view/Depot layout, since all three share one screen and its responsive structure. It also absorbs the Planification tab's behaviour without regression.
- Story 5.3 is a prerequisite for 5.4: it cleans up the submission-lock and error handling in the Week and Configuration views that Day Template assignment will build on.
- Story 5.5 touches shared stylesheets and design tokens, so it can conflict with any in-flight UI story; it is also the story that retroactively enforces the accessibility floor on work already delivered in 5.1 and 5.2.
- Story 5.6 retroactively covers a gap knowingly accepted when 5.2 was closed — real-device touch verification was deferred, not done. Its output is validated against the project's mobile-browser verification runbook.
- The generic list-item formatting from 5.1 is a forward dependency for Epic 6, which renders routine clones through the same components.
