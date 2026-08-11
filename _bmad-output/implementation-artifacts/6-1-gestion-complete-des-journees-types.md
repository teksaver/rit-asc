---
baseline_commit: "8a5e46c647b47e223e90fb353ca50b2e1f8c146a"
---

# Story 6.1 : Gestion complète des Journées Types et Plages Horaires

## 📖 Story Foundation
**User Story:**
As a Utilisateur, I want pouvoir modifier et supprimer mes Journées Types et leurs Plages Horaires, So that mes modèles suivent l'évolution de mon mode de vie.

**Business Context & Value:**
Le modèle des Journées Types a été créé mais manque de flexibilité : les utilisateurs ne peuvent actuellement ni modifier le nom d'une journée type, ni ajuster/supprimer ses plages horaires. Cela les empêche d'adapter leur outil à l'évolution de leur quotidien. 

## 📋 Tasks / Subtasks
- [x] Mettre à jour `ConfigurationView.jsx` pour ajouter la possibilité d'éditer le nom d'un modèle (Journée Type) existant.
- [x] Mettre à jour `ConfigurationView.jsx` pour ajouter la possibilité de supprimer un modèle (Journée Type) ; si le modèle supprimé est celui actuellement sélectionné, réinitialiser `selectedDayTemplateId` pour ne pas laisser affiché le panneau de plages horaires d'un modèle qui n'existe plus.
- [x] Mettre à jour `ConfigurationView.jsx` pour permettre d'éditer une plage horaire existante (Heure de début, de fin et catégorie).
- [x] Mettre à jour `ConfigurationView.jsx` pour permettre de supprimer une plage horaire.
- [x] Ajouter une boîte de dialogue de confirmation explicite avant toute suppression destructive (suppression de Journée Type ou Plage Horaire), sur le modèle du `<dialog>` de confirmation déjà utilisé pour la restauration de sauvegarde dans ce même fichier (`restoreDialogRef`).
- [x] Scoper les verrous de soumission des actions d'édition/suppression par élément (un `Set` d'ids en attente, comme `pendingTaskIds` dans `WeekView.jsx`) plutôt qu'un booléen global par liste, pour qu'agir sur un modèle ou une plage ne bloque pas visuellement les autres éléments de la liste pendant l'écriture (AD-7).
- [x] Implémenter la logique de transaction Dexie pour garantir l'intégrité référentielle lors de la suppression (supprimer un DayTemplate implique de supprimer ses TimeBlocks, et nettoyer les `timeBlockId` / `plannedDayId` des tâches concernées pour éviter les orphelins).
- [x] Dans `TaskCard.jsx`, distinguer « affectée à une plage précise » (`timeBlockId` non nul — pilote le `<select>` de réaffectation) de « retirable » (`plannedDayId` réel — pilote le bouton « Retirer » et le swipe de retrait) : une tâche « Jour entier » a un `plannedDayId` mais pas de `timeBlockId`, et doit malgré tout offrir un chemin de retrait.
- [x] Ajouter une fonction `unassignTask` à `WeekView.jsx`, miroir de celle de `TodayView.jsx` : `db.tasks.update(taskId, { plannedDayId: UNASSIGNED_PLANNED_DAY_ID, timeBlockId: null })`.
- [x] Mettre à jour `WeekView.jsx` : remplacer le rendu basique des `TaskListItem` dans la section "Tâches sans plage horaire" par des `TaskCard` pleinement fonctionnelles, avec `onUnassign` (la fonction ci-dessus) et `assignOptions`/`onAssign`, pour offrir un bouton de retrait et une réaffectation accessibles au clavier.
- [x] Écrire/Mettre à jour les tests unitaires avec Vitest et `@testing-library/react` pour couvrir la suppression, l'édition, l'absence de tâches orphelines, et spécifiquement l'AC4 : une tâche affectée à un jour avec `timeBlockId: null` doit exposer un bouton « Retirer » visible et fonctionnel dans la Vue Semaine.

