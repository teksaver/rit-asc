---
title: 'Story 6.2 : Attacher une Routine à une Journée Type'
type: 'feature'
created: '2026-08-12'
status: 'done'
baseline_commit: 'f3cc1370e8b0673086ab35954c44d936dc593e19'
review_loop_iteration: 3
context: ['{project-root}/_bmad-output/project-context.md', '{project-root}/_bmad-output/implementation-artifacts/epic-6-context.md']
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem :** Une tâche récurrente (ex. « Prendre médicaments ») doit aujourd'hui être replanifiée à la main chaque jour, ce qui est exactement la corvée que l'Issue #7 demande d'éliminer. Rien dans le modèle actuel ne permet de rattacher une tâche à une Plage Horaire d'une Journée Type pour qu'elle s'y instancie automatiquement.

**Approach :** Une tâche du Dépôt peut être marquée `isRoutine: true` (reste indéfiniment au Dépôt). Elle s'attache à une Plage Horaire d'une Journée Type via une nouvelle table de jonction `templateRoutines`. Quand ce modèle est assigné à une date (assignation directe, duplication de semaine, onboarding), un clone (`isRoutine:false`, `sourceRoutineId` renseigné) est instancié pour chaque routine attachée, de façon idempotente si la date est réassignée.

## Boundaries & Constraints

**Always :**
- Migration additive (AD-5) : `db.version(13)` ajoute seulement `templateRoutines: 'id, timeBlockId, taskId'`, sans `.upgrade()`.
- Instanciation sur action explicite uniquement (AD-2), jamais en tâche de fond.
- Idempotente : un couple (`sourceRoutineId`, `timeBlockId`) déjà cloné sur ce `plannedDayId` n'est pas recloné. Une Routine attachée à plusieurs Plages du même modèle produit UN clone PAR Plage attachée (décision confirmée le 2026-08-12 : usage « plusieurs fois par jour », ex. matin+soir).
- Modifier/compléter/retirer un clone n'altère jamais la Routine source, et inversement.
- Aucun mécanisme de retour AUTOMATIQUE au Dépôt ne s'applique à un clone (`sourceRoutineId` défini) : `cycleJump.js`, `performArchiveDayTemplate` (ConfigurationView.jsx) et la branche `existingNext` de `performDuplicate` (WeekView.jsx) l'excluent tous les trois — ce sont les 3 mécanismes existants qui renvoient automatiquement une tâche au Dépôt. Le retrait MANUEL d'une tâche par l'utilisateur (bouton « Retirer », swipe) reste, lui, toujours possible sur un clone comme sur toute autre tâche — l'invariant ne porte que sur l'automatique. La suppression d'une Plage Horaire (`performArchiveTimeBlock`) n'est pas un 4ᵉ mécanisme de retour au Dépôt : elle vide `timeBlockId` en conservant `plannedDayId` (comportement déjà établi par la Story 6.1 pour toute tâche, « Jour entier ») — un clone y est traité comme n'importe quelle tâche, ce n'est pas une régression.
- Une tâche `isRoutine:true` ne quitte jamais le Dépôt : ni assignation manuelle (glisser-déposer, sélecteur), ni marquage `isRoutine:true` a posteriori sur une tâche déjà assignée. Ces deux sens sont gardés symétriquement.
- Instanciation ajoutée aux 3 écritures de `plannedDays` (`upsertPlannedDay`, `performDuplicate` dans WeekView.jsx, `ensureOnboarding`) via un helper partagé, pas une logique triplée.
- Verrous scopés par id (Set + Ref), sur le modèle `pendingBlockActionIds` (Story 6.1, AD-7).
- Plusieurs Routines par Plage, une Routine attachable à plusieurs Plages : aucune contrainte d'unicité sur `templateRoutines`.

**Ask First :** _Aucune — comportement entièrement fixé par les AC de l'Epic 6._

**Never :**
- Démarquer `isRoutine` avec des attachements actifs sans les détacher d'abord (bloquer, message explicite).
- Indexer `isRoutine` : filtrage JS après `.toArray()`, comme `archived` (Story 6.1).
- Traiter la vue historique d'un jour dont le modèle a changé depuis (limitation connue, différée en 6.1).

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| Instanciation simple | Modèle avec 1 Routine attachée, assigné à une date sans `PlannedDay` existant | 1 clone créé (`isRoutine:false`, `sourceRoutineId`, `plannedDayId`, `timeBlockId` corrects) | N/A |
| Réassignation idempotente | Même modèle réassigné à la même date déjà instanciée | Aucun second clone créé pour la même Routine | N/A |
| Duplication de semaine | Modèle avec Routine dupliqué via `performDuplicate` | Clone instancié pour chaque nouvelle date, comme l'assignation directe | N/A |
| Détachement | Routine détachée d'une Plage après instanciation de clones passés | Clones déjà créés inchangés ; plus aucune nouvelle instanciation pour cette Plage | N/A |
| Plage archivée | Plage horaire portant une Routine attachée, puis archivée (Story 6.1) | La Routine n'est plus instanciée pour cette Plage (jointure filtrée `!archived`) | N/A |
| Clone non coché en fin de journée | Clone `isRoutine:false` non complété, jour révolu | Aucun des 3 mécanismes de retour Dépôt/déplacement (`cycleJump.js`, `performArchiveDayTemplate`, `performDuplicate`) ne le déplace : reste sur place | N/A |
| Démarquage bloqué | Tâche `isRoutine:true` avec ≥1 attachement actif **sur une Plage non archivée**, utilisateur retire le marqueur | Action rejetée, message invitant à détacher d'abord | Message utilisateur explicite, pas d'écriture |
| Routine sur plusieurs Plages du même modèle | Une Routine attachée aux Plages A et B d'un même modèle, assigné à une date | 2 clones créés (un par Plage), chacun coché indépendamment | N/A |

</frozen-after-approval>

## Code Map

