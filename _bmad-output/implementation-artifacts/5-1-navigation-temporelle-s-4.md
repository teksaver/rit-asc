---
baseline_commit: b174a8892be0acc6e8fe693df67eab1ea1a41bbe
---

# Story 5.1: Navigation Temporelle S+4 (Issue #4)

**Status:** done
**Epic:** 5 - Refonte de la Planification (Issues #4 & #5)
**Story ID:** 5.1

## 📖 Story Requirements

**User Story:**
As a Utilisateur,
I want naviguer dans le futur (jusqu'à 4 semaines) sur ma vue Semaine,
So that je peux préparer mon planning mensuel.

**Acceptance Criteria (BDD):**
- **Given** je suis sur la vue Semaine **When** je clique sur « Semaine suivante » / « Semaine précédente » **Then** la grille des sept jours de la semaine cible est **calculée à l'affichage**.
- **Given** un jour de la semaine affichée qui n'a pas de `PlannedDay` en base **Then** ce jour apparaît vide et **aucune écriture n'est déclenchée** par la navigation (invariant **AD-2 — Planification Manuelle Isolée**).
- Des contrôles de navigation explicites (boutons ou sélecteur de date) sont présents et respectent la hitbox 44×44 px.
- La navigation vers l'avant fonctionne sans friction jusqu'à **au moins S+4**.
- **Given** je suis sur la semaine courante **Then** le contrôle « Semaine précédente » est désactivé : la navigation vers le passé n'est pas proposée. Un bouton « Aujourd'hui » permet de revenir à la semaine courante depuis n'importe quelle semaine future.
- Les composants de liste de tâches acceptent un formatage générique (anticipation du polymorphisme des routines, Epic 6).

## 🏢 Business Context & Value
L'application ne permettait jusqu'à présent de visualiser que la semaine courante. Permettre de naviguer dans les semaines suivantes est indispensable pour préparer des événements à moyen terme ou reporter des tâches sur la fin du mois. L'interaction doit rester très fluide et lisible. 
**Décision produit (2026-07-28) :** L'outil repose sur l'amnésie bienveillante — il ne confronte jamais l'utilisateur à ses semaines écoulées et à ce qui n'y a pas été fait. La navigation vers le passé est donc intentionnellement bloquée.

## 📋 Tasks / Subtasks
- [x] Dans `WeekView.jsx`, introduire un état local (ex: `baseDateISO`) pour gérer la semaine affichée au lieu de fixer `toISODate(new Date())`. Utiliser `addDays` de `weekRange.js` pour calculer les dates futures.
- [x] Ajouter des boutons de contrôle "Précédent", "Aujourd'hui" et "Suivant" dans l'en-tête de la vue (`week-view__header`), avec des cibles tactiles adaptées (44x44px min).
- [x] Implémenter la borne passée : désactiver le bouton "Précédent" si on est sur la semaine courante.
- [x] Implémenter la limite S+4 : désactiver le bouton "Suivant" si on est à 4 semaines (ou plus) dans le futur.
- [x] S'assurer que les requêtes `useLiveQuery` (Dexie) se mettent à jour automatiquement avec les nouvelles bornes (`mondayISO`, `sundayISO`) via `getWeekRange`.
- [x] Préparer les listes de tâches pour un formatage générique (composants de liste).
- [x] Écrire/Mettre à jour les tests unitaires (TDD) pour `WeekView.test.jsx` afin de valider le blocage du bouton "Précédent" sur la semaine courante, la limite à S+4, et l'absence d'écriture en base.
- [x] Vérifier que l'export (`window.print()`) imprime bien la semaine actuellement affichée.

### Review Findings
- [x] [Review][Patch] Gestion du focus à la désactivation (A11Y) — Décision : Déplacer le focus sur l'en-tête (h2). — fixed: `<h2>` rendu focusable (`tabIndex={-1}` + ref), et un `useEffect` rapatrie le focus dessus quand le bouton actif (Précédent/Suivant/Aujourd'hui) vient de se désactiver suite au clic, au lieu de laisser le focus se perdre sur `<body>`.
- [x] [Review][Patch] Abstraction formatTaskLabel — Décision : Créer un vrai composant React (<TaskListItem>). — fixed: extraction de `src/components/TaskListItem.jsx` (composant `<TaskListItem task={task} />` qui rend le `<li>`), remplace `formatTaskLabel` aux deux points d'appel (tâches de bloc, tâches orphelines), même convention que `<TaskCard>`/`TaskList.jsx`.
- [x] [Review][Patch] Transition CSS inopérante sur le hover [src/components/WeekView.css] — fixed: `transition: background 0.2s ease` remplacé par `transition: filter 0.2s ease` sur `.week-view__nav-button`/`.week-view__today-button`, cohérent avec le `filter: brightness()` réellement utilisé au `:hover`.
- [x] [Review][Patch] Duplication CSS boutons de navigation [src/components/WeekView.css] — fixed: règles communes (`border`, `border-radius`, tailles 44px, couleurs, `cursor`, `transition`, `:hover`, `:disabled`, `:focus-visible`) fusionnées sur le sélecteur groupé `.week-view__nav-button, .week-view__today-button`, seules les propriétés réellement distinctes (centrage icône vs padding/`font-size`) restent séparées.
- [x] [Review][Patch] Bug logique (Égalité stricte) au changement de jour [src/components/WeekView.jsx] — fixed: `todayISO` était recalculé en dur (`toISODate(new Date())`) sans se rafraîchir si le composant restait monté à cheval sur minuit, figeant les bornes `isCurrentWeek`/`isMaxWeek`. Ajout du hook `useTodayISO()` (même filet de sécurité que `TodayView` : `setTimeout` planifié à minuit+5s + réécoute `visibilitychange`), qui recalcule et actualise `todayISO` de façon fiable.

### Review Findings (round 2 — revue adversariale + edge-case, 2026-07-30)
- [x] [Review][Patch] Duplication de `useTodayISO`/`millisecondsUntilNextMidnight` entre `WeekView.jsx` et `TodayView.jsx` [src/components/WeekView.jsx, src/components/TodayView.jsx] — fixed: extraction vers `src/hooks/useTodayISO.js`, importé par les deux composants ; élimine aussi le risque de couverture de test asymétrique entre les deux copies.
- [x] [Review][Patch] Bornes lues depuis une fermeture de rendu potentiellement obsolète (`goToPreviousWeek`/`goToNextWeek`) [src/components/WeekView.jsx] — fixed: le clamp (semaine courante / S+4) est désormais évalué à l'intérieur de l'updater fonctionnel de `setBaseDateISO` (relit `previous`, pas `mondayISO` capturé au rendu), ce qui empêche tout dépassement de borne si deux clics s'exécutaient avant qu'un re-rendu ne commite.
- [x] [Review][Patch] `goToToday` sans garde-fou contrairement à ses handlers frères [src/components/WeekView.jsx] — fixed: même clamp interne à l'updater ajouté ; élimine un état de focus « collé » (ref jamais réinitialisée) si le bouton était actionné alors que déjà désactivé.
- [x] [Review][Patch] `TaskListItem` sans test dédié, alors que tous les autres composants du projet en ont un [src/components/TaskListItem.jsx] — fixed: ajout de `TaskListItem.test.jsx`.
- [x] [Review][Patch] Modèle de réactivité mixte (bornes live vs position figée) non documenté [src/components/WeekView.jsx] — fixed: commentaire ajouté en tête de `WeekView()` expliquant que c'est délibéré (AD-2).
- [x] [Review][Defer] Transition CSS inopérante sur `.week-view__export` [src/components/WeekView.css] — même bug que celui corrigé sur les nouveaux boutons de nav, mais pré-existant depuis la story 4.1 (fichier non touché par cette story) ; loggé dans `deferred-work.md`.
- [x] [Review][Reject] `TaskListItem` sans garde `null`/`undefined` sur `task` — inatteignable : les tableaux `blockTasks`/`orphanTasks` sont toujours dérivés de tâches Dexie réelles, jamais `null`/`undefined`, mêmes garanties que l'ancien `formatTaskLabel(task)`.
- [x] [Review][Reject] Centrage vertical manquant sur `.week-view__today-button` après la déduplication CSS — vérifié faux en navigateur réel (Playwright) : le rendu natif du bouton centre déjà le texte, capture d'écran à l'appui ; même comportement que `.week-view__export` qui n'a jamais eu de règle de centrage explicite.
- [x] [Review][Reject] Fuite potentielle de fake timers si l'assertion du test minuit échoud avant `vi.useRealTimers()` — déjà neutralisé par le `afterEach` global de `WeekView.test.jsx` qui appelle `vi.useRealTimers()` inconditionnellement après chaque test.
- [x] [Review][Reject] Absence d'`aria-describedby` expliquant le motif de désactivation (borne S+4 vs passé bloqué) — hors périmètre : seule la hitbox 44×44 est spécifiée par les AC.
- [x] [Review][Reject] Staleness possible des `useLiveQuery` indépendantes pendant une navigation rapide — l'état `isLoading` (dérivé de `plannedDays === undefined`, etc.) bloque déjà le rendu du contenu tant qu'une requête est en vol ; aucune paire semaine/données incohérente possible.
- [x] [Review][Reject] Absence de signal visuel au changement de jour (semaine affichée qui « devient » passée sans bannière) — contredit intentionnellement la décision produit « amnésie bienveillante » (Business Context) : l'outil ne confronte jamais activement l'utilisateur à ses semaines écoulées.
- [x] [Review][Reject] Référence « issue #4 » non résolvable dans le commentaire `MAX_WEEKS_FORWARD` — convention déjà établie du projet, reprend l'intitulé de la story elle-même (« Story 5.1 ... (Issue #4) »).
- [x] [Review][Reject] Tests utilisant `fireEvent.click` sur des boutons `disabled` (jsdom ne bloque pas nativement, contrairement à un vrai navigateur) — comportement réel déjà validé par une vérification Playwright (Chromium) menée dans ce round, en plus des tests unitaires.

## 🛠 Developer Context & Technical Guardrails

### Fichiers impactés (UPDATE)

- **`src/components/WeekView.jsx`**
  - **Current state :** Fixe la plage via `getWeekRange(toISODate(new Date()))` à l'initialisation. Les `useLiveQuery` en dépendent.
  - **What this story changes :** Rend la date de référence dynamique via les boutons de navigation.
  - **What must be preserved :** La logique de rendu des blocs et des tâches, ainsi que le support d'impression, doivent rester intacts.

- **`src/services/weekRange.js`**
  - **Current state :** Fournit `addDays`, `getWeekRange`, `toISODate`.
  - **What to use :** Utilisez `addDays(currentISO, 7)` et `addDays(currentISO, -7)` pour naviguer d'une semaine à l'autre.

### Architecture Compliance (Non-Negotiable)

- **AD-2 (Planification Manuelle Isolée) :** La navigation est **purement calculatoire**. L'application ne génère jamais de `PlannedDay` de façon autonome. Lorsque l'utilisateur navigue vers S+1, la grille des jours est calculée et affichée mais le jour reste vide s'il n'y a pas d'entrée `PlannedDay` dans Dexie. **Ne déclenchez aucune écriture en base (Dexie) lors du clic sur les boutons de navigation.**
- **AD-6 (Manipulation des Dates) :** Utilisez impérativement les helpers de `weekRange.js` basés sur `Intl.DateTimeFormat('en-CA')`. Évitez les objets `Date` natifs quand un helper ISO existe, et n'ajoutez ni `moment` ni `date-fns`.

### Framework & Library Constraints
- **React 19:** Hooks standard (useState, useMemo).
- **Styling:** Ne pas rajouter de Tailwind. Utiliser le CSS Vanilla dans `WeekView.css`. Assurez-vous que les boutons de navigation respectent l'A11Y tactile (min-width/min-height de 44px).
- **Testing:** `fake-indexeddb` est requis dans les tests pour `useLiveQuery`.

### Git Intelligence Summary
Les modifications récentes sur `WeekView` (Story 4.1) ont stabilisé l'export d'impression (media queries print). Assurez-vous que le composant de navigation que vous ajoutez est masqué lors de l'impression (ex: `.week-view__nav { display: none; }` dans `@media print`).

### Project Context Reference
- L'interface doit conserver son esthétique zen (pas de rouge alarmant) et son comportement fluide. L'état désactivé des boutons (Précédent sur la semaine courante) doit être clair visuellement (opacité réduite, cursor not-allowed).

---
**Completion Note:** Ultimate context engine analysis completed - comprehensive developer guide updated with product decisions from 2026-07-28.

## 🧑‍💻 Dev Agent Record

### Implementation Plan
- Remplacé la borne fixe `getWeekRange(toISODate(new Date()))` de `WeekView.jsx` par un état local `baseDateISO` (initialisé sur aujourd'hui). Les `useLiveQuery` dépendent déjà de `mondayISO`/`sundayISO` dérivés de cet état : naviguer ne fait donc que recalculer la plage affichée et re-lire Dexie, sans jamais y écrire (AD-2).
- Bornes calculées à partir de `currentMondayISO` (semaine réelle du jour) et `maxMondayISO = addDays(currentMondayISO, 4 * 7)` (S+4). `isCurrentWeek`/`isMaxWeek` pilotent l'état `disabled` des boutons « Semaine précédente » / « Semaine suivante », avec un garde-fou redondant dans les handlers (no-op si hors bornes).
- Ajout de 3 boutons dans l'en-tête : chevrons gauche/droite (lucide-react) encadrant le `<h2>` existant (texte de l'en-tête inchangé, donc rétro-compatible avec les tests existants), et bouton « Aujourd'hui » (désactivé lui aussi sur la semaine courante, pour éviter un clic sans effet).
- CSS : nouvelles classes `.week-view__nav-button` / `.week-view__today-button` calquées sur `.week-view__export` (cible tactile 44×44 min, focus-visible, état `:disabled` opacité réduite/`cursor: not-allowed`, pas de rouge). Ajoutées à la règle `@media print` existante aux côtés de `.week-view__export` pour rester masquées à l'impression (le `<h2>` reste visible).
- AC "formatage générique" : extraction d'une fonction `formatTaskLabel(task)` utilisée aux deux endroits où un titre de tâche est rendu (tâches d'un bloc, tâches orphelines). Elle renvoie aujourd'hui simplement `task.title` mais centralise le point d'extension pour le polymorphisme des routines (Epic 6) sans introduire d'abstraction supplémentaire non requise par cette story.

