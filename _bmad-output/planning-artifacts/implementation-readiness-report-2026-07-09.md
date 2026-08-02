---
stepsCompleted: ['document-discovery', 'prd-analysis', 'epic-coverage-validation', 'ux-alignment', 'epic-quality-review', 'final-assessment']
documentsIncluded:
  prd: 'planning-artifacts/prds/prd-RouteIn-2026-07-02/prd.md'
  architecture: 'planning-artifacts/architecture/architecture-RouteIn-2026-07-02/ARCHITECTURE-SPINE.md'
  epics: 'planning-artifacts/epics.md'
  ux:
    - 'planning-artifacts/ux-designs/ux-RouteIn-2026-07-02/DESIGN.md'
    - 'planning-artifacts/ux-designs/ux-RouteIn-2026-07-02/EXPERIENCE.md'
  spec: 'planning-artifacts/specs/spec-RouteIn/SPEC.md'
---

# Implementation Readiness Assessment Report

**Date:** 2026-07-09
**Project:** RouteIn

## Document Inventory

**PRD**
- `prds/prd-RouteIn-2026-07-02/prd.md`

**Architecture**
- `architecture/architecture-RouteIn-2026-07-02/ARCHITECTURE-SPINE.md`

**Epics & Stories**
- `epics.md` (whole document)

**UX**
- `ux-designs/ux-RouteIn-2026-07-02/DESIGN.md`
- `ux-designs/ux-RouteIn-2026-07-02/EXPERIENCE.md`

**Spec (supplementary)**
- `specs/spec-RouteIn/SPEC.md`

No whole+sharded duplicates found. All required document types present.

## PRD Analysis

Le PRD n'utilise pas de numérotation FR/NFR explicite. Les exigences ci-dessous ont été numérotées à partir de la structure des sections (3.x = fonctionnel, 4.x = non-fonctionnel) pour permettre la traçabilité.

### Functional Requirements

FR1 (3.1 Saisie et enrichissement progressif) : Création sans friction — la création d'une tâche ne requiert que son nom, aucun autre champ n'est obligatoire.

FR2 (3.1) : Enrichissement à la carte — l'utilisateur peut renseigner les métadonnées dès la création ou plus tard.

FR3 (3.1) : Enrichissement contextuel au report — lorsqu'une tâche incomplète n'est pas réalisée, l'interface suggère de l'enrichir (ex : catégorie) pour faciliter son prochain placement.

FR4 (3.2 Structuration du temps) : Journées types — création de modèles de journées (ex : télétravail, repos), assignables aux jours de la semaine ou placées librement.

FR5 (3.2) : Plages horaires typées — chaque journée type est découpée en blocs de temps dédiés à des catégories/activités définies manuellement par l'utilisateur.

FR6 (3.3 Fiche Tâche & Checklists internes) : Fiche tâche détaillée optionnelle (catégorie, priorité), indépendante du calendrier. Récurrence complexe et heures strictes explicitement hors périmètre.

FR7 (3.3) : Prérequis simplifiés — checklist textuelle interne à la tâche (pas de graphe de dépendances). L'interface doit permettre de repérer si une tâche nécessite encore de la préparation.

FR8 (3.4 Amnésie Bienveillante & Priorités) : 3 niveaux de priorité — Non négociable, Reportable, Vraiment pas obligé (niveau par défaut).

FR9 (3.4) : Saut de cycle (anti-accumulation) — une tâche de routine "Reportable" non réalisée est reportée au prochain créneau libre dédié à sa catégorie, jamais simplement au lendemain.

FR10 (3.5 Moteur de suggestion) : Outil à la demande proposant des tâches pertinentes (échéance, priorité, catégorie, préparation) pour remplir les plages horaires creuses ou génériques.

FR11 (3.6 Vue Hebdomadaire & Export) : Vue synthétique de la semaine.

FR12 (3.6) : Export au format PDF et possibilité d'impression.

FR13 (3.7 Fonctionnement Hors-ligne) : Fonctionnement intégral sans connexion Internet, données stockées localement sur l'appareil.

