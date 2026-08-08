---
story_id: "5.4"
story_key: "5-4-assignation-journee-type-depuis-vue-semaine"
epic_num: "5"
status: "in-progress"
baseline_commit: "64bf7fe6744f61355c63f2edb4325371932afa33"
---

# Story 5.4: Assignation d'une Journée Type depuis la Vue Semaine

**Status:** in-progress
**Epic:** 5 - Refonte de la Planification (Issues #4 & #5)
**Story ID:** 5.4

## 📖 Story Requirements

**User Story:**
As a Utilisateur,
I want assigner une Journée Type à une date directement depuis la vue Semaine,
So that je structure mon mois sans changer d'écran.

**Acceptance Criteria (BDD):**
- **Given** la vue Semaine **When** j'assigne une Journée Type à un jour donné **Then** le système instancie la structure (Plages Horaires) en base locale.
- L'assignation fonctionne sur les semaines futures atteintes via la navigation de la Story 5.1.
- L'onglet « Planification » est **retiré de la navigation** : la vue Semaine devient l'unique point d'entrée de l'assignation. L'application revient à **4 onglets** (Aujourd'hui, Semaine, Dépôt, Configuration), conformément à `EXPERIENCE.md` §2.
- Aucune fonctionnalité de `PlanningView.jsx` n'est perdue au passage — la duplication de semaine notamment reste accessible.

## 🏢 Business Context & Value

L'assignation des journées types depuis un écran dédié (Planification) crée une fragmentation de l'UX. En déplaçant cette fonctionnalité directement dans la vue Semaine, l'utilisateur bénéficie d'une vision unifiée pour structurer son temps (Journées Types) et ajuster ses tâches (Dépôt) au sein du même espace. L'objectif est de consolider la vue Semaine comme l'unique "poste de pilotage" de l'application, tout en simplifiant la navigation (réduction à 4 onglets, conformément au design UX initial). Cela résout un point de friction de l'application où l'utilisateur devait constamment jongler entre onglets pour préparer sa semaine.

## 📋 Tasks / Subtasks

