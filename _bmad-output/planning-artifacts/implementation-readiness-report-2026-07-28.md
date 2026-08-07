---
stepsCompleted:
  - step-01-document-discovery
  - step-02-prd-analysis
  - step-03-epic-coverage-validation
  - step-04-ux-alignment
  - step-05-epic-quality-review
  - step-06-final-assessment
readinessStatus: NEEDS WORK
findingsTotal: 27
findingsOpen: 16
correctionsApplied: 2026-07-28
productDecisions: 2026-07-28
issuesReviewed: 'github.com/teksaver/rit-asc #4 #5 #6 #7'
scope: "Ensemble complet — historique livré (Epics 1-4) + nouvelles Epics V2 (5-7)"
documentsAssessed:
  - _bmad-output/planning-artifacts/prds/prd-RouteIn-2026-07-02/prd.md
  - _bmad-output/planning-artifacts/architecture/architecture-RouteIn-2026-07-02/ARCHITECTURE-SPINE.md
  - _bmad-output/planning-artifacts/ux-designs/ux-RouteIn-2026-07-02/DESIGN.md
  - _bmad-output/planning-artifacts/ux-designs/ux-RouteIn-2026-07-02/EXPERIENCE.md
  - _bmad-output/planning-artifacts/epics.md
  - _bmad-output/planning-artifacts/specs/spec-RouteIn/SPEC.md
  - _bmad-output/implementation-artifacts/sprint-status.yaml
---

# Implementation Readiness Assessment Report

**Date:** 2026-07-28
**Project:** RouteIn

---

## 1. Inventaire Documentaire

### Documents retenus pour l'évaluation

| Type | Fichier | Taille | Dernière modif. |
| --- | --- | --- | --- |
| PRD | `prds/prd-RouteIn-2026-07-02/prd.md` | 8.7 Ko | 2026-07-28 |
| Architecture | `architecture/architecture-RouteIn-2026-07-02/ARCHITECTURE-SPINE.md` | 9.4 Ko | 2026-07-28 |
| UX — Design | `ux-designs/ux-RouteIn-2026-07-02/DESIGN.md` | 3.6 Ko | 2026-07-05 |
| UX — Expérience | `ux-designs/ux-RouteIn-2026-07-02/EXPERIENCE.md` | 4.6 Ko | 2026-07-05 |
| Epics & Stories | `epics.md` *(fusionné ce jour)* | — | 2026-07-28 |
| Spec kernel | `specs/spec-RouteIn/SPEC.md` | 5.0 Ko | 2026-07-28 |
| Suivi de sprint | `implementation-artifacts/sprint-status.yaml` | — | 2026-07-28 |

### Documents contextuels consultés

- `implementation-artifacts/*.md` — 13 fichiers de story (Epics 1 à 5) + 2 specs + 3 rétrospectives + `epic-1-context.md` / `epic-4-context.md`
- `implementation-artifacts/deferred-work.md` — registre de dette différée
- `_bmad-output/specs/spec-epic-2-journees-types/SPEC.md`
- `sprint-change-proposal-2026-07-02.md`, `sprint-change-proposal-2026-07-05.md`
- Code source (`src/`), `.github/workflows/deploy.yml`, `_bmad-output/project-context.md`

### Rapports de readiness antérieurs

`2026-07-02`, `2026-07-04`, `2026-07-05`, `2026-07-09`

---

## 2. Résolution des Conflits Documentaires

### ✅ Résolu — Doublon de format Epics

Deux plans concurrents coexistaient avec des numérotations incompatibles couvrant les mêmes exigences :

- `epics.md` (numérotation **Epic 5 / 6 / 7**)
- `epics/epic-a-fondations-planification.md` (numérotation **Epic A / B**, incomplet — Epic B annoncée mais jamais rédigée, dossier non versionné)

**Décision (Sylvain, 2026-07-28) :** fusionner en un document unique conservant l'historique, avec marquage explicite des stories dépréciées.

**Action réalisée :**
- `epics.md` est désormais la **source de vérité unique**.
- La numérotation A/B est absorbée et tracée en **Annexe A** de `epics.md` (A.1 → 5.2, A.2 → 5.1, Epic B → Epic 6). Aucun critère d'acceptation perdu.
- Le dossier `epics/` a été supprimé.

### ✅ Résolu — Divergence Epics ↔ Stories réellement livrées

`epics.md` décrivait un historique V1 reconstitué de mémoire qui ne correspondait ni aux fichiers de story sur disque, ni au code, ni à l'historique git.

**Action réalisée :** l'historique a été reconstitué à partir des sources factuelles (`implementation-artifacts/`, `src/`, git log) et intégré en Partie 1 et 2 de `epics.md`. Corrections principales :

| Ce que disait `epics.md` | Réalité rétablie |
| --- | --- |
| Epic 1 = 2 stories (1.1, 1.2 « stockage Dexie ») | 1.1 (Dépôt + Dexie), 1.2 (devcontainer, chore), **1.3** (enrichissement), **1.4** (checklists) |
| Epic 2 = vues Aujourd'hui / Semaine / D&D | 2.1 (modèles de journées), 2.2 (planification semaine), 2.3 (Vue Aujourd'hui + onboarding) |
| Epic 3 = 1 story (report manuel) | 3.1 (drag & drop), 3.2 (saut de cycle), 3.3 (suggestions au report) |
| Epic 4 = « Vue d'Ensemble », `done`, 1 story | Epic **in-progress** : 4.1 ✅, 4.2 ✅, 4.3 en cours, 4.4 ❌, 4.5 ✅, 4.6 ✅, 4.7 ❌ |

### ⚠️ Nouvel écart induit — `sprint-status.yaml` obsolète

Le fichier de suivi reflète encore l'ancien `epics.md`. Il déclare notamment `epic-4: done` et `4-1-affichage-de-letat-du-systeme: done`, alors que l'Epic 4 est en cours avec la Story 4.3 non clôturée et les Stories 4.4 / 4.7 non rédigées. Une régénération (`sprint-planning`) est requise après validation de ce rapport.

### ⚠️ Écarts de fraîcheur documentaire