FR14 (3.8 Interactions Fluides) : Manipulation intuitive — Drag & Drop pour assigner une tâche.

FR15 (3.8) : Swipe-to-edit pour modifier ou reporter rapidement une tâche.

Total FRs: 15

### Non-Functional Requirements

NFR1 (4.1 Architecture & Plateformes) : Application web responsive, conçue potentiellement comme PWA.

NFR2 (4.1) : Compatibilité fluide sur les principaux navigateurs (Chrome, Safari, Firefox, Edge) et toutes tailles d'écran (mobile, tablette, bureau).

NFR3 (4.1) : Stockage local exclusif (IndexedDB/LocalStorage ou équivalent) pour un fonctionnement 100% hors-ligne.

NFR4 (4.2 Sauvegarde & Intégrité des données) : Mécanisme manuel d'export de l'intégralité des données (journées types, tâches, historiques) en fichier structuré (ex : .json).

NFR5 (4.2) : Fonction d'importation pour restaurer l'état complet depuis un export.

NFR6 (4.2) : Fiabilité des données locales — mutations Dexie.js protégées systématiquement (gestion d'erreurs, prévention des conditions de course) pour empêcher toute perte de données silencieuse.

NFR7 (4.2) : Récupérabilité d'une base illisible — écran de récupération avec avertissement explicite de perte de données en cas de base corrompue ou migration avortée, jamais d'écran vide bloquant.

NFR8 (4.3 Accessibilité et Ergonomie) : Cibles tactiles minimum 44x44px.

NFR9 (4.3) : Accessibilité visuelle — contrastes conformes, support du Dynamic Type.

NFR10 (4.3) : Robustesse des interactions tactiles — gestes complexes (swipe, drag & drop) ne doivent pas interférer avec les actions de base (clic, coche).

Total NFRs: 10

### Additional Requirements

- **Hors périmètre explicite (section 5)** : Pas d'intégration calendrier natif (lecture/écriture), pas de widgets natifs d'écran d'accueil.
- **Contrainte de conception** : Pas de récurrence complexe ni d'heures de début/limite strictes (choix délibéré de simplicité — "amnésie bienveillante").
- **Contrainte produit** : Le niveau de priorité par défaut doit être "Vraiment pas obligé" pour réduire la pression ressentie par l'utilisateur.

### PRD Completeness Assessment

Le PRD est clair et cohérent sur la vision produit et les fonctionnalités cœur. Points d'attention :
- Absence de numérotation FR/NFR native dans le document — renumérotation effectuée pour cette évaluation, à harmoniser si le PRD est mis à jour.
- La section "Hors périmètre" (5) est placée avant la section 4 (NFR) dans le document, ce qui est un simple souci d'ordre de présentation, sans impact sur le fond.
- Le NFR7 (récupération de base corrompue) est une exigence de sécurité/fiabilité relativement pointue — sa couverture par les epics doit être vérifiée avec attention à l'étape suivante.

## Epic Coverage Validation

Note méthodologique : `epics.md` contient sa propre "Requirements Inventory" (FR1-FR14, NFR1-NFR9, AR1-AR5, UX-DR1-6), avec une numérotation différente de celle établie à l'étape précédente à partir du texte brut du PRD. La comparaison ci-dessous est donc faite par **contenu**, pas par numéro.

### Coverage Matrix

| FR (PRD, cette évaluation) | Contenu | Couverture epics.md | Statut |
| --- | --- | --- | --- |
| FR1 | Création sans friction (mitraillette) | epics FR1 → Epic 1 / Story 1.1 | ✓ Couvert |
| FR2 | Enrichissement à la carte | epics FR2 → Epic 1 / Story 1.3 | ✓ Couvert |
| FR3 | Enrichissement contextuel au report | epics FR3 → Epic 3 / Story 3.3 | ✓ Couvert |
| FR4 | Journées types | epics FR4 → Epic 2 / Story 2.1 | ✓ Couvert |
| FR5 | Plages horaires typées | epics FR5 → Epic 2 / Story 2.1 | ✓ Couvert |
| FR6 | Fiche tâche (catégorie, priorité) | epics FR6 (catégorisation) + FR8 (priorité) → Epic 1 / Story 1.3 | ✓ Couvert |
| FR7 | Prérequis simplifiés (checklist) | epics FR7 → Epic 1 / Story 1.4 | ✓ Couvert |
| FR8 | 3 niveaux de priorité | epics FR8 → Epic 1 / Story 1.3 | ✓ Couvert |
| FR9 | Saut de cycle | epics FR9 → Epic 3 / Story 3.2 | ✓ Couvert |
| FR10 | Moteur de suggestion | epics FR10 → Epic 4 / Story 4.2 | ✓ Couvert |
| FR11 | Vue Hebdomadaire | epics FR12 (fusionné avec export) → Epic 4 / Story 4.1 | ✓ Couvert |
| FR12 | Export PDF/Impression | epics FR12 (fusionné) → Epic 4 / Story 4.1 | ✓ Couvert |
| FR13 | Fonctionnement hors-ligne | epics NFR2 (reclassé NFR) → couvert transversalement + Story 4.4 (PWA) | ✓ Couvert |
| FR14 | Drag & Drop | epics FR14 → Epic 3 / Story 3.1 | ✓ Couvert |
| FR15 | Swipe-to-edit | epics FR14 (fusionné) → Epic 3 / Story 3.1 | ✓ Couvert |

| NFR (PRD, cette évaluation) | Contenu | Couverture epics.md | Statut |
| --- | --- | --- | --- |
| NFR1 | PWA responsive | epics NFR1 → Story 4.4 (Intégration PWA) | ✓ Couvert |
| NFR2 | Compat navigateurs | epics NFR3 → transversal (non lié à une story dédiée) | ✓ Couvert (transversal) |
| NFR3 | Stockage local exclusif / hors-ligne | epics NFR2 → transversal + Story 4.4 | ✓ Couvert |
| NFR4 | Export JSON | epics NFR4 → Story 4.3 (Sécurité et Sauvegarde) | ✓ Couvert |
| NFR5 | Import/restauration JSON | epics NFR4 (fusionné) → Story 4.3 | ✓ Couvert |
| NFR6 | Fiabilité écritures locales (conditions de course) | epics NFR8 → Story 4.7 (Fiabilisation) | ✓ Couvert |
| NFR7 | Récupérabilité base corrompue | epics NFR7 → Story 4.5 | ✓ Couvert |
| NFR8 | Hitboxes 44x44px | epics NFR5 → transversal (UX-DR, non lié à une story dédiée) | ✓ Couvert (transversal) |
| NFR9 | Accessibilité visuelle (contrastes, Dynamic Type) | epics NFR6 → transversal | ✓ Couvert (transversal) |
| NFR10 | Robustesse interactions tactiles | epics NFR9 → Story 4.7 | ✓ Couvert |

### Missing Requirements

Aucune exigence fonctionnelle ou non-fonctionnelle du PRD non couverte dans `epics.md`.

**Observation mineure (non bloquante) :** Dans la section "Epic List" (résumé haut niveau) de `epics.md`, la ligne "**NFRs covered**" de l'Epic 4 ne mentionne que NFR7/NFR8/NFR9, alors que les Stories 4.3 et 4.4 de ce même epic couvrent explicitement NFR4 (export/import JSON) et NFR1 (PWA). C'est une incohérence de synthèse dans le résumé d'epic, sans impact sur la couverture réelle au niveau story — mais à corriger si `epics.md` est retouché, pour la lisibilité.

### Coverage Statistics

- Total PRD FRs (cette évaluation) : 15
- FRs couverts dans epics.md : 15
- Couverture FR : 100%
- Total PRD NFRs (cette évaluation) : 10
- NFRs couverts dans epics.md : 10
- Couverture NFR : 100%

## UX Alignment Assessment

### UX Document Status

**Trouvé** — deux fichiers : `DESIGN.md` (tokens visuels, composants) et `EXPERIENCE.md` (IA, tons, patterns d'interaction, flows).

### UX ↔ PRD Alignment

- Architecture de l'information (4 onglets : Aujourd'hui, Semaine, Dépôt, Configuration) cohérente avec les fonctionnalités cœur du PRD (3.2, 3.6, 3.1, 4.2).
- Palette "Zen" sans rouge d'alerte, ton bienveillant ("Remis à plus tard" plutôt que "Échec") : cohérent avec le postulat central du PRD (§1, Amnésie Bienveillante).
- "Bouton Magique" (EXPERIENCE.md §4) correspond bien au Moteur de suggestion du PRD (3.5 / FR10).
- Onboarding par pré-remplissage (EXPERIENCE.md §5) correspond à la contrainte PRD implicite de ne jamais laisser un écran vide au premier lancement — bien repris dans epics.md (UX-DR6, Story 2.3).

**Écarts identifiés :**

1. **Vue "Aérée" vs "Dense" (DESIGN.md §4, Layout & Spacing)** — ce toggle de densité n'apparaît nulle part ailleurs : ni dans le PRD, ni dans `epics.md` (UX-DR1 à UX-DR6), ni dans aucune story. C'est une exigence UX orpheline, sans traçabilité vers une story d'implémentation. À clarifier avec Sylvain : fonctionnalité toujours souhaitée (et donc à ajouter comme story), ou abandonnée/reportée ?

2. **Flow 1 (EXPERIENCE.md §8) vs Story 3.3 (déjà implémentée)** — le flow narratif décrit une interaction active : l'utilisateur clique sur la tâche et l'application lui **demande explicitement** "Voulez-vous lui donner une catégorie ?" (dialogue/prompt). L'AC de la Story 3.3 (déjà `done`) décrit un comportement plus passif : "l'interface me suggère **discrètement**, via un indicateur visuel". Il s'agit potentiellement d'une simplification volontaire lors de l'implémentation (cohérente avec l'esprit "jamais intrusif" de DESIGN.md §8 Don't), mais c'est une divergence documentaire entre le flow UX de référence et le comportement livré — à documenter comme choix assumé si confirmé, plutôt que laisser le flow narratif obsolète.

### UX ↔ Architecture Alignment

- Le modèle de données (`TASK`, `TIME_BLOCK`, `CATEGORY`, `DAY_TEMPLATE`, `PLANNED_DAY`) supporte correctement les patterns UX : checklist JSON dans `TASK` pour le compteur "0/2 étapes" (EXPERIENCE.md §4), `categoryId` sur `TIME_BLOCK` pour la teinte pastel par catégorie (DESIGN.md §7).
- AD-7 (concurrence/écriture) couvre bien le pattern "mitraillette" décrit dans EXPERIENCE.md §4.
- Le report du PWA/Service Worker à l'Epic 4 (section "Deferred" de l'architecture) est cohérent avec Story 4.4 (Intégration PWA), déjà planifiée en backlog.
- Aucun champ de modèle de données ne porte la préférence de densité "Aérée/Dense" — cohérent avec l'écart n°1 ci-dessus (probablement un simple state UI local, non persistant, donc pas d'impact architecture si confirmé mineur).

