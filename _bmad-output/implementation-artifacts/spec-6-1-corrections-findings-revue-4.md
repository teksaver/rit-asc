---
title: 'Correctifs de revue de code — Story 6.1 (3e passe : renommage en place, soft delete plannedDays)'
type: 'bugfix'
created: '2026-08-11'
status: 'done'
baseline_commit: '01783d3b14c61a8e8c8914950a51d2b7fc272a10'
review_loop_iteration: 0
context: ['{project-root}/_bmad-output/project-context.md', '{project-root}/_bmad-output/implementation-artifacts/epic-6-context.md']
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** Les 4 constats ouverts de la 3e revue de la Story 6.1 se ramènent à deux défauts. **(1)** `submitRenameTemplate` implémente le renommage d'une Journée Type en archive+clone et repointe *toutes* les lignes actives, jours passés compris : le nom historique n'est donc jamais préservé, et la mécanique existe pour rien — tout en faisant bouger un id que trois mécanismes doivent ensuite rattraper. Or ce formulaire n'édite qu'un champ texte ; changer les plages est une opération distincte (`submitEditBlock`), qui préserve déjà l'historique. **(2)** Le soft delete sur `plannedDays` est inachevé : `plannedDays.date` reste un index **unique** (`db.js:200`) et 6 sites lisent la table sans filtrer `archived`. Conséquences réelles : replanifier une date ressuscite silencieusement la ligne archivée en écrasant son `dayTemplateId` (`WeekView.jsx:302-303`), une semaine entièrement archivée passe pour non vide et son modèle archivé est recopié en avant comme ligne active (`WeekView.jsx:396-426`), l'onboarding croit la journée déjà planifiée et n'en crée jamais (`onboarding.js:90`), et une sauvegarde contenant une ligne archivée **et** une ligne active sur la même date échouerait à l'import.

**Approach:** **(1)** Le renommage redevient un `db.dayTemplates.update(templateId, { name })` en place, propagé partout ; la mécanique de suivi du formulaire vers un nouvel id disparaît avec lui. **(2)** Migration `db.version(12)` retirant `&date`, unicité de date entre lignes **actives** vérifiée côté applicatif — sur le modèle déjà posé pour `dayTemplates.name` en v11 — et filtre `archived` sur les sites de lecture concernés.

## Boundaries & Constraints

**Always:**
- Conserver le `db.transaction('rw', db.dayTemplates, …)` autour de la re-vérification atomique de nom **et** de l'`update` dans `submitRenameTemplate` : la garantie d'atomicité et deux tests existants en dépendent.
- Conserver le code de `db.version(11)` : le retrait de `&name` reste requis par le chemin de **suppression** (archiver « Télétravail » puis recréer ce nom). Seul son commentaire, rédigé autour de l'archive+clone, doit être réécrit.
- Migration Dexie **additive** (AD-5), aucune perte de donnée, accompagnée d'un test suivant les idiomes de `db.migrations.test.js`.
- Verrous d'écriture scopés par id (AD-7). Palette Zen : aucun rouge d'alerte. Aucune dépendance NPM nouvelle.

**Ask First:**
- Si `db.version(12)` s'avère nécessiter un `.upgrade()` (doublons de date préexistants à résorber) — retirer une contrainte ne migre normalement aucune donnée.
- Avant d'implémenter quoi que ce soit issu des `action_items` de `sprint-status.yaml` : la relecture produit un rapport, pas du code.

