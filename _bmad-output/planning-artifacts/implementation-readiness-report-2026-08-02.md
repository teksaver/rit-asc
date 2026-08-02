---
stepsCompleted: ['step-01-document-discovery', 'step-02-prd-analysis', 'step-03-epic-coverage-validation', 'step-04-ux-alignment', 'step-05-epic-quality-review', 'step-06-final-assessment']
filesIncluded:
  prd: '_bmad-output/planning-artifacts/prds/prd-RouteIn-2026-07-02/prd.md'
  architecture: '_bmad-output/planning-artifacts/architecture/architecture-RouteIn-2026-07-02/ARCHITECTURE-SPINE.md'
  epics: '_bmad-output/planning-artifacts/epics.md'
  ux:
    - '_bmad-output/planning-artifacts/ux-designs/ux-RouteIn-2026-07-02/DESIGN.md'
    - '_bmad-output/planning-artifacts/ux-designs/ux-RouteIn-2026-07-02/EXPERIENCE.md'
  spec: '_bmad-output/planning-artifacts/specs/spec-RouteIn/SPEC.md'
  stories: '_bmad-output/implementation-artifacts/*.md (15 fichiers, epics 1-5)'
---

# Implementation Readiness Assessment Report

**Date:** 2026-08-02
**Project:** RouteIn

## Step 1: Document Discovery

### Documents inventoriés

| Type | Fichier | Statut |
|---|---|---|
| PRD | `prds/prd-RouteIn-2026-07-02/prd.md` | Unique, pas de doublon |
| Architecture | `architecture/architecture-RouteIn-2026-07-02/ARCHITECTURE-SPINE.md` | Unique, pas de doublon |
| Epics | `epics.md` | Unique, pas de doublon |
| UX | `ux-designs/ux-RouteIn-2026-07-02/DESIGN.md` + `EXPERIENCE.md` | Unique, pas de doublon |
| Spec | `specs/spec-RouteIn/SPEC.md` | Document additionnel (hors 4 types standards) |
| Stories | `implementation-artifacts/*.md` (15 fichiers) | Epics 1–5 ; **story 1.2 manquante** |

### Problèmes identifiés

- ⚠️ **Story 1.2 manquante** — aucun fichier `1-2-*.md` trouvé dans `implementation-artifacts/`. Les stories sautent de 1.1 à 1.3. À vérifier lors de l'analyse des epics/stories (Step 4).
- ℹ️ `diff.txt` dans `implementation-artifacts/` semble être un fichier de travail temporaire, pas un artefact de story formel.
- ℹ️ 5 rapports de readiness précédents et 2 propositions de changement de sprint existent en historique — non utilisés comme entrées de cette évaluation.

### Confirmation utilisateur

Sylvain a confirmé la liste de fichiers ci-dessus le 2026-08-02 (aucun doublon à résoudre).

## PRD Analysis

_Note : le PRD ne numérote pas explicitement ses exigences (pas de "FR1", "NFR1" dans la source). La numérotation ci-dessous a été ajoutée pour la traçabilité, suivant l'ordre du document._

### Functional Requirements

**3.1 Saisie et enrichissement progressif**
- FR1: Création sans friction ("mitraillette") — la création d'une tâche ne requiert que son nom ; aucun autre champ (catégorie, durée, priorité, récurrence) n'est obligatoire.
- FR2: Enrichissement à la carte — l'utilisateur peut renseigner les métadonnées dès la création ou plus tard.
- FR3: Enrichissement contextuel au report — quand une tâche incomplète non réalisée est reportée, l'interface suggère de l'enrichir (ex: catégorie) pour faciliter son prochain placement.

**3.2 Structuration du temps (Journées & Plages)**
- FR4: Journées types — modèles de journées (ex: télétravail, repos), assignables aux jours de la semaine ou placées librement.
- FR5: Plages horaires typées — chaque journée type découpée en blocs de temps dédiés à des catégories/activités définies manuellement par l'utilisateur.