### Debug Log
- Aucun blocage rencontré. `oxlint` et `vitest run` (suite complète, 153 tests) passent sans régression.
- Vérification manuelle navigateur (Playwright headless, `npm run dev` + clics réels) : blocage correct de « Semaine précédente » sur la semaine courante, activation après navigation, désactivation de « Semaine suivante » exactement à S+4, retour à la semaine courante via « Aujourd'hui », aucune erreur console. Captures d'écran produites (semaine courante et S+4) confirment le rendu visuel et le style désactivé.
- **Round patches de revue (2026-07-30) :** `oxlint` et `vitest run` (suite complète, 157 tests, +4 nouveaux) passent sans régression. Nouvelle vérification navigateur réelle (Playwright headless, installé pour cette session) sur le build actuel (aujourd'hui = 2026-07-30, semaine du 27/07 au 02/08) : le focus se déplace bien sur l'en-tête `<h2>` après un clic qui désactive « Semaine précédente » et après avoir atteint S+4, `getComputedStyle` confirme `transition-property: filter` sur les boutons de navigation, aucune erreur console. Le test du rafraîchissement à minuit (`vi.useFakeTimers`/`vi.setSystemTime`/`vi.advanceTimersByTimeAsync`) s'est révélé sensible au flush React post-timer fake ; stabilisé avec `vi.waitFor` sur l'assertion finale (même pattern que les tests de saut de cycle dans `App.test.jsx`).
- **Round 2 — revue adversariale + edge-case (2026-07-30) :** deux sous-agents (Blind Hunter / Edge Case Hunter) lancés en parallèle sur le diff complet depuis `baseline_commit`. Triage : 5 patches appliqués, 1 finding différé (pré-existant, `.week-view__export`), 8 findings rejetés (détail dans « Review Findings (round 2) » ci-dessus). Point notable détecté en vérification navigateur réelle : ma première implémentation du rapatriement de focus lisait `document.activeElement` à l'intérieur du `useEffect`, mais un vrai navigateur (contrairement à jsdom) retire le focus (`blur` vers `<body>`) dès que React commite l'attribut `disabled`, avant que l'effet ne s'exécute — le check échouait donc toujours en pratique. Corrigé en capturant l'élément actif de façon synchrone dans le handler de clic (avant le `setState`), pas dans l'updater ni dans l'effet. `oxlint` et `vitest run` (159 tests, +2 nouveaux) passent sans régression ; `TodayView` revérifié en navigateur réel après extraction du hook partagé (aucune régression, date du jour correcte, aucune erreur console).

### Completion Notes
- Toutes les tâches de la story sont complètes et testées (unitaire + vérification navigateur réelle).
- Les 6 AC de la story sont couvertes : calcul à l'affichage sans écriture Dexie, absence d'écriture pour un jour vide, contrôles 44×44, navigation fluide jusqu'à S+4, blocage du passé avec retour via « Aujourd'hui », formatage générique des listes de tâches.
- Aucune nouvelle dépendance NPM ajoutée (lucide-react était déjà une dépendance du projet, utilisée pour les chevrons de navigation).
- **Round patches de revue :** les 5 findings de revue sont résolus (focus A11Y sur désactivation, `<TaskListItem>` remplace `formatTaskLabel`, transition CSS corrigée, CSS des boutons de navigation dédupliqué, rafraîchissement fiable de « aujourd'hui » à minuit via `useTodayISO()`). 4 nouveaux tests ciblés ajoutés (3 sur la gestion du focus, 1 sur le changement de jour).
- **Round 2 :** hook `useTodayISO` partagé entre `WeekView`/`TodayView` (élimine la duplication + l'asymétrie de couverture de test), clamp de bornes déplacé dans les updaters fonctionnels (élimine un dépassement théorique sous double-clic rapide), `TaskListItem.test.jsx` ajouté, 1 test de régression ajouté (clic sur bouton déjà désactivé sans effet résiduel sur la navigation suivante).

## 📁 File List
- `src/components/WeekView.jsx` (modifié)
- `src/components/WeekView.css` (modifié)
- `src/components/WeekView.test.jsx` (modifié)
- `src/components/TaskListItem.jsx` (ajouté)
- `src/components/TaskListItem.test.jsx` (ajouté)
- `src/components/TodayView.jsx` (modifié — utilise le hook `useTodayISO` partagé)
- `src/hooks/useTodayISO.js` (ajouté)

## 📝 Change Log
- 2026-07-28 : Ajout de la navigation temporelle S+4 sur `WeekView` (boutons Précédent/Aujourd'hui/Suivant, bornage semaine courante → S+4, formatage générique des listes de tâches). Story 5.1 passée en statut "review".
- 2026-07-30 : Application des 5 patches de revue — focus A11Y rapatrié sur l'en-tête à la désactivation d'un bouton de navigation, extraction de `<TaskListItem>`, correction de la transition CSS inopérante, déduplication du CSS des boutons de navigation, correction du bug de bascule à minuit via `useTodayISO()`.
- 2026-07-30 : Round 2 (revue adversariale + edge-case) — extraction de `useTodayISO` vers un hook partagé (`TodayView` migré), clamp de navigation déplacé dans les updaters fonctionnels, correction du garde-fou manquant sur `goToToday`, ajout de `TaskListItem.test.jsx`. 1 finding pré-existant différé (`.week-view__export`), 8 rejetés après vérification.

## Suggested Review Order

**Navigation temporelle (état, bornes, clamp)**

- Bornes réactives (`useTodayISO`) vs position figée (`baseDateISO`) — le point de design à saisir en premier.
  [`WeekView.jsx:27`](../../src/components/WeekView.jsx#L27)

- Clamp de navigation déplacé dans l'updater fonctionnel (`previous`, pas la fermeture de rendu) pour rester correct sous double-clic rapide.
  [`WeekView.jsx:65`](../../src/components/WeekView.jsx#L65)

**Rafraîchissement fiable de « aujourd'hui » (hook partagé)**

- Hook extrait de `TodayView` : `setTimeout` à minuit+5s + réécoute `visibilitychange`, corrige le bug de bascule à minuit.
  [`useTodayISO.js:12`](../../src/hooks/useTodayISO.js#L12)

- `TodayView` migré sur le hook partagé au lieu de sa propre copie — élimine la duplication et l'asymétrie de test.
  [`TodayView.jsx:25`](../../src/components/TodayView.jsx#L25)

**Gestion du focus A11Y à la désactivation**

- Élément actif capturé de façon synchrone au clic (pas dans l'updater ni l'effet) : un vrai navigateur blur déjà le bouton avant que l'effet ne s'exécute.
  [`WeekView.jsx:65`](../../src/components/WeekView.jsx#L65)

- Comparaison des bornes commitées d'un rendu à l'autre pour ne rapatrier le focus que si le contrôle actif vient réellement de se désactiver.
  [`WeekView.jsx:82`](../../src/components/WeekView.jsx#L82)

**Extraction `<TaskListItem>` (formatage générique des listes de tâches)**

- Composant dédié qui rend le `<li>`, remplace `formatTaskLabel` aux deux points d'appel.
  [`TaskListItem.jsx:1`](../../src/components/TaskListItem.jsx#L1)

- Point d'appel : tâches d'un bloc horaire.
  [`WeekView.jsx:251`](../../src/components/WeekView.jsx#L251)

**CSS (transition + déduplication)**

- Règles communes fusionnées sur le sélecteur groupé ; transition retargetée sur `filter` (cohérente avec le `:hover` réel).
  [`WeekView.css:29`](../../src/components/WeekView.css#L29)

**Peripherals**

- Tests de régression pour le focus A11Y, le clamp de navigation, et la bascule à minuit.
  [`WeekView.test.jsx:246`](../../src/components/WeekView.test.jsx#L246)

- Test dédié pour `<TaskListItem>` (convention systématique du projet).
  [`TaskListItem.test.jsx:1`](../../src/components/TaskListItem.test.jsx#L1)
