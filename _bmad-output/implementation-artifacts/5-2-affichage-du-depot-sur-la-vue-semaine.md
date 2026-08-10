---
baseline_commit: b26892f1d94b397532dd3078d595bd9ed97c4140
---

# Story 5.2: Affichage du Dépôt sur la Vue Semaine (Issue #5)

**Status:** done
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
- Round de correctifs de revue (voir Change Log 2026-08-02) : `oxlint`, `vitest run` (suite complète, 177 tests, +4 nouveaux) et `vite build` passent sans régression.
- Vérification de finalisation (revue adversariale Blind Hunter sur ce round de correctifs) : 4 des 10 findings mineurs relevés ont donné lieu à des patchs triviaux (voir Change Log ci-dessous) ; suite complète repassée à 178 tests (+1), `oxlint` et `vite build` toujours au vert.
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
- `src/setupTests.js` (modifié — round de correctifs de revue)

## 📝 Change Log
- 2026-08-02 : Affichage du Dépôt sur la Vue Semaine (panneau desktop côte-à-côte / tiroir mobile en `<dialog>`), affectation par glisser-déposer (jour ou plage précise) et par sélecteur accessible, garde `isSubmitting` (AD-7), Dépôt masqué à l'impression. Story 5.2 passée en statut "review".
- 2026-08-02 : Correctifs de revue (voir `spec-5-2-corrections-findings-revue.md`) — parité A11Y du sélecteur accessible, visibilité du message d'erreur dans le tiroir mobile, garde anti double-clic sur `showModal`, fermeture du tiroir fantôme au redimensionnement desktop. 1 finding rejeté (faux positif), 4 différés au total dans `deferred-work.md` (2 nouveaux constats de cette revue + 2 gaps pré-existants déjà connus, reconfirmés ici). Story 5.2 repassée en statut "review".
- 2026-08-07 : Finalisation — vérification (tests/lint/build) puis revue adversariale Blind Hunter du round de correctifs ci-dessus. 4 findings corrigés en patch trivial (voir "Review Findings (finalisation, 2026-08-07)" ci-dessous), 1 rejeté (bruit). Quelques précisions de documentation appliquées au passage (note Debug Log, formulation du commentaire du polyfill `showModal`). `spec-5-2-corrections-findings-revue.md` n'avait jamais été généré (session précédente interrompue par une erreur API) ; régénéré ici. Statut confirmé "review" — la vérification tactile réelle (NFR2) reste le seul blocage ouvert avant "done".
- 2026-08-07 : Clôture — Story 5.2 passée en statut "done" sur décision explicite de Sylvain, **gap NFR2 assumé** : la vérification tactile réelle sur appareil physique (mini-runbook `runbook-verification-navigateur-mobile.md`, toujours vide) n'a pas été faite. L'action item NFR2 reste ouvert dans `sprint-status.yaml` (action_items), découplé de cette story — sa complétion ne rouvrira pas la 5.2 mais devra être tracée séparément si un bug tactile réel est découvert.

