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

### Round de correctifs des findings de revue (2026-08-07) — `spec-5-5-corrections-findings-revue.md`

**Méthode.** L'audit initial de la story n'avait porté que sur les états **au repos**. Ce round complète l'audit sur les états interactifs (survol, focus, désactivé) et les animations d'opacité, **par calcul** — formule WCAG de luminance relative appliquée aux couleurs *effectivement rendues*, jamais à l'œil ni sur la variable isolée.

Deux pièges de composition ont dicté la méthode :
- **`opacity` crée un groupe de composition** : l'élément entier est peint dans un tampon puis fondu sur ce qu'il y a derrière, donc **son fond propre s'atténue avec son contenu**. C'est ce qui rend le pulse stagnant *pire au survol* (2.26:1) qu'au repos (2.54:1), alors que le fond de survol est pourtant plus foncé — l'intuition inverse est fausse, seul le calcul le montre.
- **`filter: brightness(n)`** assombrit texte **et** fond simultanément : le ratio doit être recalculé sur les deux couleurs assombries, pas sur la seule couleur d'avant-plan.

**Tableau d'audit des états.** Ratios calculés sur les couleurs effectivement rendues.

| État | Avant-plan → Fond | Ratio | Seuil | Verdict |
|---|---|---|---|---|
| Onglet actif (`#FFFFFF`→`#4F46E5`) / inactif (`#4B5563`→`#E5E7EB`) | — | 6.29 / 6.10 | 4.5 | OK |
| Survol nav+today, `filter: brightness(.95)` | `#1D2734`→`#DADBDF` | 10.90 | 4.5 | OK |
| Survol export, `filter: brightness(.92)` | `#EBEBEB`→`#4940D3` | 5.96 | 4.5 | OK |
| Survol icône édition → muted (icône vs son fond) | `#4B5563`→`#E5E7EB` | 6.10 | 3 | OK |
| Survol icône stagnante → muted | `#4F46E5`→`#E5E7EB` | 5.08 | 3 | OK |
| Outlines de focus (surface / background / muted / champ) | accent | 5.08 – 6.29 | 3 | OK |
| Focus ProgressiveInput (bordure accent vs bordure au repos) | `#4F46E5`→`#E5E7EB` | 5.08 | 3 | OK |
| Zones de dépôt `--drag-over` (libellé, modèle, vide) | sur `#E5E7EB` | 5.08 – 6.10 | 4.5 / 3 | OK |
| Étiquettes de catégorie sur les 7 pastels | `#1F2937` | 9.84 – 12.94 | 4.5 | OK |
| **Pulse stagnant à 55 %, au repos** | `#9E99F1`→`#FFFFFF` | **2.54** | 3 | **FAIL → corrigé** |
| **Pulse stagnant à 55 %, pendant le survol** | `#9E99F1`→`#F1F2F4` | **2.26** | 3 | **FAIL → corrigé** |
| **Bordure du bouton fantôme, au repos** | `#E5E7EB`→`#F9FAFB` | **1.18** | 3 | **FAIL → corrigé** |
| **Bordure du bouton fantôme, bloc `--drag-over`** | `#E5E7EB`→`#E5E7EB` | **1.00** | 3 | **FAIL → corrigé** |
| `:disabled` (`opacity` .4 / .6) | divers | 2.18 – 2.81 | — | Exempté WCAG |

**Après correction :** pulse remonté à 75 % → **3.78:1** au repos et **3.23:1** au survol ; bordure fantôme passée à `--color-border-strong` (`#6B7280`) → **4.63:1** au repos et **3.90:1** en `--drag-over`. Tous ≥ 3:1. Le plancher `.70` avait été écarté : il ne remontait qu'à 2.93:1 au survol, toujours sous le seuil. Le battement reste perceptible (objectif : atténuer le clignotement, pas supprimer le signal).

**Verdict « mode sombre » : sans objet.** Le volet mode sombre du finding ne s'applique pas — le projet ne contient ni `prefers-color-scheme`, ni `color-scheme`, ni thème alternatif. En introduire un est explicitement hors périmètre (aucune story ne le porte). Consigné dans `deferred-work.md`.