- `src/db.js:215-222` -- v12 actuel (référence de style) ; ajouter `db.version(13)` avec `templateRoutines: 'id, timeBlockId, taskId'`, sans `.upgrade()`.
- `src/services/routines.js` (NOUVEAU) -- `instantiateRoutineClones(dayTemplateId, plannedDayId)`, appelée DANS la transaction `rw` de l'appelant : lit les `templateRoutines` des Plages actives, saute les couples (`sourceRoutineId`,`timeBlockId`) déjà clonés sur ce `plannedDayId`, crée le reste via `db.tasks.add`. Checklist clonée avec tous les items remis à `isCompleted:false` (jamais l'état de la source).
- `src/components/WeekView.jsx:312-320` (`upsertPlannedDay`) et `:402-472` (`performDuplicate`, put à 444-448) -- ajouter `db.tasks`/`db.templateRoutines` aux tables de transaction, appeler le helper après chaque écriture `plannedDays`.
- `src/components/WeekView.jsx` (`performDuplicate`, branche `existingNext`) et `src/components/ConfigurationView.jsx` (`performArchiveDayTemplate`) -- exclure `task.sourceRoutineId` défini du retour au Dépôt, même garde que `cycleJump.js`.
- `src/services/onboarding.js:42-99` (write à 89-93, `ensureOnboarding`) -- même ajout.
- `src/services/cycleJump.js:43-45` -- filtre `candidateTasks` : exclure `task.sourceRoutineId` défini.
- `src/components/ConfigurationView.jsx:47-58` (`DuplicateTemplateNameError`/`MissingRowError`) -- convention à réutiliser pour un garde d'erreur (ex. ligne disparue entre affichage et écriture) ; réutiliser aussi pour rejeter un attachement (`taskId`,`timeBlockId`) déjà existant et pour re-vérifier `isRoutine` à l'intérieur de la transaction d'attache.
- `src/components/ConfigurationView.jsx:121-132` -- pattern de verrou par id à dupliquer, scopé par `timeBlockId`.
- `src/components/ConfigurationView.jsx:1019-1147` -- liste des Plages : ajouter « Routines attachées » (Détacher + `<select>` de tâches `isRoutine` du Dépôt + Attacher). `db.tasks` pas encore importé ici — à ajouter. `selectDayTemplate` doit réinitialiser l'état d'erreur/sélection de routine, comme il le fait déjà pour les blocs.
- `src/components/TaskEnrichment.jsx` -- checkbox « Routine », `db.tasks.update(task.id, { isRoutine })`, garde de blocage si attachements actifs **sur une Plage non archivée** (filtrer `templateRoutines` par bloc `!archived` avant de compter) ; empêcher de marquer `isRoutine:true` une tâche qui porte déjà `sourceRoutineId` (un clone n'est jamais lui-même une Routine) ; empêcher aussi de marquer `isRoutine:true` une tâche dont `plannedDayId !== UNASSIGNED_PLANNED_DAY_ID` (déjà assignée) -- symétrique du garde ci-dessous. Verrou par id (Set+Ref, AD-7) sur le toggle lui-même, comme `attachRoutine`/`detachRoutine`.
- `src/components/WeekView.jsx`/`TodayView.jsx` -- chemins d'assignation manuelle (glisser-déposer, `<select>` de réaffectation) : refuser/exclure une tâche `isRoutine:true` -- elle ne doit jamais quitter le Dépôt (AC déjà approuvée).
- `src/components/TaskCard.jsx:325-337` -- badge « Routine » dans `task-card__tags` si `task.isRoutine`.
- `src/components/ConfigurationView.jsx` (`performArchiveTimeBlock`, pré-existante Story 6.1, NON modifiée) -- ajouter un test confirmant qu'un clone y est traité comme toute tâche (repli sur « Jour entier », `plannedDayId` conservé) -- pin de comportement, pas un changement de code.

**Correctifs de la revue de code du 2026-08-13 (round 4) :**

- `src/services/onboarding.test.js:78-90` -- le test « appelle instantiateRoutineClones » n'assertionne que `templateRoutines.count() === 0` et `tasks === 0`, deux vérités triviales qui resteraient vertes même si l'appel de `src/services/onboarding.js:103` était supprimé : le remplacer par un espion de module (`import * as routines from './routines'` puis `vi.spyOn(routines, 'instantiateRoutineClones')`, implémentation réelle conservée) et asserter `toHaveBeenCalledWith(dayTemplateId, plannedDay.id)` avec les ids réellement créés par l'onboarding. Précédent du projet : `src/App.test.jsx:137` espionne déjà `cycleJump.executeCycleJump` sur le namespace de module. `restoreMocks` n'étant pas activé (`vite.config.js:45-49`), ajouter `vi.restoreAllMocks()` à l'`afterEach` existant (`src/services/onboarding.test.js:16-18`). Le test doit échouer si l'appel est retiré -- c'est le critère de réussite du correctif.
- `src/components/ConfigurationView.jsx:161` (`routineErrorMsg`) et `:1347-1351` (rendu) -- le message est rendu après le `</ul>` de la liste des Plages (`:1345`), loin de la Plage où l'utilisateur a agi : conserver UN SEUL état d'erreur mais lui adjoindre le `timeBlockId` concerné, disponible dans les 4 sites d'écriture (`:859`, `:883`, `:886` via le paramètre `timeBlockId` d'`attachRoutine` `:854` ; `:907` via `detachRoutine` `:898`, auquel il faut passer `block.id` en 2ᵈ argument depuis l'appel `:1295`). Rendre la bannière à l'intérieur de `configuration-view__block-routines` (`:1274-1339`) quand elle concerne ce bloc, et supprimer le rendu global `:1347-1351`. Réutiliser le markup exact des bannières existantes (`<div className="configuration-view__error" role="alert">`, cf. `:1353-1357`). `selectDayTemplate:340` doit remettre l'id de bloc à zéro en même temps que le texte.
- `src/components/ConfigurationView.jsx:1308-1326` (`<select>` d'attache) et `:1328-1337` (bouton « Attacher ») -- NE PAS ajouter `disabled` : `aria-disabled` seul est la convention délibérée et documentée du projet pour un verrou scopé par id (`src/components/WeekView.jsx:110-112`, rappelée en `src/components/ConfigurationView.jsx:162-166`) -- un contrôle réellement désactivé perd le focus clavier au commit. La ligne de partage du fichier est nette : verrou scopé par id ⇒ `aria-disabled` ; verrou global de formulaire ⇒ `disabled`. L'écart réel est l'absence du garde inline `if (pendingRoutineActionIds.has(`attach:${block.id}`)) return` dans le `onClick:1334` et le `onChange:1313`, que possèdent les 7 autres contrôles `aria-disabled` cliquables du fichier (`:1060`, `:1090`, `:1102`, `:1224`, `:1253`, `:1265`, `:1294`) : l'ajouter pour aligner le comportement. L'écriture reste par ailleurs protégée par le garde sur ref (`:855-856`), inchangé.
- `src/components/ConfigurationView.jsx:1289-1291` (`aria-label` du bouton « Détacher ») -- deux Plages portant la même Routine produisent deux boutons au label strictement identique : le suffixer par les horaires de la Plage, sur le modèle déjà en place pour « Supprimer la plage » (`:1262`), avec le séparateur en-dash entouré d'espaces (` – `) utilisé partout dans le fichier. Aligner au passage le libellé du cas orphelin sur le texte visible (`:1285` affiche « Tâche supprimée », le label dit « supprimée »).
- `src/components/WeekView.jsx:253` et `src/components/TodayView.jsx:141` -- le refus d'assignation manuelle d'une tâche `isRoutine:true` est silencieux : rien ne distingue côté UI un refus d'un succès, alors que tous les autres gardes de cette story affichent un message. Aucun mécanisme à créer, seulement à brancher. WeekView : le garde est dans le callback de transaction (`:246-255`) -- lui faire remonter un sentinelle hors de la transaction (comme le fait déjà TodayView) puis signaler via le trio `errorSeqRef`/`setError` déjà utilisé en `:259-263`, rendu par `errorBanner:650-664`. TodayView : `wasAssigned` (`:134-145`) remonte DÉJÀ `false`, mais confondu avec le cas « tâche introuvable » -- distinguer les deux et écrire dans `errorMsg` (`:27`, rendu `:198-202`) sur le modèle de `:148`. Même formulation dans les deux vues, sans rouge d'alerte (palette Zen).

**Correctifs de la revue du round 4b (2026-08-13) — défauts d'adoption de la nouvelle table par des sites pré-existants :**

- `src/components/ConfigurationView.jsx:685-710` (`submitEditBlock`, pré-existante Story 6.1) -- l'édition d'une Plage est un archive+clone : elle insère un NOUVEL id de bloc (`:697-703`), archive l'ancien (`:704`) et repointe les tâches non terminées via `.modify({ timeBlockId: newBlockId })` (`:705-709`) -- mais NE repointe PAS `db.templateRoutines`, table absente de sa transaction. Conséquence : modifier les horaires ou la catégorie d'une Plage tue silencieusement toutes ses Routines attachées ; la ligne d'attachement reste sur le bloc archivé, donc n'est plus jamais lue par `instantiateRoutineClones` (filtre `!archived`, `src/services/routines.js:30-36`) ni rendue par `templateRoutinesByBlockId` -- il n'existe même plus de bouton « Détacher » pour la récupérer. Ajouter `db.templateRoutines` à la transaction et faire suivre les attachements exactement comme les tâches. `submitEditBlock` est le DERNIER site du code qui migre des références d'un ancien id de bloc vers un nouveau (vérifié : les seuls autres `timeBlocks.add`/`bulkAdd` hors tests sont `ConfigurationView.jsx:448` et `onboarding.js:82`, deux créations simples). Même classe de défaut que le finding round 1 sur les 3 mécanismes de retour au Dépôt, et à ne pas confondre avec le comportement VOULU et déjà épinglé « archiver une Plage ne purge pas ses attachements » (`ConfigurationView.test.jsx:2423`) : ici l'utilisateur n'a rien supprimé.
- `src/services/suggestionEngine.js:13-16` -- `suggestTasksForBlock` ne filtre que `status !== 'completed'`, `!task.timeBlockId` et la catégorie : une Routine, qui par conception séjourne au Dépôt avec `status:'inbox'`, satisfait ces critères et est donc proposée dans « Que pourrais-je faire ? » (`src/components/TodayView.jsx:220`, rendue avec `onAssign={assignTask}` `:284-294`) -- où le seul résultat possible est désormais le refus `ROUTINE_STAYS_IN_DEPOT_MSG`. Exclure `task.isRoutine` du moteur : même défaut d'adoption de l'invariant « une Routine ne quitte jamais le Dépôt » par un site pré-existant. `src/services/suggestionEngine.test.js` n'a aucun cas `isRoutine`.
- `src/components/ConfigurationView.test.jsx` -- les 2 gardes inline ajoutés au round 4 (`onChange` du `<select>` d'attache, `onClick` d'« Attacher ») n'ont AUCUNE couverture falsifiable : la revue a muté chacun des deux (retrait du `if (isAttachPending) return`) et les 92 tests du fichier restent verts. Le test « double clic sur Attacher » passe sur la seule force du verrou par ref d'`attachRoutine` (`:855-856`), pas sur les gardes. Ajouter un test qui, pendant une écriture d'attache maintenue en vol, déclenche un `change` sur le `<select>` ET un 2ᵉ clic, puis observe que ni l'un ni l'autre n'a d'effet -- sinon le correctif du round 4 est lui-même une broken-verification, exactement le défaut que ce round était censé corriger.

## Tasks & Acceptance

**Execution :**
- [x] `src/db.js` -- `db.version(13)` + table `templateRoutines` -- table requise pour l'attachement.
- [x] `src/services/routines.js` -- `instantiateRoutineClones(dayTemplateId, plannedDayId)` -- helper unique pour les 3 points d'appel.
- [x] `src/components/WeekView.jsx` (`upsertPlannedDay`, `performDuplicate`) -- appeler le helper après chaque écriture `PlannedDay`.
- [x] `src/services/onboarding.js` (`ensureOnboarding`) -- même appel, 3ᵉ point d'entrée.
- [x] `src/services/cycleJump.js` -- exclure `sourceRoutineId` du balayage -- décision produit du 2026-08-12.
- [x] `src/services/routines.js` -- idempotence par couple (`sourceRoutineId`,`timeBlockId`) au lieu de `sourceRoutineId` seul -- un clone par Plage attachée (revue du 2026-08-12) -- checklist clonée avec `isCompleted:false` sur chaque item.
- [x] `src/components/WeekView.jsx` (`performDuplicate`, branche `existingNext`) et `src/components/ConfigurationView.jsx` (`performArchiveDayTemplate`) -- exclure les clones (`sourceRoutineId` défini) du retour au Dépôt -- ferme le même trou que `cycleJump.js` pour les 2 autres mécanismes de retour au Dépôt.
- [x] `src/components/ConfigurationView.jsx` -- UI attache/détache par Plage, verrou scopé par id.
- [x] `src/components/ConfigurationView.jsx` -- rejeter un attachement (`taskId`,`timeBlockId`) déjà existant ; re-vérifier `isRoutine` dans la transaction d'attache ; réinitialiser l'erreur/sélection de routine dans `selectDayTemplate`.
- [x] `src/components/TaskEnrichment.jsx` -- toggle `isRoutine`, garde de blocage si attachements actifs.
- [x] `src/components/TaskEnrichment.jsx` -- ne compter que les attachements sur Plage **non archivée** dans le garde de blocage ; empêcher de marquer `isRoutine:true` une tâche portant déjà `sourceRoutineId`.
- [x] `src/components/TaskCard.jsx` -- badge « Routine ».
- [x] Tests -- `db.migrations.test.js` (v12→v13), `routines.test.js` (nouveau), `WeekView.test.jsx`, `onboarding.test.js`, `cycleJump.test.js`, `ConfigurationView.test.jsx`, `TaskEnrichment.test.jsx`/`TaskCard.test.jsx` -- couvrent la matrice I/O ci-dessus.
- [x] Tests -- couvrir : un clone par Plage attachée (2 Plages, même Routine, même jour), checklist remise à zéro sur le clone, clone jamais renvoyé au Dépôt par `performArchiveDayTemplate`/`performDuplicate`, attachement dupliqué rejeté, démarquage non bloqué par une Plage archivée, clone non marquable Routine, rendu « Tâche supprimée » pour un attachement orphelin.
- [x] `src/components/WeekView.jsx`/`TodayView.jsx` -- refuser l'assignation manuelle (glisser-déposer, sélecteur) d'une tâche `isRoutine:true` -- elle ne quitte jamais le Dépôt.
- [x] `src/components/TaskEnrichment.jsx` -- refuser `isRoutine:true` sur une tâche déjà assignée (`plannedDayId` non vide) ; verrou par id sur le toggle lui-même.
- [x] Tests -- couvrir : assignation manuelle d'une Routine refusée (WeekView et TodayView), marquage `isRoutine` refusé sur une tâche assignée, double-clic sur le toggle Routine sans double écriture, clone traité comme toute tâche par `performArchiveTimeBlock` (repli « Jour entier », jamais supprimé/déplacé au Dépôt).
- [x] `src/components/WeekView.test.jsx` -- ajouter `db.templateRoutines.clear()` au `beforeEach` de plus haut niveau -- hygiène de test, alignée sur les 3 autres fichiers touchés par cette story.
- [x] `src/components/ConfigurationView.test.jsx` -- test de pin : attacher une Routine n'instancie pas rétroactivement de clone pour une journée déjà planifiée avec ce modèle (AD-2) -- documente un comportement déjà correct, non testé jusqu'ici.
- [x] `src/services/onboarding.test.js` -- rendre falsifiable le test d'appel d'`instantiateRoutineClones` (espion de module + assertion sur les arguments, `vi.restoreAllMocks()` en `afterEach`) -- finding `[Patch]` de la revue du 2026-08-13.
- [x] `src/components/ConfigurationView.jsx` -- rendre le message d'erreur de routine contextuel à la Plage concernée (état d'erreur unique + `timeBlockId`), supprimer la bannière globale.
- [x] `src/components/ConfigurationView.jsx` -- garde inline sur le `<select>` et le bouton « Attacher » pendant une attache en vol, SANS ajouter `disabled` (convention `aria-disabled` du projet).
- [x] `src/components/ConfigurationView.jsx` -- `aria-label` de « Détacher » désambiguïsé par les horaires de la Plage ; libellé du cas orphelin aligné sur le texte visible.
- [x] `src/components/WeekView.jsx`/`src/components/TodayView.jsx` -- message explicite au refus d'assignation manuelle d'une tâche `isRoutine:true`, via les canaux d'erreur existants de chaque vue.
- [x] Tests -- couvrir : le test onboarding échoue si l'appel à `instantiateRoutineClones` est retiré ; le message d'erreur de routine est rendu dans la Plage concernée et nulle part ailleurs ; un message explicite s'affiche au refus d'assignation manuelle d'une Routine (WeekView et TodayView) ; deux Plages portant la même Routine exposent des `aria-label` de « Détacher » distincts ; double-clic sur « Attacher » sans double écriture.
- [x] `src/components/ConfigurationView.jsx` (`submitEditBlock`) -- faire suivre les attachements `templateRoutines` vers le nouvel id de bloc, comme les tâches -- ferme une perte silencieuse de la fonctionnalité centrale de la story.
- [x] `src/services/suggestionEngine.js` -- exclure les tâches `isRoutine:true` des suggestions -- une Routine proposée ne peut que se faire refuser.
- [x] Tests -- couvrir : une Routine attachée survit à l'édition des horaires de sa Plage et continue d'instancier son clone (niveau UI dans `ConfigurationView.test.jsx` ET niveau service dans `routines.test.js`) ; une Routine n'est jamais proposée par `suggestTasksForBlock` (`suggestionEngine.test.js`) ni dans le panneau « Que pourrais-je faire ? » (`TodayView.test.jsx`) ; les 2 gardes inline du couple attache sont falsifiables (retirer l'un ou l'autre doit faire rougir un test).

**Acceptance Criteria :**
- Given une tâche du Dépôt, when je la marque « Routine », then elle reste indéfiniment au Dépôt quelles que soient ses planifications.
- Given une Journée Type et une Plage Horaire, when j'y attache une Routine, then l'association est enregistrée sur le modèle, jamais sur une date.
- Given une Journée Type portant des Routines, when je l'assigne à une date (assignation directe ou duplication de semaine), then un clone de chaque Routine attachée est instancié (`isRoutine:false`, `sourceRoutineId`, `plannedDayId`, `timeBlockId` corrects).
- Given un clone déjà instancié pour une date, when la même date est réassignée au même modèle, then aucun second clone n'est créé pour la même Routine.
- Given un clone dans ma journée, when je le coche réalisé ou le modifie, then la Routine source reste intacte au Dépôt.
- Given un clone non coché en fin de plage horaire, when le jour devient passé, then il reste visible à son emplacement, jamais déplacé ni renvoyé au Dépôt par `cycleJump.js`.
- Given une tâche marquée « Routine », when je tente de l'affecter manuellement à une journée ou à une plage (glisser-déposer ou sélecteur), then l'affectation est refusée ET un message explicite en donne la raison, en Vue Semaine comme en Vue Aujourd'hui.
- Given une erreur d'attache ou de détache d'une Routine sur une Plage Horaire, when le message s'affiche, then il apparaît dans la Plage concernée et nulle part ailleurs.
- Given une Plage Horaire portant des Routines attachées, when j'en modifie les horaires ou la catégorie, then ses attachements suivent la Plage éditée et continuent d'instancier leurs clones.
- Given une Routine dans le Dépôt, when j'ouvre « Que pourrais-je faire ? » sur une plage horaire, then elle n'est jamais proposée.

### Review Findings

- [x] [Review][Patch] Broken-verification in onboarding test [`src/services/onboarding.test.js`]
- [x] [Review][Defer] Orphaned Clones on Week Duplication [`src/components/WeekView.jsx`] — deferred, pre-existing
- [x] [Review][Patch] Poor Error Message Placement [`src/components/ConfigurationView.jsx`] — remonté dans le périmètre le 2026-08-13 (décision Sylvain)
- [x] [Review][Patch] Incomplete Input Disabling [`src/components/ConfigurationView.jsx`] — remonté le 2026-08-13 ; finding REQUALIFIÉ : pas de `disabled` à ajouter (convention `aria-disabled` délibérée), l'écart réel est le garde inline manquant
- [x] [Review][Defer] Race Condition on Selection Reset [`src/components/ConfigurationView.jsx`] — deferred, pre-existing
- [x] [Review][Defer] Form Submission Inconsistency [`src/components/ConfigurationView.jsx`] — deferred, pre-existing
- [x] [Review][Defer] Missing Confirmation on Destructive Action [`src/components/ConfigurationView.jsx`] — deferred, pre-existing
- [x] [Review][Defer] Missing Screen Reader Feedback [`src/components/ConfigurationView.jsx`] — deferred, pre-existing
- [x] [Review][Defer] Idempotence Flaw on Manual Move [`src/services/routines.js`] — deferred, pre-existing
- [x] [Review][Patch] Silent Rejection on Drag & Drop [`src/components/WeekView.jsx`] + `TodayView.jsx` — remonté dans le périmètre le 2026-08-13 (décision Sylvain)
- [x] [Review][Defer] UI State Mutually Exclusive [`src/components/ConfigurationView.jsx`] — deferred, pre-existing
- [x] [Review][Patch] Ambiguous ARIA Labels [`src/components/ConfigurationView.jsx`] — remonté dans le périmètre le 2026-08-13 (décision Sylvain)

## Spec Change Log

- **2026-08-12, revue round 1 (Blind Hunter + Edge Case Hunter + Verification Gap).** Deux constats ont déclenché cette boucle :
  - **intent_gap, résolu par Sylvain :** le texte gelé « Idempotente : un `sourceRoutineId` déjà cloné sur ce `plannedDayId` n'est pas recloné » ne précisait pas le cas d'une Routine attachée à plusieurs Plages du MÊME modèle — l'implémentation initiale, fidèle au texte, ne créait qu'un seul clone au total (Plage gagnante non déterministe). Décision : un clone PAR Plage attachée. Le texte gelé (Boundaries, I/O Matrix) est amendé en conséquence.
  - **bad_spec :** le Code Map/Tasks n'énuméraient que `cycleJump.js` parmi les mécanismes de retour au Dépôt à exclure pour un clone, alors que `performArchiveDayTemplate` et la branche `existingNext` de `performDuplicate` (tous deux pré-existants, non touchés par cette story) renvoient aussi inconditionnellement les tâches non terminées au Dépôt — un clone non coché y aurait donc disparu, contredisant l'invariant déjà acté. Boundaries élargi pour nommer les 3 mécanismes ; Code Map/Tasks complétés.
  - **KEEP :** tout le reste de l'implémentation (migration v13, `instantiateRoutineClones` hors des 2 points ci-dessus, UI d'attache/détache, badge, toggle Routine, tests existants) est correct et conservé tel quel — seule l'idempotence et les 2 mécanismes de retour au Dépôt sont réécrits.
  - **Patches groupés dans la même passe** (non ambigus, sans renégociation) : checklist clonée avec `isCompleted:false` (au lieu de l'état de la source) ; garde de blocage du démarquage `isRoutine` limitée aux attachements sur Plage non archivée (le texte disait déjà « actifs », l'implémentation comptait aussi les archivées) ; rejet d'un attachement (`taskId`,`timeBlockId`) dupliqué ; re-vérification `isRoutine` dans la transaction d'attache ; interdiction de marquer `isRoutine:true` une tâche portant déjà `sourceRoutineId` ; réinitialisation de l'état d'erreur/sélection de routine dans `selectDayTemplate` ; rendu « Tâche supprimée » testé pour un attachement orphelin.
  - **Rejetés (contredisent une décision de design déjà actée) :** absence d'UI de visibilité/nettoyage global des attachements orphelins — cohérent avec le choix explicite de ne pas nettoyer `templateRoutines` (Soft Delete, Story 6.1).
  - **Différés** (`deferred-work.md`) : confirmation avant détachement d'une Routine ; retour `aria-live` de succès sur attache/détache ; sort d'une Routine source elle-même marquée `completed`.