### Review Findings
- [ ] [Review][Patch] Catastrophic Historical Data Annihilation & Lying Confirmation Dialogs — `performDeleteDayTemplate` deletes `plannedDays` (wiping past calendar days based on it) and `performDeleteTimeBlock` modifies past completed tasks. The confirmation dialog doesn't mention history loss. -> DÉCISION PRODUIT : Implémenter le Soft Delete (`archived: true`) au lieu du Hard Delete pour préserver l'historique.
- [x] [Review][Patch] Zombie Focus on Deletion [`src/components/ConfigurationView.jsx:117`] — corrigé (spec-6-1-corrections-findings-revue.md)
- [x] [Review][Patch] Illusion of Disabled Forms (Inputs and cancel buttons stay active during submission) [`src/components/ConfigurationView.jsx:519`] — corrigé (spec-6-1-corrections-findings-revue.md)
- [x] [Review][Patch] Abrupt edit form closure on concurrent save completion [`src/components/ConfigurationView.jsx:253`] — corrigé (spec-6-1-corrections-findings-revue.md)
- [x] [Review][Defer] Orphaned Status Inconsistency (Tasks returned to Depot retain 'planned' status instead of 'inbox') — deferred, pre-existing (already an action item in sprint status)
- [x] [Review][Defer] Hardcoded CSS gap in `.configuration-view__block-info` — deferred, pre-existing
- [x] [Review][Defer] Vague, Useless Error Handling (no collision check on rename) — deferred, pre-existing
- [x] [Review][Defer] Alert Remounting (Reckless unmount of error banner during mobile depot toggle) — deferred, pre-existing

## ✅ Acceptance Criteria (BDD)
- **Given** la vue Configuration **When** je modifie ou supprime un modèle / une plage **Then** le changement s'enregistre localement.
- La suppression d'un modèle ou d'une plage ne laisse aucune tâche orpheline (`plannedDayId` / `timeBlockId` pointant vers une entité disparue).
- Une confirmation explicite est demandée avant toute suppression destructive.
- **Given** une tâche rattachée à un `PlannedDay` **When** elle est visible dans une vue **Then** cette vue lui offre un chemin de retrait (retour au Dépôt ou réaffectation à une plage), y compris lorsque son `timeBlockId` est `null` — un `timeBlockId` absent est un état valide et délibéré, pas une référence morte.

## 🧠 Developer Context

