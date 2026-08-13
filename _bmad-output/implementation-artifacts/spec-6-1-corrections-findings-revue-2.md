---
title: 'Correctifs de revue de code — Story 6.1 (2e passe, partie A : mutation historique)'
type: 'bugfix'
created: '2026-08-11'
status: 'done'
baseline_commit: 'b03a586d7340d072b5bff447711971dbb7319b6c'
review_loop_iteration: 1
context: []
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** `submitRenameTemplate`/`submitEditBlock` (`ConfigurationView.jsx`) mutent la ligne existante en place. `TodayView.jsx`/`WeekView.jsx` résolvent nom de modèle et horaires/catégorie de plage en direct via `dayTemplateId`/`timeBlockId` -- muter réécrit donc rétroactivement l'affichage des jours passés et l'historique des tâches déjà `completed`.

**Approach (révisée, review_loop_iteration 1) :** 1ʳᵉ tentative (archive+clone brut) révertée après revue adversarielle : `dayTemplates` a un index unique Dexie sur `name` (`&name`, v10) couvrant aussi les lignes archivées -> un nom renommé devient indisponible à jamais (reproduit par `ConstraintError`). Le garde de génération existant ("continuer à taper pendant la sauvegarde ne ferme pas le formulaire") combiné à l'archive+clone démonte le formulaire sous l'utilisateur (la ligne archivée disparaît de la liste filtrée `!archived`) et oriente un second envoi vers un id déjà archivé -> clone orphelin. Révision retenue par l'humain : (a) migration Dexie `db.version(11)` retirant `&name` sur `dayTemplates` (`'id, name'`), remplacée par une vérification applicative contre les lignes ACTIVES uniquement, dans `createDayTemplate` ET `submitRenameTemplate` -- ferme au passage le finding déféré "collision de nom absente" ; (b) quand le garde de génération empêche la fermeture (frappe pendant l'envoi), faire SUIVRE `editingTemplateId`/`editingBlockId` vers le nouvel id cloné au lieu de ne rien faire ; (c) `selectedDayTemplateId` lu dans la continuation async via une ref miroir (`selectedDayTemplateIdRef`) au lieu de l'état capturé -- fermeture figée reproduite en revue ; (d) sauter l'écriture (no-op) si rien n'a changé.

## Boundaries & Constraints

**Always:** Aucune ligne `dayTemplates`/`timeBlocks` n'est mutée sur ses champs métier ni supprimée physiquement -- uniquement `archived: true` + `add`. Les tâches `completed` gardent leur `timeBlockId` exact. `vitest run` et `oxlint` verts.

**Ask First:** Aucune -- portée validée par l'humain après la revue adversarielle du 1er essai.

**Never:** Ne pas modifier `performArchiveDayTemplate`/`performArchiveTimeBlock` (suppression, déjà correctes) ni `WeekView.jsx`/`TodayView.jsx`/`TaskCard.jsx` (déjà filtrés `!archived`). Ne pas toucher `categories` (son `&name` reste, hors périmètre). Accepté : retirer `&name` sur `dayTemplates` réouvre une fenêtre de double-soumission multi-onglets théorique, déjà atténuée côté même-onglet par les verrous `pendingTemplateActionIdsRef`/`isSubmittingTemplate` existants ; app locale mono-utilisateur, risque résiduel jugé acceptable.

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| Renommage vers un nom déjà archivé | Ancien nom "Télétravail" (archivé après un 1er renommage), nouveau renommage vers "Télétravail" | Autorisé -- aucune ligne ACTIVE ne porte ce nom | N/A |
| Renommage vers un nom actif existant | Un autre modèle actif s'appelle déjà "Bureau" | Rejeté, message d'erreur, aucune écriture | Vérification applicative, pas l'index Dexie |
| Frappe pendant la sauvegarde puis 2e envoi | Renommage en cours, l'utilisateur retape puis soumet à nouveau | Le formulaire suit le clone (`editingTemplateId` -> nouvel id) ; le 2e envoi clone à partir du clone, sans ligne orpheline | Échec Dexie -> erreur, formulaire reste ouvert |
| Renommage/édition sans changement | Soumission avec valeurs inchangées | Aucune écriture, formulaire fermé | N/A |
| Édition plage avec tâche terminée | Plage 8h-9h, tâche `completed` dessus, édition -> 8h-10h | Nouvelle plage créée ; tâche `completed` garde l'ancien `timeBlockId` (archivé) ; tâches non `completed` repointées | Échec Dexie -> erreur, formulaire reste ouvert |