- **2026-08-12, revue round 2 (Blind Hunter + Edge Case Hunter + Verification Gap), sur le diff déjà corrigé par le round 1.**
  - **bad_spec, wording seulement, pas de code :** le texte gelé affirmait que 3 mécanismes « renvoient une tâche au Dépôt OU LA DÉPLACENT ». `performArchiveTimeBlock` (Story 6.1, non modifiée par 6.2) vide aussi `timeBlockId` sur les tâches d'une Plage supprimée — un « déplacement » au sens littéral du texte, mais PAS un retour au Dépôt : `plannedDayId` est conservé, la tâche devient « Jour entier » sur le même jour, exactement le traitement déjà appliqué à toute tâche depuis la Story 6.1. Ce n'est pas une régression ni un 4ᵉ trou : le texte gelé est reformulé pour ne parler que du retour AUTOMATIQUE au Dépôt (3 mécanismes, inchangé), avec une clause explicite excluant `performArchiveTimeBlock` de cette catégorie. Un test de pin est ajouté (pas de changement de code) pour figer ce comportement.
  - **bad_spec, code :** l'AC déjà approuvée « [une Routine] reste indéfiniment dans le Dépôt et n'en sort jamais, quelles que soient ses planifications » n'était pas appliquée : rien n'empêchait d'assigner manuellement une tâche `isRoutine:true` à un jour/une plage (glisser-déposer, sélecteur), ni de marquer `isRoutine:true` une tâche déjà assignée. Boundaries élargi pour nommer explicitement les deux sens du garde ; Code Map/Tasks complétés.
  - **KEEP :** tout le reste (migration v13, `instantiateRoutineClones`, les 3 exclusions de retour au Dépôt du round 1, UI d'attache/détache, gardes de doublon/re-vérification, badge, filtrage Plage archivée) est correct et conservé tel quel.
  - **Différés** (`deferred-work.md`) : clone déplacé manuellement vers une autre Plage puis ré-instancié (clé d'idempotence basée sur la position courante, pas une identité stable) ; réassignation d'une date déjà planifiée à un AUTRE modèle ne nettoie pas les clones de l'ancien modèle ; formulaire d'attache sans `<form>` (Entrée ne soumet pas) ; attachement pointant vers une tâche dont `isRoutine` a été remis à `false` par un import de sauvegarde incohérent ; échec silencieux du toggle Routine si la tâche a été supprimée entre-temps (course multi-onglets) ; sélection du `<select>` d'attache écrasée par une résolution tardive d'un envoi précédent sur le même bloc.
  - **Rejetés :** retrait manuel (« Retirer ») d'un clone — action délibérée de l'utilisateur, hors du périmètre « automatique » de l'invariant ; tâche Routine source marquable `completed` — doublon du différé round 1 ; message d'erreur de routine partagé entre Plages d'un même modèle — conforme au pattern déjà établi (`blockErrorMsg`/`templateErrorMsg` sont déjà des bannières partagées) ; absence de restitution de focus après Détacher — même classe que le différé round 1 sur `aria-live` ; absence de confirmation avant Détacher — doublon du différé round 1 ; style d'apostrophe — cosmétique, doublon du round 1.

- **2026-08-12, revue round 3 (Blind Hunter + Verification Gap), sur le diff déjà corrigé par les rounds 1 et 2.** Aucun `intent_gap` ni `bad_spec` de comportement : la revue Verification Gap n'a trouvé aucun trou groundé (tous les mécanismes tracés sont couverts par des tests qui échoueraient sur régression). Un seul `patch` appliqué directement, sans re-dérivation complète : `WeekView.test.jsx` ne vidait pas `db.templateRoutines` dans son `beforeEach` (contrairement aux 3 autres fichiers de test touchés par cette story) — risque de pollution inter-tests, corrigé. Un test de pin ajouté (pas de changement de code) : attacher une Routine n'instancie PAS rétroactivement de clone pour une journée déjà planifiée avec ce modèle — comportement déjà correct et voulu par AD-2 (instanciation sur action explicite d'ASSIGNATION uniquement, l'attachement n'en est pas une), mais non documenté ni testé jusqu'ici. **Différés** (`deferred-work.md`) : `aria-label` identiques pour plusieurs boutons Détacher d'un même bloc (routines de même titre ou attachement orphelin) ; édition d'une Plage (« Modifier ») masque sa section Routines attachées, forçant à sauvegarder/annuler avant de gérer les routines ; aucune désactivation préventive d'une routine déjà attachée dans le `<select>` (le doublon n'est découvert qu'après clic, via l'erreur déjà gérée) ; refus silencieux (sans message) de l'assignation manuelle d'une Routine hors du Dépôt, contrairement aux autres gardes de cette même story qui affichent tous un message explicite. **Rejetés :** tâche Routine source complétable/sélectionnable même `completed` — doublons des différés round 1/2 sur le même sujet ; réassignation à un autre modèle ne nettoyant pas les clones — doublon du différé round 2 ; ré-vérification à sens unique de `attachRoutine` (ne revérifie pas que la Plage existe encore) — équivalent à un attachement orphelin déjà accepté sans nettoyage (Design Notes) ; usage isolé de `color-mix()` en CSS — cosmétique.

- **2026-08-13, revue de code (round 4), sur le code déjà livré par le commit `be923c4`.** Sur 12 findings, 1 marqué `[Patch]` et 11 `[Defer]`. Sylvain a décidé de remonter 4 des différés dans le périmètre ; les 7 autres restent différés (`deferred-work.md`).
  - **`[Patch]` — broken-verification :** le test `onboarding.test.js:78-90`, ajouté pour prouver le 3ᵉ point d'écriture de `plannedDays`, n'assertionne que deux vérités triviales (`templateRoutines.count() === 0`, `tasks === 0`) et resterait vert si l'appel à `instantiateRoutineClones` était supprimé de `onboarding.js:103`. Le test ne protégeait rien. Remplacé par un espion de module asserté sur ses arguments.
  - **Finding REQUALIFIÉ — « Incomplete Input Disabling » :** la revue demandait d'ajouter `disabled` au `<select>` d'attache, qui ne porte qu'`aria-disabled`. C'est un faux positif : `aria-disabled` seul est la convention délibérée et documentée du projet pour tout verrou scopé par id (`WeekView.jsx:110-112` — un contrôle réellement désactivé perd le focus clavier au commit), la ligne de partage du fichier étant « scopé par id ⇒ `aria-disabled`, verrou global de formulaire ⇒ `disabled` ». Ajouter `disabled` aurait été une régression d'accessibilité. L'écart réel au même endroit, lui, est authentique et corrigé : le `onClick`/`onChange` du couple attache sont les 2 seuls contrôles `aria-disabled` cliquables du fichier sans garde inline `if (pending) return`.
  - **Tension assumée — « Poor Error Message Placement » :** le round 2 avait REJETÉ un finding voisin (message de routine partagé entre les Plages d'un même modèle) au motif que `blockErrorMsg`/`templateErrorMsg` sont déjà des bannières partagées, donc que le pattern était conforme. Le présent correctif scope malgré tout le rendu à la Plage concernée, sur arbitrage de Sylvain. Compromis retenu pour ne pas contredire le round 2 plus que nécessaire : UN SEUL état d'erreur (pas une `Map` par bloc), auquel on adjoint le `timeBlockId` concerné pour choisir le point de rendu.
  - **Les 2 autres remontés :** refus silencieux de l'assignation manuelle d'une Routine (`WeekView.jsx:253`, `TodayView.jsx:141`) — incohérence avec tous les autres gardes de cette story, qui affichent un message ; `aria-label` identiques pour deux boutons « Détacher » de Plages différentes portant la même Routine.
  - **Restent différés :** clones orphelins à la duplication de semaine, course sur la réinitialisation du `<select>`, absence de `<form>` (touche Entrée), confirmation avant détachement, retour `aria-live` de succès, idempotence après déplacement manuel d'un clone, édition d'une Plage masquant sa section Routines.

- **2026-08-13, revue round 4b (Blind Hunter + Edge Case Hunter + Verification Gap), sur le diff complet de la story augmenté des correctifs du round 4.** `review_loop_iteration` 2 → 3.
  - **Constat déclencheur, `bad_spec`, relevé par les TROIS couches indépendamment et prouvé deux fois par un test jetable :** `submitEditBlock` n'adapte pas la nouvelle table `templateRoutines`. Éditer les horaires d'une Plage tue silencieusement ses Routines attachées. Le spec est fautif au même titre qu'au round 1 : son Code Map énumérait les sites à adapter à la nouvelle table sans y faire figurer le seul site qui migre des références d'un ancien id de bloc vers un nouveau. Code Map/Tasks/AC complétés.
  - **Écart de procédure assumé, décidé sciemment :** le workflow prescrit, pour un `bad_spec`, de REVERTER le code avant re-dérivation. Ici `baseline_commit` est antérieur au commit `be923c4`, déjà livré : un revert aurait défait toute la story. Le correctif est donc appliqué EN PLACE après amendement du spec, sans revert. À signaler en relecture humaine.
  - **2ᵉ défaut de la même classe, `bad_spec` :** `suggestTasksForBlock` ne connaît pas l'invariant « une Routine ne quitte jamais le Dépôt » et propose des Routines dans « Que pourrais-je faire ? », où elles ne peuvent que se faire refuser — refus rendu visible, précisément, par le correctif du round 4.
  - **3ᵉ constat, `patch` :** les 2 gardes inline ajoutés au round 4 n'avaient aucune couverture falsifiable (mutation vérifiée : les 92 tests du fichier restent verts sans eux). Corriger un broken-verification en en introduisant un autre était inacceptable dans ce round précisément.
  - **KEEP :** tout le reste des correctifs du round 4 est correct et conservé tel quel — espion de module de `onboarding.test.js` (falsifiabilité vérifiée par mutation : l'appel retiré fait échouer le test), erreur de routine scopée à la Plage, `aria-label` de « Détacher » suffixé par les horaires, sentinelles à trois issues de `assignTask` dans les deux vues, `ROUTINE_STAYS_IN_DEPOT_MSG` exporté depuis `routines.js`, et le refus d'ajouter `disabled` au couple attache (convention `aria-disabled`).
  - **Différés** (`deferred-work.md`) : `TaskEnrichment.jsx` utilise `disabled` là où le verrou est scopé par id (contredit la convention que ce round vient de réaffirmer) et n'a pas de garde `isMounted` ; `instantiateRoutineClones` ne re-vérifie pas `isRoutine` sur la tâche source ; ordre d'affichage des routines non déterministe (`.toArray()` sur clé primaire UUID) ; contraste nul de la pastille de routine attachée ; `ConfigurationView` live-query deux tables entières sans mémoïsation ; `detachRoutine` n'applique pas la convention `MissingRowError` ; l'erreur scopée à la Plage ne s'efface jamais d'elle-même ; le test de migration « vraie base » ne nettoie pas derrière lui ; le clone omet le champ legacy `category` que toute autre création de tâche écrit ; `attachRoutine` ne re-vérifie pas que la Plage est encore active ; la bascule Routine agit sur une intention potentiellement périmée ; « Retirer » un clone libère sa clé d'idempotence (variante non couverte du différé « Idempotence Flaw on Manual Move ») ; aucune vue ne liste les attachements d'une Routine, alors que le message de blocage invite à les détacher.
  - **Rejetés :** « garder l'affordance au lieu de la garder par message » (refonte produit, contredit le choix acté de garder + expliquer) ; sort des clones sur une journée archivée (contredit le Soft Delete acté en 6.1) ; assertions de remplissage `toBeTruthy` dans les nouveaux tests (cosmétique).

## Design Notes

`instantiateRoutineClones` n'ouvre PAS sa propre transaction : elle s'exécute dans celle, déjà `rw`, de chaque appelant — Dexie sérialise les transactions qui se recoupent, ce qui rend l'idempotence fiable sans verrou applicatif de plus. Champs copiés Routine→clone : `title`, `categoryId`, `priority`, `checklist` (items remis à `isCompleted:false`) ; toujours `status: 'inbox'` à la création. La jointure Plage→Routines filtre `!archived` ; une Routine sur une Plage archivée n'est simplement plus lue, aucun nettoyage de `templateRoutines` requis (cohérent avec le Soft Delete de la 6.1) — en particulier, aucune UI de visibilité/nettoyage global des attachements orphelins n'est requise, par symétrie avec ce même choix.

Un attachement (`taskId`,`timeBlockId`) est unique : rejeter une tentative de doublon exact, sur le même modèle d'erreur que `DuplicateTemplateNameError`. L'attache re-vérifie `isRoutine:true` sur la tâche choisie à l'intérieur de la transaction d'écriture (garde contre une sélection périmée). Le rendu d'un `templateRoutine` dont la tâche a été supprimée affiche « Tâche supprimée » avec un bouton Détacher fonctionnel — jamais une erreur de rendu.

## Verification

**Commands :**
- `npm test` -- expected: tous les tests verts, y compris les nouveaux.
- `npm run lint` -- expected: `oxlint` clean.

## Suggested Review Order

**Modèle de données et instanciation**

- Point d'entrée : nouvelle table de jonction, migration additive sans `.upgrade()`.
  [`db.js:231`](../../src/db.js#L231)

- Cœur de la story : idempotence par couple (`sourceRoutineId`,`timeBlockId`), checklist remise à `isCompleted:false`, tâche source orpheline ignorée sans erreur.
  [`routines.js:21`](../../src/services/routines.js#L21)

- Un clone par Plage attachée au même modèle : décision produit du 2026-08-12 (round 1 de revue).
  [`routines.js:3`](../../src/services/routines.js#L3)

**Les 3 points d'écriture de `PlannedDay` (chacun doit appeler le helper)**

- Assignation directe d'un modèle à une date.
  [`WeekView.jsx:322`](../../src/components/WeekView.jsx#L322)

- Duplication de semaine — écrit en direct plutôt que via `upsertPlannedDay`, logique dupliquée à vérifier en miroir.
  [`WeekView.jsx:416`](../../src/components/WeekView.jsx#L416)

**Invariant « une Routine ne quitte jamais le Dépôt » (2 sens, ajoutés en round 2 de revue)**

- Assignation manuelle (glisser-déposer, sélecteur) refusée pour une tâche `isRoutine:true`.
  [`WeekView.jsx:231`](../../src/components/WeekView.jsx#L231)

- Même garde, chemin Vue Aujourd'hui.
  [`TodayView.jsx:129`](../../src/components/TodayView.jsx#L129)

- Marquer `isRoutine:true` une tâche déjà assignée est refusé (sens symétrique).
  [`TaskEnrichment.jsx:35`](../../src/components/TaskEnrichment.jsx#L35)

**Invariant « un clone ne retourne jamais automatiquement au Dépôt » (3 mécanismes exclus)**

- `cycleJump.js`, seul mécanisme déjà identifié en planification initiale.
  [`cycleJump.js:54`](../../src/services/cycleJump.js#L54)

- `performArchiveDayTemplate` — 2ᵉ mécanisme, ajouté en round 1 de revue (trou de spec initial).
  [`ConfigurationView.jsx:763`](../../src/components/ConfigurationView.jsx#L763)

**UI d'attache/détache d'une Routine à une Plage Horaire**

- Attache : rejette un doublon exact (`taskId`,`timeBlockId`) et re-vérifie `isRoutine` dans la transaction (sélection périmée).
  [`ConfigurationView.jsx:854`](../../src/components/ConfigurationView.jsx#L854)

- Détache : ne touche jamais aux clones déjà instanciés.
  [`ConfigurationView.jsx:898`](../../src/components/ConfigurationView.jsx#L898)

- Convention d'erreur (garde de doublon) — même style que `DuplicateTemplateNameError` (Story 6.1).
  [`ConfigurationView.jsx:64`](../../src/components/ConfigurationView.jsx#L64)

**Marquer une tâche comme Routine**

- Toggle avec verrou par id (AD-7) ; refuse un clone (`sourceRoutineId` défini) ou une tâche déjà assignée.
  [`TaskEnrichment.jsx:89`](../../src/components/TaskEnrichment.jsx#L89)

- Garde « clone ne peut jamais redevenir Routine ».
  [`TaskEnrichment.jsx:24`](../../src/components/TaskEnrichment.jsx#L24)

**Repère visuel**

- Badge « Routine » sur la carte de tâche.
  [`TaskCard.jsx:327`](../../src/components/TaskCard.jsx#L327)

**Le défaut le plus grave, trouvé au round 4b — à relire en premier**

- Éditer une Plage archivait+clonait son id sans faire suivre les attachements : Routines perdues en silence.
  [`ConfigurationView.jsx:726`](../../src/components/ConfigurationView.jsx#L726)

- Même défaut d'adoption : une Routine suggérée ne pouvait que se faire refuser.
  [`suggestionEngine.js:22`](../../src/services/suggestionEngine.js#L22)

**Le refus d'assignation manuelle devient explicite (round 4)**

- Message unique exporté depuis le service : les deux vues disent exactement la même chose.
  [`routines.js:10`](../../src/services/routines.js#L10)

- Sentinelle à trois issues : le refus s'explique, la tâche disparue reste muette.
  [`WeekView.jsx:264`](../../src/components/WeekView.jsx#L264)

- Même distinction côté Vue Aujourd'hui, où `wasAssigned` confondait les deux cas.
  [`TodayView.jsx:151`](../../src/components/TodayView.jsx#L151)

**Erreur de routine rendue là où l'utilisateur a agi (round 4)**

- État d'erreur unique mais porteur du `timeBlockId` : compromis avec le rejet du round 2.
  [`ConfigurationView.jsx:166`](../../src/components/ConfigurationView.jsx#L166)

- Rendu conditionnel dans la Plage concernée, en remplacement de la bannière de fin de liste.
  [`ConfigurationView.jsx:1396`](../../src/components/ConfigurationView.jsx#L1396)

**Cohérence des conventions du fichier (round 4)**

- Garde inline plutôt que `disabled` : la convention `aria-disabled` du projet préserve le focus clavier.
  [`ConfigurationView.jsx:1367`](../../src/components/ConfigurationView.jsx#L1367)

- Même garde sur le clic, seul chemin capable d'écrire.
  [`ConfigurationView.jsx:1388`](../../src/components/ConfigurationView.jsx#L1388)

- `aria-label` suffixé par les horaires : deux Plages portant la même Routine étaient indistinguables.
  [`ConfigurationView.jsx:1336`](../../src/components/ConfigurationView.jsx#L1336)

**Le finding d'origine : un test qui ne prouvait rien (round 4)**

- Espion de module : l'appel lui-même est sous test, la base étant identique dans les deux cas.
  [`onboarding.test.js:96`](../../src/services/onboarding.test.js#L96)

**Traçabilité de la revue (5 rounds, voir `## Spec Change Log` ci-dessus)**

- Journal complet des constats, décisions et correctifs des 5 rounds de revue.
  [`spec-6-2-attacher-une-routine-a-une-journee-type.md:143`](spec-6-2-attacher-une-routine-a-une-journee-type.md#L143)

- Écart de procédure à arbitrer : un `bad_spec` corrigé en place, sans revert du commit déjà livré.
  [`spec-6-2-attacher-une-routine-a-une-journee-type.md:171`](spec-6-2-attacher-une-routine-a-une-journee-type.md#L171)

- Travaux différés issus de la revue (13 nouvelles entrées au round 4b, aucune bloquante).
  [`deferred-work.md`](deferred-work.md)
