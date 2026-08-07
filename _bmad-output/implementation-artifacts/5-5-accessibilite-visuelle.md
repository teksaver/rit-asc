---
baseline_commit: 62a89f9898e9b5083f4fb6a3576cd30ba397ecae
---

# Story 5.5: Accessibilité Visuelle (Contrastes & Dynamic Type)

**Status:** in-progress
**Epic:** 5 - Refonte de la Planification (Issues #4 & #5)
**Story ID:** 5.5

## Story Foundation
**As a** Utilisateur
**I want** que les textes restent lisibles quels que soient mes réglages de contraste ou de taille de police
**So that** l'application reste utilisable si ma vue se fatigue ou si j'ajuste l'affichage de mon téléphone.

### Acceptance Criteria
- **Given** les feuilles de style de l'application **Then** les couleurs de texte respectent un ratio de contraste conforme WCAG AA sur leurs fonds respectifs.
- **Given** un réglage de taille de police système modifié (Dynamic Type / zoom navigateur) **When** l'utilisateur l'augmente **Then** le texte de l'application s'agrandit en conséquence, sans rupture de mise en page ni troncature.
- Les tailles de police sont exprimées en unités relatives (`rem`/`em`), pas en `px` fixes, pour hériter du réglage système.

## Tasks / Subtasks
- [x] Auditer tous les fichiers `.css` du projet pour recenser les `font-size`/`line-height` en `px` et les couleurs de `theme.css` à risque de contraste insuffisant (AC1, AC3).
- [x] Convertir les `font-size` de `px` vers `rem` (base 1rem = 16px) dans `src/App.css`, `src/components/TaskCard.css`, `src/components/ConfigurationView.css`, `src/components/WeekView.css`, `src/components/TaskEnrichment.css`, `src/components/PlanningView.css`, `src/components/TodayView.css`, `src/components/ProgressiveInput.css`. Laisser en `px` les dimensions non-typographiques (ex: cibles tactiles 44x44px, NFR5). (AC3)
- [x] Corriger dans `src/styles/theme.css` les couleurs dont le ratio de contraste texte est inférieur à 4.5:1 sur leurs fonds d'usage réels (AC1).
- [x] Vérifier l'absence de troncature/rupture de mise en page dans les CSS impactés (pas de `overflow: hidden` + `white-space: nowrap` sur des conteneurs de texte) (AC2).
- [x] Lancer la suite de tests (Vitest), le lint (oxlint) et le build (`vite build`) pour valider l'absence de régression.
- [x] Vérification manuelle navigateur (zoom / Dynamic Type simulé + contraste) et documentation des résultats dans le Dev Agent Record.

## Developer Context

### Technical Requirements
- Convertir toutes les tailles de polices (`font-size`), line-heights, et autres dimensions textuelles pertinentes dans tous les fichiers `.css` de `px` à `rem` ou `em` (base typique: 1rem = 16px).
- S'assurer que les couleurs (définies dans `src/styles/theme.css` ou autres) ont un contraste suffisant (min 4.5:1 pour le texte normal).
- Adapter les conteneurs pour éviter la troncature du texte lorsque celui-ci est agrandi.

### Architecture Compliance
- Respect de la **Contrainte 8 (Accessibilité visuelle)** du `SPEC.md` global.
- Respect du **NFR8** (Dynamic Type et WCAG AA).
- Respect des composants Vanilla CSS mentionnés dans l'architecture locale.

### Files to Modify
Cette story touchera essentiellement les feuilles de style de l'application. Les fichiers suivants ont été identifiés comme utilisant actuellement des valeurs en pixels (`px`) potentiellement pour les polices :
- `src/App.css`
- `src/styles/theme.css`
- `src/components/ConfigurationView.css`
- `src/components/PlanningView.css`
- `src/components/ProgressiveInput.css`
- `src/components/TaskCard.css`
- `src/components/TaskEnrichment.css`
- `src/components/TodayView.css`
- `src/components/WeekView.css`

*Vérifier chaque fichier et convertir `font-size` et `line-height` de `px` en `rem` (1rem = 16px).*

### Testing Requirements
- **Vérification du contraste** : Utiliser un outil (comme Chrome DevTools) pour vérifier les contrastes entre textes et arrière-plans.
- **Vérification du zoom** : Utiliser les fonctionnalités de zoom de navigateur ou de modification de la taille du texte du système d'exploitation pour confirmer que les conteneurs s'adaptent (overflow visible, pas de texte caché).

### Project Context
- **Epic** : Epic 5
- **Priorité** : Niveau 2 (Majeur) d'après l'analyse des NFRs
- **Document source** : `epics.md` / `EXPERIENCE.md` (§7 Accessibility Floor)

---
*Ultimate context engine analysis completed - comprehensive developer guide created.*

## Dev Agent Record

### Implementation Plan
- **Conversion `px→rem`** : script ponctuel (non commité) appliquant `rem = px/16` sur toutes les déclarations `font-size: Npx;` des 8 fichiers listés dans "Files to Modify" (63 occurrences converties : `1.5rem`, `1.25rem`, `1.125rem`, `1rem`, `0.875rem`, `0.8125rem`, `0.75rem`). Aucune `line-height` en `px` n'a été trouvée dans le projet (rien à convertir sur cet axe). Les dimensions non-typographiques (cibles tactiles 44x44px, tailles de checkbox 18px/8px — NFR5) sont volontairement laissées en `px` : ce sont des tailles de contrôle fixes, pas du texte, et NFR5 exige explicitement une taille tactile minimale absolue indépendante du réglage de police système.
- **Audit de contraste (AC1)** : calcul du ratio WCAG (formule officielle de luminance relative) pour chaque paire couleur de texte / fond réellement utilisée dans les CSS (pas seulement les valeurs de `theme.css` isolées). Trois violations réelles trouvées et corrigées **dans `theme.css`** (seule source de vérité de ces couleurs, réutilisée pour texte ET bordures/fonds ailleurs — corriger la variable corrige tous les usages en un seul endroit) :
  - `--color-accent` `#6366F1` → `#4F46E5` : 4.47:1 → 6.29:1. Insuffisant pour le texte accent (`.task-card__edit-button--stagnant`, `.week-view__day-template`) et pour le texte blanc sur fond accent des boutons primaires (`background: var(--color-accent); color: var(--color-surface)`, ~15 usages) — la même paire de couleurs inversée donne le même ratio.
  - `--color-success` `#10B981` → `#047857` : 2.54:1 → 5.48:1. Le message de succès de sauvegarde (`.configuration-view__success`) était très en dessous du seuil AA.
  - `--color-text-secondary` `#6B7280` → `#4B5563` : sur fond blanc/`--color-background` le ratio (4.84:1 / 4.63:1) passait de justesse, mais sur fond `--color-muted` (utilisé par `.task-card__tag`, un badge de catégorie bien visible) il tombait à 3.90:1 — sous le seuil. Le nouveau gris (Tailwind gray-600) donne 7.56:1/7.23:1/6.10:1 sur les trois fonds, avec de la marge.
  - Aucune modification du rouge/vert d'alerte n'a été nécessaire : la palette ne contient pas de couleur d'alerte rouge (cohérent avec la contrainte "Zen" du projet), et les nouvelles teintes restent dans la même famille (indigo/émeraude/gris), donc pas de changement de branding perceptible, juste plus de contraste.
- **AC2 (pas de troncature au zoom)** : recherche de `text-overflow`, `white-space: nowrap` et `overflow: hidden` combinés à un conteneur de texte — aucune occurrence dans tout le projet. Le seul `max-height` fixe (`.week-view__depot-dialog`, `80vh`) utilise `overflow-y: auto` (défilement, pas troncature), donc hors de portée du risque AC2.

### Debug Log
- `npm run test` (Vitest, suite complète) : 190 tests passent (17 fichiers), aucune régression suite aux changements CSS.
- `npm run lint` (oxlint) : aucune erreur.
- `npm run build` (`vite build`) : build de production OK (bundle CSS 27.01 kB, PWA générée sans erreur).
- Note d'environnement (sans lien avec cette story) : `npm run test`/`dev` échouaient initialement (`Cannot find package '@vitejs/plugin-basic-ssl'`) car cette dépendance, déjà déclarée dans `package.json`/`package-lock.json` depuis un commit antérieur (outillage HTTPS LAN, épic 5), n'était pas installée dans `node_modules` local. Résolu par `npm install` (resynchronisation avec le lockfile existant, aucune nouvelle dépendance ajoutée).
- Vérification navigateur réelle (Playwright headless, `npx --no-install playwright`, déjà en cache local depuis la story 5.2 — aucune nouvelle dépendance ajoutée) sur `npm run dev` :
  - Desktop (1280×900) et Mobile (390×844), à 1x et avec la racine `<html>` forcée à `font-size: 32px` (simulation d'un zoom/Dynamic Type à 200%) : `.app__title` passe de 24px→48px, `.task-card__title` de 16px→32px — confirme que la conversion `rem` propage bien l'agrandissement depuis la racine. Aucune erreur console, aucun texte tronqué/masqué (`overflow:hidden` + débordement de contenu) détecté par script sur les 4 combinaisons testées.
  - Capture d'écran desktop 200% : le texte d'une tâche du Dépôt s'agrandit et passe sur 2 lignes, la carte grandit en hauteur en conséquence, aucune coupure.
  - Capture d'écran mobile 200% : même comportement, le texte s'enroule sur 5 lignes sans être coupé.
  - **Constat pré-existant, hors périmètre** : à 390px de large, la barre d'onglets ("Aujourd'hui"…"Planification") déborde légèrement du viewport (`scrollWidth` 543px) **même sans zoom** — vérifié identique sur le commit de base (`62a89f9`) avant tout changement de cette story, donc non introduit ni aggravé par la conversion `rem`. Documenté dans `deferred-work.md` plutôt que corrigé (relève probablement de la Story 5.6/NFR2, pas de NFR8).

### Completion Notes
- AC1 (contraste WCAG AA) : couvert — 3 violations réelles identifiées par calcul de luminance relative (formule WCAG) et corrigées dans `theme.css` (`--color-accent`, `--color-success`, `--color-text-secondary`), toutes les combinaisons texte/fond utilisées dans le code repassent au-dessus de 4.5:1.
- AC2 (agrandissement sans rupture) : couvert — vérifié par calcul (`px→rem` correctement propagé) et par vérification navigateur réelle (Playwright, simulation de zoom 200% desktop + mobile), aucune troncature/rupture observée.
- AC3 (unités relatives) : couvert — 63 déclarations `font-size` converties de `px` vers `rem` dans les 8 fichiers ciblés ; aucune `line-height` en `px` n'existait dans le projet. Les dimensions de contrôle non-typographiques (44x44px NFR5) restent volontairement en `px`.
- Aucune nouvelle dépendance npm ajoutée (Playwright utilisé en ad hoc depuis le cache `npx` local, comme en story 5.2 ; `@vitejs/plugin-basic-ssl` déjà présent dans le lockfile, seulement réinstallé).
- Un gap pré-existant sans lien avec cette story (débordement horizontal de la barre d'onglets à 390px de large, avant même tout zoom) a été identifié pendant la vérification et documenté dans `deferred-work.md` plutôt que corrigé, pour ne pas élargir le périmètre de cette story.

## File List
- `src/App.css` (modifié — `px→rem`)
- `src/components/TaskCard.css` (modifié — `px→rem`)
- `src/components/ConfigurationView.css` (modifié — `px→rem`)
- `src/components/WeekView.css` (modifié — `px→rem`)
- `src/components/TaskEnrichment.css` (modifié — `px→rem`)
- `src/components/PlanningView.css` (modifié — `px→rem`)
- `src/components/TodayView.css` (modifié — `px→rem`)
- `src/components/ProgressiveInput.css` (modifié — `px→rem`)
- `src/styles/theme.css` (modifié — couleurs de contraste `--color-accent`/`--color-success`/`--color-text-secondary`)
- `_bmad-output/implementation-artifacts/deferred-work.md` (modifié — ajout du constat pré-existant de débordement de la barre d'onglets)

## Change Log
- 2026-08-07 : Conversion de 63 `font-size` en `px` vers `rem` (base 16px) dans 8 fichiers CSS ; correction de 3 couleurs de `theme.css` (`--color-accent`, `--color-success`, `--color-text-secondary`) pour atteindre un ratio de contraste WCAG AA ≥4.5:1 sur leurs fonds d'usage réels ; vérification navigateur réelle (Playwright) du comportement au zoom 200% desktop/mobile, aucune troncature constatée. Story 5.5 passée en statut "review".

### Review Findings
- [ ] [Review][Patch] Contraste des états interactifs et mode sombre — L'audit de contraste a ignoré les états interactifs (hover, active, focus) et l'impact potentiel sur le mode sombre en assombrissant les couleurs.
- [ ] [Review][Patch] Variable CSS invalide pour font-weight [src/components/TaskEnrichment.css]
- [x] [Review][Defer] L'application possède 5 onglets au lieu de 4 [src/App.jsx] — deferred, pre-existing