- Les documents **UX** datent du 2026-07-05 et n'ont pas été revus lors de la refonte du 2026-07-28 (Issues #4 à #7).
- Le frontmatter de `ARCHITECTURE-SPINE.md` indique `updated: '2026-07-02'` alors que le contenu a été modifié ce jour (ajout de l'invariant AD-9).
- Deux fichiers SPEC dans des emplacements distincts : `planning-artifacts/specs/spec-RouteIn/` et `_bmad-output/specs/spec-epic-2-journees-types/`.

---

## 3. Analyse du PRD

> ⚠️ **Le PRD ne contient aucune numérotation canonique des exigences.** Il est rédigé en prose structurée par sections (§3.x fonctionnelles, §4.x non-fonctionnelles). La numérotation FR/NFR ci-dessous est **dérivée** section par section pour permettre la traçabilité. Voir l'écart PRD-A en fin de section.

### 3.1 Exigences Fonctionnelles (FR)

| ID | Exigence (texte du PRD) | §PRD | CAP (SPEC) |
| --- | --- | --- | --- |
| **FR1** | **Création sans friction (Saisie « mitraillette ») :** La création d'une tâche ne requiert que son nom. Aucun autre champ (catégorie, durée, priorité, récurrence) n'est obligatoire. | 3.1 | CAP-1 |
| **FR2** | **Enrichissement à la carte :** L'utilisateur peut renseigner les détails (métadonnées) dès la création s'il le souhaite, ou plus tard. | 3.1 | CAP-2 |
| **FR3** | **Enrichissement contextuel au report :** Lorsqu'une tâche incomplète n'est pas réalisée, l'interface profite de cet événement pour suggérer à l'utilisateur de l'enrichir (ex: lui attribuer une catégorie) afin d'automatiser et faciliter son prochain placement. | 3.1 | CAP-3 |
| **FR4** | **Journées types :** Création de modèles de journées correspondant au mode de vie (ex: Journée télétravail, Journée repos). Ces modèles peuvent être assignés aux jours de la semaine ou placés librement. | 3.2 | CAP-4 |
| **FR5** | **Plages horaires typées :** Chaque journée type est découpée en blocs de temps dédiés à des catégories/activités (ex: 18h-19h « Ménage »). Les catégories sont subjectives et définies manuellement par l'utilisateur. | 3.2 | CAP-5 |
| **FR6** | Chaque tâche est indépendante du calendrier et possède une fiche détaillée optionnelle pour l'enrichissement (catégorie, priorité). La récurrence *complexe* (règles de type CRON) et les heures limites strictes sont exclues du périmètre. | 3.3 | CAP-6 |
| **FR7** | **Tâches Récurrentes (Routines) :** Le système supporte une récurrence *basique*. Des tâches répétitives (ex: « vider le lave-vaisselle ») peuvent être planifiées dans les journées types, cochées comme réalisées pour la journée, tout en restant disponibles dans le dépôt pour les jours suivants. | 3.3 | CAP-14 |
| **FR8** | **Prérequis simplifiés :** Les actions préparatoires prennent la forme d'une simple checklist textuelle à l'intérieur même de la fiche. L'interface permet de repérer si une tâche nécessite encore de la préparation. | 3.3 | CAP-6 |
| **FR9** | **3 Niveaux de priorité :** Non négociable, Reportable, Vraiment pas obligé (niveau par défaut pour réduire la pression). | 3.4 | CAP-7 |
| **FR10** | **Saut de cycle (Anti-accumulation) :** Si une tâche de routine « Reportable » n'est pas réalisée, elle n'est *jamais* repoussée bêtement au lendemain. Elle est reportée au **prochain créneau libre dédié à sa catégorie**. | 3.4 | CAP-7 |
| **FR11** | **Moteur de suggestion :** Un outil à la demande qui propose des tâches pertinentes (selon l'échéance, la priorité, la catégorie et la préparation) pour remplir les plages horaires creuses ou génériques d'une journée. | 3.5 | CAP-8 |
| **FR12** | **Navigation temporelle :** L'utilisateur peut naviguer d'une semaine à l'autre et visualiser au moins les 4 semaines à venir pour planifier. | 3.6 | CAP-12 |
| **FR13** | **Accès au dépôt :** Le dépôt (backlog) de tâches est visible directement sur la vue semaine pour permettre le glisser-déposer et la programmation hebdomadaire. | 3.6 | CAP-13 |
| **FR14** | Fonction d'export au format PDF et possibilité d'impression. | 3.6 | CAP-9 |
| **FR15** | **Fonctionnement Hors-ligne :** L'application fonctionne intégralement sans connexion Internet. Les données sont stockées localement sur l'appareil. | 3.7 | CAP-10 |
| **FR16** | **Manipulation intuitive :** Drag & Drop (pour assigner une tâche) et Swipe-to-edit (pour modifier ou reporter rapidement). | 3.8 | CAP-11 |

**Total FR : 16**

### 3.2 Exigences Non-Fonctionnelles (NFR)

| ID | Exigence (texte du PRD) | §PRD |
| --- | --- | --- |
| **NFR1** | **Type d'application :** Application web responsive, conçue potentiellement comme une PWA (Progressive Web App). | 4.1 |
| **NFR2** | **Compatibilité :** Doit fonctionner de manière fluide sur Chrome, Safari, Firefox, Edge et s'adapter à toutes les tailles d'écrans (Mobile, Tablette, Bureau). | 4.1 |
| **NFR3** | **Stockage local :** Utilisation exclusive du stockage local du navigateur (IndexedDB, LocalStorage ou équivalent) pour garantir le fonctionnement 100% hors-ligne. | 4.1 |
| **NFR4** | **Mécanisme manuel d'import/export :** Exporter l'intégralité des données (Journées types, tâches, historiques) en fichier structuré (`.json`) ; une fonction d'importation doit permettre de restaurer l'état complet. | 4.2 |
| **NFR5** | **Fiabilité des données locales :** Les opérations de mutation en base doivent être systématiquement protégées (gestion des erreurs, éviter les conditions de course) pour empêcher toute perte de données silencieuse. | 4.2 |
| **NFR6** | **Récupérabilité d'une base illisible :** Si la base locale ne peut pas être ouverte, l'application ne doit jamais rester bloquée sur un écran vide sans issue ; elle affiche un écran de récupération permettant de réinitialiser la base — avec avertissement explicite de perte de données. | 4.2 |
| **NFR7** | **Cibles tactiles (Hitboxes) :** Toutes les zones interactives doivent faire au minimum 44x44px. | 4.3 |
| **NFR8** | **Accessibilité visuelle :** Respect des normes de contrastes (textes sombres sur fonds clairs) et support du Dynamic Type. | 4.3 |
| **NFR9** | **Robustesse des interactions tactiles :** Les gestes complexes (swipe, drag & drop) ne doivent pas interférer avec les actions de base (cliquer sur un bouton, cocher une case). | 4.3 |

**Total NFR : 9**

### 3.3 Contraintes et Exigences Additionnelles

**Hors périmètre explicite (PRD §5) :**
- Aucune intégration en lecture/écriture avec les agendas natifs (Google Calendar, Apple Calendar) — système fermé.
- Aucun widget d'écran d'accueil natif.

**Gouvernance du backlog (PRD §6, ajouté le 2026-07-28) :**
- Niveau 1 (Critique / Bloquant), Niveau 2 (Majeur / Essentiel), Niveau 3 (Amélioration).
- ⚠️ Cette grille qualifie la **gravité des issues**, pas la priorité des tâches utilisateur. Voir écart PRD-C.

**Invariants d'architecture (ARCHITECTURE-SPINE, contraignants pour toute story) :**
AD-1 Single Source of Truth locale · AD-2 Planification manuelle isolée · AD-3 Repli vers le Dépôt · AD-4 Tâches minimalistes · AD-5 Migrations versionnées et récupérables · AD-6 Standardisation des dates · AD-7 Concurrence et sécurité d'écriture · AD-8 Test-First · **AD-9 Routines par instanciation** (ajouté le 2026-07-28).

**Contraintes projet (`project-context.md`) :**
- Aucun ajout de dépendance NPM sans validation préalable.
- Vanilla CSS uniquement (TailwindCSS interdit).
- Palette « Zen » : aucun rouge d'alerte.
- Tests colocalisés avec les composants, `fake-indexeddb` obligatoire.

### 3.4 Évaluation de la Complétude du PRD

**Points forts**
- La vision, le postulat fondamental et le public cible sont clairement énoncés et cohérents avec l'ensemble des exigences.
- Le hors-périmètre est explicite, ce qui protège efficacement contre la dérive de périmètre.
- La cascade documentaire du 2026-07-28 a été correctement propagée : les Issues #4, #5 et #7 ont bien donné lieu à une mise à jour **du PRD** (§3.3, §3.6), **du SPEC** (CAP-12, CAP-13, CAP-14, contrainte AD-9) **et de l'architecture** (invariant AD-9 + champs `isRoutine` / `sourceRoutineId` dans l'ERD). C'est un traitement exemplaire du changement.

**Écarts identifiés**

| Réf. | Écart | Sévérité |
| --- | --- | --- |
| **PRD-A** | **Absence de numérotation canonique des exigences.** Le PRD n'attribue aucun identifiant aux FR/NFR. Conséquence observée : `project-context.md` cite « NFR5 » pour désigner la règle des 44x44px, alors que celle-ci est en §4.3 et ne correspond à aucune numérotation officielle ; la story 4.3 cite « NFR4 » pour l'export JSON, ce qui coïncide par hasard. La traçabilité repose sur des références instables. | 🟡 Moyenne |
| **PRD-B** | **Issue #6 sans capability dans le SPEC.** Les Issues #4, #5 et #7 ont chacune reçu une CAP dédiée (12, 13, 14). L'Issue #6 (catégorisation / priorisation) n'a produit **aucune CAP** — seulement la contrainte n°19, qui décrit en réalité le triage du backlog. L'Epic 7 est donc construite sur une exigence amont inexistante. | 🔴 Élevée |
| **PRD-C** | **Contradiction sur l'échelle de priorité.** PRD §3.4 (inchangé) définit 3 niveaux : « Non négociable / Reportable / Vraiment pas obligé ». La contrainte SPEC n°19 rattache à l'« Issue #6 » les 3 niveaux de gouvernance du PRD §6 : « Critique / Essentiel / Amélioration ». La Story 7.1 a repris ces derniers comme priorités de tâches. Les deux grilles ne peuvent pas coexister sur le même champ. | 🔴 Élevée |
| **PRD-D** | **NFR1 formulé au conditionnel.** « conçue *potentiellement* comme une PWA » — alors que NFR3, l'ARCHITECTURE-SPINE (paradigme « Local-First SPA/PWA ») et l'EXPERIENCE (« Form-factor : PWA ») la traitent comme un impératif. Cette formulation molle est probablement la raison pour laquelle `vite-plugin-pwa` n'a jamais été intégré. | 🟡 Moyenne |
| **PRD-E** | **Métadonnées de fraîcheur incorrectes.** Le frontmatter du PRD indique `updated: 2026-07-02` alors que le contenu a été modifié le 2026-07-28. Idem pour l'ARCHITECTURE-SPINE. Le SPEC indique `updated: 2026-07-05`. Aucun moyen fiable de savoir quel document est à jour. | 🟢 Faible |

---

## 4. Validation de la Couverture des Epics

Source : `epics.md` fusionné du 2026-07-28. La couverture est vérifiée **contre le code réellement livré**, pas seulement contre la déclaration de statut.

### 4.1 Matrice de couverture — Exigences Fonctionnelles

| FR | Exigence (abrégée) | Couverture Epic / Story | Statut |
| --- | --- | --- | --- |
| FR1 | Saisie mitraillette | Epic 1 → Story 1.1 | ✅ Couverte — livrée |
| FR2 | Enrichissement à la carte | Epic 1 → Story 1.3 | ✅ Couverte — livrée *(évolue vers 7.1/7.2)* |
| FR3 | Enrichissement contextuel au report | Epic 3 → Story 3.3 | ✅ Couverte — livrée |
| FR4 | Journées types | Epic 2 → Stories 2.1 + 2.2 ; Epic 6 → 6.1 (gestion) | ⚠️ Partielle — création et assignation livrées, **modification/suppression absentes** |
| FR5 | Plages horaires typées | Epic 2 → Story 2.1 ; Epic 6 → 6.1 (gestion) | ⚠️ Partielle — même écart que FR4 |
| FR6 | Fiche tâche détaillée optionnelle | Epic 1 → Story 1.3 | ✅ Couverte — livrée |
| FR7 | Tâches récurrentes (Routines) | Epic 6 → Story 6.3 | 🕐 Couverte — planifiée (backlog) |
| FR8 | Checklists internes / prérequis | Epic 1 → Story 1.4 | ✅ Couverte — livrée |
| FR9 | 3 niveaux de priorité | Epic 1 → Story 1.3 ; Epic 7 → 7.1 | 🔴 Couverte mais **en contradiction** — voir PRD-C |
| FR10 | Saut de cycle | Epic 3 → Story 3.2 | ✅ Couverte — livrée |
| FR11 | Moteur de suggestion | Epic 4 → Story 4.2 | ⚠️ Couverte — livrée, mais le critère « échéance » du PRD est **inapplicable** (voir COV-4) |
| FR12 | Navigation temporelle S+4 | Epic 5 → Story 5.1 | 🕐 Couverte — prête à développer |
| FR13 | Dépôt visible sur la vue Semaine | Epic 5 → Story 5.2 | 🕐 Couverte — planifiée (backlog) |
| FR14 | Export PDF / impression | Epic 4 → Story 4.1 | ✅ Couverte — livrée (`window.print()`) |
| FR15 | Fonctionnement intégral hors-ligne | Epic 4 → Story 4.4 | 🔴 **Non satisfaite** — voir COV-1 |
| FR16 | Drag & Drop + Swipe-to-edit | Epic 3 → Story 3.1 ; Epic 1 → Story 1.3 | ✅ Couverte — livrée (swipe droite = enrichir, swipe gauche = désaffecter) |

### 4.2 Matrice de couverture — Exigences Non-Fonctionnelles

| NFR | Exigence (abrégée) | Couverture Epic / Story | Statut |
| --- | --- | --- | --- |
| NFR1 | Application PWA responsive | Epic 4 → Story 4.4 | 🔴 **Non satisfaite** — story non rédigée, `vite-plugin-pwa` absent |
| NFR2 | Compatibilité multi-navigateurs + toutes tailles d'écran | **Aucune** | 🔴 **NON COUVERTE** — voir COV-2 |
| NFR3 | Stockage local exclusif | Epic 1 → Story 1.1 (`db.js`) | ✅ Couverte — livrée |
| NFR4 | Export / import JSON complet | Epic 4 → Story 4.3 | ⚠️ Code en place, story non clôturée |
| NFR5 | Fiabilité des mutations (anti-perte silencieuse) | Epic 4 → Story 4.7 | ⚠️ Appliquée au cas par cas, généralisation non rédigée |
| NFR6 | Récupérabilité d'une base illisible | Epic 4 → Story 4.5 | ✅ Couverte — livrée (`resetDatabase()` + écran de récupération) |
| NFR7 | Hitboxes ≥ 44×44 px | Epic 4 → Story 4.7 | ⚠️ Appliquée au cas par cas (`min-height: 44px` présent dans 5 feuilles CSS), pas de vérification systématique |
| NFR8 | Contrastes + support du Dynamic Type | **Aucune** | 🔴 **NON COUVERTE et violée** — voir COV-3 |
| NFR9 | Gestes tactiles n'interférant pas avec les clics | Epic 4 → Story 4.7 | ⚠️ Traité empiriquement dans `TaskCard.jsx` (seuils swipe/drag), non généralisé |

### 4.3 Statistiques de Couverture

| Indicateur | Valeur |
| --- | --- |
| Total FR du PRD | 16 |
| FR couvertes et **livrées** | 9 (56 %) |
| FR couvertes et **planifiées** | 3 (19 %) — FR7, FR12, FR13 |
| FR **partiellement** couvertes | 3 (19 %) — FR4, FR5, FR11 |
| FR **non satisfaites** | 1 (6 %) — FR15 |
| **Couverture FR nominale** | **15/16 = 94 %** |
| Total NFR du PRD | 9 |
| NFR couvertes et livrées | 2 (22 %) — NFR3, NFR6 |
| NFR partiellement couvertes | 4 (44 %) — NFR4, NFR5, NFR7, NFR9 |
| NFR **non couvertes par une story** | 3 (33 %) — NFR1, NFR2, NFR8 |
| **Couverture NFR nominale** | **6/9 = 67 %** |

> 📌 La couverture fonctionnelle est bonne. **C'est le socle non-fonctionnel qui est le maillon faible** : un tiers des NFR n'a aucune story, et celles qui en ont une reposent sur la Story 4.7, transverse et jamais rédigée.

### 4.4 Écarts de Couverture

#### 🔴 COV-1 — FR15 / NFR1 : le fonctionnement hors-ligne n'est pas réalisable en l'état

**Exigence :** « L'application fonctionne intégralement sans connexion Internet » (PRD §3.7) ; « Application web responsive, conçue comme une PWA » (PRD §4.1).

**Constat :** `vite-plugin-pwa` figure dans la Stack de l'ARCHITECTURE-SPINE et dans `project-context.md`, mais **n'est ni installé ni configuré** (absent de `package.json` et de `vite.config.js`). Sans service worker ni manifest, l'application ne se charge pas hors connexion et n'est pas installable sur l'écran d'accueil.

**Impact :** La donnée est bien locale (IndexedDB), mais l'**application** ne l'est pas. Le mode de distribution prévu — « les utilisateurs accèdent à l'URL GitHub Pages puis ajoutent à l'écran d'accueil » (ARCHITECTURE-SPINE) — ne fonctionne pas. C'est la seule exigence du PRD explicitement non satisfaite après quatre epics.

**Recommandation :** Rédiger la Story 4.4 et la placer avant l'Epic 5. Elle est autonome, sans dépendance fonctionnelle, et lève la dernière exigence bloquante de la V1.

#### 🔴 COV-2 — NFR2 : aucune story ne porte la compatibilité et le responsive

**Exigence :** fonctionner sur Chrome, Safari, Firefox, Edge et s'adapter à Mobile / Tablette / Bureau.

**Constat :** Aucune epic ni story ne mentionne de vérification multi-navigateurs. Le seul volet responsive planifié est celui de la Story 5.2 (côte-à-côte desktop / tiroir mobile). Or `project-context.md` reconnaît explicitement que « `jsdom` ne simule pas correctement les événements tactiles avancés » et exige une **vérification manuelle** — et l'action item de la rétro Epic 3 « Établir et appliquer un mini-runbook de vérification navigateur réel » est **toujours ouvert**.

**Impact :** L'application repose massivement sur des Pointer Events personnalisés (swipe + drag & drop maison, sans bibliothèque). Ce sont précisément les API dont le comportement diverge le plus entre Safari iOS et Chrome Android. Aucun filet de sécurité n'existe aujourd'hui.

**Recommandation :** Transformer l'action item ouvert en story de qualité explicite (runbook de vérification manuelle multi-navigateurs), à exécuter avant toute nouvelle interaction tactile — donc **avant la Story 5.2** (drag & drop depuis le Dépôt sur mobile).

#### 🔴 COV-3 — NFR8 : le support du Dynamic Type est absent, et mesurable

**Exigence :** « supporter le Dynamic Type pour l'adaptation de la taille du texte » (PRD §4.3, repris par EXPERIENCE §7).

**Constat vérifié dans le code :** les feuilles de style du projet comptent **158 valeurs en `px` et 0 en `rem`/`em`**. Une taille de police exprimée en `px` ignore par construction le réglage de taille de texte du navigateur ou du système.

**Impact :** L'exigence n'est pas seulement non couverte par une story — elle est **activement violée** par le code existant. Le public cible du produit (personnes fatiguées, en baisse d'énergie) est précisément celui qui utilise ces réglages d'accessibilité.

**Recommandation :** Story dédiée de conversion des unités typographiques en `rem`. Le chantier grandit à chaque nouvelle feuille CSS — le traiter avant les Epics 5 à 7 coûte nettement moins cher qu'après.

#### ⚠️ COV-4 — FR11 : le critère « échéance » du moteur de suggestion contredit AD-4

**Constat :** Le PRD §3.5 demande que le moteur propose des tâches « selon l'**échéance**, la priorité, la catégorie et la préparation ». Or l'invariant **AD-4** stipule que l'entité `TASK` « ne contient intentionnellement aucun champ `duration`, `dueTime`, ou `recurrence` ».

**Impact :** Un des quatre critères de tri annoncés au PRD est structurellement inapplicable. `suggestionEngine.js` a été implémenté sans lui — donc conforme à l'architecture, mais non conforme au PRD tel qu'écrit.

**Recommandation :** Corriger le PRD §3.5 en retirant « l'échéance » de la liste des critères (l'architecture a raison, le PRD est en retard sur elle). Écart de forme, sans reprise de code.

#### ⚠️ COV-5 — FR4 / FR5 : la gestion du cycle de vie des Journées Types est le trou fonctionnel le plus ancien

**Constat :** La création de modèles et de plages est livrée depuis la Story 2.1, mais leur **modification et leur suppression** ont été différées dès la revue du 2026-07-04 et ne sont toujours pas planifiées ailleurs que dans la Story 6.1 (backlog).

**Impact :** Un utilisateur qui se trompe en créant un modèle ne peut ni le corriger ni le supprimer. Sur un outil dont la promesse est l'installation de routines *dans la durée*, l'impossibilité de faire évoluer ses modèles est une limite structurelle. Cet écart alimente aussi le problème des orphelins `plannedDayId`, ouvert depuis la rétro Epic 3.

**Recommandation :** Remonter la Story 6.1 en tête de l'Epic 6, voire l'exécuter avant l'Epic 5 — elle résorbe simultanément un écart fonctionnel et un action item de rétrospective ouvert depuis trois semaines.

---

## 5. Alignement UX

### 5.1 Statut de la documentation UX

**✅ Trouvée** — deux documents complémentaires, tous deux au statut `final` :

| Document | Contenu | Dernière modif. |
| --- | --- | --- |
| `DESIGN.md` | Tokens (couleurs, typographie, arrondis, espacements), style de marque, patterns de composants | 2026-07-05 |
| `EXPERIENCE.md` | Architecture de l'information, ton, patterns comportementaux, états, primitives d'interaction, parcours clés | 2026-07-05 |

Le niveau de détail est bon : tokens exploitables directement en variables CSS, deux parcours utilisateur narratifs (Marie, Marc) qui incarnent concrètement la promesse produit, et une règle de ton explicite (« l'application ne dit jamais *Tâches en retard* »).

**⚠️ Mais aucun des deux n'a été revu lors de la refonte du 2026-07-28.** Le PRD, le SPEC et l'ARCHITECTURE-SPINE ont tous les trois été mis à jour pour intégrer les Issues #4, #5 et #7. Les documents UX sont **les seuls artefacts de planification restés en arrière**.

### 5.2 Alignement UX ↔ PRD

| Point | Verdict |
| --- | --- |
| Parcours « vidage de tête » (EXPERIENCE Flow 1) ↔ FR1/FR2/FR3 | ✅ Aligné et illustré |
| Parcours « amnésie bienveillante » (Flow 2) ↔ FR10 | ✅ Aligné et illustré |
| Bouton Magique (EXPERIENCE §4) ↔ FR11 | ✅ Aligné |
| Checklists avec compteur « 0/2 étapes » (§4) ↔ FR8 | ✅ Aligné |
| Onboarding avec Journées Types pré-remplies (§5) ↔ Story 2.3 | ✅ Aligné |
| Palette sans rouge (DESIGN §2, §8) ↔ contrainte « Zen » | ✅ Aligné |
| Navigation temporelle S+4 (FR12) | 🔴 **Absent de l'UX** |
| Dépôt sur la vue Semaine (FR13) | 🔴 **Absent de l'UX** |
| Tâches récurrentes / Routines (FR7) | 🔴 **Absent de l'UX** |
| Densité adaptative « Aérée / Dense » (DESIGN §4) | 🔴 **Absente du PRD et des epics** |

### 5.3 Alignement UX ↔ Architecture

| Point | Verdict |
| --- | --- |
| Local-first, zéro latence (EXPERIENCE §1) ↔ AD-1 | ✅ Cohérent |
| Onboarding pré-rempli ↔ AD-2 (planification manuelle) | ✅ Cohérent — l'onboarding crée explicitement, il ne génère pas automatiquement |
| Typographie système (DESIGN §3) ↔ contrainte « PWA légère » | ✅ Cohérent — aucune police à télécharger |
| « Le Report Invisible » : la tâche « franchit son **heure limite** » (EXPERIENCE §5) ↔ AD-4 | ⚠️ Formulation trompeuse — voir UX-D |
| Densité adaptative ↔ AD-1 (LocalStorage pour préférences UI) | ✅ Architecturalement supporté, mais jamais implémenté |
| Form-factor PWA (EXPERIENCE §1) ↔ Stack `vite-plugin-pwa` | 🔴 Annoncé partout, implémenté nulle part (voir COV-1) |

### 5.4 Écarts d'Alignement

#### 🔴 UX-A — Les trois nouvelles Epics n'ont aucune spécification UX

**Constat :** les Epics 5, 6 et 7 introduisent des interactions entièrement nouvelles, dont **aucune** n'est décrite dans `DESIGN.md` ou `EXPERIENCE.md` :

| Interaction nouvelle | Question UX ouverte |
| --- | --- |
| Navigation de semaine (Story 5.1) | Boutons, carrousel ou sélecteur de date ? Que voit-on sur une semaine future **sans aucune Journée Type assignée** — cet état vide n'a pas de micro-copy, alors que le ton « déculpabilisant » en exige une |
| Dépôt sur la vue Semaine (Story 5.2) | Tiroir, modale ou panneau latéral sur mobile ? Comment le drag & drop traverse-t-il un tiroir ? À quel point de rupture bascule-t-on entre côte-à-côte et tiroir ? |
| Routines (Story 6.3) | Comment distingue-t-on visuellement une routine d'une tâche normale dans le Dépôt ? Le clone planifié montre-t-il son origine ? Que se passe-t-il visuellement au drop — la routine « reste » alors qu'un drag & drop déplace habituellement : comment éviter que l'utilisateur croie à un bug ? |
| Priorités visuelles (Story 7.1) | Quel traitement visuel pour 3 niveaux **sans rouge d'alerte** ? DESIGN §7 ne décrit que les pilules de **catégorie** |

**Impact :** `project-context.md` pose une règle explicite — « Si une exigence est ambiguë, l'agent ne doit jamais deviner la solution. Il doit s'arrêter et demander des clarifications. » En l'état, un agent de développement lancé sur la Story 5.1 **sera obligé de s'arrêter**. Le risque n'est pas un mauvais code : c'est un blocage systématique ou, pire, quatre décisions UX improvisées story par story dans un produit dont la cohérence esthétique *est* la proposition de valeur.

**Recommandation :** Une passe UX ciblée sur les Epics 5 à 7 **avant** de démarrer la Story 5.1. C'est le prérequis le plus rentable du rapport : quelques heures de spécification contre quatre décisions arbitraires et probablement incohérentes.

#### 🔴 UX-B — Une 5ᵉ vue existe dans l'application, absente de l'architecture de l'information

**Constat :** `EXPERIENCE.md` §2 définit **4 onglets** : Aujourd'hui, La Semaine, Le Dépôt, Configuration. `App.jsx` en expose **5** : les quatre prévus **plus** un onglet « Planification » (`#/planification`, `PlanningView.jsx`), livré par la Story 2.2.

**Impact :** L'écart n'est pas cosmétique. La Story 6.2 prévoit d'assigner les Journées Types **depuis la vue Semaine** — ce que fait déjà l'onglet Planification. Sans décision explicite, on aboutira à deux chemins concurrents pour la même action, dans un produit dont la promesse est de réduire la charge mentale.

**Recommandation :** Trancher lors de la passe UX : soit la vue Semaine absorbe la Planification (l'onglet disparaît, l'IA revient à 4 onglets conformes à l'UX), soit l'UX est mise à jour pour assumer 5 onglets. La première option est cohérente avec l'intention des Issues #4 et #5.

#### ⚠️ UX-C — La densité adaptative est spécifiée en UX, absente partout ailleurs

**Constat :** `DESIGN.md` §4 annonce que « l'utilisateur peut choisir entre une vue *Aérée* (idéal sur mobile) ou *Dense* (pour les utilisateurs avancés ou sur desktop) ». Cette fonctionnalité **n'apparaît ni dans le PRD, ni dans le SPEC, ni dans aucune epic**, et aucune trace n'en existe dans le code.

**Impact :** Exigence orpheline — soit une promesse UX qui ne sera jamais tenue, soit une fonctionnalité oubliée du backlog. Dans les deux cas, le document UX ment sur l'état cible.

**Recommandation :** Arbitrer explicitement : créer une story dans l'Epic 7 (elle relève du confort de lecture, comme les priorités visuelles), ou retirer la mention de `DESIGN.md`.

#### ⚠️ UX-D — Vocabulaire d'« heure limite » incohérent avec AD-4

**Constat :** `EXPERIENCE.md` §5 décrit le Report Invisible ainsi : « Quand une tâche *Reportable* franchit **son heure limite** sans être cochée… ». Or **AD-4** interdit tout champ `dueTime` sur la tâche : l'heure limite appartient à la **plage horaire** qui contient la tâche, jamais à la tâche elle-même.

**Impact :** Faible en pratique (`cycleJump.js` est implémenté correctement, sur les bornes de la plage), mais la formulation induit en erreur tout nouvel intervenant et contredit un invariant d'architecture. Même nature d'erreur que COV-4 sur le PRD.

**Recommandation :** Reformuler en « franchit la fin de sa plage horaire ».

#### ⚠️ UX-E — Divergence sur le swipe gauche

**Constat :** `EXPERIENCE.md` §6 : « Swiper une tâche vers la gauche permet de la **rejeter/annuler**. » L'implémentation (`TaskCard.jsx`) fait autre chose : le swipe gauche ferme le panneau d'enrichissement s'il est ouvert, sinon **désaffecte** la tâche de sa plage horaire (retour au Dépôt).

**Impact :** Le comportement livré est en réalité **meilleur** que celui spécifié — « rejeter/annuler » est un verbe punitif qui contredit la règle de ton du §3 du même document. Mais l'UX n'a jamais été mise à jour, donc la Story 7.2 (retravail du swipe) risque de repartir de la spécification obsolète.

**Recommandation :** Mettre `EXPERIENCE.md` §6 en conformité avec le comportement livré avant de rédiger la Story 7.2.

---

## 6. Revue Qualité des Epics et Stories

Évaluation contre les standards de `create-epics-and-stories` : valeur utilisateur, indépendance des epics, absence de dépendances vers l'avant, dimensionnement, qualité des critères d'acceptation.

### 6.1 Validation Structurelle des Epics

| Epic | Valeur utilisateur | Indépendance | Verdict |
| --- | --- | --- | --- |
| Epic 1 — Le Dépôt et le « vidage de tête » | ✅ Titre et objectif centrés utilisateur | ✅ Autonome | ✅ Conforme |
| Epic 2 — La Structure du temps | ✅ « L'utilisateur peut créer des routines et planifier sa semaine » | ✅ Ne dépend que d'Epic 1 | ✅ Conforme |
| Epic 3 — Le Moteur d'Amnésie Bienveillante | ✅ Bénéfice utilisateur explicite (pas de dette psychologique) | ✅ Ne dépend que d'Epics 1-2 | ✅ Conforme |
| Epic 4 — Vue d'Ensemble, Suggestions et Sauvegardes | ⚠️ Mélange valeur utilisateur (4.1, 4.2, 4.3) et infrastructure (4.4, 4.6, 4.7) | ✅ Ne dépend que d'Epics 1-3 | ⚠️ Epic fourre-tout |
| Epic 5 — Refonte de la Planification | ✅ Débloque la session de planification hebdomadaire | ✅ Ne dépend que d'Epics 1-4 | ✅ Conforme |
| Epic 6 — Moteur de Routines et Journées Types | ⚠️ L'objectif annoncé (« routines par instanciation ») ne couvre qu'une de ses 3 stories | ✅ 6.2 dépend d'Epic 5 — dépendance arrière, légitime | 🔴 Périmètre incohérent |
| Epic 7 — Catégorisation et Priorisation | ✅ Lisibilité pour l'utilisateur | ✅ Autonome | ⚠️ Delta réel non qualifié |

**Aucune dépendance vers l'avant entre epics n'a été détectée** — la séquence 1 → 7 est structurellement saine. Les problèmes sont ailleurs.

### 6.2 Violations Critiques 🔴

#### QUA-1 — Le critère d'acceptation de la Story 5.1 contredit l'invariant AD-2, et ne le contredit que dans `epics.md`

**Constat :** le critère d'acceptation de la Story 5.1 énonce « **la base locale génère les jours à la volée** ». L'invariant **AD-2** stipule que « le système ne génère jamais de `PlannedDay` dans le futur de façon autonome ».

Le fichier de story `5-1-navigation-temporelle-s-4.md` **a détecté et résolu** cette contradiction dans sa section *Architecture Compliance* : « Attention au libellé originel de l'AC […] Ne **PAS** injecter silencieusement des données dans Dexie au simple clic sur *Semaine Suivante*. »

**Le défaut résiduel est donc un défaut de synchronisation :** le critère d'acceptation faisant autorité dans `epics.md` reste faux, tandis que la bonne interprétation ne vit que dans un fichier de story. Toute relecture, re-génération de story ou reprise de l'epic repartira du texte erroné.

**Recommandation :** corriger le critère dans `epics.md` — « la grille des sept jours est calculée à l'affichage ; un jour sans `PlannedDay` en base reste vide et aucune écriture n'est déclenchée par la navigation ». Coût : une ligne. Sans cela, le défaut se réintroduira.

#### QUA-2 — La Story 7.1 est ininstruisable en l'état

**Constat :** le critère d'acceptation initial imposait les libellés « Critique / Essentielle / Amélioration ». Or :

1. Le PRD §3.4 définit les priorités comme « Non négociable / Reportable / Vraiment pas obligé » ;
2. Ces libellés sont implémentés (`src/constants/priority.js`, valeurs `must` / `should` / `could`) ;
3. `cycleJump.js` filtre sur `should` / `could` pour décider quelles tâches sautent leur cycle ;
4. `suggestionEngine.js` trie sur ces mêmes rangs ;
5. Les libellés visés proviennent en réalité du PRD §6, qui décrit la **gravité des issues du backlog**, pas la priorité des tâches.

**Impact :** ce que la story présentait comme un simple changement d'affichage est en réalité soit (a) un renommage d'énumération touchant deux moteurs métier plus une migration Dexie, soit (b) une erreur de rédaction. Un agent de développement ne peut pas trancher — et `project-context.md` lui interdit explicitement de deviner.

**Recommandation :** arbitrage produit requis **avant** toute rédaction de la Story 7.1. Le périmètre a été neutralisé dans `epics.md` (« 3 options », sans libellé imposé) en attendant la décision.

#### QUA-3 — Les deux tiers de l'Epic 6 redéveloppent du code déjà livré

**Constat :**

| Story rédigée | Réalité |
| --- | --- |
| 6.1 « créer des modèles nommés de Journées types avec des plages horaires » | **Intégralement livré** par la Story 2.1 (`ConfigurationView.jsx`, tables `dayTemplates` / `timeBlocks`) |
| 6.2 « assigner une Journée Type à une date précise du calendrier » | **Intégralement livré** par la Story 2.2 (`PlanningView.jsx`, table `plannedDays`) |
| 6.3 Routines par instanciation | ✅ Réellement nouveau (aucun champ `isRoutine` en base) |

**Impact :** l'Epic 6 était dimensionnée à 3 stories alors qu'elle n'en contient qu'une de neuve. Sans ce contrôle, un agent aurait recréé des fonctionnalités existantes — ou se serait arrêté, désorienté par un code satisfaisant déjà ses critères d'acceptation. Symptôme direct de la déconnexion entre `epics.md` et l'état réel du code, corrigée aujourd'hui.

**Recommandation :** appliquée dans le `epics.md` fusionné — 6.1 est recadrée sur la **gestion** (modification / suppression, seul reliquat réel), 6.2 sur son **exposition depuis la vue Semaine**. Reste à arbitrer si 6.2 doit rejoindre l'Epic 5, dont elle dépend entièrement.

#### QUA-4 — La Story 4.7 n'est pas une story

**Constat :** « Fiabilisation des Écritures et Robustesse Tactile » consiste à rétro-appliquer l'invariant AD-7 à **tous** les chemins d'écriture des Epics 1 à 4, plus vérifier toutes les hitboxes. `epic-4-context.md` le reconnaît explicitement : « must be retrofitted into earlier-wired forms and modals, not just new code ».

**Impact :** aucune valeur utilisateur formulable, aucun périmètre bornable, aucun critère d'acceptation testable — c'est un chantier d'audit déguisé en story. Elle porte pourtant **trois NFR** (NFR5, NFR7, NFR9). Ces exigences n'ont donc, de fait, aucun véhicule d'implémentation crédible.

**Recommandation :** dissoudre 4.7. Convertir AD-7, la règle des 44×44 px et la non-interférence des gestes en **critères de sortie (Definition of Done) applicables à toute story**, et traiter le passif via un audit ponctuel dont les constats deviennent des correctifs nommés. Une exigence transverse ne se planifie pas comme une fonctionnalité.

### 6.3 Problèmes Majeurs 🟠

#### QUA-5 — L'Epic 4 ne peut pas être clôturée, et l'Epic 5 a déjà commencé

Quatre anomalies simultanées :

- **4.3** : tout le code est livré et toutes les tâches cochées, mais la story reste `in-progress` (revue et clôture non faites).
- **4.4** (PWA) et **4.7** : jamais rédigées, donc jamais planifiables.
- **4.5** (récupération) et **4.6** (CI/CD) : **livrées sans fichier de story**. Aucun critère d'acceptation, aucune revue, aucune traçabilité — on ne sait pas ce qui a été vérifié.
- La Story **5.1** est déjà `ready-for-dev`, contexte compilé.

**Impact :** démarrer l'Epic 5 laisse l'Epic 4 ouverte avec la seule exigence PRD non satisfaite du projet (FR15 / hors-ligne) et deux stories fantômes. Le risque n'est pas technique, il est comptable : plus personne ne saura ce qui reste dû sur l'Epic 4.

#### QUA-6 — Les critères d'acceptation des Epics 5 à 7 ne couvrent aucun cas limite

Les stories livrées (3.2, 4.3) comportent 175 à 199 lignes avec cas d'erreur, garde-fous d'architecture et tâches TDD. Les stories 5 à 7 tiennent en 2 à 4 critères de chemin nominal. Questions sans réponse :

| Story | Cas limite non spécifié |
| --- | --- |
| 5.1 | Borne de navigation **vers le passé** — le fichier de story dit lui-même « ou la limiter à S-0 ou logique métier si applicable » : indécis. Comportement au changement d'heure (AD-6) ? |
| 5.2 | Que se passe-t-il en déposant une tâche sur un jour **sans Journée Type assignée** (donc sans plage horaire) ? La tâche est-elle rejetée, mise en attente, ou crée-t-elle un `PlannedDay` — ce qui violerait AD-2 ? |
| 6.3 | Que devient un clone si la routine source est supprimée ? Peut-on cocher la routine source elle-même ? La checklist est-elle clonée ou partagée ? Une routine peut-elle sauter son cycle (AD-3) ? |
| 7.1 | Migration des données existantes si l'échelle change ? Comportement des tâches déjà priorisées ? |
| Toutes | Aucun critère d'erreur, aucun état vide, aucune contrainte d'unicité (AD-7) |

**Recommandation :** ces stories ne sont pas prêtes pour `create-story`. Les enrichir en s'appuyant sur la Story 4.3 comme gabarit de référence.

#### QUA-7 — Aucune story ne porte la vérification manuelle exigée par le contexte projet

`project-context.md` impose : « `jsdom` ne simule pas correctement les événements tactiles avancés. L'agent de développement **DOIT** expressément demander une vérification manuelle […] pour toute nouvelle interaction tactile complexe. » L'action item de rétro Epic 3 « Établir et appliquer un mini-runbook de vérification navigateur réel » est **ouvert**.

Or les Stories **5.2** (drag & drop depuis un tiroir mobile) et **6.3** (drop qui clone au lieu de déplacer) sont exactement des interactions tactiles nouvelles et complexes. Aucun dispositif de vérification n'existe. Recoupe COV-2.

#### QUA-8 — Les action items de rétrospective ne rejoignent jamais le backlog

Cinq action items de la rétro Epic 3 sont ouverts, dont un conditionnant explicitement une story : « Résorber les orphelins `plannedDayId` **avant de démarrer 4.1** ». La Story 4.1 a été livrée sans, et le problème a été re-signalé **trois fois** en revue de code (3.2, puis 4.1 rounds 1 et 4).

**Impact :** aucun mécanisme ne convertit un action item en story planifiée. Le même défaut est redécouvert à chaque revue, ce qui coûte plus cher que sa correction.

**Recommandation :** transformer les action items ouverts en stories nommées lors de la prochaine planification de sprint. La résorption des orphelins est absorbée par la Story 6.1 recadrée — argument supplémentaire pour la traiter tôt.

### 6.4 Points Mineurs 🟡

| Réf. | Constat |
| --- | --- |
| **QUA-9** | L'invariant **AD-9** indique `Binds: Modèle de données des tâches récurrentes (**Epic 2**)` — mauvaise référence, il s'agit de l'**Epic 6**. |
| **QUA-10** | La Story 1.2 (devcontainer) est tracée comme *spec* et non comme *story*, créant un trou apparent dans la numérotation de l'Epic 1. Chore d'infrastructure sans valeur utilisateur directe — acceptable en greenfield, mais à assumer explicitement. |
| **QUA-11** | La Story 4.3 a ajouté la dépendance `dexie-export-import` alors que `project-context.md` interdit tout ajout NPM « sans validation préalable ». Aucune trace de validation dans les artefacts. |
| **QUA-12** | Formats de story hétérogènes : frontmatter YAML présent à partir de la 2.1, absent des 1.1 / 1.3 / 1.4 ; `Status:` vs `**Status:**` ; statut du frontmatter divergeant du corps (Story 4.2 : `done` en frontmatter, `in-progress` dans le corps). Fragilise tout outillage de suivi automatique. |

### 6.5 Checklist de Conformité par Epic

| Critère | E1 | E2 | E3 | E4 | E5 | E6 | E7 |
| --- | :-: | :-: | :-: | :-: | :-: | :-: | :-: |
| Valeur utilisateur | ✅ | ✅ | ✅ | ⚠️ | ✅ | ⚠️ | ✅ |
| Fonctionne indépendamment | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| Stories bien dimensionnées | ✅ | ✅ | ✅ | 🔴 | ⚠️ | 🔴 | ⚠️ |
| Aucune dépendance vers l'avant | ✅ | ✅ | ✅ | ✅ | ⚠️ | ✅ | ✅ |
| Tables créées au besoin | ✅ | ✅ | ✅ | ✅ | ✅ | ⚠️ | ⚠️ |
| Critères d'acceptation clairs | ✅ | ✅ | ✅ | ⚠️ | 🔴 | 🔴 | 🔴 |
| Traçabilité vers les FR | ✅ | ✅ | ✅ | ⚠️ | ✅ | ✅ | 🔴 |

> ⚠️ *Dépendance vers l'avant, Epic 5 :* le dernier critère de la Story 5.1 — « les composants front-end acceptent un formatage générique (**anticipation du polymorphisme pour l'Epic B**) » — référence explicitement des travaux futurs de l'Epic 6. C'est une dépendance vers l'avant inscrite dans un critère d'acceptation : elle n'est ni testable, ni vérifiable lors de la recette de 5.1.

---

## 7. Synthèse et Recommandations

### 7.1 Statut Global de Préparation

# ⚠️ NEEDS WORK

**Le travail livré est solide. C'est le plan de la suite qui n'est pas prêt.**

Quatre epics ont été livrées avec un niveau de rigueur remarquable : invariants d'architecture respectés et documentés dans le code lui-même (le commentaire de `db.js` sur l'ordre des migrations Dexie est de qualité professionnelle), revues de code systématiques, dette explicitement tracée dans `deferred-work.md`, rétrospectives tenues. **15 des 16 exigences fonctionnelles du PRD ont un chemin d'implémentation, et 9 sont déjà livrées.**

Mais les trois nouvelles epics ne peuvent pas démarrer telles quelles :

- **aucune des trois n'a de spécification UX**, alors qu'elles introduisent quatre interactions inédites dans un produit dont la cohérence esthétique *est* la proposition de valeur ;
- **deux ambiguïtés bloquantes** subsistent (formulation de l'AC 5.1 vs AD-2, échelle de priorité de 7.1), et `project-context.md` interdit formellement à l'agent de deviner ;
- **les deux tiers de l'Epic 6 et une partie de l'Epic 7 redéveloppent du code déjà livré** ;
- **l'Epic 4 reste ouverte** et porte la seule exigence PRD non satisfaite du projet : le fonctionnement hors-ligne.

### 7.2 Décompte des Constats

| Sévérité | Nombre | Références |
| --- | :-: | --- |
| 🔴 Critique | **11** | PRD-B, PRD-C, COV-1, COV-2, COV-3, UX-A, UX-B, QUA-1, QUA-2, QUA-3, QUA-4 |
| 🟠 Majeur | **9** | COV-4, COV-5, UX-C, UX-D, UX-E, QUA-5, QUA-6, QUA-7, QUA-8 |
| 🟡 Mineur | **7** | PRD-A, PRD-D, PRD-E, QUA-9, QUA-10, QUA-11, QUA-12 |
| ✅ Résolus ce jour | **2** | Doublon d'epics · Divergence epics ↔ code |
| | **27** | |

### 7.3 Les Cinq Problèmes à Traiter en Priorité

**1. Aucune spécification UX pour les Epics 5, 6 et 7** *(UX-A, UX-B)*
Navigation de semaine, tiroir du Dépôt sur mobile, représentation visuelle d'une routine et de son clone, traitement de trois niveaux de priorité sans rouge : quatre décisions de design, zéro spécification. S'y ajoute un 5ᵉ onglet (« Planification ») qui existe dans le code mais pas dans l'architecture de l'information — et que la Story 6.2 s'apprête à concurrencer.
→ *C'est le prérequis le plus rentable du rapport : quelques heures contre quatre arbitrages improvisés et probablement incohérents.*

**2. L'échelle de priorité est contradictoire** *(QUA-2, PRD-C, PRD-B)*
Les libellés visés par la Story 7.1 proviennent de la grille de gravité des **issues** (PRD §6), pas des priorités de **tâches** (PRD §3.4). Un renommage impacterait `cycleJump.js`, `suggestionEngine.js` et exigerait une migration Dexie. L'Issue #6 est par ailleurs la seule des quatre à n'avoir reçu **aucune capability** dans le SPEC.
→ *Décision produit requise avant toute rédaction de story.*

**3. Le fonctionnement hors-ligne n'est pas réalisable** *(COV-1)*
`vite-plugin-pwa` est annoncé dans la Stack de l'architecture et dans `project-context.md`, mais absent de `package.json` et de `vite.config.js`. Sans service worker, l'application ne se charge pas hors connexion et n'est pas installable — le mode de distribution prévu ne fonctionne pas.
→ *Seule exigence du PRD explicitement non satisfaite après quatre epics. Story autonome, sans dépendance.*

**4. Le socle non-fonctionnel est le maillon faible** *(COV-2, COV-3, QUA-4, QUA-7)*
Trois NFR sur neuf n'ont aucune story. Le support du Dynamic Type (NFR8) n'est pas seulement absent : il est **activement violé** — 158 valeurs en `px`, 0 en `rem` dans les feuilles de style. La compatibilité multi-navigateurs (NFR2) n'a aucun dispositif de vérification, alors que l'application repose sur des Pointer Events entièrement maison. Et les trois NFR restantes reposent sur la Story 4.7, qui n'est pas une story mais un chantier d'audit.

**5. Rien ne ramène la dette dans le backlog** *(QUA-8, QUA-5, COV-5)*
Cinq action items de rétro ouverts depuis l'Epic 3, dont un conditionnant explicitement la Story 4.1 — livrée sans, puis le défaut re-signalé **trois fois** en revue. La gestion des Journées Types (modification/suppression) est différée depuis le 4 juillet sans jamais être planifiée. L'Epic 4 compte deux stories livrées sans fichier de story, donc sans critères de recette.

### 7.4 Séquence Recommandée

**Avant toute nouvelle ligne de code — corrections documentaires (≈ 30 min)**

1. Corriger le critère d'acceptation de la Story 5.1 dans `epics.md` : la navigation **n'écrit rien** en base *(QUA-1)*.
2. Corriger l'invariant AD-9 : `Binds` référence l'Epic 2, il s'agit de l'Epic 6 *(QUA-9)*.
3. Retirer « l'échéance » des critères du moteur de suggestion au PRD §3.5 — l'architecture (AD-4) a raison, le PRD est en retard *(COV-4)*.
4. Reformuler EXPERIENCE §5 (« heure limite » → fin de plage horaire) et §6 (swipe gauche = désaffecter) *(UX-D, UX-E)*.
5. Mettre à jour les dates `updated` des frontmatters *(PRD-E)*.

**Décisions produit à prendre — Sylvain**

6. **Échelle de priorité** : conserver « Non négociable / Reportable / Vraiment pas obligé », ou renommer et assumer la migration ? *(QUA-2)*
7. **5ᵉ onglet** : la vue Semaine absorbe-t-elle la Planification (retour à 4 onglets conformes à l'UX), ou assume-t-on 5 onglets ? *(UX-B)*
8. **Densité adaptative** : story à créer dans l'Epic 7, ou mention à retirer de `DESIGN.md` ? *(UX-C)*
9. **Story 6.2** : la fusionner dans l'Epic 5, dont elle dépend entièrement ? *(QUA-3)*

**Clôture de l'Epic 4 — avant de démarrer l'Epic 5**

10. Clôturer la Story 4.3 : le code est livré et toutes les tâches sont cochées, seule la revue manque *(QUA-5)*.
11. Rédiger et développer la **Story 4.4 (PWA)** — lève FR15 et NFR1 *(COV-1)*.
12. Dissoudre la Story 4.7 : convertir AD-7, la règle des 44×44 px et la non-interférence des gestes en **critères de Definition of Done** applicables à toute story ; traiter le passif par un audit ponctuel produisant des correctifs nommés *(QUA-4)*.
13. Régénérer `sprint-status.yaml` depuis le `epics.md` fusionné, et y intégrer les cinq action items de rétro ouverts comme stories nommées *(QUA-8)*.

**Préparation de l'Epic 5**

14. Passe UX sur les Epics 5 à 7 — en priorité : contrôles de navigation, état vide d'une semaine non planifiée (avec micro-copy conforme au ton), tiroir du Dépôt sur mobile *(UX-A)*.
15. Établir le runbook de vérification navigateur réel — **avant** la Story 5.2 et son drag & drop mobile *(COV-2, QUA-7)*.
16. Enrichir les critères d'acceptation des Stories 5.2, 6.1, 6.3 et 7.x en prenant la Story 4.3 comme gabarit : cas d'erreur, états vides, contraintes d'unicité *(QUA-6)*.

**À planifier sans tarder**

17. Story de conversion des unités typographiques en `rem` — le chantier grandit à chaque feuille CSS ajoutée *(COV-3)*.
18. Remonter la Story 6.1 recadrée : elle résorbe simultanément un trou fonctionnel de trois semaines et l'action item des orphelins `plannedDayId` *(COV-5, QUA-8)*.

### 7.5 Ce Qui Peut Démarrer Dès Maintenant

La **Story 5.1** est la seule réellement proche de l'exécution : son fichier de story est détaillé, ses garde-fous d'architecture sont explicites, et elle a déjà anticipé le conflit AD-2. Il lui manque deux choses : la correction de son critère d'acceptation dans `epics.md` (point 1) et une décision sur la borne de navigation vers le passé, que le fichier de story laisse ouverte.

**Aucune autre story des Epics 5 à 7 n'est prête.**

### 7.6 Note Finale

Cette évaluation a identifié **27 constats** répartis en 4 catégories, dont 11 critiques, et a résolu 2 conflits documentaires majeurs.

Le projet ne souffre pas d'un défaut d'exécution — la qualité du code livré et la discipline de revue sont au-dessus de la moyenne. Il souffre d'un **décrochage entre les artefacts de planification et la réalité du code**, apparu quand `epics.md` a été réécrit sans être confronté à ce qui existait. Ce décrochage est corrigé aujourd'hui ; le maintenir demandera de régénérer `sprint-status.yaml` et de traiter les action items de rétrospective comme du travail planifié, pas comme des notes.

Les constats ci-dessus peuvent servir à améliorer les artefacts, ou être assumés en connaissance de cause. Les points **1 à 5** de la séquence coûtent une demi-heure et éliminent trois contradictions qui, sinon, se réintroduiront à chaque re-génération de story.

---

**Évaluateur :** Product Manager (traçabilité des exigences)
**Date :** 2026-07-28
**Périmètre :** Ensemble complet — historique livré (Epics 1-4) et nouvelles Epics V2 (5-7)
**Artefacts modifiés durant l'évaluation :** `epics.md` (fusion et réconciliation), suppression du dossier `epics/`

---

## 8. Corrections Appliquées — 2026-07-28

Les cinq corrections documentaires de la séquence §7.4 ont été appliquées.

| # | Constat | Fichier | Correction |
| :-: | --- | --- | --- |
| 1 | **QUA-1** | `epics.md` — Story 5.1 | Le critère « la base locale génère les jours à la volée » est remplacé par deux critères conformes à **AD-2** : la grille des sept jours est *calculée à l'affichage*, et un jour sans `PlannedDay` reste vide **sans déclencher d'écriture**. |
| 2 | **QUA-9** | `ARCHITECTURE-SPINE.md` — AD-9 | `Binds: Modèle de données des tâches récurrentes (Epic 2)` → **(Epic 6)**. |
| 3 | **COV-4** | `prd.md` — §3.5 | « l'échéance » retirée des critères du moteur de suggestion, avec note explicite : les tâches sont intemporelles, seules les plages horaires portent le temps (**AD-4**). |
| 4a | **UX-D** | `EXPERIENCE.md` — §5 | « franchit son heure limite » → « franchit **la fin de sa plage horaire** », avec rappel d'AD-4. |
| 4b | **UX-E** | `EXPERIENCE.md` — §6 | Le swipe est aligné sur le comportement livré : droite = menu d'enrichissement (Catégorie, Priorité) ; gauche = referme le menu, sinon retire la tâche de sa plage et la renvoie au Dépôt. Le vocabulaire « rejeter / annuler » est supprimé — il contredisait la règle de ton du §3 du même document. |
| 5 | **PRD-E** | `prd.md`, `ARCHITECTURE-SPINE.md`, `SPEC.md`, `EXPERIENCE.md` | Dates `updated` des frontmatters portées au **2026-07-28**. `DESIGN.md` conserve sa date : son contenu n'a pas été modifié (l'écart UX-C sur la densité adaptative reste un arbitrage produit ouvert). |

### Effet sur le décompte

| Sévérité | Avant | Après |
| --- | :-: | :-: |
| 🔴 Critique | 11 | **10** *(QUA-1 résolu)* |
| 🟠 Majeur | 9 | **6** *(COV-4, UX-D, UX-E résolus)* |
| 🟡 Mineur | 7 | **5** *(PRD-E, QUA-9 résolus)* |
| **Total ouvert** | 27 | **21** |

### Points ouverts consignés lors des corrections

- **Story 5.1 — borne de navigation vers le passé** : non décidée. Le fichier de story lui-même reste indécis (« ou la limiter à S-0 ou logique métier si applicable »). À trancher avant le développement.
- **Story 5.1 — dépendance vers l'avant** : le critère « les composants acceptent un formatage générique (anticipation du polymorphisme des routines, Epic 6) » reste non testable au moment de la recette de 5.1. Conservé en l'état, hors périmètre des corrections convenues.

**Statut global inchangé : ⚠️ NEEDS WORK.** Les corrections appliquées éliminent les contradictions qui se seraient réintroduites à chaque re-génération de story, mais les quatre décisions produit (§7.4, points 6 à 9) et la passe UX sur les Epics 5 à 7 restent les prérequis au démarrage.

---

## 9. Relecture des Issues Sources et Décisions Produit — 2026-07-28

Les quatre issues à l'origine de la V2 ont été relues **à la source** (`github.com/teksaver/rit-asc`, issues #4 à #7) avant arbitrage. Cette relecture a invalidé deux hypothèses de planification.

### 9.1 🔴 L'Epic 7 reposait sur une exigence inexistante

**Ce que dit l'Issue #6** (intitulée « proposition niveaux de gravité des problèmes signalés "issue" ») :

> « as-tu déjà défini une gradation des "issues" pour gérer la priorisation ? Sinon, je te propose de convenir de niveaux de gravité, qui définissent le niveau de priorité : niveau 1 : critique/bloquant […] niveau 2 : majeur/essentiel […] niveau 3 : amélioration significative »

C'est une **proposition de processus de triage du backlog**, adressée au Product Owner par l'utilisatrice test — pas une demande de fonctionnalité. Elle a été acceptée et correctement absorbée dans le **PRD §6** et la **contrainte SPEC n°19**.

**Aucune des quatre issues ne demande** de modifier les niveaux de priorité des tâches, ni de retravailler le swipe-to-edit. L'Epic 7 tout entière — Stories 7.1 et 7.2 — était une construction sans source.

**Décision : Epic 7 supprimée.** Ceci résout **QUA-2**, **PRD-C** et **PRD-B** : la contrainte SPEC n°19 était juste depuis le début, c'est l'epic qui l'avait mal relue. L'échelle `must` / `should` / `could` reste inchangée — aucune migration Dexie, aucun impact sur `cycleJump.js` ni `suggestionEngine.js`.

### 9.2 🔴 La Story 6.3 ne résolvait pas le problème posé par l'Issue #7

**Ce que dit l'Issue #7** :

> « Ces tâches doivent pouvoir : **être planifiées dans les journées type** ; être cochées comme "réalisée" dans la journée, sans pour autant disparaître du dépôt et des journées suivantes. […] sinon l'utilisateur perd du temps et de l'énergie à les planifier tous les jours »

**Ce que spécifiait la Story 6.3** : « je la planifie par **drag & drop vers un jour** → le système clone la tâche pour ce jour précis » — c'est-à-dire une replanification manuelle à chaque occurrence, précisément ce que l'issue demande d'éliminer.

Le **PRD §3.3 était fidèle** à l'issue (« planifiées dans les journées types »). La dérive s'est produite entre le PRD et l'invariant AD-9, puis a été reprise telle quelle dans l'epic.

**Décision : modèle redéfini.** Une routine s'attache à une **plage horaire d'une Journée Type** — au modèle, jamais à une date — et s'instancie par clonage lors de l'assignation explicite du modèle à un jour. **AD-2 reste préservé** : l'instanciation n'a lieu qu'au moment d'une action utilisateur explicite.

Cette décision est aussi un rappel utile : le défaut n'était détectable **qu'en remontant à la source**. Ni le PRD, ni l'architecture, ni l'epic ne se contredisaient entre eux de façon visible.

### 9.3 ✅ Ce que les issues confirment

- **Issue #4** — le commentaire de l'utilisatrice test (« Ah ben ça c'est toi qui sais… En tout cas je n'y ai pas accès via l'appli ») confirme un besoin d'**accès** aux semaines futures, non de génération de données. La correction AD-2 appliquée en §8 est la bonne lecture.
- **Issue #5** — « y compris les semaines suivant la semaine en cours » : la Story 5.2 dépend bien de la 5.1.

### 9.4 Décisions et artefacts modifiés

| Décision | Artefacts modifiés |
| --- | --- |
| **Epic 7 supprimée** | `epics.md` (section barrée + motif, Annexe C.1), marqueur « évolue vers 7.1, 7.2 » retiré de la Story 1.3 — la seule à en porter un. La Story 4.1 conserve le sien (« évolue vers 5.1, 5.2 »), l'Epic 5 étant maintenue. |
| **Routines attachées aux Journées Types** | `ARCHITECTURE-SPINE.md` (AD-9 réécrit, entité `TEMPLATE_ROUTINE` ajoutée à l'ERD), `SPEC.md` (CAP-14 et contrainte 18 reformulées), `epics.md` (ex-6.3 → Story **6.2**, réécrite), marqueur retiré de la Story 3.1 |
| **La vue Semaine absorbe la Planification** | `epics.md` (ex-6.2 → Story **5.3**, déplacée dans l'Epic 5 ; retrait de l'onglet inscrit dans ses AC), Story 2.2 marquée « évolue vers 5.3 » |
| **Clarification de la contrainte SPEC n°19** | `SPEC.md` — distinction explicite entre gravité des *issues* (PRD §6) et priorité des *tâches* (PRD §3.4) |

### 9.5 Effet cumulé sur le décompte

| Sévérité | Initial | Après §8 | Après §9 |
| --- | :-: | :-: | :-: |
| 🔴 Critique | 11 | 10 | **6** *(QUA-2, QUA-3, PRD-B, PRD-C résolus)* |
| 🟠 Majeur | 9 | 6 | **6** |
| 🟡 Mineur | 7 | 5 | **5** |
| **Total ouvert** | 27 | 21 | **17** |

### 9.6 Points ouverts après arbitrage

- **Densité adaptative** (`DESIGN.md` §4) — exigence UX orpheline. L'Epic 7 supprimée, elle n'a plus de rattachement : à créer comme story autonome ou à retirer du document. *(UX-C)*
- **Borne de navigation vers le passé** (Story 5.1) — non décidée.
- **Sort d'un clone de Routine non coché** (Story 6.2) — entre-t-il dans le Saut de Cycle (AD-3), ou disparaît-il silencieusement puisqu'une nouvelle occurrence viendra ? La seconde option paraît cohérente avec l'amnésie bienveillante, mais l'arbitrage n'est pas rendu.

**Statut global : ⚠️ NEEDS WORK.** Les six constats critiques restants sont désormais concentrés sur deux sujets : **l'absence de spécification UX** pour les Epics 5 et 6 (UX-A, UX-B partiellement résolu), et **le socle non-fonctionnel** (COV-1 PWA, COV-2 multi-navigateurs, COV-3 Dynamic Type, QUA-4 Story 4.7).

---

## 10. Arbitrage des Points Ouverts et Régénération du Suivi — 2026-07-28

Les trois points laissés ouverts en §9.6 ont été tranchés, et `sprint-status.yaml` régénéré.

### 10.1 Densité adaptative → **retirée de `DESIGN.md`**

`DESIGN.md` §4 promettait un choix entre vue « Aérée » et « Dense ». Cette exigence n'existait ni au PRD, ni au SPEC, ni dans aucune epic, ni dans le code — et, l'Epic 7 supprimée, elle n'avait plus de rattachement possible.

**Décision : abandon plutôt que planification.** Deux motifs. Un réglage supplémentaire à découvrir et à comprendre va contre la promesse de décharge mentale du produit. Et sa justification d'origine — « pour les utilisateurs avancés » — vise un public qui n'est pas celui du PRD : des personnes fatiguées, en baisse d'énergie. La mention est remplacée par une règle explicite (« une seule densité ») accompagnée du motif du retrait, réouvrable si un utilisateur test la demande.

*C'est la même leçon que l'Epic 7 : une exigence sans source ne se planifie pas, elle se retire.*

### 10.2 Borne de navigation vers le passé → **bloquée à la semaine courante**

**Décision : le contrôle « Semaine précédente » est désactivé sur la semaine courante.** L'outil repose sur l'amnésie bienveillante — il ne confronte jamais l'utilisateur à ses semaines écoulées ni à ce qui n'y a pas été fait. Aucune des quatre issues ne demande d'accès au passé : l'Issue #4 ne parle que de « programmer sur le mois » à venir. Un bouton « Aujourd'hui » assure le retour depuis n'importe quelle semaine future.

Décision réversible et à faible coût si un retour utilisateur l'exige. Propagée dans `epics.md` (nouveau critère d'acceptation) **et** dans `5-1-navigation-temporelle-s-4.md`, dont la tâche portait explicitement l'indécision.

### 10.3 Clone de Routine non coché → **disparition silencieuse, sans saut de cycle**

**Décision : le clone disparaît, il n'entre pas dans le Saut de Cycle (Story 3.2 / AD-3).**

Le motif est d'abord technique. Reporter un clone de routine créerait un **doublon** : le clone atterrirait sur une plage future où le modèle réinstanciera de toute façon une occurrence neuve. L'utilisateur verrait deux fois « vider le lave-vaisselle » le même jour — exactement l'accumulation que l'amnésie bienveillante existe pour empêcher.

Le motif est aussi philosophique : une routine ratée n'est pas une dette, puisque la prochaine occurrence arrive d'elle-même.

### 10.4 Régénération de `sprint-status.yaml`

Le fichier reflétait un `epics.md` obsolète : il déclarait `epic-4: done` et ignorait les Stories 1.3, 1.4, 2.x, 3.2, 3.3 et 4.x réellement livrées. Il a été reconstruit depuis le `epics.md` fusionné et l'état réel du code :

| Correction | Détail |
| --- | --- |
| Périmètre | 6 epics, 20 stories (contre 4 epics et 13 entrées, dont plusieurs inexistantes) |
| `epic-4` | `done` → **`in-progress`** |
| `4-3` | `review` — code complet et toutes tâches cochées, seule la clôture manque |
| `4-5`, `4-6` | `done`, avec mention explicite « livrée sans fichier de story » |
| `4-4`, `4-7` | `backlog`, avec mention « story non rédigée » |
| `5-3`, `6-2` | ajoutées avec leur historique de renumérotation |
| Epic 7 | remplacée par un commentaire renvoyant à l'Annexe C.1 de `epics.md` |
| Action items | un item reclassé `done` (extraction des constantes de priorité, faite en Story 4.2) ; les quatre autres annotés de leur impact réel et de la story qui les absorbe |

Un bloc de commentaires final liste les trois constats du rapport qui n'ont **aucun véhicule d'implémentation** : COV-2, COV-3 et UX-A. Ils resteront visibles à chaque consultation du suivi tant qu'aucune story ne les portera.

### 10.5 État final

| Sévérité | Initial | Après §8 | Après §9 | **Après §10** |
| --- | :-: | :-: | :-: | :-: |
| 🔴 Critique | 11 | 10 | 6 | **6** |
| 🟠 Majeur | 9 | 6 | 6 | **5** *(UX-C résolu)* |
| 🟡 Mineur | 7 | 5 | 5 | **5** |
| **Total ouvert** | 27 | 21 | 17 | **16** |

**Statut global : ⚠️ NEEDS WORK** — inchangé, et il le restera tant que les deux blocs suivants ne seront pas traités. Ce ne sont plus des ambiguïtés à lever mais du travail à faire :

1. **Spécification UX des Epics 5 et 6** *(UX-A)* — quatre interactions inédites sans maquette ni micro-copy. Prérequis au démarrage de la Story 5.2.
2. **Socle non-fonctionnel** — PWA absente *(COV-1, bloque FR15/NFR1)*, aucun dispositif multi-navigateurs *(COV-2)*, Dynamic Type violé par 158 valeurs `px` *(COV-3)*, et la Story 4.7 qui n'est pas une story *(QUA-4)*.

Plus aucune décision produit n'est en attente.
