---
baseline_commit: 56a6b78296c349da6c544107d7e2d00311551592
---

# Story 5.6: Validation de la Compatibilité Multi-Navigateurs et Écrans

**Status:** review
**Epic:** 5
**Story ID:** 5.6

## Story Foundation
**As a** Utilisateur
**I want** que l'application fonctionne de manière fiable quel que soit mon navigateur ou la taille de mon écran
**So that** je peux l'utiliser aussi bien sur mon téléphone que sur mon ordinateur sans mauvaise surprise.

### Acceptance Criteria
- **Given** l'application **When** elle est ouverte sur Chrome, Safari, Firefox et Edge **Then** les fonctionnalités cœur (saisie, planification, drag & drop, swipe) se comportent de manière identique (PRD §4.1).
- **Given** l'application **When** elle est ouverte sur mobile, tablette et bureau **Then** la mise en page s'adapte sans perte de fonctionnalité, conformément au runbook `runbook-verification-navigateur-mobile.md`.
- Les interactions tactiles avancées (drag & drop, swipe) sont vérifiées sur au moins un navigateur mobile réel, pas seulement `jsdom` (limite documentée dans `project-context.md`).
- Les éléments différés identifiés dans les stories précédentes (`deferred-work.md`) liés à la responsivité et à la couverture de test multi-appareils sont corrigés.

### Business Context & Value
L'application cible une utilisation mobile-first mais doit pouvoir être exploitée sur tous les appareils pour assurer un suivi fluide des routines et de la planification sans friction, un pilier central pour réduire la charge mentale de l'utilisateur. Toute anomalie visuelle ou d'interaction (comme un débordement d'interface ou des éléments non testables) rompt cette promesse.