### Warnings

- Écart n°1 (densité Aérée/Dense) mérite clarification produit avant que l'implémentation d'Epic 4 ne se termine, pour ne pas la perdre silencieusement.
- Écart n°2 est une divergence mineure entre documentation UX et comportement livré ; recommandé de mettre à jour EXPERIENCE.md pour refléter le comportement réel, ou de rouvrir la story si le comportement "actif" était réellement voulu.

## Epic Quality Review

### Epic Structure Validation

| Epic | Valeur utilisateur | Indépendance | Verdict |
| --- | --- | --- | --- |
| Epic 1 — L'Inbox et le Vidage de tête | Claire (saisie sans friction) | Autonome | ✓ Conforme |
| Epic 2 — La Structure du temps | Claire (routines, planification) | Dépend uniquement d'Epic 1 (Inbox) — dépendance arrière, licite | ✓ Conforme |
| Epic 3 — Le Moteur d'Amnésie Bienveillante | Claire (pas de culpabilité) | Dépend d'Epic 1 & 2 — dépendance arrière, licite | ✓ Conforme |
| Epic 4 — Vue d'Ensemble, Suggestions et Sauvegardes | Hétérogène : mélange vue semaine, suggestions, sauvegarde JSON, PWA, récupération DB, CI/CD et robustesse tactile sous un même intitulé | Dépend d'Epic 1-3 — dépendance arrière, licite | 🟡 Portée large — cohésion du titre discutable (voir ci-dessous) |

