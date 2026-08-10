---
stepsCompleted: ['step-01-document-discovery', 'step-02-prd-analysis', 'step-03-epic-coverage-validation', 'step-04-ux-alignment', 'step-05-epic-quality-review', 'step-06-final-assessment']
filesIncluded:
  prd: '_bmad-output/planning-artifacts/prds/prd-RouteIn-2026-07-02/prd.md'
  architecture: '_bmad-output/planning-artifacts/architecture/architecture-RouteIn-2026-07-02/ARCHITECTURE-SPINE.md'
  epics: '_bmad-output/planning-artifacts/epics.md'
  ux:
    - '_bmad-output/planning-artifacts/ux-designs/ux-RouteIn-2026-07-02/DESIGN.md'
    - '_bmad-output/planning-artifacts/ux-designs/ux-RouteIn-2026-07-02/EXPERIENCE.md'
---

# Implementation Readiness Assessment Report

**Date:** 2026-08-07
**Project:** RouteIn

## Step 1: Document Discovery

**PRD:**
- Sharded: `prds/prd-RouteIn-2026-07-02/prd.md` (8 934 bytes, modified 2026-08-02)
- No competing whole document → no duplicate

**Architecture:**
- Sharded: `architecture/architecture-RouteIn-2026-07-02/ARCHITECTURE-SPINE.md` (10 617 bytes, modified 2026-08-02)
- No duplicate

**Epics & Stories:**
- Whole: `epics.md` (29 514 bytes, modified 2026-08-07 — same day as this assessment, postdating all prior readiness reports)
- No sharded version

**UX Design:**
- Sharded: `ux-designs/ux-RouteIn-2026-07-02/` containing `DESIGN.md` (4 013 bytes) and `EXPERIENCE.md` (4 927 bytes), both modified 2026-08-02
- No duplicate

**Additional documents found (out of scope for the 4 standard types):**
- `specs/spec-RouteIn/SPEC.md` (5 484 bytes) — a separate SPEC document, not included in this assessment per user confirmation
- 6 prior readiness reports (2026-07-02, 2026-07-04, 2026-07-05, 2026-07-09, 2026-07-28, 2026-08-02)
- 2 sprint change proposals (`sprint-change-proposal-*.md`)
- Internal `.memlog.md` sidecar files in each sharded folder (agent logs, not relevant to assessment)

**Note:** `epics.md` was modified today (2026-08-07), after the last readiness report (2026-08-02) — this assessment covers the current, potentially updated state of the epics/stories.

**No whole+sharded duplicates detected** for any of the 4 document types.

**Documents selected for assessment (confirmed by user):**
1. PRD → `prds/prd-RouteIn-2026-07-02/prd.md`
2. Architecture → `architecture/architecture-RouteIn-2026-07-02/ARCHITECTURE-SPINE.md`
3. Epics/Stories → `epics.md`
4. UX → `DESIGN.md` + `EXPERIENCE.md`

## PRD Analysis

**Note méthodologique :** Le PRD n'utilise pas de numérotation FR/NFR explicite dans le texte source (pas de "FR1", "NFR1" etc.). La numérotation ci-dessous est dérivée par l'analyse pour permettre la traçabilité avec les epics — elle ne préjuge pas d'un identifiant officiel dans le document source.

### Functional Requirements Extracted

FR1: Création de tâche sans friction ("saisie mitraillette") — seul le nom est obligatoire, aucun autre champ (catégorie, durée, priorité, récurrence) n'est requis.
FR2: Enrichissement à la carte — l'utilisateur peut renseigner les métadonnées dès la création ou plus tard.
FR3: Enrichissement contextuel au report — lorsqu'une tâche incomplète n'est pas réalisée, l'interface suggère de l'enrichir (ex: catégorie) pour faciliter son prochain placement.
FR4: Journées types — création de modèles de journées (ex: télétravail, repos), assignables aux jours de la semaine ou placés librement.
FR5: Plages horaires typées — chaque journée type est découpée en blocs de temps dédiés à des catégories/activités définies manuellement par l'utilisateur.
FR6: Fiche tâche détaillée optionnelle (catégorie, priorité), indépendante du calendrier. Récurrence complexe (type CRON) et heures limites strictes explicitement hors périmètre.
FR7: Tâches récurrentes (Routines) basiques — planifiables dans les journées types, cochables comme réalisées pour la journée, restant disponibles dans le dépôt pour les jours suivants.
FR8: Prérequis simplifiés — checklist textuelle interne à la fiche tâche (pas de graphe de dépendances entre tâches) ; l'interface signale si une tâche nécessite encore de la préparation.
FR9: 3 niveaux de priorité — Non négociable, Reportable, Vraiment pas obligé (niveau par défaut).
FR10: Saut de cycle (anti-accumulation) — une tâche de routine "Reportable" non réalisée est reportée au prochain créneau libre dédié à sa catégorie, jamais simplement repoussée au lendemain.
FR11: Moteur de suggestion (fonctionnalité optionnelle) — propose des tâches pertinentes (priorité, catégorie, état de préparation) pour remplir les plages creuses/génériques d'une journée. La notion d'échéance est explicitement absente des critères de suggestion (invariant AD-4 référencé).
FR12: Navigation temporelle — navigation semaine par semaine, visualisation d'au moins 4 semaines à venir.
FR13: Accès au dépôt (backlog) — visible directement sur la vue semaine, avec glisser-déposer et programmation hebdomadaire.
FR14: Export au format PDF et possibilité d'impression.
FR15: Fonctionnement hors-ligne intégral (local-first) — données stockées localement sur l'appareil.
FR16: Interactions tactiles avancées — Drag & Drop (assigner une tâche) et Swipe-to-edit (modifier/reporter rapidement).