## 📋 Tasks / Subtasks
- [x] Mocker `window.matchMedia` dans `src/setupTests.js` pour permettre la simulation des media queries (`(min-width: 720px)`) dans les tests unitaires.
- [x] Écrire/étendre les tests unitaires dans `src/components/WeekView.test.jsx` pour couvrir spécifiquement la branche desktop (`isDesktopDepot === true`), garantissant que le Dépôt latéral et ses composants (y compris la bannière d'erreur) sont rendus correctement (couvre un finding de `deferred-work.md`).
- [x] Corriger le débordement horizontal de la barre d'onglets (Tab 1 à 4) sur mobile à 390px de large dans `src/App.css` (ex: utiliser `flex-wrap`, `overflow-x: auto`, ou un redimensionnement proportionnel) pour assurer la visibilité et l'accès à tous les onglets sans casser le scroll (couvre le finding issu de 5.5).
- [x] Auditer le code pour garantir l'absence de blocages natifs par `setPointerCapture` qui gênerait les clics natifs sur mobiles réels, selon les consignes `project-context.md`.
- [x] Vérifier et exécuter le protocole `runbook-verification-navigateur-mobile.md` pour valider les comportements de swipe et de drag-and-drop sur de véritables appareils (Chrome Android et Safari iOS).
- [x] Mettre à jour `deferred-work.md` pour retirer les éléments résolus (branche `WeekView` testée et débordement barre d'onglets corrigé).

### Review Follow-ups (AI)
- [x] [AI-Review] Corriger l'absorption du balayage droit (swipe) par la détection de pression longue sur les cartes `draggable` [src/components/TaskCard.jsx] — découvert lors de la vérification manuelle mobile de cette story.

## Developer Context

### Technical Requirements
- Le mock de `matchMedia` doit être robuste et permettre la surcharge de sa valeur de retour au sein des tests pour basculer facilement entre les états mobile (`false`) et desktop (`true`).
- Le fix CSS de la barre d'onglets ne doit introduire aucune troncature ni perte de hauteur ou d'accessibilité des cibles tactiles (hitboxes de 44x44px minimum).

### Architecture Compliance
- **NFR2 :** Compatibilité multi-navigateurs et écrans (PRD §4.1). L'application doit s'adapter à toutes les tailles sans perte de fonctionnalité.
- **NFR5 :** Cibles tactiles 44x44px obligatoires.
- Interdiction stricte de recourir à des dépendances tierces pour la gestion du responsive. Utilisation exclusive de CSS Vanilla.
- Respecter l'invariant de test `jsdom` : sachant que `jsdom` ne simule pas l'API Touch réelle, toute modification d'événements Pointer/Touch demande une validation manuelle.

### Library & Framework Requirements
- **Vitest & jsdom :** Utiliser les patterns natifs de tests de l'écosystème Vitest. Mocker les API navigateurs absentes de `jsdom` (ex. `matchMedia`).
- **React 19 :** Conserver l'utilisation des hooks fonctionnels.

### File Structure Requirements
Fichiers attendus pour modification :
- `src/App.css` (pour le correctif de la barre d'onglets)
- `src/setupTests.js` (pour configurer le mock `matchMedia`)
- `src/components/WeekView.test.jsx` (pour la nouvelle couverture de la branche desktop)
- `_bmad-output/implementation-artifacts/deferred-work.md` (pour marquer les items pris en compte)

### Testing Requirements
- **Tests TDD/ATDD :** Avant de toucher à `WeekView.jsx`, ajouter le test unitaire simulant `isDesktopDepot = true` qui échouera initialement ou révélera la lacune de couverture.
- La couverture (coverage) de `WeekView.jsx` doit augmenter et spécifiquement inclure l'état où le `<dialog>` n'est pas utilisé au profit du rendu desktop latéral.
- Une vérification manuelle via le runbook mobile doit être attestée dans le `Dev Agent Record` à la clôture de la story.

## Previous Story Intelligence
- La story 5.5 a révélé que la barre d'onglets débordait déjà du viewport (`scrollWidth` 543px) à 390px, rendant les onglets extrêmes difficilement accessibles.
- La revue de la story 5.3 a révélé que la branche desktop de `WeekView` (activée par `matchMedia('(min-width: 720px)')`) n'était exercée par absolument aucun test, car l'API n'est pas mockée.

## Git Intelligence Summary
Les commits récents montrent l'intégration réussie de fonctionnalités asynchrones transactionnelles (story 5.4 et correctifs 5.3) et la sécurisation des verrous. Ces changements ont renforcé la dépendance aux tests unitaires robustes, justifiant d'autant plus le comblement de la dette technique de test sur `WeekView`.

## Project Context Reference
Rappel de `project-context.md` :
- Les mutations Dexie doivent être sécurisées par blocs `try/catch` et `isSubmitting`.
- Interactions Tactiles : Le *Swipe-to-edit* ne doit **jamais** bloquer les clics natifs. Éviter `setPointerCapture`.
- Les cibles tactiles doivent faire 44x44px.

## Dev Agent Record

### Completion Notes

- `matchMedia` est mocké globalement dans `src/setupTests.js` (retombe sur `matches: false`, comme l'ancien fallback silencieux de `useMediaQuery`) ; les tests qui ont besoin de la branche desktop surchargent l'implémentation le temps du test puis la restaurent, à l'identique du pattern déjà utilisé dans `WeekView.test.jsx`.
- Deux tests ajoutés dans `WeekView.test.jsx` (describe « Compatibilité multi-écrans — branche desktop ») couvrent `isDesktopDepot === true` : rendu du Dépôt dans le panneau latéral (pas dans le tiroir mobile), et rendu de la bannière d'erreur hors du `<dialog>` en desktop. Comble le finding de la revue de 5.3 (`spec-5-3-corrections-findings-revue.md`).
- Débordement horizontal de la barre d'onglets (`App.css`) corrigé par `overflow-x: auto` scopé à `.app__nav` (+ `flex-shrink: 0` sur les boutons) plutôt que `flex-wrap`, pour garder une seule ligne et les hitboxes de 44px inchangées. Vérifié avec Playwright headless réel (jsdom ne calcule pas de mise en page) à 390px : `body.scrollWidth === body.clientWidth === 390` après le correctif (543px avant, cf. `deferred-work.md`), seule la barre d'onglets défile en interne, tous les onglets restent cliquables après défilement.
- Audit de `setPointerCapture` (`TaskCard.jsx`) : l'appel est déjà conditionné par `isInteractiveTarget(event)`, qui exclut `button, input, select, a, label, [role="checkbox"], [role="button"]` — jamais de capture sur un clic destiné à un contrôle interactif. Aucun changement de code nécessaire.
- **Vérification manuelle mobile réelle attestée par Sylvain** (runbook `runbook-verification-navigateur-mobile.md`, via `npm run dev:lan`) : `crypto.randomUUID` opérationnel en contexte sécurisé LAN, checkbox/checklist tactiles OK, drag & drop et responsive de la Vue Semaine OK, barre d'onglets plus de débordement, swipe OK (après le correctif ci-dessous).
- **Bug découvert pendant la vérification manuelle, corrigé dans cette story** : un balayage horizontal lent sur une carte `draggable` (tâche déjà assignée) pouvait se faire accaparer par le minuteur de pression longue (350ms) avant que le mode « swipe » ne soit tranché, empêchant l'ouverture du panneau d'enrichissement par balayage droit. Correctif dans `TaskCard.jsx` : le minuteur ne bascule en glisser-déposer que si le déplacement accumulé au moment de son déclenchement reste majoritairement vertical ou nul (`|deltaX| <= |deltaY|`), laissant la décision au balayage déjà engagé sinon. Reproduit et vérifié par un test à minuteurs simulés avant correctif (rouge), confirmé après (vert), puis re-testé et confirmé fonctionnel par Sylvain sur mobile réel.
- **Bug découvert pendant la vérification manuelle, hors périmètre NFR2, consigné pour véhicule dédié** : une tâche assignée puis marquée « terminée » puis retirée (swipe/« Retirer ») redevient invisible partout (ni Dépôt, ni journée) car son `status` reste `completed` alors que `plannedDayId` repasse à `UNASSIGNED_PLANNED_DAY_ID` — aucune requête (`[status+plannedDayId]` exige `status: 'inbox'`) ni aucune vue « Terminées » ne la retrouve. Donnée non perdue en base. Action item ajouté dans `sprint-status.yaml` (epic 5) et détaillé dans `deferred-work.md`, en attente d'une décision produit et d'une story dédiée.
- `deferred-work.md` mis à jour : retrait des deux findings résolus par cette story (branche desktop `WeekView` non testée ; débordement de la barre d'onglets), ajout du nouveau finding sur la disparition des tâches terminées puis retirées.
- Suite complète : `vitest run` 222/222 verts (dont les 3 tests ajoutés par cette story), `oxlint` clean.

### File List

- `src/setupTests.js` (UPDATE)
- `src/components/WeekView.test.jsx` (UPDATE)
- `src/App.css` (UPDATE)
- `src/components/TaskCard.jsx` (UPDATE)
- `src/components/TaskCard.test.jsx` (UPDATE)
- `_bmad-output/implementation-artifacts/deferred-work.md` (UPDATE)
- `_bmad-output/implementation-artifacts/sprint-status.yaml` (UPDATE)

## Change Log

- 2026-08-08 : Mock global de `matchMedia` (`setupTests.js`) et couverture de la branche desktop de `WeekView` (2 tests) ; correctif CSS du débordement de la barre d'onglets mobile (`overflow-x: auto` scopé) ; audit `setPointerCapture` sans anomalie. Vérification manuelle mobile réelle effectuée par Sylvain via `npm run dev:lan` (crypto.randomUUID, tactile checkbox/checklist, drag & drop, responsive, barre d'onglets — tout OK).
- 2026-08-08 : Bug découvert pendant cette vérification (balayage droit absorbé par la détection de pression longue sur les cartes `draggable`) corrigé dans `TaskCard.jsx`, avec test à minuteurs simulés (rouge → vert) ; re-confirmé fonctionnel sur mobile réel par Sylvain après correctif.
- 2026-08-08 : Second bug découvert pendant cette vérification (tâche assignée + terminée + retirée devient invisible partout) jugé hors périmètre NFR2 de cette story ; consigné dans `deferred-work.md` et `sprint-status.yaml` (action item epic 5) pour une story dédiée. `vitest run` (222/222) et `oxlint` verts.