- [x] Écrire/adapter les tests unitaires TDD/ATDD dans `WeekView.test.jsx` pour valider le rendu du menu déroulant des modèles, l'assignation d'un modèle à un jour, la duplication de semaine, et les états de chargement associés (`aria-busy`).
- [x] Dans `WeekView.jsx`, introduire l'interface pour assigner une `DayTemplate` à une journée spécifique (liste déroulante et bouton). S'inspirer fortement du code de `PlanningView.jsx`.
- [x] Dans `WeekView.jsx`, introduire le bouton "Dupliquer sur la semaine suivante" (si la semaine actuelle a des planifications, en s'inspirant de la logique de `PlanningView`).
- [x] Dans `WeekView.jsx`, implémenter les fonctions d'interaction avec Dexie : `upsertPlannedDay`, `assignTemplate` et `duplicateWeek`. Veiller à appliquer le `useIsMounted` pour la gestion des retours asynchrones et l'affichage des erreurs avec clés (`errorSeqRef`), selon les leçons de la story 5.3.
- [x] Gérer le dialogue de confirmation de duplication/écrasement directement dans `WeekView.jsx`. Protéger l'action de confirmation avec un verrou pour ne pas avoir de soumission multiple.
- [x] Dans `App.jsx`, supprimer l'onglet "Planification" de la navigation principale.
- [x] Dans `App.jsx`, supprimer l'import, la logique de routage et le rendu liés au composant `PlanningView`.
- [x] Supprimer définitivement le composant `src/components/PlanningView.jsx`, son test unitaire associé `PlanningView.test.jsx` et son fichier de styles CSS `PlanningView.css`.
- [x] Effectuer des vérifications d'intégration (lancer `vitest run` et `oxlint`) pour s'assurer qu'aucune régression n'a été introduite.

### Review Findings

- [x] [Review][Patch] Absence de verrou synchrone (useRef) pour le contrôle de concurrence et la confirmation [src/components/WeekView.jsx] — corrigé (spec-5-4-corrections-findings-revue.md)
- [x] [Review][Patch] Perte du focus clavier lors d'une assignation ou duplication directe [src/components/WeekView.jsx] — corrigé (spec-5-4-corrections-findings-revue.md)
- [x] [Review][Patch] Utilisation d'un état React obsolète (stale closure) dans la transaction Dexie [src/components/WeekView.jsx] — corrigé (spec-5-4-corrections-findings-revue.md)

## 🛠 Developer Context & Technical Guardrails

### Fichiers impactés (UPDATE / DELETE)

- **`src/App.jsx` (UPDATE)**
  - **Current state :** Affiche 5 onglets de navigation et gère le routage pour `PlanningView`.
  - **What this story changes :** Le routage vers `#/planification` et l'onglet associé disparaissent pour revenir à 4 onglets de navigation.
  - **What must be preserved :** Le reste du routage, le cycle de vie de la base de données.
- **`src/components/WeekView.jsx` (UPDATE)**
  - **Current state :** Affiche la semaine, ses jours, et le Dépôt. Il est strictement informatif (lecture) et permet l'affectation des tâches, mais n'inclut pas d'outils de modification de structure temporelle de semaine.
  - **What this story changes :** Devient le centre d'assignation. Un contrôle d'assignation de `DayTemplate` est ajouté par jour affiché. Le bouton de duplication est ajouté dans les actions. Un dialogue de confirmation est incorporé.
  - **What must be preserved :** La gestion du drag&drop des tâches du dépôt (story 5.2 et 5.3), la gestion du top-layer dialog pour mobile, et le respect strict du scopage d'erreur avec identité de clé.
- **`src/components/PlanningView.jsx`, `.css`, `.test.jsx` (DELETE)**
  - Sont entièrement supprimés puisque leurs responsabilités sont absorbées par `WeekView.jsx`.

### Architecture Compliance (Non-Negotiable)

- **AD-1 (Single Source of Truth Locale) / AD-2 (Planification Manuelle Isolée) :** La planification reste purement déclarative et déclenchée par une action de l'utilisateur.
- **AD-7 (Concurrence et Sécurité d'Écriture) :** Les opérations de duplication ou d'assignation en rafale doivent être bloquées par un verrou en `useRef` lu synchroniquement — une garde sur un état React laisse passer deux clics avant le commit. **Correction post-revue :** la rédaction initiale de cette ligne citait `disabled={isBusy}` comme mécanisme attendu ; c'était une erreur, un `disabled` commité arrache le focus clavier. L'indisponibilité se signale par `aria-disabled` (précédent `TaskCard.jsx`), la protection fonctionnelle reposant entièrement sur le verrou.

### Library & Framework Requirements

- **React 19 :** Toujours utiliser `useRef` pour le garde-fou des opérations concurrentes et le focus-management. Les blocs `try/catch/finally` doivent encapsuler les écritures.
- **Accessibilité (A11Y) :** Les contrôles natifs (`<select>`, `<button>`) doivent être utilisés. Les interactions nécessitant une taille de cible doivent mesurer minimum 44x44px. Assurez-vous d'avoir des retours `aria-busy="true"` sur la journée ou le bouton de duplication lorsqu'ils sont en chargement, et que le focus est restitué proprement si le `<dialog>` de confirmation se ferme.

### File Structure Requirements

- **Suppression:** Retirer proprement tout fichier mort lié au PlanningView.

### Testing Requirements (TDD)

- Les tests dans `WeekView.test.jsx` devront simuler la sélection d'un modèle et le clic sur "Assigner" avec vérification des retours de Dexie via `fake-indexeddb`.
- L'affichage de la modale de duplication et sa résolution doivent être testés.

## 🧠 Previous Story Intelligence

- **Leçons de la Story 5.3 :** L'utilisation du custom hook `useIsMounted` est impérative pour encadrer les `setState` dans les handlers asynchrones. De plus, un simple booléen partagé (`isSubmitting`) n'est pas suffisant si l'on souhaite autoriser d'autres interactions pendant un chargement : il faut "scoper" l'état (ex: par date dans le cas de l'assignation de modèle) ou utiliser un `aria-disabled` / `disabled` spécifique sur l'élément. Enfin, un message d'erreur rendu avec `role="alert"` nécessite une propriété `key` unique (ex: incrémentée à chaque erreur) pour garantir l'annonce vocale répétée.
- Le retour du focus (rescueFocus) doit être opéré avec soin après l'effacement de modales ou messages flash.

## 📊 Git Intelligence Summary

L'équipe a récemment passé beaucoup de temps sur l'assainissement de l'UI (verrous par items, `aria-busy`, respect des contrastes, error boundaries locaux). Ne recréez pas un état de verrouillage d'écran global : la vue Semaine doit rester fluide.

## 🌐 Project Context Reference

- Dexie 4 avec React Hooks (`useLiveQuery`).
- Style en Vanilla CSS, proscrivez Tailwind ou autres librairies tierces.
- UUIDv4 côté client via `crypto.randomUUID()`.

## 🏁 Story Completion Status

Ultimate context engine analysis completed - comprehensive developer guide created.

## Dev Agent Record

### Completion Notes

- Assignation de `DayTemplate` et duplication de semaine portées de `PlanningView.jsx` vers `WeekView.jsx` : un formulaire (select + bouton "Assigner") par jour affiché, un bouton "Dupliquer sur la semaine suivante" dans la barre d'actions, et une modale `<dialog>` de confirmation partagée pour l'écrasement (assignation ou duplication).
- Verrou global (`isAssigning`/`isDuplicating`/`pendingPlanAction`) plutôt que scopé par jour : une seule mutation de structure de semaine à la fois (AD-7), cohérent avec le comportement historique de `PlanningView`. `useIsMounted` encadre tous les `setState` post-await ; les erreurs d'assignation/duplication utilisent leur propre état à clé incrémentale (`planErrorSeqRef`), séparé de l'état d'erreur du Dépôt pour rester visible indépendamment de l'ouverture du tiroir mobile.
- Ajout d'une seconde `useLiveQuery` bornée sur la semaine S+1 (`nextWeekPlannedDays`) : la grille n'affiche que la semaine courante, mais la duplication doit connaître les affectations de la semaine cible pour proposer la confirmation d'écrasement et réutiliser le bon `id` Dexie (le champ `plannedDays.date` est unique — écrire avec un nouvel id sur une date déjà prise lève une `ConstraintError`). Cette requête est incluse dans `isLoading` pour éviter une fenêtre de course où le bouton "Dupliquer" serait cliquable avant que la détection de conflit ne soit fiable.
- Le focus est restitué au contrôle déclencheur (bouton "Assigner" d'un jour ou bouton "Dupliquer") à la fermeture de la modale via un `useEffect` déclenché par le retour à `null` de `pendingPlanAction`, et non un appel synchrone dans le handler : le bouton déclencheur est encore `disabled` au moment du clic sur "Annuler"/"Confirmer" (React n'a pas encore recommité le rendu), et un `.focus()` sur un élément désactivé est silencieusement ignoré — même piège déjà rencontré pour la navigation temporelle (Story 5.1) dans ce composant.
- Onglet "Planification" retiré de `App.jsx` (routage `#/planification`, bouton nav, titre) ; l'application revient à 4 onglets conformes à `EXPERIENCE.md` §2. `PlanningView.jsx/.css/.test.jsx` supprimés.
- Fix hors périmètre strict des tâches mais nécessaire pour éviter une régression directe : les liens "Aller à la Planification" de `TodayView.jsx` pointaient vers la route `#/planification`, désormais supprimée (auraient atterri sur "Page introuvable"). Redirigés vers `#/semaine`, qui porte maintenant cette fonctionnalité.
- `App.test.jsx` : le test de navigation vers "Planification" est remplacé par une vérification du nombre d'onglets (4, sans "Planification") et par une vérification que l'ancienne route `#/planification` retombe sur la page "introuvable" plutôt que de rediriger silencieusement.
- Tests ajoutés dans `WeekView.test.jsx` (nouveau describe "Assignation de Journée Type depuis la vue Semaine (Story 5.4)") : rendu du contrôle par jour, assignation directe, assignation sur une semaine future atteinte par navigation (AC dédié), erreur si aucun modèle choisi, confirmation avant écrasement (avec verrou anti-mitraillette et annulation + restitution du focus), `aria-busy` pendant l'écriture, duplication simple, duplication en miroir exact, confirmation avant écrasement de la semaine suivante, `aria-busy` pendant la duplication.
- Plusieurs tests pré-existants de `WeekView.test.jsx` ont dû être ajustés (sans changer leur intention) car les nouveaux contrôles par jour introduisent des collisions de texte accessible inévitables avec un `<select>` natif listant les mêmes `DayTemplate` que ceux affichés en lecture seule : les requêtes `getByRole('button', { name: /semaine suivante/i })` (substring, matchait aussi "Dupliquer sur la semaine suivante") sont passées en correspondance exacte, et les assertions `getByText(nomDuModèle)` ont été scopées via l'option `{ selector: '.week-view__day-template' }` pour ne cibler que l'affichage informatif du jour, pas les `<option>` du sélecteur.
- Vérification manuelle tactile/navigateur réel non requise ici : les contrôles ajoutés (`<select>`, `<button>`, `<dialog>`) sont des éléments natifs déjà couverts par les runbooks existants, sans nouveau geste tactile custom (pas de `setPointerCapture`).

### File List

- `src/App.jsx` (UPDATE)
- `src/App.test.jsx` (UPDATE)
- `src/components/WeekView.jsx` (UPDATE)
- `src/components/WeekView.css` (UPDATE)
- `src/components/WeekView.test.jsx` (UPDATE)
- `src/components/TodayView.jsx` (UPDATE)
- `src/components/TodayView.test.jsx` (UPDATE)
- `src/components/PlanningView.jsx` (DELETE)
- `src/components/PlanningView.css` (DELETE)
- `src/components/PlanningView.test.jsx` (DELETE)

## Change Log

- 2026-08-08 : Assignation de Journée Type et duplication de semaine déplacées de `PlanningView` vers `WeekView` ; onglet "Planification" retiré (4 onglets restants) ; liens morts de `TodayView` redirigés vers `#/semaine` ; `PlanningView.jsx/.css/.test.jsx` supprimés. `vitest run` (210/210) et `oxlint` verts.
- 2026-08-08 : Les 3 findings de revue sont appliqués (`spec-5-4-corrections-findings-revue.md`). Le chemin d'écriture de la planification reprend enfin les patterns déjà présents dans le composant : verrou miroir `isPlanBusyRef` (calqué sur `pendingTaskIdsRef` du Dépôt) posé sur les trois points d'entrée dont « Confirmer », qui n'en avait aucun ; `aria-disabled` au lieu de `disabled` sur les déclencheurs (précédent `TaskCard.jsx:343`), le `<select>` n'étant plus neutralisé du tout puisqu'il n'écrit rien ; `id` cible résolu dans la transaction plutôt que transporté depuis un snapshot `useLiveQuery`. 6 tests ajoutés, `vitest run` (216/216) et `oxlint` verts.
- 2026-08-08 : Round de revue adverse sur le correctif lui-même (Blind Hunter + Edge Case Hunter). 9 findings retenus, dont deux régressions introduites par le correctif : (a) `closePlanConfirm` relâchait le verrou alors qu'une écriture était encore en vol — Échap pendant une confirmation ouvrait une mutation concurrente ; (b) **perte de données** — `performDuplicate` relisant désormais la base, une semaine source vidée entre-temps ne déroulait plus que sa branche `delete` et effaçait la semaine cible. Durcissements associés : `onClose` sur le `<dialog>` comme point de remise à zéro unique du verrou (un ref ne s'auto-répare pas, contrairement à l'état dérivé qu'il remplace), garde `showModal()` alignée sur `openDepot`, `closePlanConfirm()` passé en `finally`, règles CSS `[aria-disabled]` rétablissant l'estompage que le retrait de `disabled` avait supprimé, et 3 tests de libération du verrou (annulation, écriture échouée, semaine source vide). 3 constats différés dans `deferred-work.md`.
- 2026-08-08 : **Limite de vérification à connaître** — jsdom ne reproduit pas la perte de focus d'un élément passé en `disabled`. Les tests de focus ne discriminent donc que via l'absence de `disabled` et la présence d'`aria-disabled` ; le comportement de focus lui-même reste à confirmer en navigateur réel (runbook mobile existant). De même, la staleness inter-onglets visée par le 3ᵉ finding n'est pas reproductible sous `fake-indexeddb` — `useLiveQuery` rafraîchit son snapshot dans le même processus. Elle est démontrée par le chemin de la modale, dont l'action en attente vit dans un état React qu'aucun rafraîchissement ne met à jour.
