# Story 5.2: Affichage du Dépôt sur la Vue Semaine (Issue #5)

**Status:** ready-for-dev
**Epic:** 5 - Refonte de la Planification (Issues #4 & #5)
**Story ID:** 5.2

## 📖 Story Requirements

**User Story:**
As a Utilisateur,
I want garder un œil sur mon Dépôt pendant que je planifie sur la Semaine,
So that je glisse-dépose sans changer d'écran.

**Acceptance Criteria (BDD):**
- **Given** la vue Semaine
- **Then** le Dépôt (backlog) reste visible sur le côté (desktop) ou accessible via un tiroir/modal fluide (mobile).
- Le glisser-déposer d'une tâche du Dépôt vers un jour de la semaine sauvegarde l'affectation (`plannedDayId`).
- L'interface est responsive : côte-à-côte sur desktop, tiroir sur mobile.
- Les composants de liste de tâches acceptent un formatage générique (anticipation du polymorphisme des routines, Epic 6).
- Les critères de la Story A.1 ont été reportés : responsive desktop/mobile, contrôles explicites, formatage générique.

## 🏢 Business Context & Value
Actuellement, pour planifier sa semaine, l'utilisateur doit faire des allers-retours fastidieux entre l'onglet Dépôt et l'onglet Semaine. Afficher le Dépôt directement sur la Vue Semaine permet un glisser-déposer (Drag & Drop) fluide et supprime la friction de planification hebdomadaire, accomplissant ainsi la promesse de charge mentale allégée.

## 📋 Tasks / Subtasks
- [ ] Mettre à jour `WeekView.test.jsx` (TDD) pour tester la présence du Dépôt et la mécanique de Drag & Drop vers un jour/bloc.
- [ ] Dans `WeekView.jsx`, ajouter la requête Dexie pour récupérer les `inboxTasks` (tâches non assignées).
- [ ] Intégrer l'affichage du Dépôt dans le rendu de `WeekView.jsx`, en réutilisant le composant `TaskCard`.
- [ ] Implémenter la mécanique de Drag & Drop pour permettre l'affectation d'une tâche du Dépôt vers un `plannedDayId` (et optionnellement `timeBlockId`). Gérer un état `isSubmitting` pour empêcher les écritures concurrentes.
- [ ] Dans `WeekView.css`, créer un layout responsive : Dépôt affiché sur le côté (ex: CSS Grid) sur Desktop, et via un tiroir (drawer) ou un bouton flottant ouvrant une modale fluide sur Mobile.
- [ ] S'assurer que le rendu global de la page reste propre à l'impression (export), en masquant éventuellement le Dépôt lors de l'impression (`@media print`).
- [ ] Tester manuellement sur un navigateur mobile simulé pour valider le comportement du tiroir/modale et les hitboxes (44x44px).

## 🛠 Developer Context & Technical Guardrails

### Fichiers impactés (UPDATE)

- **`src/components/WeekView.jsx`**
  - **Current state :** Affiche uniquement la liste des jours et de leurs blocs.
  - **What this story changes :** Introduit le panneau Dépôt et la logique de glisser-déposer.
  - **What must be preserved :** La fonctionnalité d'impression (export PDF), la navigation temporelle (Story 5.1).

- **`src/components/WeekView.css`**
  - **What this story changes :** Ajout des classes pour le layout responsive côte-à-côte (desktop) et tiroir/modale (mobile).

### Architecture Compliance (Non-Negotiable)

- **AD-7 (Concurrence et Sécurité d'Écriture) :** Toute mutation (Drop) DOIT être entourée d'un bloc `try/catch` et protégée par un état `isSubmitting` pour bloquer les événements concurrents (le drag-and-drop rapide peut déclencher des doublons).
- **Amnésie Bienveillante :** Le Drag & Drop est un simple déplacement, pas un clonage.

### Framework & Library Constraints
- **React 19:** Utiliser des Hooks fonctionnels standards.
- **Styling:** CSS Vanilla uniquement (pas de Tailwind). Le tiroir mobile ne doit pas utiliser de bibliothèque externe lourde ; un simple panneau en CSS transition / HTML `<dialog>` est privilégié.
- **Composant Partagé:** Réutiliser `TaskCard` pour l'affichage des tâches, tout comme c'est le cas dans `TodayView.jsx`.

### Testing Requirements (TDD)
- Les composants modifiés doivent être couverts par Vitest + `@testing-library/react`.
- Utiliser `fake-indexeddb` pour mocker Dexie.

### Previous Story Intelligence
- **Leçons de la Story 3.1 (`TodayView.jsx`) :** La mécanique de Drag & Drop y a déjà été implémentée avec succès. Vous devez reprendre la même approche : le composant `TaskCard` accepte des props `draggable`, `onDrop`, et `onDragOver`. L'état `hoveredBlockId` peut être utilisé pour donner un retour visuel lors du survol. 
- Ne réinventez pas la roue pour le Drag & Drop : regardez comment `assignTask` et `assignOptions` sont passés à `TaskCard` dans `TodayView`.

### Git Intelligence Summary
Les modifications récentes et en cours (Epic 4 - Sauvegarde) illustrent la rigueur sur l'utilisation des variables d'état `isSubmitting...` lors d'actions asynchrones avec Dexie pour prévenir les erreurs de concurrence. Continuez d'appliquer scrupuleusement l'invariant **AD-7**.

### Project Context Reference
- **NFR2 / Action Item ouvert :** "Établir et appliquer un mini-runbook de vérification navigateur réel". Le glisser-déposer sur mobile depuis un tiroir peut être bloqué par le comportement natif du navigateur s'il n'est pas bien implémenté. Soyez extrêmement vigilant sur les événements tactiles (`pointer-events`).
- L'A11Y tactile (zones de clic 44x44px min) est requise pour tout bouton d'ouverture/fermeture du tiroir sur mobile.

---
**Completion Note:** Ultimate context engine analysis completed - comprehensive developer guide created.