### Review Findings
- [x] [Review][Patch] Sélecteur accessible incomplet (Rupture de parité A11Y) [src/components/WeekView.jsx:198-208] — corrigé : `assignOptions` ajoute une option « jour entier » (`dropKeyFor(plannedDay.id)`, sans bloc) par jour planifié, en plus des plages horaires ; sans ça le sélecteur clavier n'offrait aucune alternative au glisser-déposer sur un jour sans plage (ou pire, ne se rendait pas du tout, cf. `assignOptions?.length > 0` dans `TaskCard.jsx`).
- [x] [Review][Patch] Message d'erreur masqué par le tiroir sur mobile [src/components/WeekView.jsx:281] — corrigé : un `<dialog>` ouvert via `showModal()` vit dans le top layer natif, donc rien en dehors de lui ne peut apparaître visuellement au-dessus. Le bandeau d'erreur (`errorBanner`) est maintenant rendu à l'intérieur du tiroir en contexte mobile et à l'extérieur en contexte desktop (miroir du ternaire déjà utilisé pour `depotList`), jamais les deux à la fois.
- [x] [Review][Patch] Crash de l'application sur double-clic du bouton Dépôt [src/components/WeekView.jsx:165] — corrigé : `showModal()` lève `InvalidStateError` si le `<dialog>` est déjà ouvert (comportement spec, absent du polyfill jsdom jusqu'ici — resserré dans `setupTests.js` pour permettre un test de régression réel). `openDepot` vérifie désormais `!depotDialogRef.current.open` avant d'appeler `showModal()`.
- [x] [Review][Patch] Modal fantôme lors du redimensionnement (Mobile → Desktop) [src/components/WeekView.jsx:51] — corrigé : nouveau `useEffect` qui ferme le `<dialog>` dès que `isDesktopDepot` passe à `true`, pour éviter qu'un tiroir resté ouvert (rendant le reste de la page inerte) ne bloque le panneau desktop nouvellement affiché après un redimensionnement/rotation.
- [x] [Review][Reject] Statut 'inbox' conservé après planification [src/components/WeekView.jsx:156] — **faux positif** : `status` est un simple indicateur d'achèvement (`'inbox'` = non terminée / `'completed'` = terminée, cf. `TaskCard.jsx:73`), pas un indicateur d'emplacement. Le filtrage du Dépôt utilise l'index composé `[status+plannedDayId]` : dès que `plannedDayId` change, la tâche sort du Dépôt quel que soit `status`. Comportement identique et déjà en place dans `TodayView.jsx` (`assignTask` n'y touche pas non plus `status`) — aucune régression, rien à corriger.
- [x] [Review][Defer] Erreurs silencieuses lors de mutations Dexie [src/components/WeekView.jsx:156] — différé : `db.tasks.update()` ne vérifie pas le nombre de lignes modifiées (0 si la tâche a été supprimée entre-temps). Risque théorique identique à celui déjà différé pour `TodayView.jsx` ("risque théorique hors scope pour une PWA locale mono-utilisateur") ; corriger uniquement `WeekView.jsx` créerait une incohérence avec son jumeau `TodayView.jsx` qui a le même gap assumé. Voir `deferred-work.md`.
- [x] [Review][Defer] Style visuel du message d'erreur insuffisant [src/components/WeekView.css] — différé : `.week-view__error` reprend **verbatim** le style minimal déjà utilisé de façon identique dans `TodayView.css`, `ConfigurationView.css` et `PlanningView.css` (pattern systémique, pas une régression de cette story). Le corriger uniquement ici casserait la cohérence visuelle avec les 3 autres vues ; une passe de design globale sur les bandeaux d'erreur dépasse le cadre de ce patch. Voir `deferred-work.md`.
- [x] [Review][Defer] Verrouillage silencieux de l'interface (isSubmitting) [src/components/WeekView.jsx:150] — deferred, pre-existing
- [x] [Review][Defer] Permanence de l'état d'erreur [src/components/WeekView.jsx:88-102] — deferred, pre-existing

### Review Findings (finalisation, 2026-08-07)
- [x] [Review][Patch] `deferred-work.md` incomplet : 2 des 4 findings `[Review][Defer]` ci-dessus pointent vers ce fichier mais n'y étaient pas — corrigé, les deux entrées manquantes (erreurs silencieuses Dexie, style visuel du message d'erreur) ajoutées à la section correspondante.
- [x] [Review][Patch] Frame vide possible sur la fermeture du tiroir fantôme (Mobile → Desktop) [src/components/WeekView.jsx] — corrigé : l'effet de fermeture passe de `useEffect` à `useLayoutEffect` pour fermer le `<dialog>` avant la peinture du navigateur, plutôt qu'au tick suivant (le contenu du tiroir se démonte déjà au même rendu que le passage en desktop) ; garde `?.open` ajoutée au passage pour ne pas appeler `close()` sans raison à chaque montage déjà en largeur desktop.
- [x] [Review][Patch] Incohérence de formatage entre l'option "jour entier" et les options de plage horaire du sélecteur accessible [src/components/WeekView.jsx] — corrigé : `${dayLabel} (jour entier)` remplacé par `${dayLabel} · Jour entier`, même séparateur `·` que les options de plage.
- [x] [Review][Patch] Couverture de test insuffisante sur l'option "jour entier" (seul un jour sans plage était testé) et sur la fermeture du tiroir fantôme (seul `dialog.open === false` était vérifié, pas que le panneau desktop prend réellement le relais) [src/components/WeekView.test.jsx] — corrigé : nouveau test pour un jour avec plage (ordre jour-entier puis plage vérifié) et assertion ajoutée sur le contenu du panneau desktop après redimensionnement.
- [x] [Review][Reject] Numéros de ligne obsolètes dans les entrées `[Review]` ci-dessus après application des correctifs — **bruit** : ces entrées sont un journal d'audit au moment de la revue, pas des liens vivants ; le même pattern (lignes non réajustées après correctif) existe déjà sur les stories précédentes (ex. 5.1, 4.3).