**Corrections appliquées (6) :**
- `src/components/TaskEnrichment.css:97` — `var(--font-medium)` → `var(--font-weight-medium)`. Seule référence `var()` invalide du projet ; la déclaration était silencieusement ignorée et le message d'erreur retombait au poids normal, alors que la hiérarchie du design repose sur la taille et le poids (la palette Zen interdisant le rouge d'alerte).
- `src/components/TaskCard.css:81` — plancher de `@keyframes task-card-stagnant-pulse` remonté de `.55` à `.75`. Le bloc `@media (prefers-reduced-motion: reduce)` voisin (l. 91-99) est déjà correct et n'a pas été touché.
- `src/styles/theme.css:10` — ajout de `--color-border-strong: #6B7280` (bloc `/* Colors */`). Ajout **additif** : aucune valeur existante modifiée.
- `src/components/TodayView.css:133` — bordure du bouton fantôme `var(--color-muted)` → `var(--color-border-strong)`. Elle disparaissait totalement (1.00:1) pendant un glisser, état où elle sert justement de cible.
- `src/components/ProgressiveInput.css:29` — halo de focus figé `rgba(99, 102, 241, .15)` → `var(--shadow-focus-halo)` (nouvelle variable, **dérivée** de `--color-accent` par `color-mix`). Voir la déviation ci-dessous.
- **Bonus cohérence** — `src/components/TaskCard.css:39` : `0 16px 32px rgba(31, 41, 55, 0.25)` → `var(--shadow-card-dragging)` (nouvelle variable). `rgba(31,41,55,…)` correspond à `--color-text-primary` **à sa valeur courante** : ce n'était pas une valeur périmée, juste une centralisation. C'était le dernier littéral de couleur **des fichiers CSS** ; le grep, qui porte sur `src/**/*.css`, en rend désormais zéro. **Portée à ne pas surestimer** (précisé après revue) : sept couleurs de catégorie vivent en JS et échappent donc à ce contrôle — `PASTEL_PALETTE` [`src/components/TaskEnrichment.jsx:7`] et les graines d'onboarding [`src/services/onboarding.js:4-6`]. Elles sont conformes (9.84–12.94:1 sous `#1F2937`) mais non garanties : voir `deferred-work.md`.

**Déviation assumée par rapport à la tâche de la spec (halo de focus).** La tâche écrit littéralement `rgba(79, 70, 229, .15)` dans `ProgressiveInput.css`, mais la contrainte **Always** du même document interdit tout littéral de couleur dans un CSS de composant. Résolu en suivant le précédent existant de `theme.css` — `--shadow-card: 0 8px 24px rgba(31, 41, 55, 0.1)`, une ombre complète stockée en variable : la valeur exacte demandée est portée par `--shadow-focus-halo` et le composant ne fait que la référencer. L'**intention** de la tâche est intégralement satisfaite (resynchroniser le halo sur l'accent courant `#4F46E5`, l'ancienne valeur `rgba(99,102,241,…)` étant l'accent d'avant la 5.5) **et** la contrainte est respectée.

**Vérification (sortie réelle) :**
- `npm run test` : **17 fichiers / 190 tests passés** — aucune régression.
- `npm run lint` (oxlint) : **exit 0, aucune erreur**.
- `npm run build` : **build OK en 176 ms** (CSS 27.15 kB / gzip 3.77 kB, JS 401.65 kB / gzip 121.44 kB), **PWA générée sans erreur** (`generateSW`, 9 entrées précachées, 419.60 KiB).
- Script de détection des `var()` pointant vers une variable non définie sur `src/**/*.css` (11 fichiers, 24 variables définies) : **0 référence invalide**.
- Grep des littéraux de couleur (`#hex` / `rgb(a)`) hors `src/styles/theme.css` : **0 occurrence**.

### Revue adverse du round de correctifs (2026-08-07) — 2 relecteurs indépendants

Deux relectures sans contexte préalable (Blind Hunter, Edge Case Hunter) ont produit 25 findings, dédupliqués à 16. Toutes leurs affirmations factuelles ont été revérifiées avant arbitrage.