Aucune dépendance en avant (forward dependency) détectée entre epics : chaque epic ne s'appuie que sur les epics précédents.

### Story Quality Assessment

#### 🔴 Violations Critiques

Aucune violation critique (pas de story de taille "epic", pas de dépendance en avant cassant l'indépendance des stories).

#### 🟠 Problèmes Majeurs

1. **Story 1.2 — "Environnement de Test Local (Devcontainer & Docker-compose)"** (déjà `done`) : rédigée du point de vue "Développeur", pas de l'utilisateur final. C'est un jalon technique classique (setup infra), pas une valeur utilisateur. Toléré en pratique pour une story d'amorçage technique de projet greenfield, mais à noter comme écart aux bonnes pratiques — sans action corrective nécessaire puisque déjà livrée.

2. **Story 4.6 — "Déploiement Continu (CI/CD GitHub Pages)"** (`backlog`) : même travers — "As a Utilisateur, I want que la dernière version soit toujours disponible..." habille un jalon technique (CI/CD) en story utilisateur. La valeur utilisateur est réelle mais indirecte. Recommandation : soit assumer qu'il s'agit d'une story technique (persona "Mainteneur/Développeur" plutôt que "Utilisateur"), soit la fusionner avec Story 4.4 (PWA) si l'objectif est de livrer en continu l'expérience installable.

3. **Story 4.3 — "Sécurité et Sauvegarde (Import/Export JSON)"** (`ready-for-dev`) : les AC ne couvrent que le chemin heureux de la restauration ("avec un fichier `.json` valide"). Aucun critère d'acceptation pour un fichier invalide/corrompu/mal formé lors de l'import — alors que NFR7 (récupération de base corrompue, Story 4.5) montre que l'équipe se soucie déjà de ce type de robustesse. **Recommandation :** ajouter un AC explicite du type "Given un fichier .json invalide ou corrompu / When je tente de le restaurer / Then l'import est rejeté avec un message clair, sans toucher à la base existante."

4. **Story 4.7 — "Fiabilisation des Écritures et Robustesse Tactile"** (`backlog`) : la story empile 3 scénarios Given/When/Then largement indépendants (saisie mitraillette dupliquée, édition concurrente catégorie/priorité, conflit swipe/clic) touchant 3 surfaces différentes du code (Story 1.1, Story 1.3, Story 3.1). C'est une story de type "hardening" transverse difficile à dimensionner et à compléter atomiquement. **Recommandation :** envisager de la scinder en sous-stories ciblées par surface si sa taille s'avère trop importante à l'implémentation, ou au minimum prioriser/livrer les 3 blocs indépendamment pendant le dev.

#### 🟡 Concerns Mineurs

- **Story 4.4 — Intégration PWA et Hors-ligne** : AC ne couvre que le chemin heureux (manifeste détecté, Service Worker actif). Pas de critère pour un échec d'enregistrement du Service Worker (navigateur non compatible, erreur réseau au premier chargement). Mineur car dégradation gracieuse implicite (l'app reste utilisable sans SW), mais à clarifier.
- **Titre de l'Epic 4** trop large (voir tableau ci-dessus) — purement cosmétique, sans impact sur la faisabilité technique.