Total FRs: 16

### Non-Functional Requirements Extracted

NFR1: Application web responsive, conçue potentiellement comme une PWA.
NFR2: Compatibilité multi-navigateurs (Chrome, Safari, Firefox, Edge) et adaptation à toutes tailles d'écrans (mobile, tablette, bureau).
NFR3: Stockage local exclusif (IndexedDB, LocalStorage ou équivalent) pour garantir le fonctionnement 100% hors-ligne.
NFR4: Mécanisme manuel d'import/export de l'intégralité des données (format structuré, ex. `.json`) permettant sauvegarde et restauration complète.
NFR5: Fiabilité des données locales — les mutations (ex. Dexie.js) doivent être protégées contre les erreurs et les conditions de course pour empêcher toute perte de données silencieuse.
NFR6: Récupérabilité d'une base illisible — en cas de store corrompu/migration avortée, affichage d'un écran de récupération (jamais un écran vide bloquant) avec option de réinitialisation et avertissement explicite de perte de données.
NFR7: Cibles tactiles d'au moins 44x44px sur l'ensemble des zones interactives.
NFR8: Accessibilité visuelle — contrastes conformes (textes sombres sur fonds clairs), support du Dynamic Type.
NFR9: Robustesse des interactions tactiles — gestes complexes (swipe, drag & drop) ne doivent pas interférer avec les actions de base (clic, case à cocher).

Total NFRs: 9

### Additional Requirements

**Hors périmètre (Out of Scope) — Section 5 :**
- Pas d'intégration technique en lecture/écriture avec les agendas natifs (Google Calendar, Apple Calendar, etc.) — application en système fermé.
- Pas de widgets natifs d'écran d'accueil.

**Gouvernance et priorisation des anomalies — Section 6 :**
- Niveau 1 (Critique/Bloquant) : empêche l'objectif principal, correction prioritaire.
- Niveau 2 (Majeur/Essentiel) : fonctionnement non bloqué mais spécifications de base non respectées, correction à court terme.
- Niveau 3 (Amélioration) : conforme à la vision, planifiable pour une version suivante.

**Référence croisée notée :** FR11 fait référence à un "invariant AD-4" — probablement défini dans le document d'architecture. À vérifier lors de l'analyse de l'architecture (cohérence PRD ↔ Architecture).

### PRD Completeness Assessment

- **Structure globale complète** : vision, public cible, fonctionnalités, NFR, hors périmètre, et gouvernance des anomalies sont tous présents.
- **⚠️ Absence de numérotation FR/NFR explicite** dans le document source — cela complique la traçabilité directe vers les epics/stories ; la numérotation utilisée ici est une reconstruction pour les besoins de cet audit.
- **⚠️ Anomalie de structure mineure** : l'ordre des sections dans le fichier est 1, 2, 3, **5** (Hors Périmètre), **4** (NFR), 6 — la section 5 précède la section 4 dans le corps du document. Cohérence de numérotation à corriger pour la lisibilité, sans impact fonctionnel.
- **Pas de section explicite "Métriques de succès / KPIs"** — acceptable pour une application à usage personnel mais à confirmer avec l'utilisateur si un succès mesurable est attendu.
- Le PRD est globalement clair et rédigé avec précision (ex. distinctions fines entre récurrence "basique" vs "complexe", checklist vs graphe de dépendances), ce qui limite l'ambiguïté pour la suite de l'évaluation.

## Epic Coverage Validation

**Note méthodologique :** `epics.md` ne contient pas de table de correspondance FR-numérotée explicite ("FR Coverage Map"), mais référence systématiquement les sections du PRD (§3.x, §4.x) dans l'en-tête de chaque epic et parfois de chaque story. La correspondance ci-dessous est établie par recoupement entre ces références et le contenu narratif des stories.

### Epic FR Coverage Extracted