**Never:**
- Aucune suppression physique de ligne : le soft delete reste la règle sur les 3 tables.
- Ne pas réintroduire d'index unique sur `plannedDays.date`.
- Ne pas toucher au rendu des plages archivées dans les vues (sujet différé, cf. `deferred-work.md`), ni aux Routines / Story 6.2.

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| Renommage nominal | Modèle « Bureau » actif, plages et jours passés/futurs le référençant | Une seule ligne, même `id`, `name: 'Télétravail'`. Aucun `add`, aucun repointage. Toutes les vues, passé compris, affichent le nouveau nom | N/A |
| Renommage vers un nom actif déjà pris | Deux modèles actifs | Écriture rejetée, message « Une journée type porte déjà ce nom. » | Re-vérification atomique dans la transaction |
| Renommage vers un nom libéré par une **suppression** | « Télétravail » archivé par suppression | Accepté : seules les lignes actives comptent | N/A |
| Renommage sans changement | Nom identique | Court-circuit : aucune écriture, formulaire refermé | N/A |
| Replanifier une date dont la ligne est archivée | 1 ligne archivée au 2026-08-12 | Une **nouvelle** ligne active est créée ; l'archivée garde son `archived`, son `id` et son `dayTemplateId` | Plus de `ConstraintError` : `&date` retiré en v12 |
| Assigner deux fois la même date | Ligne active existante | Mise à jour de la ligne active, jamais de seconde ligne active | Unicité applicative dans la transaction |
| Duplication d'une semaine source toute archivée | 7 lignes archivées sur la semaine courante | Traitée comme **vide** : « Aucune journée planifiée cette semaine à dupliquer. » | Message existant réutilisé |
| Onboarding avec une ligne archivée pour aujourd'hui | 1 ligne archivée à `todayISO` | L'onboarding crée bien une journée active | N/A |
| Import d'une sauvegarde archivée + active même date | Backup contenant les 2 lignes | Import réussi | Échouait avant v12 |

</frozen-after-approval>

## Code Map

- `src/db.js` — ajouter `db.version(12)` ; commentaire v11 (`L179-193`) à réécrire autour du chemin de suppression.
- `src/components/ConfigurationView.jsx` — `submitRenameTemplate` (`L429-554`) : cœur du revert. Dépendances devenues mortes : migration `selectedDayTemplateIdRef` (`L505-512`), branche de suivi de clone (`L519-541`), repli de focus sur le titre (`L229-235`). `submitEditBlock` (`L656-673`) : la relecture `liveBlock` perd sa motivation (une transaction concurrente ne repointe plus `timeBlocks.dayTemplateId`).
- `src/components/WeekView.jsx` — `upsertPlannedDay` (`L300-304`), `performDuplicate` (`L396-426`).
- `src/services/onboarding.js` — lecture `L90` non filtrée, `add` `L92` non gardé.
- `src/services/cycleJump.js` — lecture des jours passés `L27` volontairement non filtrée : à documenter, pas à changer.
- `src/db.migrations.test.js` — idiomes (484 l.) : `freshName`, miroir autonome + garde de régression sur la vraie base.
- `src/components/ConfigurationView.test.jsx` — 9 tests assertent l'archive+clone (`L617, 670, 1336, 1534, 1675, 1829, 1975, 2081, 2128`) ; 4 autres (`L648, 707, 740, 1444`) survivent mais perdent leur sens. Idiome de test d'écriture en vol : mock de `db.transaction`, jamais d'un appel interne.

## Tasks & Acceptance