### Dependency Analysis

- **Intra-epic** : aucune dépendance en avant détectée dans les 4 epics. Toutes les références explicites à d'autres stories (ex : Story 4.7 → Story 1.1, 1.3, 3.1) pointent vers des stories antérieures déjà `done`.
- **Création des tables/entités** : conforme — `TASK` créée dès Epic 1 (Story 1.1), `DAY_TEMPLATE`/`TIME_BLOCK` créées dès Epic 2 (Story 2.1), pas de création anticipée de toutes les tables dès la Story 1.1.

### Special Implementation Checks

- **Starter Template (AR1)** : l'architecture mentionne un starter React + Vite + Vanilla CSS (AR1), mais aucune story dédiée "Set up initial project from starter template" — l'amorçage est mentionné en incise dans l'AC de Story 1.1 plutôt qu'en story explicite. Écart mineur de forme (déjà livré), sans impact puisque le projet est fonctionnel.
- **Environnement Dev / CI-CD précoce** : l'environnement de dev est bien mis en place tôt (Story 1.2), mais le CI/CD (Story 4.6) est repoussé en toute fin de roadmap plutôt qu'en amont — choix assumé et documenté (AR5 dans Epic 4), cohérent avec une approche "on branche le déploiement une fois le produit stabilisé".

### Compliance Checklist (synthèse)

