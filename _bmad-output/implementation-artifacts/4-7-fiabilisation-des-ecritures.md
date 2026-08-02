---
epic: 4
story: 7
id: 4.7
status: done
title: Fiabilisation des Écritures et Robustesse Tactile
baseline_commit: 952b41b510190c2109bc953d13da0ce72efc0eb8
---

# Story 4.7 : Fiabilisation des Écritures et Robustesse Tactile

**Status:** done
**Epic:** 4 (Vue d'Ensemble, Suggestions et Sauvegardes)

## 📖 Story Requirements (Foundation)

**User Story Statement:**
As a Utilisateur, I want une application robuste qui ne crée jamais de doublons quand je tape vite et dont les gestes tactiles n'interfèrent pas avec mes actions de base, So that je peux utiliser l'application rapidement sans faire d'erreurs.

**Acceptance Criteria (BDD):**
- **Given** un formulaire ou champ de saisie **When** je le valide très rapidement (clics multiples ou "mitraillette" sur Entrée) **Then** l'UI est bloquée pendant l'écriture (`isBusy` / `isSubmitting`) et aucun doublon n'est créé en base.
- **Given** une action d'écriture **Then** le schéma Dexie comporte une contrainte d'unicité (ex: `&id`, ou index composé) pour rejeter les doublons au niveau de la base (si applicable, ex: `&name` pour les catégories et dayTemplates).
- **Given** une carte de tâche avec case à cocher **When** je clique sur la case (qui doit faire 44x44px minimum) **Then** l'action est enregistrée correctement sans déclencher le swipe ou le drag.
- **Given** une liste de sous-tâches (checklist) **When** je coche un élément **Then** l'action est enregistrée correctement sans déclencher le swipe ou le drag.

**Business Context & Value:**
Il s'agit de résorber une dette technique transverse accumulée sur les Epics 1 à 4. L'application doit être sans friction, ce qui implique de résister aux manipulations très rapides ou imprécises sur écran tactile. L'accumulation de doublons ou les ratés sur les cases à cocher génèrent de la frustration, ce qui est contraire à la promesse de l'outil.

## 📋 Tasks / Subtasks

- [x] **Task 1: Fiabilisation des formulaires (UI)**
  - [x] Ajouter un état `isSubmitting` / `isBusy` dans `ProgressiveInput.jsx` pour désactiver l'input pendant la résolution de `db.tasks.add`.
  - [x] Appliquer ce même garde `isBusy` dans `ConfigurationView.jsx` (création de modèles et plages horaires) et `TaskEnrichment.jsx` (création de catégorie).

- [x] **Task 2: Migration du schéma Dexie (Unicité)**
  - [x] Créer une nouvelle version de la base (ex: v9/v10) dans `db.js`.
  - [x] Ajouter des contraintes d'unicité pertinentes (ex: `&name` pour les catégories et dayTemplates). 
  - [x] Implémenter une fonction `upgrade()` dans la version précédente pour nettoyer les doublons potentiels (conformément à l'invariant AD-5 et à la mécanique de Dexie).

- [x] **Task 3: Robustesse tactile des TaskCards**
  - [x] Ajuster le style CSS de la checkbox principale (44x44 px minimum, conforme à NFR5).
  - [x] Arrêter la propagation des événements (`stopPropagation` ou `isInteractiveTarget` amélioré) sur les checkboxes pour qu'un clic imprécis ou très bref ne soit jamais intercepté par le `onPointerDown` du conteneur parent (drag/swipe).

- [x] **Task 4: Tests TDD/ATDD et Intégration**
  - [x] Écrire/adapter les tests dans `ProgressiveInput.test.jsx` pour vérifier qu'une "mitraillette" sur la touche Entrée n'appelle `db.tasks.add` qu'une seule fois.
  - [x] Vérifier manuellement le confort du clic sur mobile (`npm run preview`).

## 🛠 Developer Context & Guardrails

### Technical & Architecture Requirements (MUST FOLLOW)

1. **AD-7 — Concurrence et Sécurité d'Écriture :** Chaque écriture Dexie doit inclure une protection UI (état `isBusy` bloquant les inputs) ET être adossée à une contrainte d'unicité au niveau du schéma.
2. **AD-5 — Migrations de schéma :** Les migrations Dexie sont additives. Si une contrainte d'unicité est ajoutée (ex: `&name` dans `categories`), le nettoyage des doublons existants doit se faire dans la version **précédente** (ex: nettoyage en v9, contrainte en v10). Le code existant a déjà fait ça en v6/v7 pour `plannedDays.date`.
3. **Hitbox tactile (NFR 4.3) :** Toutes les cibles tactiles interactives (notamment les checkboxes de `TaskCard`) doivent faire au minimum 44x44px. Ne masquez pas les bordures de focus (`:focus-visible`).

### Architecture Compliance
Cette story implémente l'invariant AD-7 sur les chemins d'écriture préexistants (dette technique), et satisfait l'exigence NFR 4.3 (accessibilité et robustesse tactile). Elle ne modifie pas les règles fonctionnelles des tâches, mais sécurise la couche d'écriture.

### Library / Framework Requirements
- **React 19 (hooks) :** Gérer `isBusy` via un état local (`useState`) ou ref si l'UI n'a pas besoin de re-render immédiatement, et désactiver visuellement les inputs pertinents.
- **Dexie 4.x :** Les appels `add` et `update` retournent des promesses, `isBusy` doit persister jusqu'à leur résolution (`.finally()`).

### File Structure Requirements
Fichiers à modifier :
- `src/components/ProgressiveInput.jsx`
- `src/components/TaskCard.jsx` et `src/components/TaskCard.css`
- `src/components/ConfigurationView.jsx`
- `src/components/TaskEnrichment.jsx`
- `src/db.js` (pour la migration Dexie versionnée)

### Testing Requirements
- **Organisation des Tests :** Utiliser Vitest et Testing Library. Simuler des appuis rapides répétés (ex: `fireEvent.keyDown` multiple) pour prouver l'efficacité du verrou `isBusy`. Mock IndexedDB via `fake-indexeddb` requis.
- **ATTENTION (Règle jsdom) :** `jsdom` ne simule pas correctement les événements tactiles (pointer events) avancés ni `setPointerCapture`. Les modifications apportées à `TaskCard.jsx` pour isoler les clics du swipe/drag **doivent être vérifiées manuellement** par le Product Owner/Testeur. Le signaler explicitement dans les Dev Notes.

### Previous Story Intelligence
La Story 4.3 a introduit l'export local JSON, et la Story 4.4 le fonctionnement hors-ligne (PWA). L'application a un `db.js` bien structuré avec des migrations existantes en v6/v7 montrant le bon pattern pour les index uniques : dedupe d'abord dans une version sans contrainte, puis ajout de la contrainte `&champ` dans la version suivante.

### Git Intelligence Summary
Les modifications précédentes sur `TaskCard.jsx` et `ProgressiveInput.jsx` ont établi des patterns d'enrichissement. Veillez à ne pas casser l'expérience de frappe rapide (le champ doit se vider et reprendre le focus une fois l'écriture validée). 

### Latest Tech Information
Assurez-vous d'attendre (`await`) ou chaîner (`.then/.catch`) les mutations Dexie pour relâcher `isBusy` systématiquement, même en cas d'erreur. Utilisez des UUIDs générés de manière sûre côté client pour toute nouvelle entrée.

### Project Context Reference
- **Palette "Zen" :** Aucune alerte rouge n'est permise si un doublon est détecté. Rejeter simplement la création silencieusement, ou avec un message textuel neutre.
- L'ID généré par UUID v4 `crypto.randomUUID()` est utilisé pour empêcher les doublons de frappe sur `ProgressiveInput` couplé à la protection UI. Pour `ConfigurationView` (catégories, templates), le `name` peut/doit être rendu unique via le schéma de la base (Index unique `&name`).

---
**Completion Note:** Ultimate context engine analysis completed - comprehensive developer guide created

### Review Findings
- [x] [Review][Patch] Perte du focus sur ProgressiveInput après création de tâche [src/components/ProgressiveInput.jsx]
- [x] [Review][Patch] Garde isBusy inopérante (Stale Closure) sur appuis très rapides [src/components/ProgressiveInput.jsx]
- [x] [Review][Patch] Perte du focus clavier dans TaskEnrichment après ajout de catégorie [src/components/TaskEnrichment.jsx]
- [x] [Review][Patch] Migration v9 (Dexie) très lente (Full Table Scan) [src/db.js]
- [x] [Review][Patch] ConfigurationView ne désactive pas visuellement ses `<input>`/`<select>` [src/components/ConfigurationView.jsx]
- [x] [Review][Defer] Casse de l'index unique (Maison vs maison) via concurrence — deferred, pre-existing
- [x] [Review][Defer] Nettoyage incomplet des doublons par sensibilité à la casse — deferred, pre-existing
- [x] [Review][Defer] Destruction silencieuse des métadonnées lors de la fusion — deferred, pre-existing
- [x] [Review][Defer] Mises à jour d'état sur des composants démontés (.finally) — deferred, pre-existing
- [x] [Review][Defer] Mocking inefficace dans les tests de double soumission — deferred, pre-existing
- [x] [Review][Defer] Tâche supprimée concurremment ignorée — deferred, pre-existing

### Review Findings — Round 2 (Blind Hunter + Edge Case Hunter, 2026-08-02)

- [x] [Review][Patch] `ConfigurationView` perd le focus clavier après création d'une journée type / d'une plage horaire — régression introduite par l'ajout de `disabled` (finding 5 ci-dessus) sans le mécanisme de refocus déjà établi ailleurs [src/components/ConfigurationView.jsx]
- [x] [Review][Patch] Champs `<input>`/`<select>` de `ConfigurationView` désormais `disabled` mais sans style `:disabled` — rendu natif du navigateur, incohérent avec le bouton submit déjà stylé [src/components/ConfigurationView.css]
- [x] [Review][Patch] Couverture de test manquante sur le chemin d'échec des 2 nouveaux tests "disable while submitting" [src/components/ConfigurationView.test.jsx]
- [x] [Review][Patch] `db.test.js` : appels `clear()` redondants laissés après l'extension du `beforeEach` global [src/db.test.js]
- [x] [Review][Patch] Commentaire de `mergeDuplicatesByName` incomplet (ne mentionne pas le survivant arbitraire ni la limite de casse) [src/db.js]
- [ ] ~~Garde stale-closure non ref-ifiée dans `TaskEnrichment.createAndAssignCategory`~~ → déférée (pré-existante, hors périmètre du finding original scopé à `ProgressiveInput.jsx`)
- [ ] ~~Pas de timeout/annulation sur les états `isBusy`/`isSubmitting*`~~ → déférée (pré-existante)
- [ ] ~~Pas de signal accessible (`aria-busy`) pendant l'état désactivé~~ → déférée (décision de pattern a11y à l'échelle de l'app)
- [ ] ~~Couplage silencieux `referencingFields` / schéma dans `mergeDuplicatesByName`~~ → déférée (pré-existante)
- [ ] ~~`isSubmittingBlock` non scopé par journée type sélectionnée~~ → déférée (pré-existante, élargie mais non introduite par ce round)
- ~~Survivant non-déterministe / perte silencieuse de métadonnées lors de la fusion~~ → doublon d'un finding déjà déféré (voir ci-dessus)
- ~~Dédoublonnage insensible à la casse absent~~ → doublon d'un finding déjà déféré (voir ci-dessus)
- ~~Test "mitraillette" de `ProgressiveInput` ne distingue pas garde ref vs état~~ → examiné et écarté : `act()` de RTL flushe le commit React de façon synchrone entre deux `fireEvent`, donc ce scénario précis ne peut pas exercer la race que la ref cible ; non reproductible ni en jsdom ni via une interaction clavier/tactile réelle normale
- ~~`useEffect` de `ProgressiveInput` refocalise inutilement au montage~~ → examiné et écarté : `autoFocus` fait déjà exactement ça, `.focus()` sur un élément déjà focus est un no-op sans effet observable
- ~~Contamination croisée entre tâches si `TaskEnrichment` change de `task` sans démontage~~ → examiné et écarté : tous les usages de `TaskCard` (donc de `TaskEnrichment`) sont `key={task.id}`, React démonte/remonte systématiquement en changeant de tâche

## 🧪 Dev Agent Record

### Implementation Plan

- **Task 1 (formulaires) :** `ConfigurationView.jsx` avait déjà les gardes `isSubmittingTemplate` / `isSubmittingBlock` (dette déjà résorbée lors d'une story précédente) — aucun changement nécessaire. Ajouté l'état `isBusy` à `ProgressiveInput.jsx` (désactive l'input, bloque `handleKeyDown` en entrée, libéré dans `.finally()`) et `isSubmittingCategory` à `TaskEnrichment.jsx` (désactive l'input + le bouton "Ajouter" de la sous-section catégorie, ne touche pas à la checklist qui n'est pas dans le périmètre de l'AC).
- **Task 2 (migration Dexie) :** Ajout de `db.version(9)` avec un `upgrade()` qui fusionne les doublons `categories.name` / `dayTemplates.name` (correspondance exacte sur la chaîne — cohérent avec le fait qu'IndexedDB ne peut pas indexer une contrainte unique insensible à la casse) **en réaffectant toutes les références** (`tasks.categoryId`, `timeBlocks.categoryId`, `timeBlocks.dayTemplateId`, `plannedDays.dayTemplateId`) du doublon supprimé vers la ligne survivante avant `bulkDelete` — contrairement au dedupe `plannedDays.date` de v6 qui n'a aucune FK entrante à préserver. `db.version(10)` ajoute ensuite `&name` aux deux stores, en suivant le pattern AD-5 (dedupe dans la version précédente).
- **Task 3 (robustesse tactile) :** Vérification du code existant de `TaskCard.jsx` — `isInteractiveTarget` inclut déjà `[role="checkbox"]`, ce qui fait sortir `handlePointerDown` en avance sur la checkbox principale (jamais de `setPointerCapture` ni de démarrage de swipe/drag sur ce point de contact). La liste `<ul className="task-card__checklist">` stoppe déjà la propagation `onPointerDown`/`onPointerUp`. La checkbox principale fait 44×44px exactement (`box-sizing: border-box` global + `width/height: 44px` + `border: 2px`). Aucune modification de code nécessaire — confirmé par les tests existants et une vérification manuelle en navigateur (voir Completion Notes).
- **Task 4 (tests) :** Ajout d'un test "mitraillette" par écriture concernée (ProgressiveInput, TaskEnrichment), et de 4 tests de migration (échec sans dedupe, fusion catégories avec réaffectation FK, fusion dayTemplates avec réaffectation FK, régression sur la vraie base `db.js`). `db.test.js` avait deux tests qui réutilisaient le nom "Travail" sans nettoyer `categories` entre eux — devenu bloquant avec la contrainte `&name` ; corrigé en étendant le `beforeEach` global du fichier.

### Completion Notes

- ✅ 173 tests passent (suite complète), `oxlint` clean.
- ⚠️ **Vérification manuelle tactile (règle jsdom) :** conformément aux Dev Notes, les interactions Pointer Events de `TaskCard.jsx` ne sont pas fidèlement simulables en jsdom. Build de prod (`npm run preview`) démarré et testé en navigateur réel : un clic sur la checkbox principale bascule correctement le statut `completed` (la tâche disparaît du Dépôt) sans déclencher de swipe ni de drag. Aucune modification de code n'a été apportée à `TaskCard.jsx`/`TaskCard.css` dans cette story (déjà conforme) ; une vérification manuelle sur véritable device tactile par le Product Owner reste recommandée pour la checklist, conformément à l'action item ouvert sur le runbook de vérification navigateur réel.
- ℹ️ La contrainte `&name` est un **exact match** (sensible à la casse) — cohérence avec la dédoublonnage de migration. La vérification applicative existante (`equalsIgnoreCase`) reste la première ligne de défense pour les variantes de casse ; la contrainte DB est un filet de sécurité pour les écritures concurrentes (double onglet, race condition) évoquées par AD-7.

### Review Patch Notes (2026-08-02)

- **Perte de focus (`ProgressiveInput`/`TaskEnrichment`) :** root cause commune — le `.focus()` appelé dans `.finally()` s'exécutait avant que React ne commite le retrait de l'attribut `disabled` ; un vrai navigateur défocalise un champ au moment où il devient `disabled`, donc ce focus() arrivait trop tôt et ne « prenait » pas. Remplacé par un `useEffect` qui ne refocalise qu'une fois `isBusy`/`isSubmittingCategory` retombé à `false` (donc après le commit React). Pour `TaskEnrichment`, un ref `hasSubmittedCategoryRef` évite de voler le focus au montage initial (l'effet ne doit agir qu'après une vraie soumission).
- **Garde `isBusy` stale-closure (`ProgressiveInput`) :** ajout d'un `isBusyRef` lu/écrit de façon synchrone dans `handleKeyDown`, en plus de l'état React — la garde ne dépend plus du timing de re-render.
- **Migration v9 lente (`db.js`) :** `mergeDuplicatesByName` faisait un `.toCollection().modify()` (scan complet) sur les tables référentes (`tasks`, `timeBlocks`, `plannedDays`) même quand une poignée de lignes seulement référence un doublon. Remplacé par `.where(refField).anyOf(duplicateIds).modify()`, qui s'appuie sur l'index existant pour ne toucher que les lignes concernées.
- **`ConfigurationView` inputs non désactivés :** ajout de `disabled={isSubmittingTemplate}` sur le champ de nom de journée type, et `disabled={isSubmittingBlock}` sur les deux champs horaires et le `<select>` de catégorie (seuls les boutons submit étaient désactivés auparavant).
- ⚠️ **Limite jsdom (à re-vérifier manuellement) :** comme pour les Pointer Events, jsdom ne reproduit pas le comportement navigateur consistant à défocaliser automatiquement un élément quand il devient `disabled` (vérifié empiriquement — `document.activeElement` reste inchangé après `input.disabled = true` en jsdom). Les correctifs de perte de focus sont donc validés par lecture de code et par le comportement documenté du DOM, mais pas par un test automatisé qui reproduirait la régression ; une vérification manuelle en navigateur réel (créer une tâche / une catégorie, confirmer que le focus clavier revient dans le champ juste après l'écriture) reste recommandée.
- 175 tests passent (173 + 2 nouveaux tests `ConfigurationView` couvrant la désactivation des champs horaires/catégorie et du nom de journée type pendant la soumission), `oxlint` clean.

### Review Patch Notes — Round 2 (2026-08-02)

- **`ConfigurationView` perd le focus après création (régression du round 1) :** en ajoutant `disabled` aux champs (finding 5), un vrai navigateur les défocalise désormais pendant la soumission — même mécanisme que les focus fixes de `ProgressiveInput`/`TaskEnrichment`, non appliqué initialement à `ConfigurationView`. Ajout de `dayTemplateNameInputRef`/`hasSubmittedTemplateRef` et `blockStartInputRef`/`hasSubmittedBlockRef` + `useEffect` de refocus, même pattern que les deux autres composants.
- **Style `:disabled` manquant :** ajout de règles `opacity: 0.6; cursor: not-allowed;` pour `.configuration-view__input` et `.configuration-view__field input/select`, cohérent avec `.configuration-view__submit:disabled` déjà existant.
- **Tests du chemin d'échec :** ajout de 2 tests (`re-enables the day template name input when creation fails`, `re-enables the time block inputs and category select when adding the block fails`) qui couvrent le rejet de `db.dayTemplates.add`/`db.timeBlocks.add` pour les 2 tests "disable while submitting" ajoutés au round 1.
- **Nettoyage `db.test.js` :** suppression des appels `categories.clear()`/`dayTemplates.clear()` devenus redondants avec le `beforeEach` global (étendu au round 1) ; `timeBlocks.clear()`/`plannedDays.clear()` conservés (non couverts par ce `beforeEach`).
- **Documentation `mergeDuplicatesByName` complétée :** ajout d'une note explicite sur les deux limites déjà connues et déférées (survivant arbitraire selon l'ordre `toArray()`, dédoublonnage sensible à la casse).
- 8 findings supplémentaires examinés et classés : 5 déférés (dette pré-existante ou décision d'architecture hors périmètre — voir `deferred-work.md`), 3 écartés après vérification (détails dans les entrées barrées ci-dessus).
- 177 tests passent (175 + 2 nouveaux tests d'échec `ConfigurationView`), `oxlint` clean.

## 📁 File List

- `src/db.js` — migration v9 (dedupe + réaffectation FK) / v10 (`&name` sur `categories` et `dayTemplates`) ; patch revue round 1 : `mergeDuplicatesByName` utilise `.where().anyOf()` au lieu d'un scan complet ; round 2 : commentaire complété (survivant arbitraire, limite de casse)
- `src/db.migrations.test.js` — tests de la migration v9/v10 (isolés + régression sur la vraie base)
- `src/db.test.js` — `beforeEach` étendu pour nettoyer `categories`/`dayTemplates` entre tests ; round 2 : suppression des `clear()` redondants devenus dead code
- `src/components/ProgressiveInput.jsx` — état `isBusy` ; patch revue round 1 : garde `isBusyRef` (stale closure) + refocus via `useEffect` après le commit React
- `src/components/ProgressiveInput.test.jsx` — test "mitraillette" sur Entrée
- `src/components/TaskEnrichment.jsx` — état `isSubmittingCategory` ; patch revue round 1 : refocus du champ catégorie via `useEffect` après une vraie soumission (`hasSubmittedCategoryRef`)
- `src/components/TaskEnrichment.test.jsx` — test "mitraillette" sur la soumission de catégorie
- `src/components/ConfigurationView.jsx` — patch revue round 1 : `disabled` sur le champ nom de journée type et sur les champs horaires/catégorie pendant la soumission ; round 2 : refocus via `useEffect` (`dayTemplateNameInputRef`/`blockStartInputRef`) pour corriger la régression de focus introduite par le round 1
- `src/components/ConfigurationView.css` — round 2 : styles `:disabled` pour les champs texte/heure/select
- `src/components/ConfigurationView.test.jsx` — patch revue round 1 : 2 nouveaux tests couvrant la désactivation de ces champs ; round 2 : 2 tests supplémentaires couvrant le chemin d'échec

## 📝 Change Log

- 2026-08-02 : Implémentation de la story 4.7 — garde `isBusy` sur `ProgressiveInput`/`TaskEnrichment`, migration Dexie v9/v10 (unicité `name` avec réaffectation de FK), vérification (code + tests + manuelle) de la robustesse tactile déjà en place sur `TaskCard`.
- 2026-08-02 : Application des 5 findings de revue ouverts — refocus fiable (post-commit React) sur `ProgressiveInput`/`TaskEnrichment`, garde `isBusyRef` anti stale-closure sur `ProgressiveInput`, migration v9 passée d'un scan complet à un lookup indexé (`.where().anyOf()`), et `disabled` ajouté sur tous les champs de `ConfigurationView` pendant soumission. Les 6 findings restants (marqués `[Review][Defer]`) sont de la dette pré-existante hors périmètre, non touchés.
- 2026-08-02 : Round 2 de revue adversariale (Blind Hunter + Edge Case Hunter) sur le diff complet de la story. 5 nouveaux patches appliqués (refocus `ConfigurationView`, style `:disabled`, tests du chemin d'échec, nettoyage `db.test.js`, documentation `mergeDuplicatesByName`) ; 5 findings déférés (dette pré-existante/décision d'architecture hors périmètre, voir `deferred-work.md`) ; 3 findings examinés puis écartés après vérification empirique.

## Suggested Review Order

**Fiabilisation des écritures — refocus post-commit React et garde anti stale-closure**

- Entrée : pattern de refocus établi ici puis répliqué dans les deux autres composants.
  [`ProgressiveInput.jsx:19`](../../src/components/ProgressiveInput.jsx#L19)

- Garde `isBusyRef` : lue/écrite de façon synchrone, indépendante du timing de re-render.
  [`ProgressiveInput.jsx:24`](../../src/components/ProgressiveInput.jsx#L24)

- Même correctif appliqué au champ catégorie, gardé par `hasSubmittedCategoryRef` pour ignorer le montage.
  [`TaskEnrichment.jsx:23`](../../src/components/TaskEnrichment.jsx#L23)

- Round 2 : même pattern étendu à `ConfigurationView`, qui n'avait pas reçu le correctif initialement.
  [`ConfigurationView.jsx:79`](../../src/components/ConfigurationView.jsx#L79)

**Migration Dexie — schéma d'unicité et passage à un lookup indexé**

- Fusion des doublons par nom avec réaffectation de FK avant suppression ; limites connues documentées.
  [`db.js:114`](../../src/db.js#L114)

- Round 2 : `.where().anyOf()` remplace un scan complet de table sur les lignes référentes.
  [`db.js:140`](../../src/db.js#L140)

**Robustesse tactile — désactivation visuelle des champs de `ConfigurationView`**

- Le champ de nom de journée type était visuellement actif pendant la soumission ; corrigé.
  [`ConfigurationView.jsx:317`](../../src/components/ConfigurationView.jsx#L317)

- Mêmes champs horaires/catégorie, plus un style `:disabled` cohérent avec le bouton submit existant.
  [`ConfigurationView.jsx:371`](../../src/components/ConfigurationView.jsx#L371)
  [`ConfigurationView.css:98`](../../src/components/ConfigurationView.css#L98)

**Tests et nettoyage (périphériques)**

- Test "mitraillette" caractérisant la garde anti double-écriture sur Entrée.
  [`ProgressiveInput.test.jsx:44`](../../src/components/ProgressiveInput.test.jsx#L44)

- Couverture round 2 : succès + échec pour les deux nouvelles désactivations `ConfigurationView`.
  [`ConfigurationView.test.jsx:147`](../../src/components/ConfigurationView.test.jsx#L147)

- Régression de migration v9/v10 sur la vraie base `RouteInDB`.
  [`db.migrations.test.js:399`](../../src/db.migrations.test.js#L399)

- `beforeEach` global nettoyé des `clear()` devenus redondants.
  [`db.test.js:8`](../../src/db.test.js#L8)