**3.3 Fiche Tâche, Routines & Checklists internes**
- FR6: Fiche tâche détaillée optionnelle (catégorie, priorité), indépendante du calendrier. Récurrence complexe (type CRON) et heures limites strictes explicitement hors périmètre.
- FR7: Tâches récurrentes (Routines) — récurrence basique ; planifiables dans les journées types, cochables comme réalisées pour la journée, restant disponibles dans le dépôt pour les jours suivants.
- FR8: Prérequis simplifiés — checklist textuelle interne à la fiche tâche (pas de graphe de dépendances entre tâches) ; l'interface signale si une tâche nécessite encore de la préparation.

**3.4 Amnésie Bienveillante & Niveaux de priorité**
- FR9: 3 niveaux de priorité — Non négociable, Reportable, Vraiment pas obligé (niveau par défaut, pour réduire la pression).
- FR10: Saut de cycle (Anti-accumulation) — une tâche de routine "Reportable" non réalisée n'est jamais repoussée au lendemain ; elle est reportée au prochain créneau libre dédié à sa catégorie.

**3.5 Moteur de suggestion (fonctionnalité optionnelle)**
- FR11: Moteur de suggestion à la demande — propose des tâches pertinentes (priorité, catégorie, état de préparation) pour remplir les plages horaires creuses ou génériques. L'échéance est volontairement absente des critères (invariant AD-4).

**3.6 Vue Hebdomadaire, Backlog & Export**
- FR12: Navigation temporelle — navigation d'une semaine à l'autre, visualisation d'au moins les 4 semaines à venir.
- FR13: Accès au dépôt — le backlog est visible directement sur la vue semaine pour glisser-déposer et programmation hebdomadaire.
- FR14: Export PDF et possibilité d'impression.

**3.7 Fonctionnement Hors-ligne (Local-first)**
- FR15: Fonctionnement intégral sans connexion Internet ; données stockées localement sur l'appareil.

**3.8 Interactions Fluides**
- FR16: Manipulation intuitive — Drag & Drop (assignation de tâche) et Swipe-to-edit (modification/report rapide).

Total FRs: 16

### Non-Functional Requirements

**4.1 Architecture & Plateformes**
- NFR1: Application web responsive, conçue potentiellement comme PWA.
- NFR2: Compatibilité fluide sur les principaux navigateurs (Chrome, Safari, Firefox, Edge) et adaptation à toutes tailles d'écran (mobile, tablette, bureau).
- NFR3: Stockage local exclusif (IndexedDB, LocalStorage ou équivalent) pour garantir le fonctionnement 100% hors-ligne.

**4.2 Sauvegarde & Intégrité des données**
- NFR4: Mécanisme manuel d'import/export de l'intégralité des données (format structuré, ex: `.json`) avec restauration complète via import.
- NFR5: Fiabilité des données locales — mutations Dexie.js systématiquement protégées (gestion des erreurs, éviter les conditions de course) pour empêcher toute perte de données silencieuse.
- NFR6: Récupérabilité d'une base illisible — écran de récupération permettant de réinitialiser la base locale (avec avertissement explicite de perte de données) si la base ne peut pas être ouverte.

**4.3 Accessibilité et Ergonomie**
- NFR7: Cibles tactiles d'au moins 44x44px.
- NFR8: Accessibilité visuelle — normes de contraste respectées, support du Dynamic Type.
- NFR9: Robustesse des interactions tactiles — les gestes complexes (swipe, drag & drop) ne doivent pas interférer avec les actions de base (clic, coche).

Total NFRs: 9

### Additional Requirements

- **Hors périmètre (Section 5) :** Pas d'intégration technique en lecture/écriture avec un agenda natif (Google Calendar, Apple Calendar) ; pas de widgets natifs d'écran d'accueil.
- **Gouvernance des anomalies (Section 6) :** 3 niveaux de gravité définis pour le backlog (Niveau 1 Critique/Bloquant, Niveau 2 Majeur/Essentiel, Niveau 3 Amélioration) — règle de process, pas une exigence produit, mais pertinente pour la priorisation des stories de correction.
- **Contrainte transverse (Section 3.5) :** invariant AD-4 — les tâches sont intemporelles, seules les plages horaires portent le temps. Cet invariant doit être respecté par toute fonctionnalité liée aux échéances ou suggestions.

