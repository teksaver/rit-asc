---
baseline_commit: b26892f1d94b397532dd3078d595bd9ed97c4140
---

# Story 5.2: Affichage du Dépôt sur la Vue Semaine (Issue #5)

**Status:** review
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
- [x] Mettre à jour `WeekView.test.jsx` (TDD) pour tester la présence du Dépôt et la mécanique de Drag & Drop vers un jour/bloc.
- [x] Dans `WeekView.jsx`, ajouter la requête Dexie pour récupérer les `inboxTasks` (tâches non assignées).
- [x] Intégrer l'affichage du Dépôt dans le rendu de `WeekView.jsx`, en réutilisant le composant `TaskCard`.
- [x] Implémenter la mécanique de Drag & Drop pour permettre l'affectation d'une tâche du Dépôt vers un `plannedDayId` (et optionnellement `timeBlockId`). Gérer un état `isSubmitting` pour empêcher les écritures concurrentes.
- [x] Dans `WeekView.css`, créer un layout responsive : Dépôt affiché sur le côté (ex: CSS Grid) sur Desktop, et via un tiroir (drawer) ou un bouton flottant ouvrant une modale fluide sur Mobile.
- [x] S'assurer que le rendu global de la page reste propre à l'impression (export), en masquant éventuellement le Dépôt lors de l'impression (`@media print`).
- [x] Tester manuellement sur un navigateur mobile simulé pour valider le comportement du tiroir/modale et les hitboxes (44x44px). — fait via Playwright headless (viewport 390×844 + 1280×900) ; **la vérification tactile réelle sur un appareil physique reste à faire par Sylvain via le mini-runbook** (`runbook-verification-navigateur-mobile.md`), jsdom/Playwright souris ne simulant pas le geste tactile long-press.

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

## 🧑‍💻 Dev Agent Record

### Implementation Plan
- **Clé composite de dépose `${plannedDayId}::${timeBlockId}`** (`dropKeyFor`) : nécessaire car les blocs horaires appartiennent à un `dayTemplate`, pas à un jour précis — le même `timeBlockId` peut apparaître sur plusieurs jours de la semaine s'ils partagent le même modèle. `data-time-block` porte cette clé composite sur chaque `<li>` jour ET chaque `<li>` bloc (imbriqués) ; `resolveDropTarget` de `TaskCard` (`closest('[data-time-block]')`) résout naturellement vers le bloc le plus proche si survolé, ou vers le jour (clé à suffixe vide) si la dépose ne touche aucun bloc — sans aucune modification de `TaskCard.jsx`.
- `assignTask(taskId, dropKey)` (nouveau dans `WeekView.jsx`) parse cette clé et réutilise le même chemin pour le drag & drop (`onDrop`) et le sélecteur accessible (`onAssign`/`assignOptions`), comme dans `TodayView`. Garde `isSubmitting`/`try-catch` (AD-7).
- `draggable` du `TaskCard` du Dépôt est branché sur `hasAnyPlannedDay` (pas sur `assignOptions.length`) : un jour planifié sans aucune plage horaire reste une cible de dépose valide (affectation `plannedDayId` seule), alors que `assignOptions` (le repli clavier) ne liste que les plages existantes.
- **Un seul rendu du Dépôt à la fois** (panneau desktop OU tiroir mobile `<dialog>`, jamais les deux) via un nouveau hook `useMediaQuery('(min-width: 720px)')` (`src/hooks/useMediaQuery.js`, calqué sur `useTodayISO`). Sans ça, les mêmes `<TaskCard>` seraient montées deux fois simultanément (aside + dialog masqué en CSS), produisant des `id` de `<select>` dupliqués (HTML invalide, casse `<label htmlFor>`). jsdom n'implémentant pas `matchMedia`, le hook retombe sur `false` en test (un seul rendu, celui du tiroir) — pas de stub nécessaire.
- Tiroir mobile en `<dialog>` natif (`showModal()`/`close()` via `ref`), déjà supporté par le polyfill jsdom existant dans `setupTests.js` (ajouté pour `ConfigurationView`).
- CSS : `.week-view__body` passe en grid 2 colonnes (`1fr 280px`) à partir de 720px, `.week-view__depot-panel` masqué par défaut et réaffiché par la media query. **Piège rencontré et corrigé :** la règle de base `display: none` du panneau avait été écrite après le bloc `@media`, donc gagnait toujours la cascade (spécificité égale, ordre de fichier) — le panneau restait invisible même en largeur desktop. Corrigé en replaçant la déclaration de base avant la media query (repéré via capture d'écran Playwright, pas par les tests jsdom qui n'exécutent pas les media queries CSS).

### Debug Log
- `oxlint` et `vitest run` (suite complète, 173 tests, +6 nouveaux) passent sans régression.
- Vérification navigateur réelle (Playwright headless, `npx --no-install playwright`, déjà en cache local — aucune nouvelle dépendance ajoutée) :
  - Desktop (1280×900) : panneau Dépôt visible à droite de la grille, tâche créée via l'onglet Dépôt apparaît bien dans le panneau de la Vue Semaine.
  - Mobile (390×844) : bouton flottant « Ouvrir le Dépôt » visible, tiroir fermé par défaut (`dialog.open === false`), s'ouvre au clic (`dialog.open === true`) avec la tâche affichée, se ferme via le bouton « Fermer le Dépôt ». Aucune erreur console.
  - Bug de cascade CSS détecté et corrigé pendant cette vérification (voir Implementation Plan).

### Completion Notes
- Les 5 AC de la story sont couvertes : Dépôt visible desktop (côte-à-côte)/mobile (tiroir), affectation `plannedDayId` (+ `timeBlockId` optionnel) par glisser-déposer sauvegardée en base, responsive desktop/mobile, réutilisation de `TaskCard`/formatage générique, critères reportés de la Story A.1.
- Alternative accessible (clavier/lecteur d'écran) au glisser-déposer : sélecteur « Affecter à » listant toutes les plages de la semaine affichée (tous jours confondus), même mécanique que `TodayView`.
- Aucune nouvelle dépendance npm ajoutée au projet (Playwright utilisé en ad hoc depuis le cache local `npx`, jamais ajouté à `package.json`).
- **Vérification manuelle tactile réelle en attente** (cf. tâche 7 et action item NFR2) : la simulation souris/viewport ne remplace pas un vrai geste tactile long-press sur écran. À faire par Sylvain via `npm run dev:lan` + le mini-runbook avant de considérer le blocage NFR2 définitivement levé pour cette story.

## 📁 File List
- `src/components/WeekView.jsx` (modifié)
- `src/components/WeekView.css` (modifié)
- `src/components/WeekView.test.jsx` (modifié)
- `src/hooks/useMediaQuery.js` (ajouté)

## 📝 Change Log
- 2026-08-02 : Affichage du Dépôt sur la Vue Semaine (panneau desktop côte-à-côte / tiroir mobile en `<dialog>`), affectation par glisser-déposer (jour ou plage précise) et par sélecteur accessible, garde `isSubmitting` (AD-7), Dépôt masqué à l'impression. Story 5.2 passée en statut "review".