**Corrigé à la suite de la revue :**
- **Le correctif du halo reproduisait le défaut qu'il réparait.** `--shadow-focus-ring` recopiait les canaux de `--color-accent` — exactement la copie figée qui s'était désynchronisée en 5.5, simplement déplacée dans `theme.css`, c'est-à-dire là où le grep de contrôle ne regarde par construction jamais. Remplacé par `color-mix(in srgb, var(--color-accent) 15%, transparent)` : la dérivation devient réelle. Idem pour `--shadow-card-dragging`.
- **Renommé `--shadow-focus-ring` → `--shadow-focus-halo`.** Le nom promettait un indicateur de focus ; la valeur mesure ≈1.26:1, elle est décorative. L'indicateur réel est la bordure accent (5.08:1). Un commentaire dans `theme.css` l'énonce désormais explicitement.
- **`--color-border-strong` documenté** dans `theme.css` : il n'était appliqué qu'à 1 des 13 bordures candidates, sans règle de choix écrite. Le commentaire précise que `--color-muted` ne convient qu'à une séparation décorative, jamais à la délimitation d'une cible interactive.
- **Deux erreurs de fond dans `deferred-work.md`** (voir la note de correction sur place) : l'exemption WCAG des composants « inactifs » avait été appliquée en bloc à des contrôles en réalité *occupés* pendant une écriture — ce que la Story 5.3 couvre explicitement via son AC `aria-busy` ; et plusieurs écarts avaient été aiguillés vers la Story 5.3 alors que sa charte (`epics.md:210`) est bornée aux états de soumission de la Vue Semaine et de la Configuration. Les y laisser les aurait blanchis : 5.3 se serait close sans les traiter.
- **Revendications de portée resserrées** : « zéro paire sous seuil » ne vaut que pour les états dérivés, et « dernier littéral de couleur » que pour les fichiers CSS.

