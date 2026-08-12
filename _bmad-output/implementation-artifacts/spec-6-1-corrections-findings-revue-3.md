---
title: 'Correctifs de revue de code — Story 6.1 (2e passe, partie B : ARIA, focus, validation)'
type: 'bugfix'
created: '2026-08-11'
status: 'done'
baseline_commit: 'b03a586d7340d072b5bff447711971dbb7319b6c'
review_loop_iteration: 0
context: []
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** 6 findings `[Review][Patch]`/vérification sur `ConfigurationView.jsx` (2e revue Story 6.1), indépendants du fix "Historical Data Corruption via Mutation" (traité séparément dans `spec-6-1-corrections-findings-revue-2.md`, pas de dépendance de code entre les deux). (1)(2) La liste des modèles utilise `role="listbox"`/`option`/`aria-selected`, mais un item en édition y insère un `<form>` : contrôle de formulaire dans une listbox (violation ARIA) et disparition de l'option sélectionnée pendant son édition. (3)(4) Ouvrir l'édition d'un modèle/d'une plage ne déplace jamais le focus dans le formulaire ; annuler/valider ne le restitue jamais au déclencheur. (5) Vérifié non reproductible : la validation whitespace-only est déjà gérée par `.trim()` (création ET renommage), avec tests couvrants existants -- à clore sans code. (6) Le formulaire de plage horaire n'interdit pas un Début postérieur à la Fin (seule l'égalité est rejetée) -> crée silencieusement un bloc traversant minuit sans avertir.

**Approach:** Remplacer listbox/option par une liste simple + `aria-pressed` sur le bouton de sélection (déjà un `<button>` natif). Ajouter un effet de focus miroir de `pendingDelete`/`deleteTriggerRef`, via une `Map` de refs par id (le bouton "Modifier" est remonté, pas réutilisé, entre les deux branches du ternaire d'affichage/édition). Rejeter `start > end` à la création et à l'édition d'une plage.

## Boundaries & Constraints

**Always:** `vitest run` et `oxlint` verts. Aucun changement à la logique de mutation Dexie (`submitRenameTemplate`/`submitEditBlock` restent, à ce stade, la version mutation-en-place déjà en base -- leur remplacement par archive+clone est traité par `spec-6-1-corrections-findings-revue-2.md`, séquencé indépendamment).

**Ask First:** Aucune.

**Never:** Ne pas toucher `toDaySegments`/`blocksOverlap` (chevauchement minuit, données existantes potentiellement en base) -- seule la soumission du formulaire rejette `start > end`. Ne pas modifier `performArchiveDayTemplate`/`performArchiveTimeBlock` (suppression) ni `WeekView.jsx`/`TodayView.jsx`/`TaskCard.jsx`.

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| Ouverture édition | Clic "Modifier" (modèle ou plage) | Focus sur le 1er champ du formulaire | N/A |
| Fermeture édition | "Annuler" ou soumission réussie | Focus restitué au bouton "Modifier" (via Map par id) ; repli sur le titre de section sinon | N/A |
| Heure invalide (ajout) | Début=14:00, Fin=09:00 | Rejeté, message d'erreur, aucune écriture | Égalité déjà rejetée, inchangé |
| Heure invalide (édition) | Édition d'une plage existante avec Début > Fin | Rejeté, message d'erreur, plage inchangée | Idem |

</frozen-after-approval>

> **Note de reprise (2026-08-11, `spec-6-1-corrections-findings-revue-4.md`) — deux détails de cette spec décrivent un comportement qui n'existe plus.**
> L'**archive+clone du RENOMMAGE** hérité de `spec-6-1-corrections-findings-revue-2.md` a été **réverté** : `submitRenameTemplate` mute de nouveau sa ligne en place. Conséquences ici : (1) ligne « Fermeture édition » de la matrice — pour un **modèle**, le focus revient toujours sur le bouton « Modifier », le repli sur le titre de section n'a plus lieu d'être (l'id survit à une soumission réussie, donc la Map retrouve toujours le nœud) ; il ne subsiste que pour les **plages**, qui archivent+clonent encore. (2) `shouldFocusTemplateFormRef` et la limitation résiduelle « focus retombant sur `<body>` » du Spec Change Log ci-dessous n'ont plus d'objet côté renommage, faute de suivi de clone et de remount — elles ne concernent plus que `submitEditBlock`.
> **Reste valide et en place :** tout le volet ARIA (`aria-pressed` en remplacement du pattern `listbox`/`option`), le focus à l'ouverture de l'édition, la restitution au bouton « Modifier » via la `Map` par id, le rejet `Début > Fin` en ajout et en édition, et `isFocusedOnFormField` (encore utilisé par le suivi de clone des plages).