### Technical Requirements
- **Fichiers cibles:** `src/components/ConfigurationView.jsx` (IHM de gestion), `src/components/WeekView.jsx` (retrait accessible), `src/components/TaskCard.jsx` (condition d'affichage du bouton Retirer), et `src/db.js` (logique Dexie).
- **Suppression d'une Plage Horaire (`TimeBlock`) :**
  1. Afficher `<dialog>` de confirmation.
  2. Transaction `rw`: `db.timeBlocks.delete(id)` + `db.tasks.where('timeBlockId').equals(id).modify({ timeBlockId: null })`. Les tâches restent dans leur journée mais sans plage.
- **Suppression d'une Journée Type (`DayTemplate`) :**
  1. Afficher `<dialog>` de confirmation.
  2. Transaction `rw` stricte (cascade) :
     - `db.dayTemplates.delete(id)`
     - Trouver les `timeBlocks` enfants et les supprimer (`db.timeBlocks.where('dayTemplateId').equals(id).delete()`).
     - Trouver les `plannedDays` utilisant ce modèle (`db.plannedDays.where('dayTemplateId').equals(id)`) : les **supprimer**.
     - Pour toutes les `tasks` ayant un `plannedDayId` parmi ceux supprimés : les **remettre au Dépôt** (`modify({ plannedDayId: UNASSIGNED_PLANNED_DAY_ID, timeBlockId: null })`).
- **Retrait Accessible (AC4) — la cause réelle est dans `TaskCard.jsx`, pas `WeekView.jsx` :** `TaskCard.jsx` conditionne aujourd'hui le bouton « Retirer » et le swipe-to-remove sur `isAssignedToBlock = Boolean(task.timeBlockId)`. Une tâche « Jour entier » a `timeBlockId: null` par construction : cette condition est donc toujours fausse, et le bouton ne s'affiche jamais, quel que soit le composant qui héberge la `TaskCard`. C'est déjà observable dans `TodayView.jsx` : sa section « Tâches non classées » passe pourtant `onUnassign` à ses `TaskCard`, sans que le bouton n'apparaisse, pour cette même raison. Remplacer `TaskListItem` par `TaskCard` dans `WeekView.jsx` sans toucher à cette condition reproduirait donc le même échec silencieux. Le correctif distingue « affectée à une plage précise » (`timeBlockId`, pilote le `<select>` de réaffectation) de « retirable » (`plannedDayId` réel, pilote le bouton Retirer et le swipe) — ce qui corrige `WeekView.jsx` et `TodayView.jsx` d'un même geste.
- **Verrouillage scopé (AD-7 + précédent Story 5.3) :** les nouvelles actions d'édition/suppression portent sur des éléments individuels d'une liste (un modèle ou une plage parmi d'autres). Un booléen `isSubmitting` global bloquerait visuellement toute la liste pendant qu'un seul élément est en cours de mutation — l'anti-pattern que la Story 5.3 a corrigé ailleurs dans ce même fichier. Utiliser un `Set` d'ids en attente, sur le modèle de `pendingTaskIds` dans `WeekView.jsx`.
- **Invariant AD-7 :** Toute mutation est gardée par un verrou (scopé par élément, voir ci-dessus) pour bloquer l'IHM et prévenir la concurrence.

## 📚 Project Context Reference
Les directives générales du projet sont définies dans `_bmad-output/project-context.md`.
Rappelez-vous : **Aucune story ne doit être entamée avec ambiguïté.** Si vous avez un doute sur la façon de gérer les entités orphelines, choisissez toujours l'approche la plus stricte (ici, nettoyer explicitement `timeBlockId` ou remettre au statut `inbox`).

## 🏁 Story Status
- Status: in-progress
- Notes: Ultimate context engine analysis completed - comprehensive developer guide created.

## Dev Agent Record

### Completion Notes

- `ConfigurationView.jsx` : ajout de l'édition inline (renommage) et de la suppression pour les Journées Types et les Plages Horaires. Chaque item de liste bascule entre son affichage normal et un formulaire d'édition inline (`editingTemplateId`/`editingBlockId`), avec Enregistrer/Annuler. Les verrous sont scopés par id via deux paires état+`Ref` (`pendingTemplateActionIds`/`pendingBlockActionIds`, miroir de `pendingTaskIds` dans `WeekView.jsx`) : agir sur un élément n'affiche `aria-disabled` que sur les boutons de CET élément, jamais sur les autres de la liste (AD-7).
- Ces boutons (Modifier/Supprimer/Enregistrer) utilisent `aria-disabled` et non `disabled`, par choix délibéré et cohérent avec le précédent WeekView Story 5.4 : un `disabled` committé pendant l'écriture arracherait le focus clavier de l'élément sur lequel l'utilisateur vient de cliquer. Les inputs de saisie (nom, heures, catégorie) des formulaires inline restent, eux, toujours interactifs — la garde de non-concurrence est portée par le check synchrone en `Ref` au début de chaque handler de soumission, pas par l'attribut `disabled`/`aria-disabled` d'un champ de texte.
- Un unique `<dialog>` de confirmation (`deleteDialogRef`) est partagé entre les deux suppressions destructives (modèle ou plage), sur le modèle de `restoreDialogRef` déjà présent dans ce fichier. Le texte de confirmation est généré dynamiquement depuis `pendingDelete.kind`/`label`. Le focus revient au bouton "Supprimer" déclencheur à la fermeture (`deleteTriggerRef` + `useEffect`), précédent direct de `assignDialogRef` dans `WeekView.jsx` (Story 5.4).
- Cascade Dexie : `performDeleteTimeBlock` (transaction `rw` sur `timeBlocks`+`tasks`) supprime la plage et met à `null` le `timeBlockId` des tâches qui la référençaient, sans toucher leur `plannedDayId` — elles restent affectées à leur journée. `performDeleteDayTemplate` (transaction `rw` sur `dayTemplates`+`timeBlocks`+`plannedDays`+`tasks`) lit d'abord les `plannedDayIds` du modèle (`primaryKeys()`), supprime le modèle, ses plages, les `PlannedDay` qui l'utilisaient, puis remet au Dépôt (`UNASSIGNED_PLANNED_DAY_ID` + `timeBlockId: null`) toutes les tâches qui pointaient vers ces `PlannedDay` — aucun orphelin `plannedDayId`/`timeBlockId` (AC2). Si le modèle supprimé était sélectionné, `selectDayTemplate(null)` réinitialise explicitement `selectedDayTemplateId`.
- **`TaskCard.jsx` (cause racine de l'AC4)** : ajout de `isRemovable = Boolean(task.plannedDayId) && task.plannedDayId !== UNASSIGNED_PLANNED_DAY_ID`, distinct de `isAssignedToBlock = Boolean(task.timeBlockId)`. Le bouton « Retirer » et le swipe-to-remove sont désormais gardés par `isRemovable` (au lieu de `isAssignedToBlock`, qui est toujours faux pour une tâche « Jour entier »). `isAssignedToBlock` continue de piloter, seul, l'affichage du `<select>` de réaffectation (`!isAssignedToBlock && assignOptions?.length > 0`) — inchangé. Les deux morceaux du footer (bouton Retirer, sélecteur de réaffectation) sont désormais fusionnés dans un seul `<div className="task-card__footer">` : une tâche « Jour entier » peut légitimement afficher les deux à la fois (retirable ET pas encore affectée à une plage précise). Ce correctif profite aussi à `TodayView.jsx` sans le modifier : sa section « Tâches non classées » passait déjà `onUnassign`, le bouton apparaît maintenant pour la même raison.
- **`WeekView.jsx`** : ajout de `unassignTask`, miroir de celui de `TodayView.jsx` mais réutilisant le verrou scopé par tâche déjà en place (`pendingTaskIdsRef`/`pendingTaskIds`) plutôt qu'un booléen global. La section « Tâches sans plage horaire » (tâches orphelines de plage au sein d'un jour planifié) rend désormais des `TaskCard` complètes (`onUnassign`, `assignOptions`, `onAssign`, verrou scopé) au lieu de simples `TaskListItem` en lecture seule.
- **Effet de bord découvert et corrigé (hors périmètre strict des tâches, mais nécessaire à l'AC4 en pratique)** : la bannière d'erreur du Dépôt (`error`/`errorBanner`) n'était rendue que dans deux emplacements conditionnés par `isDesktopDepot` — inline sur desktop, ou À L'INTÉRIEUR du `<dialog>` du tiroir mobile. Cette dernière place fonctionnait uniquement parce que, jusqu'ici, `assignTask` ne pouvait être déclenché que par une carte du Dépôt, elle-même toujours à l'intérieur de ce tiroir sur mobile (son contenu est inerte et invisible tant qu'il n'est pas ouvert). Les nouvelles `TaskCard` de « Tâches sans plage horaire » vivent dans la grille de la semaine, hors du tiroir : un échec d'affectation/retrait sur mobile y aurait rendu la bannière invisible (piégée dans un `<dialog>` fermé). Correctif : nouvel état `isDepotOpen` (reflétant l'ouverture réelle du tiroir, y compris sa fermeture par voie native via `onClose`), qui pilote désormais le placement de la bannière (`!isDepotOpen` → flux principal, `isDepotOpen` → dans le tiroir) à la place de `isDesktopDepot`. `rescueFocusFromBanner` suit la même bascule pour le repli du focus.
- Tests : `ConfigurationView.test.jsx` (18 nouveaux tests — renommage, rejet nom vide, annulation, confirmation explicite avec mention du nom, annulation de suppression, cascade complète avec vérification des 4 tables, verrous scopés pour modèles et plages, édition de plage avec ré-affichage, non-régression chevauchement-avec-soi-même, annulation d'édition, suppression de plage avec préservation du `plannedDayId`), `TaskCard.test.jsx` (4 nouveaux tests ciblant spécifiquement l'AC4 : bouton Retirer visible avec `timeBlockId: null`, swipe-to-remove fonctionnel sans `timeBlockId`, coexistence bouton+sélecteur, absence de bouton pour une tâche encore au Dépôt), `WeekView.test.jsx` (5 nouveaux tests d'intégration sur la section « Tâches sans plage horaire » : retrait via bouton, réaffectation via sélecteur, absence de sélecteur pour une tâche mal aiguillée vers la plage d'un autre modèle, verrou `aria-busy` scopé par tâche, message d'erreur affiché en cas d'échec du retrait). `vitest run` : 250/250 tests verts. `oxlint` : clean sur l'ensemble de `src/`.
- Vérification manuelle tactile/navigateur réel non requise : aucune nouvelle interaction gestuelle custom n'est introduite (boutons, `<select>`, `<input>` et `<dialog>` natifs uniquement ; le swipe-to-remove existait déjà et n'est qu'étendu à une condition différente).
- **3 des 4 correctifs de revue traités via `quick-dev`** (voir `spec-6-1-corrections-findings-revue.md` pour le détail complet) : Zombie Focus on Deletion (repli du focus sur le titre de section quand le déclencheur de suppression a été démonté), Illusion of Disabled Forms (`aria-busy` + `aria-disabled` cohérents sur les formulaires inline et leur bouton Annuler), Abrupt edit form closure on concurrent save completion (verrou id + génération : un formulaire ne se referme que s'il porte encore sur le même élément ET qu'aucune frappe n'a eu lieu depuis l'envoi). Une revue adversarielle à froid (Blind Hunter) lancée ensuite sur les fichiers modifiés a mené à 3 durcissements triviaux supplémentaires (garde défensive dupliquée sur les fonctions de demande de suppression, fusion des règles CSS `:disabled`/`[aria-disabled]`, 2 tests manquants) ; le reste de ses constats est consigné dans `deferred-work.md` (pré-existant ou hors périmètre). Le 4ᵉ finding (Catastrophic Historical Data Annihilation — décision produit Soft Delete) reste **non traité**, hors périmètre de cette passe : c'est un changement de modèle de données (migration Dexie, filtrage des lectures dans toute l'app), pas un correctif ponctuel. `vitest run` : 260/260. `oxlint` : clean.

### File List

- `src/components/ConfigurationView.jsx` (UPDATE)
- `src/components/ConfigurationView.css` (UPDATE)
- `src/components/ConfigurationView.test.jsx` (UPDATE)
- `src/components/TaskCard.jsx` (UPDATE)
- `src/components/TaskCard.test.jsx` (UPDATE)
- `src/components/WeekView.jsx` (UPDATE)
- `src/components/WeekView.css` (UPDATE)
- `src/components/WeekView.test.jsx` (UPDATE)

## Change Log

- 2026-08-10 : Édition et suppression complètes des Journées Types et Plages Horaires dans `ConfigurationView.jsx` (renommage, suppression avec cascade Dexie, confirmation explicite, verrous scopés par élément). Correction de l'AC4 dans `TaskCard.jsx` (bouton Retirer/swipe désormais piloté par `plannedDayId` réel plutôt que par `timeBlockId`), propagée à `WeekView.jsx` (nouvelle fonction `unassignTask`, `TaskCard` complètes dans « Tâches sans plage horaire ») et bénéficiant à `TodayView.jsx` sans modification. Correctif connexe : placement de la bannière d'erreur du Dépôt dans `WeekView.jsx` découplé du point de rupture d'écran (`isDesktopDepot`) au profit de l'état réel d'ouverture du tiroir (`isDepotOpen`), pour rester visible depuis les nouvelles actions déclenchées hors du tiroir. `vitest run` (250/250) et `oxlint` verts.
- 2026-08-10 (soir) : 3 des 4 correctifs de revue de code traités via `quick-dev` (focus fantôme à la suppression, illusion de formulaires désactivés, fermeture abrupte sur sauvegarde concurrente) — voir `spec-6-1-corrections-findings-revue.md`. Revue adversarielle à froid : 3 durcissements triviaux appliqués, 8 constats différés dans `deferred-work.md`. Le 4ᵉ finding (Soft Delete) reste ouvert. `vitest run` (260/260) et `oxlint` verts.