### PRD Completeness Assessment

Le PRD est globalement complet et cohérent : vision claire, public cible défini, 8 sous-sections de fonctionnalités couvrant le cycle de vie complet (saisie → enrichissement → structuration → priorisation → suggestion → vue hebdo/export → hors-ligne → interactions), et un socle NFR structuré (plateforme, sauvegarde, accessibilité).

Points à noter (non bloquants) :
- Numérotation des sections dans le document brut est désordonnée (1, 2, 3, **5**, **4**, 6 — la section "Hors Périmètre" apparaît avant "Exigences Non-Fonctionnelles"), simple artefact d'édition sans impact sur le contenu.
- Aucune exigence numérotée explicitement (FR/NFR ajoutés ici pour traçabilité) — à garder en tête pour la validation de couverture epics/stories qui suit.
- Pas de métriques de succès / KPIs explicites dans le PRD (acceptable pour un document de ce type, les critères d'acceptation étant délégués aux stories).

## Epic Coverage Validation

### Coverage Matrix

| FR | Exigence PRD (résumé) | Couverture Epic/Story | Statut |
| --- | --- | --- | --- |
| FR1 | Saisie sans friction ("mitraillette") | Epic 1 / Story 1.1 | ✓ Covered (done) |
| FR2 | Enrichissement à la carte | Epic 1 / Story 1.3 | ✓ Covered (done) |
| FR3 | Enrichissement contextuel au report | Epic 3 / Story 3.3 | ✓ Covered (done) |
| FR4 | Journées types (création + gestion) | Epic 2 / Story 2.1 (création) + Epic 6 / Story 6.1 (gestion) | ✓ Covered (création done, gestion backlog) |
| FR5 | Plages horaires typées | Epic 2 / Story 2.1 | ✓ Covered (done) |
| FR6 | Fiche tâche détaillée optionnelle | Epic 1 / Story 1.3 + 1.4 | ✓ Covered (done) |
| FR7 | Tâches récurrentes (Routines basiques) | Epic 6 / Story 6.2 | ✓ Covered (backlog — non démarré) |
| FR8 | Prérequis simplifiés (checklist interne) | Epic 1 / Story 1.4 | ✓ Covered (done) |
| FR9 | 3 niveaux de priorité | Epic 1 / Story 1.3 | ✓ Covered (done) |
| FR10 | Saut de cycle (anti-accumulation) | Epic 3 / Story 3.2 | ✓ Covered (done) |
| FR11 | Moteur de suggestion | Epic 4 / Story 4.2 | ✓ Covered (done — 1 finding non tranché) |
| FR12 | Navigation temporelle (S+4) | Epic 5 / Story 5.1 | ✓ Covered (review) |
| FR13 | Accès au dépôt sur vue Semaine | Epic 5 / Story 5.2 | ✓ Covered (ready-for-dev — voir écart ci-dessous) |
| FR14 | Export PDF / impression | Epic 4 / Story 4.1 | ✓ Covered (done) |
| FR15 | Fonctionnement hors-ligne (PWA) | Epic 4 / Story 4.4 | ✓ Covered (ready-for-dev — voir écart ci-dessous) |
| FR16 | Interactions fluides (drag & drop, swipe-to-edit) | Epic 3 / Story 3.1 + Epic 1 / Story 1.3 | ✓ Covered (done) |

### Missing Requirements

**Aucune FR sans story associée.** Les 16 FR du PRD ont toutes un chemin de traçabilité vers au moins une story.

Deux écarts de **statut** (pas de couverture) ont toutefois été détectés en croisant `epics.md`, les fichiers de story et `sprint-status.yaml` :

- ⚠️ **Story 4.4 (FR15/NFR1) :** `epics.md` l'affiche `[BACKLOG]` avec la note « Story non rédigée », mais le fichier `4-4-integration-pwa-et-hors-ligne.md` existe déjà intégralement (ACs, tasks, dev notes) avec `status: ready-for-dev`, confirmé par `sprint-status.yaml` (mis à jour 2026-08-02, note « Création story 4.4 PWA »). `epics.md` n'a pas été réconcilié depuis le 2026-07-28 (`lastReconciled`) alors que trois fichiers plus récents existent (4.4, statut 4.3, 5.2).
- ⚠️ **Story 5.2 (FR13) :** même écart — `epics.md` l'affiche `[BACKLOG]`, mais le fichier `5-2-affichage-du-depot-sur-la-vue-semaine.md` existe avec `status: ready-for-dev`, confirmé par `sprint-status.yaml`.
- ℹ️ **Story 4.3 :** `epics.md` l'affiche `[IN-PROGRESS]` (note : code en place, clôture restante) ; `sprint-status.yaml` l'affiche `review`. Cohérent avec la branche courante `fix/epic-4-closure` et le dernier commit (« implement story 4.3 backup and security ») — simple différence de granularité de statut entre les deux artefacts, pas une divergence de fond.

**Recommandation :** Réconcilier `epics.md` (mettre à jour les statuts de 4.3, 4.4 et 5.2, et actualiser `lastReconciled`) avant de considérer l'Epic 4 clos — cohérent avec l'intention de la branche `fix/epic-4-closure`.

### Note sur la couverture NFR (hors périmètre strict de cette étape)

Deux NFR sont signalées **sans story porteuse** directement dans les commentaires de `sprint-status.yaml` (constats du rapport de readiness du 2026-07-28, toujours ouverts) :
- **COV-2 — NFR2** (compatibilité multi-navigateurs) : aucune story dédiée ; rattachée à un action item ouvert de la rétro Epic 3 (runbook de vérification navigateur réel).
- **COV-3 — NFR8** (Dynamic Type / accessibilité texte) : 158 valeurs `px` relevées dans les CSS au lieu de `rem`, aucune story de résorption.

Ces deux écarts sont repris en détail à l'étape d'évaluation finale.

### Coverage Statistics

- Total PRD FRs: 16
- FRs couvertes par une story (au moins `backlog`) : 16
- FRs couvertes par une story `done` ou `review` : 12 (FR1–FR3, FR5, FR6, FR8–FR12, FR14, FR16)
- FRs couvertes par une story non démarrée (`backlog`/`ready-for-dev`) : 4 (FR4-gestion, FR7, FR13, FR15)
- Coverage percentage (au moins tracée) : **100%**

## UX Alignment Assessment

### UX Document Status

**Found.** `ux-designs/ux-RouteIn-2026-07-02/DESIGN.md` (design system : tokens, couleurs, composants) + `EXPERIENCE.md` (IA, ton, patterns d'interaction, flows). Les deux documents sont à jour au 2026-07-28 et cohérents entre eux.

### Alignment Issues

**UX ↔ PRD :** bonne cohérence globale.
- ✅ La suppression de la « densité adaptative » de `DESIGN.md` (retirée le 2026-07-28) corrige un écart précédemment identifié : cette exigence UX n'avait aucune base dans le PRD, le SPEC ou une epic. Elle est désormais correctement absente des trois documents (voir aussi `epics.md` Annexe C.5).
- ✅ L'architecture de l'information à 4 onglets (`EXPERIENCE.md` §2 : Aujourd'hui / Semaine / Dépôt / Configuration) est la cible que la Story 5.3 restaure explicitement (retrait de l'onglet « Planification » apparu hors UX) — alignement déjà tracé et corrigé dans `epics.md` Annexe C.3.
- ✅ Le vocabulaire « amnésie bienveillante » (Report Invisible, pas de rouge, pas de compteur de retard) est fidèlement repris du PRD §3.4 dans `EXPERIENCE.md` §3 et §5, et illustré par le Flow 2.

**UX ↔ Architecture :** bonne cohérence globale.
- ✅ L'ERD de l'Architecture (`TASK`, `CATEGORY`, `DAY_TEMPLATE`, `TIME_BLOCK`, `PLANNED_DAY`, `TEMPLATE_ROUTINE`) supporte directement les concepts UX (Journée Type, Plage horaire, Dépôt, Routine).
- ✅ AD-4 (tâches intemporelles, le temps appartient à la Plage horaire) correspond exactement à `EXPERIENCE.md` §5 (« Le temps appartient toujours à la plage horaire, jamais à la tâche »).
- ✅ AD-9 (routines attachées aux Journées Types, instanciées par clone) correspond au modèle de données nécessaire pour la future Story 6.2 — mais voir avertissement ci-dessous sur l'absence de spécification UX pour cette interaction.
- ✅ Le report de `vite-plugin-pwa` en section « Deferred » de l'Architecture est cohérent avec `EXPERIENCE.md` §1 qui présuppose une PWA sans encore en détailler l'implémentation — l'écart est intentionnel et désormais couvert par la Story 4.4.

### Warnings

- ⚠️ **UX non spécifiée pour les Epics 5 et 6 (item déjà tracé — `sprint-status.yaml`, constat « UX-A »).** `EXPERIENCE.md` décrit la cible à 4 onglets et les patterns déjà livrés, mais ne détaille pas encore :
  - le pattern d'affichage du Dépôt intégré à la vue Semaine (tiroir mobile / panneau desktop — Story 5.2) ;
  - le pattern d'assignation d'une Journée Type depuis la vue Semaine (Story 5.3) ;
  - le pattern de marquage/attachement d'une tâche « Routine » à une Plage Horaire d'une Journée Type, et la façon dont un clone de routine se distingue visuellement d'une tâche normale (Story 6.2).
  Les stories 5.2 et 6.2 portent leurs propres critères d'acceptation (suffisants pour démarrer), mais `EXPERIENCE.md` gagnerait à être complété avant le démarrage effectif de l'Epic 6, pour garantir la cohérence visuelle avec le reste du design system (ex : différenciation clone vs. routine source).
- ⚠️ **NFR8 (Dynamic Type) documenté mais non implémenté (déjà tracé — `sprint-status.yaml`, constat « COV-3 »).** `EXPERIENCE.md` §7 exige des tailles de police ajustables (support Dynamic Type), et `project-context.md` en fait une règle d'accessibilité obligatoire. Le constat du 2026-07-28 relève 158 valeurs `px` en dur dans les CSS contre 0 `rem`, ce qui contredit cette exigence UX. Aucune story ne porte la résorption de cette dette.
- ℹ️ Ces deux avertissements ne sont pas de nouveaux écarts : ils confirment simplement que les constats du rapport de readiness du 2026-07-28 restent d'actualité au 2026-08-02.

## Epic Quality Review

_Revue rigoureuse contre les standards du workflow `create-epics-and-stories` : valeur utilisateur, indépendance des epics, dépendances en avant, dimensionnement des stories._

### Checklist de conformité par epic

| Epic | Valeur utilisateur | Indépendance | Deps en avant | ACs claires | Traçabilité FR |
| --- | --- | --- | --- | --- | --- |
| 1 — Le Dépôt | ✅ | ✅ | ✅ | ✅ (dans fichiers story) | ✅ |
| 2 — Structure du temps | ✅ | ✅ | ✅ | ✅ | ✅ |
| 3 — Amnésie Bienveillante | ✅ | ✅ (deps arrière seulement) | ✅ | ✅ | ✅ |
| 4 — Vue d'Ensemble/Suggestions/Sauvegardes | ⚠️ (3 axes de valeur mélangés) | ✅ | ✅ | ⚠️ (4.5/4.6 sans fichier) | ✅ |
| 5 — Refonte Planification | ✅ | ✅ (deps arrière séquentielles) | ✅ | ✅ (BDD complet dans epics.md) | ✅ |
| 6 — Routines | ✅ | ✅ | ✅ | ✅ (BDD complet dans epics.md) | ✅ |

Aucune epic technique sans valeur utilisateur, aucune dépendance en avant bloquante entre epics, aucune story surdimensionnée détectée.

### 🔴 Critical Violations

Aucune violation critique au sens strict (epic technique, dépendance en avant bloquante, story inexécutable). **Un point mérite néanmoins un traitement prioritaire compte tenu du contexte de cette évaluation** (branche courante `fix/epic-4-closure`) :

- **Epic 4 n'est pas en état d'être clôturée aujourd'hui.** Cumul de conditions non remplies :
  - Rétrospective Epic 4 non réalisée (`> **Rétrospective Epic 4 :** non réalisée.`) — toutes les autres epics livrées (1, 2, 3) ont leur rétro faite.
  - Story 4.3 est en statut `review` (`sprint-status.yaml`), pas `done` — `epics.md` la marque `[IN-PROGRESS]` avec note « seule la clôture reste à faire ».
  - Story 4.4 (PWA) vient de passer en `ready-for-dev` mais n'est pas implémentée — or elle porte FR15 et NFR1 (fonctionnement hors-ligne), une exigence PRD explicite.
  - Story 4.7 (transverse, AD-7 rétro-appliqué) n'est pas rédigée et reste en `backlog`.
  - 5 action items hérités de la rétro Epic 3 sont encore `open`, dont un directement lié à Epic 4 (orphelins `plannedDayId`, qui devait être traité **avant** la Story 4.1).

### 🟠 Major Issues

1. **Story 2.1 livrée incomplète, complétude différée de 4 epics.** La création de Journées Types/Plages horaires est `done`, mais leur **gestion** (modification/suppression) est repoussée jusqu'à la Story 6.1 — actuellement `backlog`, epic 6 pas commencée. Un utilisateur qui se trompe en créant un modèle ne peut pas le corriger pendant potentiellement plusieurs mois de développement. Recommandation : évaluer si la Story 6.1 peut être avancée indépendamment du reste de l'Epic 6 (elle ne dépend que de la Story 2.1, pas des routines).
2. **Action item de rétro Epic 3 non respecté avant Epic 4.** L'item « Résorber les orphelins `plannedDayId` » était explicitement identifié comme devant précéder la Story 4.1 et ne l'a pas été (re-signalé 3 fois en revue). C'est une rupture de la gouvernance de rétro que le projet s'est lui-même fixée. Absorbé depuis par la Story 6.1, mais illustre un risque répétable : rien n'empêche qu'un futur item de rétro Epic 4 subisse le même sort avant l'Epic 5.
3. **Stories 4.5 et 4.6 livrées sans fichier de story dédié.** Fonctionnalités réelles et opérationnelles (récupération base corrompue, CI/CD), mais sans AC formalisées ni tasks tracées — dette de traçabilité documentaire, pas de risque fonctionnel direct.
4. **`epics.md` désynchronisé de l'état réel** (déjà détaillé à l'étape 3 : Stories 4.4 et 5.2 affichées `[BACKLOG]` alors qu'elles sont `ready-for-dev`) — un document qui se déclare "source de vérité unique" doit être réconcilié avant toute clôture d'epic, sous peine de fausser les futures revues de readiness.

### 🟡 Minor Concerns

1. **Story 1.2 est un chore d'infrastructure**, sans forme narrative "As a / So that" — acceptable comme exception de setup greenfield (devcontainer/docker-compose), mais rompt la convention narrative du reste du document.
2. **Epic 4 regroupe 3 axes de valeur assez hétérogènes** (vue d'ensemble hebdo, moteur de suggestion, sauvegarde/sécurité) — cohésion d'epic large, sans que cela bloque l'exécution ; un découpage plus fin aurait facilité une clôture partielle plus tôt.
3. **Formats d'ACs hétérogènes dans `epics.md`** : Epics 5 et 6 portent des ACs Given/When/Then complètes directement dans le document ; Epics 1-4 n'en portent pas (elles vivent dans les fichiers de story individuels). Cohérent avec l'historique de reconstruction du document (Parties 1 vs 3), mais à uniformiser si `epics.md` doit rester consultable comme référence long terme.
4. **Story 4.7 en `backlog` sans décision arbitrée** : `sprint-status.yaml` recommande sa dissolution en Definition of Done plutôt qu'en story dédiée — probablement le bon calcul, mais tant qu'aucune décision n'est actée, elle reste une dette silencieuse.

### Recommandations actionnables

- Avant de fusionner `fix/epic-4-closure` : clore formellement la Story 4.3 (`review` → `done`), trancher le sort de 4.4 et 4.7 (les inclure dans le closure scope ou les sortir explicitement d'Epic 4 vers un futur sprint), puis exécuter la rétrospective Epic 4.
- Réconcilier `epics.md` (statuts 4.3/4.4/5.2, `lastReconciled`) en même temps que la clôture, pour que le document reste fiable comme source de vérité.
- Statuer sur la Story 6.1 (gestion des Journées Types) indépendamment du reste de l'Epic 6, étant donné qu'elle ne dépend que de la Story 2.1 déjà livrée.

## Summary and Recommendations

### Overall Readiness Status

**NEEDS WORK — mais avec une base de planification saine.**

Le corpus PRD / Architecture / UX / Epics est cohérent et complet : 16/16 FR tracées vers au moins une story, aucune epic technique sans valeur utilisateur, aucune dépendance en avant bloquante, alignement UX↔PRD↔Architecture bon. Ce n'est **pas** un problème de qualité de planification qui bloque le travail à venir sur les Epics 5 et 6.

Le "NEEDS WORK" porte spécifiquement sur la **clôture de l'Epic 4**, ce qui semble être l'intention de la branche courante `fix/epic-4-closure` : plusieurs conditions de clôture ne sont pas remplies aujourd'hui (voir Critical Issues ci-dessous). Tant qu'elles ne le sont pas, marquer Epic 4 `done` serait prématuré.

### Critical Issues Requiring Immediate Action

1. **Epic 4 n'est pas clôturable en l'état :** rétrospective non faite, Story 4.3 en `review` (pas `done`), Story 4.4 (PWA — porte FR15/NFR1) tout juste `ready-for-dev` et non implémentée, Story 4.7 non rédigée, 5 action items de la rétro Epic 3 encore `open` dont un directement lié à Epic 4.
2. **`epics.md` désynchronisé de l'état réel du code/sprint** (Stories 4.4 et 5.2 affichées `[BACKLOG]` alors qu'elles sont `ready-for-dev` selon `sprint-status.yaml` et les fichiers de story eux-mêmes) — à réconcilier avant toute décision de clôture, pour que le document "source de vérité unique" reste fiable.

### Recommended Next Steps

1. **Décider explicitement du périmètre de clôture d'Epic 4** : soit (a) inclure 4.4 et 4.7 dans le scope et les développer avant de clore, soit (b) les extraire formellement vers un Epic/backlog séparé et clore Epic 4 sur son périmètre restreint (4.1, 4.2, 4.3, 4.5, 4.6). Documenter la décision dans `epics.md`.
2. **Clore formellement la Story 4.3** (revue de code déjà en cours vu le dernier commit `feat(epic-4): implement story 4.3 backup and security`) et faire passer son statut à `done` dans les deux artefacts (`epics.md` et `sprint-status.yaml`).
3. **Exécuter la rétrospective Epic 4** avant de marquer l'epic `done`, comme cela a été fait pour les Epics 1, 2 et 3.
4. **Réconcilier `epics.md`** (statuts, `lastReconciled`) en synchronisation avec `sprint-status.yaml` une fois les décisions ci-dessus prises.
5. Hors urgence de clôture — traiter en tâche de fond : compléter `EXPERIENCE.md` pour les patterns d'interaction des Epics 5/6, statuer sur la Story 6.1 indépendamment du reste d'Epic 6, et arbitrer la dissolution de la Story 4.7 en Definition of Done.

### Final Note

Cette évaluation a identifié **2 points critiques**, **4 points majeurs** et **4 points mineurs**, plus 2 avertissements UX déjà tracés dans `sprint-status.yaml` (non nouveaux). Aucun ne remet en cause la solidité du travail de planification lui-même — tous portent sur la synchronisation entre les artefacts de suivi et l'état réel d'avancement, concentrée sur la clôture d'Epic 4. Traiter les points critiques avant de fusionner `fix/epic-4-closure` ; le reste peut être planifié sans urgence en parallèle du démarrage de l'Epic 5.