## Spec Change Log

- 2026-08-11 (post-implémentation, findings **patch**, pas de nouvelle boucle) : une 2ᵉ passe adversarielle (Blind Hunter + Edge Case Hunter) a relevé 2 régressions réelles, corrigées directement (root cause hors `<frozen-after-approval>`) : le rejet `start > end` s'appliquait à tort à une plage historique traversant minuit dont seule la catégorie changeait -- corrigé en ne validant les heures que si elles ont réellement changé (`areTimesUnchanged`) ; les effets de focus redéplaçaient le focus dans le champ même après que l'utilisateur l'ait déjà quitté (ex. "Annuler"), lors d'un suivi de clone silencieux hérité de `spec-6-1-corrections-findings-revue-2.md` -- corrigé avec un ref "faut-il focaliser" réévalué via `isFocusedOnFormField` (focus sur un champ, pas un bouton du même formulaire) au moment du suivi. Deux limitations résiduelles documentées comme acceptées dans `deferred-work.md` plutôt que corrigées (hors périmètre des findings ARIA/focus traités ici) : `aria-pressed` reste sémantiquement imparfait pour une sélection unique (relevé par les 2 revues, un `radiogroup` serait plus juste) ; le focus retombe sur `<body>` (pas restitué à un équivalent) dans le cas résiduel où l'utilisateur avait quitté le formulaire au moment du suivi de clone. `vitest run` : 292/292.

## Code Map

- `src/components/ConfigurationView.jsx` -- structure de liste (`role`), effets de focus, validation d'heures. Ne touche pas à `submitRenameTemplate`/`submitEditBlock` au-delà de l'ajout du rejet `start > end` (ligne indépendante des transactions Dexie).
- `src/components/ConfigurationView.test.jsx` -- 38 requêtes `role: 'option'` -> `role: 'button'` ; nouveaux tests focus/validation.

## Tasks & Acceptance

**Execution:**
- [x] `src/components/ConfigurationView.jsx` -- retirer `role="listbox"` (ul), `role="presentation"` (li), `role="option"`/`aria-selected` (bouton de sélection) ; remplacer par `aria-pressed` sur le bouton -- élimine la violation ARIA "formulaire dans une listbox" et la disparition de l'option sélectionnée.
- [x] `src/components/ConfigurationView.jsx` -- ajouter un effet miroir de `pendingDelete`/`deleteTriggerRef` pour `editingTemplateId`/`editingBlockId` : focus sur le 1er champ à l'ouverture, restitution au bouton "Modifier" (via `Map` de refs par id, repli sur le titre de section) à la fermeture -- le nœud DOM du déclencheur est remonté entre les deux branches du ternaire, une ref simple ne suffit pas.
- [x] `src/components/ConfigurationView.jsx` -- `addTimeBlock`/`submitEditBlock` : ajouter un rejet explicite quand `startMinutes > endMinutes` (égalité déjà rejetée) -- empêche la création silencieuse d'un bloc traversant minuit par erreur de saisie.
- [x] `_bmad-output/implementation-artifacts/6-1-gestion-complete-des-journees-types.md` -- cocher les 5 findings traités (ARIA x2, focus x2, start>end) et le Whitespace-Only vérifié non reproductible, mettre à jour Dev Agent Record/Change Log/File List.
- [x] `src/components/ConfigurationView.test.jsx` -- migrer les 38 requêtes `role: 'option'` -> `role: 'button'` (`selected` -> `pressed`) ; ajouter des tests pour focus à l'ouverture/la fermeture, rejet `start > end` en ajout et en édition.