**Rejeté après vérification :**
- « Seuls 6 pastels existent, plafond ~12.6 » — faux : 7 teintes distinctes sont atteignables (`PASTEL_PALETTE` en compte 6, plus `#D1FAE5` de la catégorie « Pause » créée à l'onboarding). La plage 9.84–12.94 de l'audit est exacte.
- « Le halo ne porte aucun contraste » — exact mais sans objet : le halo est décoratif par conception, l'indicateur est la bordure.
- « Le focus perd `--shadow-card` » — comportement identique avant le round (vérifié sur `012b857`), donc pré-existant et cosmétique.
- « `.task-card__edit-button` n'a aucun indicateur de focus » — la règle ne pose pas `outline: none`, l'anneau du navigateur reste peint. La mesure sous-jacente (1.24:1 pour l'indicateur *auteur*) reste juste et est consignée.

**Nouveaux constats pré-existants versés dans `deferred-work.md` :** 13 bordures de contrôles sous 3:1 (dont `.task-card__checkbox`, contrôle de complétion principal, à 1.24:1) ; absence d'indicateur en mode `forced-colors` ; couleurs de catégorie non validées à la restauration de sauvegarde (`backupService.test.js:72` exerce déjà un rouge `#FCA5A5`) ; absence de tout garde-fou automatisé contre les régressions CSS.

**Non vérifié — demande une confirmation humaine.** Le battement de l'icône « tâche stagnante » passe d'une amplitude de 45 % à 25 %. Les ratios sont établis par calcul, mais « reste perceptible » est un jugement visuel : aucune vérification navigateur n'a été faite sur ce point, contrairement au round initial de la story. À confirmer par le Product Owner.

## File List
- `src/App.css` (modifié — `px→rem`)
- `src/components/TaskCard.css` (modifié — `px→rem`)
- `src/components/ConfigurationView.css` (modifié — `px→rem`)
- `src/components/WeekView.css` (modifié — `px→rem`)
- `src/components/TaskEnrichment.css` (modifié — `px→rem`)
- `src/components/PlanningView.css` (modifié — `px→rem`)
- `src/components/TodayView.css` (modifié — `px→rem`)
- `src/components/ProgressiveInput.css` (modifié — `px→rem`)
- `src/styles/theme.css` (modifié — couleurs de contraste `--color-accent`/`--color-success`/`--color-text-secondary` ; round de correctifs : ajout **additif** de `--color-border-strong`, `--shadow-focus-halo`, `--shadow-card-dragging`, aucune valeur existante modifiée)
- `_bmad-output/implementation-artifacts/deferred-work.md` (modifié — ajout du constat pré-existant de débordement de la barre d'onglets ; round de correctifs : `:disabled` exemptés WCAG, mode sombre sans objet, items relevant de la Story 5.3)
- `src/components/TaskEnrichment.css` (modifié — round de correctifs : `var(--font-medium)` → `var(--font-weight-medium)`, l. 97)
- `src/components/TaskCard.css` (modifié — round de correctifs : plancher du pulse stagnant `.55`→`.75` l. 81 ; ombre de glisser centralisée en `var(--shadow-card-dragging)` l. 39)
- `src/components/TodayView.css` (modifié — round de correctifs : bordure du bouton fantôme en `var(--color-border-strong)`, l. 133)
- `src/components/ProgressiveInput.css` (modifié — round de correctifs : halo de focus en `var(--shadow-focus-halo)`, l. 29)
- `_bmad-output/implementation-artifacts/spec-5-5-corrections-findings-revue.md` (spec source du round de correctifs)

## Change Log
- 2026-08-07 : Conversion de 63 `font-size` en `px` vers `rem` (base 16px) dans 8 fichiers CSS ; correction de 3 couleurs de `theme.css` (`--color-accent`, `--color-success`, `--color-text-secondary`) pour atteindre un ratio de contraste WCAG AA ≥4.5:1 sur leurs fonds d'usage réels ; vérification navigateur réelle (Playwright) du comportement au zoom 200% desktop/mobile, aucune troncature constatée. Story 5.5 passée en statut "review".
- 2026-08-07 (round de correctifs des findings de revue, `spec-5-5-corrections-findings-revue.md`) : audit de contraste complété par calcul sur les **états interactifs** (survol `brightness()`, focus, désactivé) et les **animations d'opacité**, jamais couverts par l'audit initial. 4 paires sous seuil trouvées et corrigées — plancher du pulse stagnant `.55`→`.75` (2.54/2.26 → 3.78/3.23:1) et bordure du bouton fantôme en `--color-border-strong` (1.18/1.00 → 4.63/3.90:1). Correction de la référence `var()` invalide `--font-medium` → `--font-weight-medium` (`TaskEnrichment.css:97`), seule du projet. Halo de focus de `ProgressiveInput` resynchronisé sur l'accent courant `#4F46E5` via la nouvelle `--shadow-focus-halo`, dérivée par `color-mix` (l'ancien `rgba(99,102,241,…)` était l'accent d'avant la 5.5). Dernier littéral de couleur hors `theme.css` centralisé en `--shadow-card-dragging`. Trois variables ajoutées à `theme.css`, **aucune valeur existante modifiée**. Volet « mode sombre » du finding : **sans objet** (ni `prefers-color-scheme`, ni `color-scheme`, ni thème alternatif dans le projet). Écartés et consignés dans `deferred-work.md` : `:disabled` (exemptés WCAG 1.4.3/1.4.11) et items de retour visuel relevant de la Story 5.3. Vérifié : 17 fichiers / 190 tests, oxlint 0 erreur, build + PWA OK, 0 `var()` invalide, 0 littéral de couleur hors `theme.css`. Les deux findings `[Review][Patch]` sont cochés.
- 2026-08-07 (round 2 — revue adverse du round de correctifs) : 2 relecteurs indépendants, 25 findings dédupliqués à 16. Correctifs appliqués : `--shadow-focus-ring` renommé `--shadow-focus-halo` (le nom promettait un indicateur de focus alors que la valeur est décorative à ≈1.26:1) et **dérivé** de `--color-accent` par `color-mix` au lieu d'en recopier les canaux — la copie figée relocalisait le bug de désynchronisation dans `theme.css` au lieu de le supprimer ; `--shadow-card-dragging` dérivé de même ; `--color-border-strong` documenté dans `theme.css` (il n'était appliqué qu'à 1 des 13 bordures candidates, sans règle de choix) ; deux erreurs de fond corrigées dans `deferred-work.md` (exemption WCAG « inactif » appliquée à tort à des contrôles *occupés* pendant une écriture, et écarts aiguillés vers une Story 5.3 dont la charte ne les couvre pas) ; revendications de portée resserrées (« zéro paire sous seuil » ne vaut que pour les états dérivés, « dernier littéral » que pour les CSS) ; statuts de story retirés d'`epic-5-context.md`, où ils se périmaient en doublon de `sprint-status.yaml`. 4 findings rejetés après vérification factuelle (dont un comptage de pastels erroné). Nouveaux constats pré-existants versés dans `deferred-work.md` : 13 bordures de contrôles sous 3:1, mode `forced-colors` sans indicateur, couleurs de catégorie non validées à la restauration, absence de garde-fou automatisé sur les régressions CSS. **Reste à confirmer visuellement par le Product Owner** : la perceptibilité du battement de l'icône « tâche stagnante » après réduction de l'amplitude de 45 % à 25 %.

### Review Findings
- [x] [Review][Patch] Contraste des états interactifs et mode sombre — L'audit de contraste a ignoré les états interactifs (hover, active, focus) et l'impact potentiel sur le mode sombre en assombrissant les couleurs.
- [x] [Review][Patch] Variable CSS invalide pour font-weight [src/components/TaskEnrichment.css]
- [x] [Review][Defer] L'application possède 5 onglets au lieu de 4 [src/App.jsx] — deferred, pre-existing