</frozen-after-approval>

> **Note de reprise (2026-08-11, `spec-6-1-corrections-findings-revue-4.md`) — cette spec décrit en partie un comportement qui n'existe plus.**
> L'**archive+clone du RENOMMAGE** (points (a)/(b)/(c) de l'Approche, tâches 3 et 5 ci-dessous) a été **réverté** : `submitRenameTemplate` fait de nouveau un `db.dayTemplates.update(templateId, { name })` en place. Motif du revert (3ᵉ revue, finding « Retroactive History Rewrite in submitRenameTemplate ») : le clone repointait *toutes* les lignes actives — plages et journées planifiées, jours passés compris — donc ne préservait aucun nom historique, tout en faisant bouger un id que la sélection courante, le formulaire ouvert et le focus devaient chacun rattraper. Sont supprimés avec lui : le suivi d'id du clone côté modèle, `selectedDayTemplateIdRef`, et le repli de focus sur le titre de section.
> **Reste valide et en place :** la migration `db.version(11)` (retrait de `&name`, désormais justifiée par le chemin de SUPPRESSION, seul à libérer encore un nom), la vérification de collision de nom en double couche (instantané pré-transaction + re-vérification atomique dans la transaction) dans `createDayTemplate` et `submitRenameTemplate`, le no-op sans écriture, et **tout ce qui concerne `submitEditBlock`** — l'édition d'une plage horaire, elle, archive+clone toujours (ses horaires et sa catégorie sont un état à préserver, contrairement au seul nom d'un modèle).

## Spec Change Log

- 2026-08-11 (review_loop_iteration 1, **intent_gap**) : implémentation écrite puis intégralement révertée après revue adversarielle (Blind Hunter + Edge Case Hunter). Deux bugs bloquants confirmés par reproduction directe : (1) `dayTemplates: 'id, &name'` (`db.js` v10) impose un index unique sur `name` couvrant TOUTE la table, y compris les lignes archivées ; (2) `submitRenameTemplate` lisait `selectedDayTemplateId` comme closure figée (state, pas ref). Root cause du (1) et d'un 3e problème (le garde de génération, combiné à l'archive+clone, casse la continuité d'id sur un 2e envoi après frappe tardive) était **dans l'Approche**. **Résolu par l'humain** : refonte (migration Dexie + vérification applicative + id qui suit le clone), Approche mise à jour ci-dessus. Spec initialement unique avec les findings ARIA/focus/validation, **scindé en 2** après la refonte (taille + séparation nette de code) : ceux-ci vivent désormais dans `spec-6-1-corrections-findings-revue-3.md`, sans dépendance avec ce spec.
- 2026-08-11 (post-implémentation, findings **patch**, pas de nouvelle boucle) : une 2ᵉ passe adversarielle sur l'implémentation de l'Approche ci-dessus a relevé 2 régressions réelles, corrigées directement (root cause hors `<frozen-after-approval>`, pas de renégociation nécessaire) : la vérification de collision de nom (point a) n'était pas atomique (instantané pré-transaction) -- déplacée à l'intérieur de la transaction ; `submitEditBlock` utilisait une valeur figée à l'appel (`selectedDayTemplateId` puis `currentBlock.dayTemplateId`, tout aussi périmée) pour le `dayTemplateId` du clone -- corrigé en relisant la ligne depuis l'intérieur de la transaction. Voir Dev Agent Record de la story pour le détail complet. `vitest run` : 282/282.

## Code Map

- `src/db.js` -- nouvelle `db.version(11)` retirant `&name` sur `dayTemplates`.
- `src/components/ConfigurationView.jsx` -- `createDayTemplate`, `submitRenameTemplate`, `submitEditBlock` uniquement (pas les sections ARIA/focus, traitées dans le spec -3).
- `src/components/ConfigurationView.test.jsx` -- tests ciblant ces 3 fonctions.

## Tasks & Acceptance

**Execution:**
- [x] `src/db.js` -- `db.version(11).stores({..., dayTemplates: 'id, name', ...})` (reprendre toutes les autres tables inchangées, comme les versions précédentes) -- retire l'unicité qui bloquait le renommage vers un nom archivé.
- [x] `src/components/ConfigurationView.jsx` -- `createDayTemplate` ET `submitRenameTemplate` : ajouter une vérification applicative contre `dayTemplates` (liste active déjà filtrée) avant l'écriture, rejeter si un AUTRE modèle actif porte déjà ce nom.
- [x] `src/components/ConfigurationView.jsx` -- `submitRenameTemplate` : transaction `rw` (dayTemplates, timeBlocks, plannedDays) créant un nouveau modèle, archivant l'ancien, repointant plages actives + `plannedDays` non archivées ; no-op si nom inchangé ; `selectedDayTemplateIdRef` pour la bascule ; si frappe tardive (génération changée), faire suivre `editingTemplateId`/`editingTemplateIdRef` vers le nouvel id.
- [x] `src/components/ConfigurationView.jsx` -- `submitEditBlock` : transaction `rw` (timeBlocks, tasks) créant une nouvelle plage, archivant l'ancienne, repointant les tâches non `completed` ; no-op si horaires/catégorie inchangés ; même suivi d'id en cas de frappe tardive.
- [x] `src/components/ConfigurationView.jsx` -- ajouter `selectedDayTemplateIdRef` (ref miroir, synchronisée par effet) et l'utiliser dans `submitRenameTemplate` au lieu de l'état capturé.
- [x] `_bmad-output/implementation-artifacts/6-1-gestion-complete-des-journees-types.md` -- cocher le finding "Historical Data Corruption via Mutation", mettre à jour Dev Agent Record/Change Log/File List (ajouter `src/db.js`).
- [x] `src/components/ConfigurationView.test.jsx` -- tests : collision de nom actif rejetée, renommage vers un nom archivé autorisé, no-op sans écriture, frappe tardive + 2e envoi ne produit aucune ligne orpheline, historique préservé (tâche `completed`).

**Acceptance Criteria:**
- Given un modèle A renommé en B puis un autre modèle renommé en A (l'ancien nom de A, maintenant archivé), when soumis, then accepté sans erreur.
- Given deux modèles actifs, when l'un est renommé au nom exact de l'autre, then rejeté avec message d'erreur, aucune écriture.
- Given un renommage en cours, when l'utilisateur retape puis soumet une 2e fois avant la fin du 1er envoi, then aucune ligne de plage/jour planifié n'est orpheline après les deux envois.
- Given une tâche `completed` sur une plage, when la plage est éditée, then la tâche garde son `timeBlockId` d'origine et la ligne archivée conserve ses valeurs intactes.

## Design Notes

"Suivre le clone" pendant une frappe tardive : sans ce suivi, la ligne archivée disparaît de la liste filtrée au rendu suivant et démonte le formulaire sous l'utilisateur (pire que le bug que le garde de génération existant visait à éviter). En pointant `editingTemplateId`/`editingBlockId` vers le nouvel id, React démonte l'ancien `<li>` et monte le nouveau au même `editingTemplateId`, donc `isEditingTemplate` reste vrai -- le formulaire reste affiché (le contenu tapé est dans l'état React, pas le DOM), et un envoi suivant cible la bonne ligne active.

## Verification

**Commands:**
- `npx vitest run src/components/ConfigurationView.test.jsx` -- expected: tous les tests passent
- `npx vitest run` -- expected: suite complète verte
- `npx oxlint` -- expected: clean

## Suggested Review Order

**Schema change**

- Retire l'index unique `&name` sur `dayTemplates` (root cause du 1er bug bloquant du 1er essai), remplacé par une vérification applicative.
  [`db.js:194`](../../src/db.js#L194)

**Rename: archive+clone, doublon atomique, suivi de clone**

- Point d'entrée du renommage : no-op, vérification de collision, transaction archive+clone, suivi d'id, ref miroir `selectedDayTemplateIdRef`.
  [`ConfigurationView.jsx:429`](../../src/components/ConfigurationView.jsx#L429)

- Vérification de collision de nom réutilisée à la création (même règle qu'au renommage).
  [`ConfigurationView.jsx:296`](../../src/components/ConfigurationView.jsx#L296)

- Erreur dédiée distinguant une collision de nom d'un échec Dexie générique.
  [`ConfigurationView.jsx:47`](../../src/components/ConfigurationView.jsx#L47)

- Ref miroir de `selectedDayTemplateId`, lue APRÈS l'`await` dans `submitRenameTemplate` au lieu de l'état capturé.
  [`ConfigurationView.jsx:81`](../../src/components/ConfigurationView.jsx#L81)

**Edit de plage : même pattern, relecture live du parent**

- Édition de plage : no-op, transaction archive+clone, relecture de `dayTemplateId` DEPUIS L'INTÉRIEUR de la transaction (pas une valeur figée à l'appel).
  [`ConfigurationView.jsx:576`](../../src/components/ConfigurationView.jsx#L576)