**Acceptance Criteria:**
- Given le bouton "Modifier" d'un modèle ou d'une plage, when il est activé, then le focus clavier arrive dans le formulaire d'édition, et revient sur "Modifier" (ou le titre de section à défaut) après Annuler ou une soumission réussie.
- Given le formulaire d'ajout ou d'édition de plage horaire, when l'heure de début est postérieure à l'heure de fin, then la soumission est rejetée avec un message d'erreur et aucune écriture n'a lieu.

## Design Notes

Map de refs par id (pas une ref simple type `deleteTriggerRef`) : contrairement à la suppression (déclencheur monté jusqu'à l'action effective), le ternaire édition/affichage démonte et remonte un DOM différent à chaque bascule -- `event.currentTarget` capturé à l'ouverture pointerait vers un nœud détaché à la fermeture. Une ref "valeur précédente" (`previousEditingTemplateIdRef`/`previousEditingBlockIdRef`) garde l'id au moment de la fermeture pour retrouver le nœud actuel dans la Map.

## Verification

**Commands:**
- `npx vitest run src/components/ConfigurationView.test.jsx` -- expected: tous les tests passent
- `npx vitest run` -- expected: suite complète verte
- `npx oxlint` -- expected: clean

## Suggested Review Order

**ARIA**

- Bouton de sélection de modèle : `role="option"`/`aria-selected` remplacés par `aria-pressed` (limitation résiduelle documentée : sémantique de sélection unique imparfaite, cf. `deferred-work.md`).
  [`ConfigurationView.jsx:967`](../../src/components/ConfigurationView.jsx#L967)

**Focus : ouverture, fermeture, suivi de clone**

- Effet miroir de `pendingDelete` pour les Journées Types : ouverture, fermeture, et suivi de clone via `isFocusedOnFormField` (ne redéplace le focus que si l'utilisateur y est encore).
  [`ConfigurationView.jsx:160`](../../src/components/ConfigurationView.jsx#L160)

- Même effet pour les Plages Horaires.
  [`ConfigurationView.jsx:163`](../../src/components/ConfigurationView.jsx#L163)

- Fonction de détection "encore en train de saisir" (champ vs bouton du même formulaire), au cœur du durcissement post-revue.
  [`ConfigurationView.jsx:16`](../../src/components/ConfigurationView.jsx#L16)

- Point d'application côté renommage : ne redéplace le focus vers le clone que si l'utilisateur est encore dans un champ.
  [`ConfigurationView.jsx:538`](../../src/components/ConfigurationView.jsx#L538)

- Même garde côté édition de plage.
  [`ConfigurationView.jsx:700`](../../src/components/ConfigurationView.jsx#L700)

**Validation heures : rejet `start > end`, granularité du no-op**

- Rejet à la création d'une plage.
  [`ConfigurationView.jsx:377`](../../src/components/ConfigurationView.jsx#L377)

- Distinction "heures inchangées" vs "rien n'a changé" dans l'édition de plage (durcissement post-revue : une plage historique dont seule la catégorie change ne doit pas être validée sur des heures qu'on ne touche pas).
  [`ConfigurationView.jsx:589`](../../src/components/ConfigurationView.jsx#L589)

- Rejet à l'édition, scopé aux seules heures effectivement modifiées.
  [`ConfigurationView.jsx:622`](../../src/components/ConfigurationView.jsx#L622)