- [x] Chaque epic délivre une valeur utilisateur (à la nuance près de la portée large d'Epic 4)
- [x] Chaque epic peut fonctionner indépendamment des epics futurs
- [x] Stories globalement bien dimensionnées, sauf Story 4.7 (transverse, à surveiller)
- [x] Aucune dépendance en avant
- [x] Tables créées au fil de l'eau, pas toutes en amont
- [ ] Critères d'acceptation complets pour tous les cas d'erreur — **manquant sur Story 4.3** (import invalide) et **mineur sur Story 4.4** (échec SW)
- [x] Traçabilité vers les FR maintenue (cf. Epic Coverage Validation)

## Summary and Recommendations

### Overall Readiness Status

**READY** — Aucun problème critique ou bloquant. Le PRD, l'architecture, l'UX et les epics/stories sont alignés et couvrent l'intégralité des exigences. Les 4 items relevés sont des améliorations de qualité à traiter avant/pendant le développement des stories concernées, pas des obstacles à la poursuite d'Epic 4.

### Critical Issues Requiring Immediate Action

Aucune. Aucune exigence PRD non couverte, aucune dépendance en avant, aucun epic techniquement invalide.

### Recommended Next Steps

1. **Avant `bmad-create-story` pour la 4.3** : compléter l'AC de Story 4.3 avec un cas d'erreur explicite pour un fichier `.json` invalide/corrompu lors de la restauration (cf. Epic Quality Review).
2. **Clarifier avec Sylvain** le statut du toggle de densité "Aérée/Dense" (DESIGN.md) — story orpheline à créer, ou à abandonner formellement (cf. UX Alignment).
3. **Décision produit** sur l'écart Flow 1 / Story 3.3 (prompt actif vs indicateur passif) — mettre à jour EXPERIENCE.md pour refléter le comportement livré, sauf si le comportement actif est encore désiré pour une itération future.
4. **Au moment d'attaquer Story 4.7** : envisager un découpage en sous-stories par surface (saisie mitraillette / édition concurrente / swipe-clic) si sa taille s'avère trop grande pour une seule session de dev.
5. **Correction cosmétique optionnelle** : aligner le résumé "NFRs covered" de l'Epic 4 dans `epics.md` avec la couverture réelle (ajouter NFR1, NFR4).

### Final Note

Cette évaluation a identifié 6 observations (0 critique, 4 majeures, 2 mineures) réparties sur la couverture epics (1 observation cosmétique), l'alignement UX (2 écarts) et la qualité des stories (3 observations : Story 4.3, Story 4.6, Story 4.7). Aucune ne bloque la poursuite du développement d'Epic 4 ; elles sont fournies pour affiner les artefacts avant/pendant l'implémentation des stories restantes (4.3 à 4.7).

---
**Date :** 2026-07-09
**Évaluateur :** Claude (Product Manager persona, workflow bmad-check-implementation-readiness)