- **Epic 1 (Le Dépôt et le Vidage de tête, `done`)** → couvre §3.1, §3.3 → FR1, FR2, FR3(partiel via 3.3), FR6, FR8, FR9
- **Epic 2 (La Structure du temps, `done`)** → couvre §3.2 → FR4, FR5
- **Epic 3 (Le Moteur d'Amnésie Bienveillante, `done`)** → couvre §3.4, §3.8 → FR10, FR16(partiel), FR3
- **Epic 4 (Vue d'Ensemble, Suggestions et Sauvegardes, `in-progress`)** → couvre §3.5, §3.6, §4.1, §4.2 → FR11, FR14, NFR4, NFR6, NFR1(partiel)
- **Epic 5 (Refonte de la Planification, Issues #4/#5, `in-progress`)** → couvre §3.6 → FR12, FR13
- **Epic 6 (Moteur de Routines, Issue #7, `backlog`)** → couvre §3.3 (invariants AD-9, AD-4) → FR7
- **Epic 7 (Catégorisation et Priorisation)** → **supprimée** le 2026-07-28, motif documenté (Issue #6 = proposition de processus, absorbée dans PRD §6, aucune exigence produit perdue)

Total FRs référencés dans les epics : 16 / 16 (avec statuts d'implémentation variables — voir matrice ci-dessous).

### FR Coverage Matrix

| FR | Exigence PRD (résumé) | Couverture Epic/Story | Statut |
| --- | --- | --- | --- |
| FR1 | Saisie sans friction (mitraillette) | Epic 1 / Story 1.1 | ✓ Couverte — `[DONE]` |
| FR2 | Enrichissement à la carte | Epic 1 / Story 1.3 | ✓ Couverte — `[DONE]` |
| FR3 | Enrichissement contextuel au report | Epic 3 / Story 3.3 | ✓ Couverte — `[DONE]` |
| FR4 | Journées types (création de modèles) | Epic 2 / Story 2.1 | ✓ Couverte (création) — `[DONE — ÉVOLUE VERS 6.1]` ; gestion (modif/suppr) → Story 6.1 `[BACKLOG]` |
| FR5 | Plages horaires typées | Epic 2 / Story 2.1 | ✓ Couverte — `[DONE — ÉVOLUE VERS 6.1]` |
| FR6 | Fiche tâche détaillée optionnelle | Epic 1 / Story 1.3 | ✓ Couverte — `[DONE]` |
| FR7 | Tâches récurrentes (Routines) basiques | Epic 6 / Story 6.2 | ⏳ Planifiée, non livrée — `[BACKLOG]` |
| FR8 | Checklists internes (prérequis) | Epic 1 / Story 1.4 | ✓ Couverte — `[DONE]` |
| FR9 | 3 niveaux de priorité | Epic 1 / Story 1.3 | ✓ Couverte — `[DONE]` |
| FR10 | Saut de cycle (anti-accumulation) | Epic 3 / Story 3.2 | ✓ Couverte — `[DONE]` |
| FR11 | Moteur de suggestion | Epic 4 / Story 4.2 | ✓ Couverte — `[DONE]` (⚠️ 1 finding de revue non tranché, voir Annexe B) |
| FR12 | Navigation temporelle S+4 | Epic 5 / Story 5.1 | ✅ **Livrée — `[DONE]`** *(corrigé — voir Note de correction ; `epics.md` affiche encore `[READY-FOR-DEV]`, obsolète)* |
| FR13 | Accès au Dépôt sur vue Semaine | Epic 5 / Story 5.2 | ✅ **Livrée — `[DONE]`, clôturée le 2026-08-07** *(corrigé — voir Note de correction ; `epics.md` affiche encore `[BACKLOG]`, obsolète)* |
| FR14 | Export PDF / impression | Epic 4 / Story 4.1 | ✓ Couverte — `[DONE — ÉVOLUE VERS 5.1, 5.2]` (⚠️ implémentée via `window.print()`, à confirmer si équivalent fonctionnel accepté pour "export PDF") |
| FR15 | Fonctionnement hors-ligne intégral | Epic 4 / Story 4.4 | ✅ **Livrée — `[DONE]`** *(corrigé — voir Note de correction ; `epics.md` affiche encore `[BACKLOG]`/"non implémentée", obsolète)* |
| FR16 | Interactions tactiles avancées (drag&drop + swipe) | Epic 3 / Story 3.1 + Epic 1 / Story 1.3 | ✓ Fonctionnalité de base couverte — `[DONE]` ; durcissement systématique → Story 4.7 **✅ `[DONE]`** *(corrigé — voir Note de correction ; `epics.md` affiche encore `[BACKLOG]`, obsolète)* |

### Missing Requirements

Aucune FR n'est **totalement absente** des epics — le document `epics.md` a manifestement déjà fait l'objet d'un exercice de traçabilité rigoureux (voir Annexes A/B/C, fusion du 2026-07-28). En revanche, plusieurs FR sont couvertes par des stories **non encore livrées**, ce qui constitue un risque pour la préparation à l'implémentation :

### Critical Missing/Unimplemented FRs

~~FR12 & FR13 (Issues #4 et #5, Niveau 1 — Critique)~~ — **RÉTRACTÉ après vérification croisée avec `sprint-status.yaml` : les deux stories sont en réalité `[DONE]`** (5.1 et 5.2, cette dernière clôturée le jour même de cet audit). Voir la Note de correction en fin de rapport — cette section d'`epics.md` était simplement obsolète.

### High Priority Missing/Unimplemented FRs

- FR7 (Routines basiques, Issue #7) : couverte par Story 6.2, `[BACKLOG]` — pas encore rédigée en fichier de story dédié. **Confirmé toujours en attente** (cohérent avec `sprint-status.yaml`, epic-6 = backlog).
- ~~FR15 (Hors-ligne intégral / PWA)~~ — **RÉTRACTÉ : Story 4.4 est en réalité `[DONE]`** selon `sprint-status.yaml` (fichier de story + spec de revue existent, datés du 2 août). `epics.md` n'a simplement pas été mis à jour. Voir la Note de correction.

### Autres écarts notés dans `epics.md` (Annexe B), non rattachés à une story

- Confusion visuelle case "terminer" / cases de checklist — **non couvert**.
- Condition d'affichage du "Bouton Magique" (divergence spec vs BDD, revue du 2026-07-08) — **non couvert**.
- Orphelins `plannedDayId` après suppression d'un `PlannedDay` — couvert par Story 6.1 (mais Story 6.1 elle-même `[BACKLOG]`).

### Supplementary Note — NFR Coverage (hors périmètre strict de cette étape, signalé par anticipation)

| NFR | Exigence PRD (résumé) | Couverture Epic/Story | Statut |
| --- | --- | --- | --- |
| NFR1 | App responsive / PWA | Epic 4 / Story 4.4 | ✅ **Livrée — `[DONE]`** *(corrigé, voir Note de correction)* |
| NFR2 | Compatibilité multi-navigateurs/écrans | Aucune story dédiée trouvée | ❌ **Confirmé sans story — gap récurrent, voir Note de correction** |
| NFR3 | Stockage local exclusif | Epic 1 / Story 1.1 | ✓ Couverte — `[DONE]` |
| NFR4 | Import/export JSON | Epic 4 / Story 4.3 | ✓ Couverte — `[DONE]` *(corrigé : clôturée, épics.md affichait encore `[IN-PROGRESS]`)* |
| NFR5 | Fiabilité des mutations (race conditions) | Epic 4 / Story 4.7 | ✅ **Livrée — `[DONE]`, 177 tests passent** *(corrigé, voir Note de correction)* |
| NFR6 | Récupérabilité base illisible | Epic 4 / Story 4.5 | ✓ Couverte — `[DONE]` (⚠️ Error Boundary générale pour `useLiveQuery` seulement partiellement couverte) |
| NFR7 | Hitboxes 44×44px | Epic 5 / Story 5.1 + Epic 4 / Story 4.7 | ✅ **Livrée — `[DONE]`** *(corrigé, voir Note de correction)* |
| NFR8 | Accessibilité visuelle (contrastes, Dynamic Type) | **Aucune story trouvée** | ❌ **MANQUANTE — confirmé récurrent depuis le rapport du 2026-07-28, voir Note de correction** |
| NFR9 | Robustesse interactions tactiles (non-interférence) | Epic 4 / Story 4.7 | ✅ **Livrée — `[DONE]`** *(corrigé, voir Note de correction)* |

**⚠️ Gap confirmé et récurrent : NFR8 (accessibilité visuelle — contrastes et Dynamic Type, PRD §4.3) n'a toujours aucune story associée.** Le rapport de readiness précédent (2026-07-28) l'avait déjà signalé (`sprint-status.yaml` le trace sous « COV-3 : 158 valeurs px / 0 rem dans les CSS — NFR8 violé, aucune story ») — **10 jours plus tard, le gap persiste sans vehicule d'implémentation.** Voir Note de correction pour le détail.

### Coverage Statistics

**⚠️ Chiffres initiaux corrigés — voir la Note de correction en fin de rapport.** Statistiques après vérification croisée avec `sprint-status.yaml` (2026-08-07) :

- Total PRD FRs : 16
- FRs **livrées et closes** (`[DONE]`) : 14 (FR1–FR6, FR8–FR16 sauf FR7) — seule FR7 (routines) reste non livrée
- FRs couvertes mais **non livrées** : 1 (FR7 — Epic 6, `[BACKLOG]`) + gestion de FR4/FR5 (édition/suppression, Story 6.1 `[BACKLOG]`)
- Total PRD NFRs : 9
- NFRs couvertes et livrées : 7 (NFR1, NFR3, NFR4, NFR5, NFR6, NFR7, NFR9)
- **NFRs sans aucune couverture (gap confirmé et récurrent) : 2 (NFR2, NFR8)**

## UX Alignment Assessment

### UX Document Status

**Trouvé** — `DESIGN.md` (design system : couleurs, typographie, spacing, composants) et `EXPERIENCE.md` (architecture de l'information, tons/voix, patterns d'interaction, accessibilité, parcours clés).

### Alignment Issues

**🔴 Incohérence documentaire critique — "Densité adaptative" (DESIGN.md ↔ epics.md) :**
- `DESIGN.md` §4 contient une note datée du **2026-07-28** indiquant que la fonctionnalité de « densité adaptative » (vue Aérée/Dense) a été **retirée** du document ("Retiré le 2026-07-28... Elle a été abandonnée plutôt que planifiée").
- Or `epics.md`, Annexe C.5 ("Reste ouvert"), **également datée du 2026-07-28**, liste toujours cette même exigence comme un problème non résolu : *"Densité adaptative (DESIGN.md §4)... exigence UX orpheline... À créer comme story autonome ou à retirer de DESIGN.md."*
- **Diagnostic :** `DESIGN.md` a bien été corrigé (le retrait a eu lieu), mais `epics.md` n'a pas été mis à jour en conséquence — la note "reste ouvert" est **obsolète** et devrait être supprimée d'`epics.md`, la question étant déjà tranchée côté UX.
- **Recommandation :** Mettre à jour la section "Reste ouvert" d'`epics.md` (Annexe C.5) pour refléter la résolution actée dans `DESIGN.md`, afin d'éviter qu'un futur agent ne rouvre inutilement ce sujet ou ne crée une story pour une exigence qui n'existe plus.

**🟡 Nuance sur l'export PDF (EXPERIENCE.md ↔ Epic 4 / Story 4.1) :**
- `EXPERIENCE.md` §2 (Tab 2 "La Semaine") mentionne un **"Bouton d'export PDF"** comme affordance dédiée.
- L'implémentation livrée (Story 4.1) utilise `window.print()` — la génération PDF dépend donc de la boîte de dialogue d'impression native du navigateur (l'utilisateur doit choisir "Enregistrer en PDF" lui-même), plutôt qu'un export direct en un clic.
- **Recommandation :** Confirmer avec le Product Owner si ce comportement satisfait l'intention UX du "bouton d'export PDF", ou si un export direct est attendu.

### Warnings

**⚠️ Confirmation du gap NFR8 (accessibilité visuelle) :** `EXPERIENCE.md` §7 "Accessibility Floor" spécifie explicitement le support du contraste et du **Dynamic Type** ("Tailles de police ajustables via les paramètres du navigateur/téléphone"), en plus des hitboxes 44×44px. Cette section confirme que l'exigence est **bien intentionnelle et documentée côté UX** — ce qui renforce la gravité du gap identifié à l'étape précédente : aucune epic/story ne couvre son implémentation ou sa vérification. Il ne s'agit donc pas d'un oubli du PRD isolé, mais d'une exigence UX + PRD convergente qui n'a simplement jamais été transformée en travail planifié.

**Alignement Architecture ↔ UX — globalement solide :**
- Le paradigme "Local-first PWA" (`EXPERIENCE.md` §1) correspond exactement au paradigme déclaré dans `ARCHITECTURE-SPINE.md` et à l'invariant AD-1.
- Le modèle de données ERD (TEMPLATE_ROUTINE, clones par `sourceRoutineId`) correspond fidèlement au comportement décrit dans `EXPERIENCE.md` §5 (Report Invisible / clones de routines) et aux stories de l'Epic 6.
- Le nombre d'onglets (4) est désormais cohérent entre `EXPERIENCE.md` §2 et le code, suite à la décision produit C.3 du 2026-07-28 (retrait de l'onglet "Planification").
- **Aucune invariant d'architecture ne couvre l'accessibilité visuelle (contrastes/Dynamic Type)** — cohérent avec l'absence de story notée ci-dessus ; si NFR8 est priorisée, l'architecture devra probablement documenter une convention (ex. usage exclusif de variables CSS pour les couleurs, déjà standardisé selon `project-context.md`, mais pas formalisé comme invariant testable).

**UX non implié comme manquant :** l'application est manifestement user-facing et les deux documents UX existent et sont matures (statut `final`) — aucun avertissement de type "UX absent mais impliqué" à signaler.

## Epic Quality Review

**Méthode :** Application rigoureuse des standards `create-epics-and-stories` (valeur utilisateur, indépendance des epics, absence de dépendances amont, dimensionnement des stories, qualité des critères d'acceptation).

### A. User Value Focus

Les 6 epics actifs sont tous formulés en termes de valeur utilisateur (Le Dépôt, La Structure du temps, L'Amnésie Bienveillante, Vue d'Ensemble, Refonte de la Planification, Moteur de Routines) — aucun n'est un intitulé purement technique ("Setup Database", "API Development"). ✓ Conforme.

Deux **stories** techniques sont cependant intégrées sans reformulation en valeur utilisateur (voir Minor Concerns) : Story 1.2 (devcontainer) et Story 4.6 (CI/CD) — acceptable pour des chores explicitement labellisés comme tels, mais à surveiller.

### B. Epic Independence

**Aucune violation critique de dépendance amont (forward dependency) détectée.** Le document utilise systématiquement un motif `[DONE — ÉVOLUE VERS X.Y]` pour les stories déjà livrées et pleinement fonctionnelles seules, dont le comportement est ensuite étendu par une story ultérieure (2.1→6.1, 2.2→5.4, 4.1→5.1/5.2). C'est un modèle d'évolution propre : chaque story marquée reste **complète et utilisable en autonomie** au moment de sa livraison — ce n'est pas une dépendance amont déguisée.

Les dépendances explicites relevées (5.4→5.1, 6.x→2.x, 3.x→1.x/2.x) sont toutes **orientées vers l'arrière** (une epic/story plus récente s'appuie sur une plus ancienne déjà livrée ou planifiée avant elle) — conforme à la règle "Epic N ne peut pas requérir Epic N+1".

### C. Story Quality & Acceptance Criteria

| Story | Constat |
| --- | --- |
| 5.1 | ACs Given/When/Then complètes, testables, cas limites couverts (bornes passé/futur, hitbox, absence d'écriture). Bon exemple. |
| 5.2 | ACs claires mais sans critère explicite de gestion d'erreur (échec de sauvegarde du glisser-déposer). |
| 5.3 | Chore technique avec critères clairs, format checklist plutôt que BDD — acceptable pour un chore. |
| 5.4 | ACs complètes, dépendance amont explicite et assumée envers 5.1 (légitime, 5.1 déjà planifiée avant). |
| 6.1 | AC "aucune tâche orpheline" correcte dans l'intention mais sans mécanisme de vérification précisé (cascade ? réaffectation au Dépôt ?). |
| 6.2 | ACs très détaillées (7 critères), invariants AD-2/AD-9 explicitement vérifiés dans les critères eux-mêmes. Excellent exemple. |
| **4.7** | ~~🔴 Aucun critère d'acceptation~~ — **CORRIGÉ.** Le fichier de story dédié `4-7-fiabilisation-des-ecritures.md` (introuvable via `epics.md` seul, découvert via `sprint-status.yaml`) contient un format As a/I want/So that complet et 4 critères Given/When/Then précis. La story est `[DONE]`, 177 tests passent. Voir Note de correction. |

### 🔴 Critical Violations

**Aucune violation critique ne survit à la vérification croisée avec `sprint-status.yaml` et les fichiers de story dédiés.** Le constat initial sur la Story 4.7 (ci-dessus) reposait uniquement sur le résumé inline d'`epics.md`, qui s'est révélé obsolète : le fichier de story réel est complet et la story est livrée. Voir la **Note de correction** en fin de rapport pour la méthodologie et les autres corrections apportées.

### 🟠 Major Issues

- **NFR8 (accessibilité visuelle — contrastes, Dynamic Type) : couverture epic totalement absente — confirmé récurrent.** Déjà signalé dans le rapport de readiness du 2026-07-28 (tracé dans `sprint-status.yaml` sous « COV-3 »), toujours sans story 10 jours plus tard. Il n'existe aucune story dont la qualité puisse même être évaluée sur ce point — le gap lui-même, et sa persistance à travers deux cycles d'audit, est le défaut majeur.
- **NFR2 (compatibilité multi-navigateurs/écrans) : même constat** — tracé sous « COV-2 » dans `sprint-status.yaml` depuis le 2026-07-28, toujours sans story de validation.
- **Story 4.6 (CI/CD GitHub Pages)** est un chore purement technique, livré au milieu de l'Epic 4 plutôt qu'en amont (Epic 1), à rebours de la bonne pratique "pipeline CI/CD mis en place tôt" pour un projet greenfield. Sans gravité pour un projet solo, mais à noter pour les prochains greenfields.
- **Deux ambiguïtés ouvertes sans propriétaire ni story (Annexe B) traînent depuis respectivement 1 mois (revue Bouton Magique, 2026-07-08) et plus d'un mois (confusion case à cocher, 2026-07-04) :** conformément à la règle du projet ("si une exigence est ambiguë, l'agent ne doit jamais deviner — il doit s'arrêter et demander des clarifications", `project-context.md`), ces deux points devraient être explicitement arbitrés par le Product Owner plutôt que de rester en `non couvert` indéfiniment.

### 🟡 Minor Concerns

- Story 1.2 et Story 5.3 sont des chores sans format "As a/I want/So that" — cohérent avec leur étiquetage explicite de chore, mais rompt la convention narrative du reste du document.
- Story 6.1 : critère "aucune tâche orpheline" gagnerait à préciser le mécanisme de garantie (cascade de suppression vs réaffectation).
- La distinction entre `[BACKLOG]` (souvent déjà doté d'ACs complets inline, ex. 5.2/5.4/6.1/6.2) et `[READY-FOR-DEV]` (fichier de story dédié généré, ex. 5.1) n'est **explicitée nulle part** dans la légende des statuts du document — seule l'observation du contenu permet de déduire que `READY-FOR-DEV` = fichier de story dédié existant. À clarifier dans la légende pour éviter toute confusion future.
- Epic 4 regroupe 7 stories couvrant des préoccupations assez hétérogènes (vue semaine/export, suggestions, sauvegarde, PWA, récupération DB, CI/CD, robustesse transverse) — une epic un peu "fourre-tout" en rétrospective. Sans impact correctif maintenant (epic déjà largement livrée), mais à éviter pour les futurs découpages.

### Best Practices Compliance Checklist (synthèse par epic)

| Epic | Valeur utilisateur | Indépendance | Stories bien dimensionnées | Pas de dépendance amont | Tables créées à la demande | ACs claires | Traçabilité FR |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | ✓ | ✓ | ✓ | ✓ | ✓ | ~ (format historique, pas de BDD) | ✓ |
| 2 | ✓ | ✓ | ✓ | ✓ | ✓ | ~ | ✓ |
| 3 | ✓ | ✓ | ✓ | ✓ | ✓ | ~ | ✓ |
| 4 | ✓ | ✓ | ✓ *(corrigé)* | ✓ | ✓ | ✓ *(corrigé)* | ✓ |
| 5 | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| 6 | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |

## ⚠️ Note de correction — désynchronisation `epics.md` ↔ `sprint-status.yaml`

**Découverte en cours d'audit (après la rédaction des Étapes 3 à 5) :** cette évaluation a été construite en suivant le workflow standard, qui ne fait porter les étapes 3 (couverture) et 5 (qualité) que sur `epics.md` — désigné dans son propre en-tête comme « source de vérité unique ». Or `_bmad-output/implementation-artifacts/sprint-status.yaml` (mis à jour aujourd'hui même, 2026-08-07) ainsi que les fichiers de story dédiés dans `implementation-artifacts/` montrent que **`epics.md` n'a pas été resynchronisé avec l'avancement réel** :

| Story | Statut affiché dans `epics.md` | Statut réel (`sprint-status.yaml` + fichier de story dédié) |
| --- | --- | --- |
| 4.3 | `[IN-PROGRESS]` | `[DONE]` |
| 4.4 (PWA / hors-ligne) | `[BACKLOG]`, "non implémentée" | `[DONE]` — fichier `4-4-integration-pwa-et-hors-ligne.md` complet, spec de revue livrée |
| 4.7 (Fiabilisation écritures) | `[BACKLOG]`, aucune AC | `[DONE]` — fichier `4-7-fiabilisation-des-ecritures.md` avec ACs Given/When/Then complètes, 177 tests passent |
| 5.1 (Navigation S+4) | `[READY-FOR-DEV]` | `[DONE]` |
| 5.2 (Dépôt sur vue Semaine) | `[BACKLOG]` | `[DONE]` — clôturée le jour même de cet audit |

**Conséquence :** plusieurs constats critiques/majeurs formulés aux Étapes 3 et 5 sur la base d'`epics.md` seul étaient **factuellement obsolètes** au moment de la rédaction — ils ont été corrigés en place dans les sections ci-dessus (marqués *"corrigé"*). En particulier, FR12/FR13/FR15/NFR1/NFR5/NFR7/NFR9 sont en réalité **déjà livrés**, et la Story 4.7 dispose bien de critères d'acceptation complets dans son fichier dédié.

**Ce qui reste confirmé, à l'inverse :** `sprint-status.yaml` trace lui-même deux gaps identifiés dans un rapport de readiness précédent (2026-07-28) — NFR8 (« COV-3 : 158 valeurs px / 0 rem dans les CSS ») et NFR2 (« COV-2 : compatibilité multi-navigateurs, aucune story ») — encore sans story **10 jours plus tard**. Ces deux gaps, retrouvés indépendamment par cette évaluation à partir du PRD/UX seuls, sont donc **doublement confirmés** et non des artefacts de désynchronisation.

**Recommandation méthodologique pour les prochains audits :** le fait qu'`epics.md` se déclare "source de vérité unique" alors qu'il n'est pas resynchronisé avec `sprint-status.yaml` (qui, lui, est régénéré depuis "l'état réel du code" selon sa propre en-tête) constitue en soi un **risque de process** : un futur agent — humain ou IA — lisant seulement `epics.md` prendrait des décisions sur une base erronée (ex. redévelopper une story déjà livrée, ou l'inverse). `sprint-status.yaml` devrait être traité comme la source de vérité **opérationnelle** (statuts d'implémentation), `epics.md` comme la source de vérité **produit** (exigences, ACs, décisions) — et les deux devraient être réconciliés à chaque clôture de story, pas seulement lors des fusions ponctuelles (comme celle du 2026-07-28).

## Summary and Recommendations

### Overall Readiness Status

**NEEDS WORK** — mais sur un socle bien plus solide qu'il n'y paraissait avant vérification croisée. Le PRD, l'Architecture, l'UX et les Epics sont **inhabituellement disciplinés** (traçabilité quasi complète, invariants d'architecture respectés, décisions produit documentées), et **14 des 16 FR du PRD sont déjà livrées** (voir Note de correction ci-dessus). L'**Epic 5 est quasiment terminée** (5.1 et 5.2 `[DONE]`, seules 5.3/5.4 restent). Le statut n'est pas "READY" à cause de deux gaps NFR confirmés et récurrents (accessibilité, compatibilité navigateurs) et d'un problème de process (désynchronisation documentaire) — aucun des deux ne bloque la suite du développement, mais les deux méritent un traitement définitif plutôt qu'un nouveau report.

### Critical Issues Requiring Immediate Action

1. **`epics.md` n'est plus une source de vérité fiable sur les statuts d'implémentation** — désynchronisé de `sprint-status.yaml` sur au moins 5 stories (voir Note de correction). Risque concret : redévelopper des stories déjà livrées, ou l'inverse.
2. **NFR8 — Accessibilité visuelle (contrastes, Dynamic Type) : 0% de couverture, confirmé récurrent depuis le rapport du 2026-07-28** (10 jours sans story). Exigence non ambiguë (PRD §4.3 + `EXPERIENCE.md` §7).
3. **NFR2 — Compatibilité multi-navigateurs/écrans : 0% de couverture, même constat récurrent** depuis le 2026-07-28.
4. **Incohérence documentaire datée du même jour (2026-07-28)** entre `DESIGN.md` (qui retire la "densité adaptative") et `epics.md` Annexe C.5 (qui la liste encore comme non résolue).

### Recommended Next Steps

1. **Resynchroniser `epics.md` avec `sprint-status.yaml`** (statuts des Stories 4.3, 4.4, 4.7, 5.1, 5.2 → `[DONE]`), puis établir une règle simple : mettre à jour `epics.md` à chaque clôture de story, pas seulement lors de fusions ponctuelles.
2. Créer enfin une story (ou l'intégrer explicitement à une story existante) pour **NFR8** (accessibilité visuelle) — gap connu depuis 10 jours, `sprint-status.yaml` quantifie déjà le problème (158 valeurs px à convertir).
3. Créer une story de validation pour **NFR2** (compatibilité multi-navigateurs/écrans) — même ancienneté, actuellement seulement un runbook manuel (`runbook-verification-navigateur-mobile.md`) sans story de suivi formelle.
4. Mettre à jour l'Annexe C.5 d'`epics.md` pour retirer la mention obsolète de "densité adaptative", déjà tranchée dans `DESIGN.md`.
5. Faire trancher par le Product Owner les ambiguïtés ouvertes de longue date (condition d'affichage du "Bouton Magique" ; confusion visuelle case "terminer"/checklist ; orphelins `plannedDayId`) plutôt que de les laisser `non couvert` indéfiniment.
6. Confirmer si l'export via `window.print()` (Story 4.1) satisfait l'intention du "Bouton d'export PDF" décrit dans `EXPERIENCE.md`.
7. Poursuivre l'implémentation des Stories 5.3/5.4 puis de l'Epic 6 (routines, FR7 — seule FR encore non livrée) — rien dans cette évaluation ne justifie de les retarder.

### Final Note

Cette évaluation a d'abord identifié plusieurs problèmes critiques/majeurs qui se sont révélés, après vérification croisée avec `sprint-status.yaml`, être des **faux positifs dus à un `epics.md` non resynchronisé** plutôt que de véritables lacunes d'implémentation — 14 des 16 FR du PRD sont en réalité déjà livrées. Deux gaps NFR (accessibilité visuelle NFR8, compatibilité navigateurs NFR2) restent en revanche **confirmés et récurrents** depuis le rapport du 2026-07-28, sans story dédiée à ce jour. Le point le plus actionnable de ce rapport n'est donc pas une lacune de couverture fonctionnelle, mais un **problème de process documentaire** : `epics.md` se présente comme source de vérité unique sans être maintenu en phase avec l'état réel du code. Corriger cette synchronisation, puis enfin créer les deux stories NFR manquantes, devrait clore le sujet.

---

**Assessment réalisé par :** BMad Check Implementation Readiness (agent Product Manager)
**Date :** 2026-08-07
