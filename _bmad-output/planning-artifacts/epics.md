---
stepsCompleted:
  - step-01-validate-prerequisites
  - step-02-design-epics
  - step-03-create-stories
  - merge-historique-2026-07-28
  - resync-sprint-status-2026-08-07
inputDocuments:
  - _bmad-output/planning-artifacts/prds/prd-RouteIn-2026-07-02/prd.md
  - _bmad-output/planning-artifacts/architecture/architecture-RouteIn-2026-07-02/ARCHITECTURE-SPINE.md
  - _bmad-output/planning-artifacts/ux-designs/ux-RouteIn-2026-07-02/DESIGN.md
  - _bmad-output/planning-artifacts/ux-designs/ux-RouteIn-2026-07-02/EXPERIENCE.md
mergedFrom:
  - _bmad-output/planning-artifacts/epics/epic-a-fondations-planification.md (numérotation A/B absorbée, voir Annexe A)
  - _bmad-output/implementation-artifacts/*.md (historique réel des stories livrées)
  - _bmad-output/implementation-artifacts/sprint-status.yaml
lastReconciled: 2026-08-07
---

# RouteIn — Epics & Stories

> **Resynchronisé le 2026-08-07** avec `sprint-status.yaml` et les fichiers de story dédiés, suite à la vérification de préparation à l'implémentation du même jour. Statuts corrigés : Stories 4.3, 4.4, 4.7, 5.1, 5.2 → `[DONE]` (le document n'avait pas été mis à jour à leur clôture réelle). Annexes B et C.5 nettoyées des écarts déjà résolus. Deux nouvelles stories créées (4.8, 4.9) pour les gaps NFR8/NFR2, connus depuis le rapport du 2026-07-28 mais jamais dotés d'une story.
>
> **Resynchronisé le 2026-08-10** suite à la vérification de préparation à l'implémentation du même jour. Badges d'en-tête Epic 4 et Epic 5 corrigés `in-progress` → `done` (en retard sur leurs propres stories, toutes `[DONE]` depuis le 2026-08-07/08). Story 6.1 corrigée `[BACKLOG]` → `[READY-FOR-DEV]` pour concorder avec son fichier de story dédié et `sprint-status.yaml`.
>
> **Resynchronisé le 2026-08-10 (soir).** Story 6.1 implémentée puis passée en revue de code : `[READY-FOR-DEV]` → `[IN-PROGRESS]` (3 correctifs et 1 décision produit — rétention des données à la suppression — restent à traiter avant clôture, cf. fichier de story dédié § Review Findings ; `sprint-status.yaml` = `in-progress`). Epic 6 sorti du `backlog` → `in-progress` (transition automatique manquée à la création du fichier de story, corrigée ici). Note de l'AC d'accessibilité mise à jour : le chemin de retrait pour une tâche « Jour entier » est désormais livré et n'a soulevé aucun constat en revue ; seule la question de fond (grille interactive vs retrait des deux points d'entrée) reste une décision produit distincte, toujours ouverte.
>
> **Resynchronisé le 2026-08-11.** Le 4ᵉ et dernier finding de revue de la Story 6.1 est traité : Soft Delete (`archived: true`) sur `dayTemplates`/`timeBlocks`/`plannedDays`, préservant l'historique des tâches déjà terminées. `sprint-status.yaml` = `review` (les 4 correctifs sont désormais résolus, en attente de code-review). Corrige au passage, en le fermant, l'action item de longue date de la rétro Epic 3 sur les orphelins `plannedDayId` (re-signalé 3 fois depuis la Story 3.2).

>
> **Resynchronisé le 2026-08-12.** Story 6.1 `[IN-PROGRESS]` → `[REVIEW]` : la 3ᵉ revue est close (`spec-6-1-corrections-findings-revue-4.md`), puis ses correctifs ont eux-mêmes passé une revue adversariale à froid. Deux inversions notables. **(a) Le renommage d'une Journée Type redevient une mutation en place**, révertant l'archive+clone posé au round 2 : ce formulaire n'édite qu'un champ texte, et le clone ne préservait aucun nom historique tout en faisant bouger un id. La politique d'historique est désormais actée en AC sur la story — renommer change une étiquette et se propage partout ; modifier une plage change ce qui a été vécu et archive+clone. Ferme l'item différé « Missing History Preservation Acceptance Criterion for DayTemplate Renames ». **(b) Le soft delete de `plannedDays` est achevé** : `db.version(12)` retire l'index unique `&date`, qui couvrait aussi les lignes archivées et transformait donc « supprimer une journée » en « ne plus jamais pouvoir planifier cette date » — il faisait aussi échouer l'import d'une sauvegarde contenant les deux lignes. L'unicité entre lignes actives passe côté applicatif. Un sujet a été découpé et différé : l'historique préservé par l'archive+clone des plages n'est pas *affiché* (les vues filtrent les plages archivées), donc une journée passée se rend avec la structure actuelle. 302 tests, oxlint clean.

## Requirements Inventory

Les exigences proviennent du **PRD** (`prd.md`, sections 3.x fonctionnelles et 4.x non-fonctionnelles) et des **4 Issues d'amélioration** soumises par l'utilisateur test après le test terrain de la V1 :

| Issue | Sujet | Niveau (PRD §6) |
| --- | --- | --- |
| **#4** | Navigation temporelle vers les semaines futures (S+4) | 1 — Critique / Bloquant |
| **#5** | Dépôt (backlog) accessible depuis la vue Semaine | 1 — Critique / Bloquant |
| **#6** | Catégorisation / priorisation plus lisible des tâches | 2 — Majeur |
| **#7** | Routines et Journées types réellement exploitables | 2 — Majeur |

---

## Convention de statut

Ce document est la **source de vérité unique** des epics et stories. Il conserve l'historique complet : aucune story livrée n'est supprimée. Les stories dont le comportement livré est modifié ou étendu par une story ultérieure sont marquées **`ÉVOLUE VERS X.Y`** — elles restent `DONE` (le code est en place) mais leur spécification n'est plus la référence courante.

| Marqueur | Signification |
| --- | --- |
| `[DONE]` | Livrée, spécification toujours en vigueur |
| `[DONE — ÉVOLUE VERS X.Y]` | Livrée, mais son comportement est remplacé/étendu par la story X.Y (spécification dépréciée) |
| `[IN-PROGRESS]` | Implémentation en cours ou en attente de clôture |
| `[READY-FOR-DEV]` | Story rédigée, contexte compilé, prête à développer |
| `[BACKLOG]` | Identifiée, story non encore rédigée |

---

## 🗄️ PARTIE 1 — HISTORIQUE LIVRÉ (V1)

*Reconstitué depuis `implementation-artifacts/` et l'historique git le 2026-07-28. Ne pas redévelopper.*

### Epic 1 : Le Dépôt et le « Vidage de tête » — `done`

Permettre à l'utilisateur de vider son esprit sans friction, puis d'enrichir ses tâches à la carte.
*Couvre PRD §3.1 (saisie et enrichissement progressif) et §3.3 (checklists internes).*

**Story 1.1 : Saisie « Mitraillette » de Tâches Simples (Le Dépôt)** `[DONE]`
As a Utilisateur fatigué, I want taper rapidement mes tâches dans un champ persistant et valider d'une touche, So that je me vide l'esprit en quelques secondes sans friction.
→ Inclut l'initialisation React/Vite et la mise en place de Dexie.js (IndexedDB, AD-1).
*Fichiers : `ProgressiveInput.jsx`, `TaskList.jsx`, `TaskCard.jsx`, `db.js` — spec de correction associée : `spec-1-1-corrections-findings-revue.md`.*

**Story 1.2 : Environnement de dev local (devcontainer + docker-compose)** `[DONE]`
Chore d'infrastructure : image Node 22 partagée entre `docker-compose.yml` et le devcontainer VS Code, serveur Vite exposé sur le port 5173.
*Traçé sous `spec-1-2-environnement-de-test-local.md` (route one-shot).*

**Story 1.3 : Enrichissement des tâches (Priorité et Catégorie)** `[DONE — ÉVOLUE VERS 7.2]`
As a Utilisateur, I want pouvoir modifier une tâche du Dépôt pour lui ajouter une catégorie et un niveau de priorité, So that je prépare la tâche pour qu'elle puisse être planifiée dans ma semaine.
→ A livré l'échelle de priorité `must` / `should` / `could` (`src/constants/priority.js`) **et** l'ouverture de la fiche par swipe-to-edit (`TaskCard.jsx`).
> ✅ **Marqueur mis à jour :** Évolue vers la Story 7.2 (remplacement de la Catégorie par l'Activité).

**Story 1.4 : Checklists internes (Prérequis)** `[DONE]`
As a Utilisateur, I want pouvoir ajouter une liste de sous-étapes textuelles à une tâche, So that je n'oublie pas les prérequis nécessaires pour accomplir cette tâche.
*Couvre PRD §3.3 (prérequis simplifiés).*

> **Rétrospective Epic 1 :** `epic-1-retro.md` — statut `done`.

---

### Epic 2 : La Structure du temps (Les Journées Types) — `done`

Créer des routines via des Journées Types, structurer les journées avec des Plages Horaires, planifier la semaine.
*Couvre PRD §3.2.*

**Story 2.1 : Création de Modèles de Journées et Plages Horaires** `[DONE — ÉVOLUE VERS 6.1]`
As a Utilisateur, I want créer des « Journées types » (ex: Télétravail) contenant des « Plages horaires » liées à mes catégories, So that je prépare la trame de mes journées.
*Fichiers : `ConfigurationView.jsx`, tables Dexie `dayTemplates` / `timeBlocks` / `categories` (db v4).*
> ⚠️ **Déprécié partiellement :** la **création** est livrée ; la **gestion** (modification / suppression de modèles et de plages) est explicitement différée (`deferred-work.md`) et reprise par la **Story 6.1**.

**Story 2.2 : Planification d'une Semaine et Duplication** `[DONE — ÉVOLUE VERS 5.4]`
As a Utilisateur, I want assigner mes « Journées types » à des dates du calendrier, So that ma semaine se structure sans effort.
*Fichiers : `PlanningView.jsx`, table `plannedDays` (db v5, index unique `&date` en v7 — AD-5, AD-7).*
> ⚠️ **Déprécié partiellement :** l'assignation est livrée. La **Story 5.4** en reprend le périmètre depuis la vue Semaine, et retire l'onglet « Planification » dédié.

**Story 2.3 : Vue Aujourd'hui et Peuplement Initial (Onboarding)** `[DONE]`
As a Nouvel Utilisateur, I want voir une journée type immédiatement à l'ouverture de l'application, So that je comprends l'outil sans configuration préalable.
*Fichiers : `TodayView.jsx`, `services/onboarding.js`.*

> **Rétrospective Epic 2 :** `epic-2-retro-2026-07-05.md` — statut `done`.
> **Spec associée :** `_bmad-output/specs/spec-epic-2-journees-types/SPEC.md`.

---

### Epic 3 : Le Moteur d'Amnésie Bienveillante — `done`

Protéger l'utilisateur de l'effet boule de neige : les tâches ratées ne s'accumulent jamais.
*Couvre PRD §3.4 et §3.8 (drag & drop).*

**Story 3.1 : Manipulation et Affectation des Tâches (Drag & Drop)** `[DONE]`
As a Utilisateur, I want pouvoir glisser-déposer des tâches de mon Dépôt vers les plages horaires de ma journée, So that je m'engage facilement à accomplir ces tâches aujourd'hui.
> ✅ **Marqueur de dépréciation retiré le 2026-07-28.** Cette story était marquée « évolue vers 6.3 », lorsque les routines étaient spécifiées comme un clonage au drag & drop. Le modèle retenu attache désormais les routines aux Journées Types (Story 6.2) : le drag & drop conserve son comportement de **déplacement**, sans cas particulier.

**Story 3.2 : Le Saut de Cycle (Amnésie Bienveillante)** `[DONE — ÉVOLUE VERS 7.1]`
As a Utilisateur, I want que les tâches ratées soient repoussées à la prochaine plage cohérente, So that je ne me réveille jamais avec des listes anxiogènes de tâches en retard.
*Fichiers : `services/cycleJump.js` — invariants AD-3 (repli vers le Dépôt) et AD-4.*
> ✅ **Marqueur mis à jour :** Évolue vers la Story 7.1 (Fin de l'Amnésie Bienveillante).

**Story 3.3 : Suggestions d'enrichissement sur report** `[DONE]`
As a Utilisateur, I want que le système m'aide à catégoriser une tâche du Dépôt que je n'arrête pas de repousser, So that la tâche puisse intégrer le mécanisme de Saut de Cycle.
*Couvre PRD §3.1 (enrichissement contextuel au report).*

> **Rétrospective Epic 3 :** `epic-3-retro-2026-07-06.md` — statut `done`.
> ⚠️ **5 action items encore ouverts** (voir `sprint-status.yaml`), dont « Résorber les orphelins `plannedDayId` » qui devait être traité **avant** la Story 4.1 et ne l'a pas été.

---

## 🚧 PARTIE 2 — EPIC EN COURS

### Epic 4 : Vue d'Ensemble, Suggestions et Sauvegardes — `done`

Prendre du recul sur la semaine, combler les temps morts, sécuriser les données.
*Couvre PRD §3.5 (moteur de suggestion), §3.6 (vue hebdo + export), §4.1 (PWA), §4.2 (sauvegarde et récupérabilité).*

**Story 4.1 : Vue Semaine et Export** `[DONE — ÉVOLUE VERS 5.1, 5.2]`
As a Utilisateur, I want une vue synthétique de ma semaine que je peux imprimer/exporter, So that je prends du recul sur mon organisation.
*Fichiers : `WeekView.jsx`, `services/weekRange.js` (AD-6), export via `window.print()`.*
> ⚠️ **Déprécié partiellement :** la vue est figée sur la semaine courante et n'affiche pas le Dépôt. Les **Stories 5.1 et 5.2** lèvent ces deux limitations (Issues #4 et #5).

**Story 4.2 : Moteur de Suggestion (Le Bouton Magique)** `[DONE]`
As a Utilisateur, I want qu'on me propose quoi faire dans une plage horaire creuse, So that je n'ai pas à décider.
*Fichiers : `services/suggestionEngine.js`, `constants/priority.js`.*
> ⚠️ Un finding de revue reste **non tranché** : « Condition d'affichage du bouton — divergence spec vs BDD » (`deferred-work.md`, 2026-07-08).

**Story 4.3 : Sécurité et Sauvegarde (Import/Export JSON)** `[DONE]`
As a Utilisateur, I want pouvoir sauvegarder ma base de données locale dans un fichier, et la restaurer, So that je ne perds jamais mon organisation.
*Fichiers : `services/backupService.js`, section « Sauvegarde & Restauration » de `ConfigurationView.jsx`.*
> 📌 **Clôturée.** Round 2 de revue (Blind Hunter + Edge Case Hunter) traité, patchs appliqués, vérifié manuellement.

**Story 4.4 : Intégration PWA et Hors-ligne** `[DONE]`
As a Utilisateur, I want installer l'application sur mon écran d'accueil et l'utiliser sans réseau, So that elle se comporte comme une application native.
*Couvre PRD §4.1 et §3.7 — `vite-plugin-pwa` (manifest + service worker). Fichier de story : `4-4-integration-pwa-et-hors-ligne.md`.*
> 📌 **Livrée.** Round de revue traité (`spec-4-4-corrections-findings-revue.md`).

**Story 4.5 : Récupération d'une Base de Données Corrompue** `[DONE]`
As a Utilisateur, I want ne jamais rester bloqué sur un écran vide si ma base locale est illisible, So that je peux toujours repartir sur un état sain.
*Fichiers : `db.js` (`resetDatabase()`), écran de récupération dans `App.jsx` — invariant AD-5. Couvre PRD §4.2.*
> 📌 Implémentée sans fichier de story dédié (livrée en cours d'Epic 4).

**Story 4.6 : Déploiement Continu (CI/CD GitHub Pages)** `[DONE]`
Build et déploiement automatiques sur GitHub Pages à chaque push sur `main`.
*Fichier : `.github/workflows/deploy.yml`.*
> 📌 Implémentée sans fichier de story dédié.

**Story 4.7 : Fiabilisation des Écritures et Robustesse Tactile** `[DONE]`
As a Utilisateur, I want une application robuste qui ne crée jamais de doublons quand je tape vite et dont les gestes tactiles n'interfèrent pas avec mes actions de base, So that je peux utiliser l'application rapidement sans faire d'erreurs.
*Rétro-applique l'invariant **AD-7** (garde UI `isBusy` + contrainte d'unicité au schéma) à tous les chemins d'écriture existants, et garantit que swipe/drag n'interceptent jamais les clics de base (hitbox 44×44 px, PRD §4.3). Fichier de story : `4-7-fiabilisation-des-ecritures.md`.*
> 📌 **Livrée.** Round 2 de revue adversariale (Blind Hunter + Edge Case Hunter) traité, 177 tests passent, oxlint clean.



> **Rétrospective Epic 4 :** non réalisée.

---

## 🚀 PARTIE 3 — NOUVELLES EPICS (V2, Issues #4 à #7)

### Epic 5 : Refonte de la Planification (Issues #4 & #5) — `done`

Faire de la vue Semaine le véritable poste de pilotage de la planification hebdomadaire : vision long terme sans jamais perdre le Dépôt de vue. **Niveau 1 — Critique** : ces deux manques empêchent aujourd'hui la session de planification du dimanche soir, qui est la promesse principale de l'outil.
*Couvre PRD §3.6 (navigation temporelle + accès au dépôt). Remplace l'« Epic A » (voir Annexe A).*

**Story 5.1 : Navigation Temporelle S+4 (Issue #4)** `[DONE — ÉVOLUE VERS 7.1]`
As a Utilisateur, I want naviguer dans le futur (jusqu'à 4 semaines) sur ma vue Semaine, So that je peux préparer mon planning mensuel.

**Acceptance Criteria :**
- **Given** je suis sur la vue Semaine **When** je clique sur « Semaine suivante » / « Semaine précédente » **Then** la grille des sept jours de la semaine cible est **calculée à l'affichage**.
- **Given** un jour de la semaine affichée qui n'a pas de `PlannedDay` en base **Then** ce jour apparaît vide et **aucune écriture n'est déclenchée** par la navigation (invariant **AD-2 — Planification Manuelle Isolée**).
- Des contrôles de navigation explicites (boutons ou sélecteur de date) sont présents et respectent la hitbox 44×44 px.
- La navigation vers l'avant fonctionne sans friction jusqu'à **au moins S+4**.
- **Given** je suis sur la semaine courante **Then** le contrôle « Semaine précédente » est désactivé : la navigation vers le passé n'est pas proposée. Un bouton « Aujourd'hui » permet de revenir à la semaine courante depuis n'importe quelle semaine future.
- Les composants de liste de tâches acceptent un formatage générique (anticipation du polymorphisme des routines, Epic 6).

> ✅ **Conflit AD-2 résolu le 2026-07-28.** Le libellé initial du critère (« la base locale génère les jours à la volée ») contredisait l'invariant AD-2. La navigation est désormais spécifiée comme purement calculatoire : elle n'écrit jamais en base. Cette résolution était déjà portée par le fichier de story `5-1-navigation-temporelle-s-4.md` (section *Architecture Compliance*), mais pas par l'epic — c'est le décalage qui est corrigé ici.
>
> ✅ **Borne passée tranchée le 2026-07-28 :** la navigation s'arrête à la **semaine courante**. Motif : l'outil repose sur l'amnésie bienveillante — il ne confronte jamais l'utilisateur à ses semaines écoulées et à ce qui n'y a pas été fait. Aucune des quatre issues ne demande d'accès au passé ; l'Issue #4 ne parle que de « programmer sur le mois » à venir. Décision réversible si un retour utilisateur l'exige.
>
> 📌 **Clôturée le 2026-08-07** (rounds 1+2 de revue traités, focus a11y/`TaskListItem`/`useTodayISO`).
>
> ✅ **Marqueur mis à jour :** Évolue vers la Story 7.1 (Navigation vers le passé désormais autorisée).

**Story 5.2 : Affichage du Dépôt sur la Vue Semaine (Issue #5)** `[DONE]`
As a Utilisateur, I want garder un œil sur mon Dépôt pendant que je planifie sur la Semaine, So that je glisse-dépose sans changer d'écran.

**Acceptance Criteria :**
- **Given** la vue Semaine **Then** le Dépôt (backlog) reste visible sur le côté (desktop) ou accessible via un tiroir/modal fluide (mobile).
- Le glisser-déposer d'une tâche du Dépôt vers un jour de la semaine sauvegarde l'affectation (`plannedDayId`).
- L'interface est responsive : côte-à-côte sur desktop, tiroir sur mobile.

> 📌 **Clôturée le 2026-08-07.** **Gap NFR2 assumé** (décision Sylvain) : la vérification tactile réelle multi-navigateurs/appareils reste en attente — voir Story 4.9 (créée le 2026-08-07) et l'action item correspondant dans `sprint-status.yaml`.

**Story 5.3 : Chore — Assainissement des états de soumission et erreurs UI** `[BACKLOG]`
As a Développeur, I want assainir la gestion des états asynchrones (`isSubmitting`) et des erreurs dans la Vue Semaine et la Configuration, So that l'interface ne se bloque pas et reste accessible, préparant une base saine pour l'assignation de journées types.

**Acceptance Criteria :**
- Les verrous `isSubmitting` dans `WeekView` et `ConfigurationView` sont scopés localement (au bloc ou au modèle ciblé) et non plus sur tout le composant.
- Les blocs `try/catch/finally` asynchrones vérifient que le composant est toujours monté avant de mettre à jour le state.
- Ajout d'attributs `aria-busy="true"` sur les éléments verrouillés pendant une sauvegarde.
- Une erreur Dexie dans `WeekView` ne verrouille pas l'interface de façon permanente (message d'erreur effaçable ou temporaire).

**Story 5.4 : Assignation d'une Journée Type depuis la Vue Semaine** `[BACKLOG]`
As a Utilisateur, I want assigner une Journée Type à une date directement depuis la vue Semaine, So that je structure mon mois sans changer d'écran.

**Acceptance Criteria :**
- **Given** la vue Semaine **When** j'assigne une Journée Type à un jour donné **Then** le système instancie la structure (Plages Horaires) en base locale.
- L'assignation fonctionne sur les semaines futures atteintes via la navigation de la Story 5.1.
- L'onglet « Planification » est **retiré de la navigation** : la vue Semaine devient l'unique point d'entrée de l'assignation. L'application revient à **4 onglets** (Aujourd'hui, Semaine, Dépôt, Configuration), conformément à `EXPERIENCE.md` §2.
- Aucune fonctionnalité de `PlanningView.jsx` n'est perdue au passage — la duplication de semaine notamment reste accessible.

> 📌 **Anciennement Story 6.2, déplacée dans l'Epic 5 le 2026-07-28** (décision produit). Le mécanisme d'assignation est déjà livré par la Story 2.2 (`PlanningView.jsx`) ; le delta réel est son exposition depuis la vue Semaine, ce qui en fait une dépendance stricte de l'Epic 5. Le déplacement résout du même coup l'écart d'architecture de l'information : un 5ᵉ onglet existait dans le code sans exister dans l'UX.

**Story 5.5 : Accessibilité Visuelle (Contrastes & Dynamic Type)** `[READY-FOR-DEV]`
As a Utilisateur, I want que les textes restent lisibles quels que soient mes réglages de contraste ou de taille de police, So that l'application reste utilisable si ma vue se fatigue ou si j'ajuste l'affichage de mon téléphone.

**Acceptance Criteria :**
- **Given** les feuilles de style de l'application **Then** les couleurs de texte respectent un ratio de contraste conforme WCAG AA sur leurs fonds respectifs (PRD §4.3).
- **Given** un réglage de taille de police système modifié (Dynamic Type / zoom navigateur) **When** l'utilisateur l'augmente **Then** le texte de l'application s'agrandit en conséquence, sans rupture de mise en page ni troncature.
- Les tailles de police sont exprimées en unités relatives (`rem`/`em`), pas en `px` fixes, pour hériter du réglage système.

> 📌 **Story créée le 2026-08-07** (d'abord en 4.8 puis déplacée en 5.5 suite décision produit). Gap identifié dès le rapport du 2026-07-28 (`sprint-status.yaml`, COV-3 : 158 valeurs `px` / 0 `rem` dans les CSS). Couvre PRD §4.3 et `EXPERIENCE.md` §7 (Accessibility Floor).

**Story 5.6 : Validation de la Compatibilité Multi-Navigateurs et Écrans** `[BACKLOG]`
As a Utilisateur, I want que l'application fonctionne de manière fiable quel que soit mon navigateur ou la taille de mon écran, So that je peux l'utiliser aussi bien sur mon téléphone que sur mon ordinateur sans mauvaise surprise.

**Acceptance Criteria :**
- **Given** l'application **When** elle est ouverte sur Chrome, Safari, Firefox et Edge **Then** les fonctionnalités cœur (saisie, planification, drag & drop, swipe) se comportent de manière identique (PRD §4.1).
- **Given** l'application **When** elle est ouverte sur mobile, tablette et bureau **Then** la mise en page s'adapte sans perte de fonctionnalité, conformément au runbook `runbook-verification-navigateur-mobile.md`.
- Les interactions tactiles avancées (drag & drop, swipe) sont vérifiées sur au moins un navigateur mobile réel, pas seulement `jsdom` (limite documentée dans `project-context.md`).

> 📌 **Story créée le 2026-08-07** (d'abord en 4.9 puis déplacée en 5.6 suite décision produit). Gap identifié dès le rapport du 2026-07-28 (`sprint-status.yaml`, COV-2). La Story 5.2 a été clôturée avec ce gap explicitement assumé (décision Sylvain) — cette story en assure le traitement rétroactif.

---

### Epic 6 : Le Moteur de Routines et Journées Types (Issue #7) — `in-progress`

Rendre les Journées Types réellement exploitables dans la durée et supprimer la corvée de replanifier chaque jour les tâches répétitives.
*Couvre PRD §3.3 (tâches récurrentes / routines) — invariants AD-9 (routines par instanciation) et AD-4 (tâches intemporelles). Remplace l'« Epic B » annoncée mais jamais rédigée (voir Annexe A).*

> **Citation de l'Issue #7 (source) :** « Ces tâches doivent pouvoir : **être planifiées dans les journées type** ; être cochées comme "réalisée" dans la journée, sans pour autant disparaître du dépôt et des journées suivantes. […] sinon l'utilisateur perd du temps et de l'énergie à les planifier tous les jours. »

**Story 6.1 : Gestion complète des Journées Types et Plages Horaires** `[DONE]`
As a Utilisateur, I want pouvoir **modifier et supprimer** mes Journées Types et leurs Plages Horaires, So that mes modèles suivent l'évolution de mon mode de vie.

**Acceptance Criteria :**
- **Given** la vue Configuration **When** je modifie ou supprime un modèle / une plage **Then** le changement s'enregistre localement.
- La suppression d'un modèle ou d'une plage ne laisse **aucune tâche orpheline** (`plannedDayId` / `timeBlockId` pointant vers une entité disparue).
- Une confirmation explicite est demandée avant toute suppression destructive.
- **Given** une tâche rattachée à un `PlannedDay` **When** elle est visible dans une vue **Then** cette vue lui offre un chemin de retrait (retour au Dépôt ou réaffectation à une plage), **y compris lorsque son `timeBlockId` est `null`** — un `timeBlockId` absent est un état valide et délibéré, pas une référence morte.

> 📌 **AC d'accessibilité du retrait ajoutée le 2026-08-10** (checkpoint review de la PR #9). Les ACs précédentes couvraient l'**intégrité référentielle** — aucun `plannedDayId`/`timeBlockId` pointant vers une ligne disparue — mais pas l'**accessibilité des actions**. Cas découvert : une tâche affectée à un jour sans plage horaire, via l'option « Jour entier » ou une dépose sur le jour (toutes deux livrées par la Story 5.2), s'affiche sous « Tâches sans plage horaire » mais n'offre ni bouton « Retirer », ni swipe, ni sélecteur ; seul le glisser-déposer l'en sort, et seulement depuis la Vue Aujourd'hui, le jour même. Une passe de réparation des références mortes ne l'aurait pas vue : la référence est valide. Constat détaillé dans `deferred-work.md` (section du 2026-08-10).
>
> ✅ **Chemin de retrait livré et revu le 2026-08-10.** `TaskCard.jsx` distingue désormais « affectée à une plage précise » (`timeBlockId`, pilote le sélecteur de réaffectation) de « retirable » (`plannedDayId` réel, pilote le bouton Retirer et le swipe) — une tâche « Jour entier » est donc retirable comme n'importe quelle autre. `WeekView.jsx` expose ce chemin dans « Tâches sans plage horaire ». La revue de code n'a soulevé aucun constat sur cette partie ; les correctifs encore ouverts sur la story (focus, formulaires, fermeture concurrente) portent tous sur l'édition/suppression dans `ConfigurationView.jsx`, pas sur ce chemin de retrait. **Ce qui reste ouvert :** la question de fond, distincte de cet AC — rendre la grille de la semaine interactive (glisser-déposer directement vers un jour), ou retirer les deux points d'entrée qui créent des tâches « Jour entier » — demeure une décision produit non tranchée (cf. `sprint-status.yaml`, action item Epic 5).

> 📌 **Périmètre recadré lors de la fusion du 2026-07-28.** La rédaction initiale (« créer des modèles nommés avec des plages horaires ») était **déjà entièrement livrée par la Story 2.1**. Seule la partie *gestion* (modification/suppression), explicitement différée en Epic 2, reste à faire. Elle recoupe l'action item ouvert de la rétro Epic 3 sur les orphelins `plannedDayId`.

**Story 6.2 : Attacher une Routine à une Journée Type** `[BACKLOG]`
As a Utilisateur, I want marquer une tâche comme « Routine » et l'attacher à une plage horaire d'une Journée Type, So that elle soit planifiée automatiquement chaque fois que j'utilise ce modèle, sans que j'aie à y repenser.

**Acceptance Criteria :**
- **Given** une tâche du Dépôt **When** je la marque comme « Routine » **Then** elle reste indéfiniment dans le Dépôt et n'en sort jamais, quelles que soient ses planifications.
- **Given** la vue Configuration, une Journée Type et ses Plages Horaires **When** j'attache une Routine à une Plage Horaire **Then** l'association est enregistrée localement sur le **modèle**, pas sur une date.
- **Given** une Journée Type portant des Routines **When** j'assigne ce modèle à une date (création d'un `PlannedDay`, y compris via la duplication de semaine de la Story 2.2) **Then** le système instancie un clone de chaque Routine attachée (`isRoutine: false`, `sourceRoutineId` renseigné, `plannedDayId` et `timeBlockId` affectés).
- **Given** un clone de Routine dans ma journée **When** je le coche comme réalisé **Then** seul le clone est complété : la Routine source reste intacte dans le Dépôt et sera de nouveau instanciée à la prochaine occurrence du modèle.
- Modifier un clone n'altère jamais la Routine source.
- Le modèle de données évolue via une migration Dexie **additive** (AD-5) : `isRoutine` et `sourceRoutineId` sur `TASK`, plus une table d'association entre `TASK` (routine) et `TIME_BLOCK`.
- **AD-2 préservé :** l'instanciation n'a lieu qu'au moment d'une action explicite de l'utilisateur (assignation d'un modèle à une date). Aucun `PlannedDay` ni clone n'est généré de façon autonome.
- **Given** un clone de Routine non coché à la fin de sa plage horaire **Then** il reste visible dans l'historique du passé à son emplacement initial. Il ne disparaît pas.

> 🔄 **Anciennement Story 6.3, redéfinie le 2026-07-28** (décision produit, après relecture de l'Issue #7 à la source). La rédaction précédente spécifiait un clonage par **drag & drop d'une routine vers un jour**, c'est-à-dire une replanification manuelle à chaque occurrence — exactement ce que l'Issue #7 demande d'éliminer (« sinon l'utilisateur perd du temps et de l'énergie à les planifier tous les jours »). Le PRD §3.3 était, lui, fidèle à l'issue : « planifiées **dans les journées types** ». L'invariant **AD-9** a été réécrit en conséquence.
>
> ✅ **Sort du clone non coché revu le 2026-08-12 :** Avec la fin de l'amnésie bienveillante (Epic 7), les tâches non cochées restent simplement dans le passé, témoignant de la réalité de l'accomplissement sans artifice technique.

**Story 6.3 : Grille de 24h et Tâches journée entière** `[BACKLOG]`
As a Utilisateur, I want que mes journées types et ma vue semaine affichent une trame complète de 24h, So that je puisse utiliser les espaces vides ou structurer librement le temps.
**Acceptance Criteria :**
- **Given** une journée type ou un jour planifié **When** il est affiché **Then** la grille montre les 24h de la journée (de 00h à minuit) et mappe les plages horaires existantes sur cette trame.
- **Given** une tâche sans plage horaire (« Journée entière ») **When** elle est affichée dans la vue d'un jour **Then** elle apparaît visuellement au-dessus de la première plage horaire occupée.
- **Given** un jour planifié (`PlannedDay`) **When** l'utilisateur clique sur un espace vide de 24h **Then** il peut créer une plage horaire spécifique à ce jour sans altérer le modèle (`DayTemplate`).

---

### Epic 7 : Réalignement du Domaine et Historique (Issues #10, #12) — `backlog`

Cette nouvelle Epic 7 (créée le 2026-08-12) implémente le pivot produit demandé par le client : la fin de l'amnésie bienveillante au profit de l'historisation, et la séparation du concept de catégories (couleurs fixes) et d'activités (personnalisables).

**Story 7.1 : Fin de l'Amnésie Bienveillante et Navigation passée** `[BACKLOG]`
As a Utilisateur, I want pouvoir consulter l'historique de mes semaines passées et conserver la trace des tâches terminées ou manquées, So that je puisse avoir une vision réaliste de mon organisation et reprogrammer si besoin.
**Acceptance Criteria :**
- **Given** une tâche non terminée à la fin de la journée **When** le jour suivant commence **Then** la tâche reste sur son jour d'origine (suppression complète du mécanisme de saut de cycle / `cycleJump.js`).
- **Given** la vue Semaine **When** j'utilise la navigation **Then** je peux reculer dans les semaines précédentes sans limitation.
- **Given** une tâche terminée **When** je consulte sa journée dans le passé **Then** elle est visible avec son statut terminé (résout le bug des tâches terminées invisibles).

**Story 7.2 : Catégories fixes et Activités personnalisées** `[BACKLOG]`
As a Utilisateur, I want associer mes tâches à des activités précises, qui héritent elles-mêmes du code couleur d'une grande catégorie, So that je puisse équilibrer ma semaine visuellement tout en gardant des intitulés d'activité qui me parlent.
**Acceptance Criteria :**
- **Given** le système **Then** il existe 5 catégories fixes (Obligations, Santé, Travail, Repas, Détente) avec leurs couleurs associées, non modifiables.
- **Given** la vue Configuration **When** je crée une activité (ex: Ménage) **Then** je dois obligatoirement l'associer à l'une des catégories fixes.
- **Given** la création d'une tâche ou d'une plage horaire **When** je dois la qualifier **Then** le choix se fait parmi la liste des Activités (et non plus des Catégories). La couleur affichée est celle de la catégorie parente.
- **Given** la mise à jour de l'application **Then** une migration de données (`db.version(13)`) transforme les anciennes catégories des utilisateurs en activités rattachées à une catégorie par défaut.

---

### ~~Epic 7 (Ancienne) : Catégorisation et Priorisation~~ — **SUPPRIMÉE le 2026-07-28**

**Motif :** epic construite sur une exigence inexistante. L'Issue #6 n'est pas une demande de fonctionnalité — c'est une proposition de **processus de triage du backlog** adressée au Product Owner :

> « as-tu déjà défini une gradation des "issues" pour gérer la priorisation ? Sinon, je te propose de convenir de niveaux de gravité […] niveau 1 : critique/bloquant […] niveau 2 : majeur/essentiel […] niveau 3 : amélioration significative »

Cette proposition a été acceptée et correctement absorbée dans le **PRD §6 (Gouvernance et Priorisation des Issues)** et dans la contrainte n°19 du SPEC. Aucune des quatre issues ne demande de modifier les niveaux de priorité des tâches ni le comportement du swipe.

**Conséquences :**
- L'échelle de priorité des tâches reste celle du PRD §3.4 : **Non négociable / Reportable / Vraiment pas obligé** (`must` / `should` / `could`, `src/constants/priority.js`). Aucun renommage, aucune migration de données, aucun impact sur `cycleJump.js` ni `suggestionEngine.js`.
- Le swipe-to-edit reste tel que livré par la Story 1.3.
- La **Story 1.3** — seule à porter un marqueur « évolue vers 7.1, 7.2 » — redevient `[DONE]` sans réserve.

Voir **Annexe C** pour la traçabilité complète.

---

## Annexe A — Numérotation « Epic A / B » absorbée

Le fichier `epics/epic-a-fondations-planification.md` (créé le 2026-07-28, jamais commité) proposait une numérotation alternative en lettres. Il a été **fusionné puis supprimé** le 2026-07-28. Correspondance conservée pour traçabilité :

| Ancienne référence | Sujet | Devient |
| --- | --- | --- |
| Epic A — Fondations de la Planification | Correctifs Niveau 1 (Issues #4 & #5) | **Epic 5** |
| Story A.1 | Affichage du Dépôt sur la Vue Semaine (Issue #5) | **Story 5.2** |
| Story A.2 | Navigation Temporelle S+4 (Issue #4) | **Story 5.1** |
| Epic B — Récurrences | Annoncée dans le texte de l'Epic A, **jamais rédigée** | **Epic 6** |

---

## Annexe C — Décisions produit du 2026-07-28

Prises après relecture des Issues #4 à #7 **à la source** (`github.com/teksaver/rit-asc`), consécutive au rapport de readiness du 2026-07-28.

### C.1 — Suppression de l'Epic 7

| | |
| --- | --- |
| **Constat** | L'Issue #6 (« proposition niveaux de gravité des problèmes signalés ») est une proposition de **processus de triage du backlog**, pas une demande de fonctionnalité. Elle a été correctement absorbée dans le PRD §6 et la contrainte SPEC n°19. |
| **Erreur d'origine** | La grille « Critique / Essentiel / Amélioration » — qui qualifie la **gravité des issues** — a été relue comme une échelle de priorité des **tâches**, produisant une Epic 7 sans exigence source. |
| **Décision** | Epic 7 supprimée. Stories 7.1 et 7.2 abandonnées. |
| **Effets** | Échelle de priorité inchangée (`must` / `should` / `could`). Aucune migration Dexie. `cycleJump.js` et `suggestionEngine.js` intacts. Swipe-to-edit conservé tel que livré en Story 1.3. Marqueurs de dépréciation retirés des Stories 1.3 et 4.1. |

### C.2 — Redéfinition du modèle de routines

| | |
| --- | --- |
| **Constat** | L'Issue #7 demande que les tâches récurrentes soient « **planifiées dans les journées type** », pour éviter que « l'utilisateur perde du temps et de l'énergie à les planifier tous les jours ». |
| **Erreur d'origine** | La Story 6.3 spécifiait un clonage déclenché par **drag & drop vers un jour** — soit une replanification manuelle à chaque occurrence, l'inverse du besoin. Le PRD §3.3 était pourtant fidèle à l'issue. |
| **Décision** | Modèle **routine attachée à une Journée Type**, instanciée lors de l'assignation explicite du modèle à une date. Ex-Story 6.3 → **Story 6.2**, réécrite. Invariant **AD-9** réécrit, ERD complété. |
| **Effets** | AD-2 préservé (instanciation sur action explicite uniquement). Le drag & drop de la Story 3.1 reste un déplacement simple, sans cas particulier « routine ». Marqueur de dépréciation retiré de la Story 3.1. |

### C.3 — Absorption de l'onglet « Planification » par la vue Semaine

| | |
| --- | --- |
| **Constat** | L'application exposait **5 onglets** alors que `EXPERIENCE.md` §2 en spécifie 4. L'onglet « Planification » (`PlanningView.jsx`, Story 2.2) n'existait dans aucun document UX, et l'ex-Story 6.2 s'apprêtait à en dupliquer la fonction depuis la vue Semaine. |
| **Décision** | La vue Semaine absorbe l'assignation des Journées Types. L'onglet « Planification » est retiré. Ex-Story 6.2 → **Story 5.4**, déplacée dans l'Epic 5 dont elle dépend entièrement. |
| **Effets** | Retour à 4 onglets conformes à l'UX. Un seul chemin pour l'assignation. La Story 2.2 est marquée « évolue vers 5.4 ». |

### C.4 — Correspondance de renumérotation

| Ancienne référence | Nouvelle référence |
| --- | --- |
| Story 6.2 — Assignation d'une Journée Type depuis la Vue Semaine | **Story 5.4** |
| Story 6.3 — Routines par Instanciation | **Story 6.2** (redéfinie : routines attachées aux Journées Types) |
| Story 7.1 — Lisibilité des Niveaux de Priorité | *Abandonnée* |
| Story 7.2 — Swipe-to-edit et Enrichissement Rapide | *Abandonnée* |

### C.5 — Reste ouvert

*Mise à jour du 2026-08-07 : les 3 points listés ici le 2026-07-28 étaient en réalité déjà tranchés ailleurs dans ce document, le jour même — cette section n'avait simplement pas été mise à jour en conséquence. Corrigé suite à la vérification de préparation à l'implémentation.*

- ~~Densité adaptative~~ — **Résolu.** Retirée de `DESIGN.md` §4 le 2026-07-28 ; abandonnée plutôt que planifiée (un réglage supplémentaire irait contre la promesse de décharge mentale).
- ~~Borne de navigation vers le passé~~ — **Résolu.** Tranché dans la Story 5.1 : navigation bornée à la semaine courante, jamais d'accès au passé.
- ~~Sort d'un clone de Routine non coché~~ — **Résolu.** Tranché dans la Story 6.2 : disparition silencieuse, sans saut de cycle.

**Point réellement ouvert (identifié le 2026-08-07) :** aucune story ne couvrait NFR8 (accessibilité visuelle — contrastes, Dynamic Type, PRD §4.3) ni NFR2 (compatibilité multi-navigateurs/écrans, PRD §4.1) — gaps signalés dès le rapport de readiness du 2026-07-28 (`sprint-status.yaml`, COV-2/COV-3) et restés sans story pendant 10 jours. Couverts désormais par les Stories 4.8 et 4.9 (Epic 4).

Les critères d'acceptation formulés dans les stories A.1 et A.2 (responsive desktop/mobile, contrôles de navigation explicites, formatage générique des listes) ont été **reportés intégralement** dans les Stories 5.1 et 5.2 ci-dessus.

---

## Annexe B — Écarts connus non couverts par une story

Sources : `deferred-work.md` et `sprint-status.yaml` (action items ouverts).

| Écart | Origine | Impact |
| --- | --- | --- |
| Orphelins `plannedDayId` après suppression d'un `PlannedDay` | Story 2.2, relevé en revue 3.2 et 4.1 | Tâches invisibles du Dépôt **et** de la vue Semaine — perte fonctionnelle silencieuse. Devait être traité avant 4.1. → couvert par **6.1** |
| Confusion visuelle case « terminer » / cases de checklist | Test manuel Epic 1 (2026-07-04) | Tâches marquées `completed` par erreur, sans annulation possible ni vue « terminées ». → **non couvert** |
| Aucune Error Boundary sur les rejets `useLiveQuery` | Systémique, relevé en revue 4.1 | Écran de chargement bloqué indéfiniment si IndexedDB échoue. → partiellement couvert par **4.5** |
| ~~`vite-plugin-pwa` absent~~ | ARCHITECTURE-SPINE « Deferred » | **Résolu.** Livré par la Story 4.4 (`[DONE]`, mise à jour 2026-08-07). |
| ~~Garde `isBusy` + contrainte d'unicité non généralisées (AD-7)~~ | Systémique, Epics 1 à 4 | **Résolu.** Livré par la Story 4.7 (`[DONE]`, 177 tests, mise à jour 2026-08-07). |
| Condition d'affichage du Bouton Magique (spec vs BDD) | Revue 4.2 (2026-07-08) | Divergence non arbitrée. → **non couvert** |