**Execution:**
- [x] `src/db.js` -- ajouter `db.version(12)` retirant `&date` sur `plannedDays` (`'id, date, dayTemplateId'`), sans `.upgrade()` ; réécrire le commentaire de v11 pour citer le chemin de suppression -- lever le blocage structurel du soft delete et débloquer l'import de sauvegarde.
- [x] `src/components/ConfigurationView.jsx` -- remplacer l'archive+clone de `submitRenameTemplate` par un `update` en place dans la transaction existante ; retirer la migration de `selectedDayTemplateIdRef`, la branche de suivi de clone et le repli de focus devenus morts ; réviser le commentaire de `liveBlock` dans `submitEditBlock` -- un renommage ne change que du texte.
- [x] `src/components/WeekView.jsx` -- filtrer `archived` dans `upsertPlannedDay` et dans les deux lectures de `performDuplicate` ; créer une nouvelle ligne au lieu de réutiliser l'id archivé ; vérifier l'unicité de date entre lignes actives dans la transaction -- supprimer la résurrection silencieuse et la recopie d'une semaine archivée.
- [x] `src/services/onboarding.js` -- filtrer `archived` à la lecture de la journée du jour -- créer une journée active même si une ligne archivée existe pour cette date. **⚠️ RÉVERTÉ le 2026-08-12** : la revue adversariale a montré que cette tâche visait la mauvaise ligne et que son correctif était inatteignable (cf. Spec Change Log). Fichier revenu à son état d'origine, vrai bug consigné en travail différé.
- [x] `src/services/cycleJump.js` -- commenter pourquoi `L27` lit délibérément les jours passés archivés (récupérer les tâches échouées dessus) -- éviter qu'une passe future « corrige » ce non-filtre.
- [x] `src/db.migrations.test.js` -- test v11→v12 : une ligne archivée et une ligne active sur la même date coexistent après upgrade -- garder la contrainte retirée.
- [x] `src/components/ConfigurationView.test.jsx` -- réécrire les 9 tests d'archive+clone en tests de renommage en place ; re-baser « nom libéré » sur suppression-puis-renommage ; requalifier les 4 tests devenus vides de sens -- la suite doit décrire le comportement voulu, pas l'ancien.
- [x] `src/components/WeekView.test.jsx`, `src/services/onboarding.test.js` -- couvrir les scénarios de la matrice non couverts : replanification sur date archivée, duplication de semaine archivée, onboarding bloqué -- ces trois cas n'ont aujourd'hui aucun test.
- [x] `_bmad-output/implementation-artifacts/` -- cocher les 4 constats dans le fichier de story ; ajouter aux specs `-2` et `-3` une note de reprise indiquant que l'archive+clone du renommage est réverté -- ne pas laisser des specs `done` décrire un comportement disparu.
- [x] `_bmad-output/implementation-artifacts/sprint-status.yaml` -- relire les 4 `action_items` encore `open` et produire un rapport de pertinence pour la 6.1, **sans implémenter** -- demande explicite, feu vert humain requis avant toute suite. **(rapport rendu à l'agent appelant, aucun fichier modifié)**

**Acceptance Criteria:**
- Given un modèle référencé par des jours passés et futurs, when je le renomme, then une seule ligne existe, son `id` est inchangé, et toutes les vues affichent le nouveau nom.
- Given une base v11 portant une ligne `plannedDays` archivée, when l'application ouvre la base en v12, then l'upgrade réussit et une ligne active peut être créée à la même date.
- Given une journée planifiée puis supprimée, when je replanifie cette même date, then la ligne archivée reste intacte et une nouvelle ligne active la double.
- Given la suite complète, when je lance `npx vitest run` et `npx oxlint`, then tout passe sans échec ni avertissement nouveau.

## Spec Change Log

- 2026-08-11 (post-implémentation, **écarts constatés hors `<frozen-after-approval>`**, pas de nouvelle boucle) :
  - **Un 5ᵉ site de lecture non filtré, hors Code Map.** L'Intent compte bien « 6 sites » mais le Code Map n'en liste que 5 : `TodayView.jsx:52` manquait. Son filtre portait sur le RÉSULTAT de `.first()` (`result && !result.archived ? result : null`) et non sur la Collection — inoffensif tant que `&date` garantissait une ligne par date, mais dès la v12 une date supprimée puis replanifiée en porte deux, et un `.first()` non filtré peut rendre l'archivée, masquant la journée réellement planifiée. C'est exactement le 4ᵉ constat ouvert de la story (« TodayView Hides Active Day on Re-plan »), que la tâche « cocher les 4 constats » exigeait de fermer. Corrigé (`.and((day) => !day.archived)` avant `.first()`) avec un test dédié.
  - **Un test de schéma à réécrire, hors Code Map.** `src/db.test.js` portait `rejects a second plannedDay for a date that is already planned`, qui assertait la contrainte que la v12 retire délibérément. Remplacé 1 pour 1 par son inverse (`accepts an archived and an active plannedDay on the same date`), qui pin le nouveau contrat de schéma.
  - **Deux commentaires de production devenus faux, hors périmètre listé.** `WeekView.jsx` justifiait son verrou synchrone par la `ConstraintError` qu'aurait levée `&date` ; `db.migrations.test.js` documentait la garantie de concurrence inter-onglets apportée par ce même index. Réécrits pour dire ce qui tient l'unicité désormais (verrou UI + lecture transactionnelle), sans supprimer le test, qui reste la trace exécutable de ce que l'index achetait.
  - **Deux refs supplémentaires devenues mortes.** Au-delà des trois mécanismes listés dans le Code Map, `shouldFocusTemplateFormRef` et `renameTemplateFormRef` n'existaient que pour arbitrer le focus au moment du suivi de clone : supprimés côté modèle, conservés côté plage (`shouldFocusBlockFormRef`/`editBlockFormRef`), qui archive+clone toujours.
  - **`liveBlock` conservé, justification réécrite.** La spec laissait le choix ; la relecture est gardée, mais sa justification a été corrigée une seconde fois par la revue adversariale ci-dessous — voir l'entrée du 2026-08-12.

- 2026-08-12 (revue adversariale à froid des correctifs — Blind Hunter + Edge Case Hunter, **aucune boucle de re-dérivation**) :
  - **Un `intent_gap` reconnu, traité en correctif ciblé sur décision humaine.** L'Intent gelé désignait `onboarding.js:90` comme le site fautif. C'est faux : la sortie anticipée `if (dayTemplateCount > 0) return` (`L74`) est au-dessus, et `db.dayTemplates.count()` compte les lignes archivées — le correctif livré était donc inatteignable, et son test reposait sur une fixture qu'aucun usage réel ne produit. Le rulebook prescrit ici un revert total et une replanification ; Sylvain a tranché pour un correctif ciblé, le mauvais diagnostic étant confiné à 1 fichier sur 5, son correctif inerte (donc aucune régression livrée) et les 4 autres corrections indépendamment justes et vérifiées. `onboarding.js` est revenu à son état d'origine ; le vrai bug est consigné en travail différé avec un statu quo assumé.
  - **`liveBlock` : garde d'existence, pas relecture d'état.** La justification retenue la veille (« un second onglet a pu la modifier depuis le rendu ») était fausse : plus aucune écriture ne repointe `timeBlocks.dayTemplateId` depuis le revert, donc cette valeur ne peut plus diverger d'un instantané de rendu. La relecture est conservée pour ce qu'elle apporte réellement — confirmer que la ligne EXISTE encore — et un `MissingRowError` remplace le `TypeError` maquillé en « Impossible de modifier cette plage horaire. » que produisait le déréférencement d'un `undefined`.
  - **Même garde ajoutée sur `submitRenameTemplate`.** `db.dayTemplates.update()` sur une ligne absente rend 0 sans rien écrire : le formulaire se refermait comme sur un succès, renommage perdu en silence. Et renommer une ligne ARCHIVÉE aurait réécrit le nom historique d'un modèle supprimé — précisément ce que le soft delete existe pour préserver.
  - **L'unicité applicative de date n'était pinnée par aucun test.** L'inversion du test de `db.test.js` (entrée ci-dessus) a retiré la seule preuve exécutable de l'invariant sans la remplacer. Test ajouté sur `WeekView`, vérifié en cassant la réutilisation d'id.
  - **Trois commentaires affirmaient faux** (`cycleJump.js` se disait seule lecture non filtrée alors que `WeekView` en compte deux autres ; le titre de `describe` de `db.migrations.test.js` annonçait une garantie `&date` que l'app n'a plus ; AD-7 d'`epic-6-context.md` affirmait une unicité au niveau du schéma que ce même diff retire). Corrigés.
  - **Un test proposé par la revue a été écrit puis retiré.** Le repli de focus sur le titre de section est inatteignable : si la ligne disparaît, son `<li>` est démonté avec le formulaire qu'il porte, donc plus aucun bouton ne peut déclencher la fermeture qui l'exécuterait. Garde conservé par parité avec ses deux effets voisins, explicitement non testé plutôt que testé par une mise en scène impossible.

## Design Notes

**Pourquoi le renommage redevient une mutation en place.** Le formulaire de renommage est un champ texte unique (`aria-label="Nom de la journée type"`). Changer les plages est une opération distincte (`submitEditBlock`), qui fait déjà archive+clone et préserve le `timeBlockId` des tâches terminées. L'archive+clone posé sur le renommage au round 2 ne préservait rien — il repointait tout, passé compris — au prix d'un id mouvant que la sélection courante, le formulaire ouvert et le focus devaient chacun rattraper. Le supprimer ferme le finding et retire trois mécanismes.

**Pourquoi l'unicité de date passe côté applicatif.** Exactement le trajet déjà parcouru par `dayTemplates.name` en v11 : un index unique Dexie porte sur **toute** la table, lignes archivées comprises, donc il transforme le soft delete en interdiction définitive de réutiliser la valeur. La vérification applicative, elle, ne regarde que les lignes actives. Le motif à reproduire est la double couche déjà en place dans `createDayTemplate` : lecture rapide pré-transaction pour le message d'erreur, re-vérification atomique **dans** la transaction pour la garantie.

## Verification

**Commands:**
- `npx vitest run` -- expected: 100 % vert, ≥ 292 tests (baseline avant correctifs), aucun test ignoré.
- `npx oxlint` -- expected: aucun avertissement, aucune erreur.

## Suggested Review Order

**Le renommage redevient une mutation en place**

- Point d'entrée : l'intention de tout le lot tient dans ce commentaire et les 2 lignes qu'il justifie.
  [`ConfigurationView.jsx:424`](../../src/components/ConfigurationView.jsx#L424)

- Garde ajouté en revue adverse : ligne disparue ou archivée, plutôt qu'un `update()` à 0 silencieux.
  [`ConfigurationView.jsx:488`](../../src/components/ConfigurationView.jsx#L488)

- Miroir sur l'édition de plage : confirme l'existence, remplace un `TypeError` maquillé.
  [`ConfigurationView.jsx:638`](../../src/components/ConfigurationView.jsx#L638)

**Le schéma cède l'unicité à l'applicatif**

- Le cœur du lot : un index unique couvre les lignes archivées, donc il interdit de replanifier.
  [`db.js:215`](../../src/db.js#L215)

- Ce qui reprend la garantie : lecture filtrée dans la transaction, id de la ligne active réutilisé.
  [`WeekView.jsx:312`](../../src/components/WeekView.jsx#L312)

**Les lectures qui ignoraient l'archivage**

- Une semaine toute archivée passait pour non vide et se recopiait en avant.
  [`WeekView.jsx:413`](../../src/components/WeekView.jsx#L413)

- Le filtre porte enfin sur la Collection, plus sur le résultat de `.first()`.
  [`TodayView.jsx:56`](../../src/components/TodayView.jsx#L56)

- Le seul non-filtre délibéré, désormais expliqué : un filet, pas une correction.
  [`cycleJump.js:39`](../../src/services/cycleJump.js#L39)

**Tests (le filet du lot)**

- Migration v11→v12 : archivée et active coexistent enfin sur une même date.
  [`db.migrations.test.js:451`](../../src/db.migrations.test.js#L451)

- Garde de régression sur la vraie base, pas sur un miroir autonome.
  [`db.migrations.test.js:519`](../../src/db.migrations.test.js#L519)

- L'invariant que l'index garantissait, désormais pinné côté applicatif.
  [`WeekView.test.jsx:1860`](../../src/components/WeekView.test.jsx#L1860)

- Les 3 gardes ajoutés en revue adverse, chacun vérifié en le retirant.
  [`ConfigurationView.test.jsx:1916`](../../src/components/ConfigurationView.test.jsx#L1916)
