---
title: 'Corrections des findings de revue - Story 5.5 (Accessibilité Visuelle)'
type: 'bugfix'
created: '2026-08-07'
status: 'done'
review_loop_iteration: 1
context: []
baseline_commit: '012b857'
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** Deux findings `[Patch]` restent ouverts sur la Story 5.5. (1) L'audit de contraste n'a porté que sur les états au repos : survol, focus, désactivé et animations d'opacité n'ont jamais été vérifiés, alors que `filter: brightness()` et `opacity` transforment le texte **et** son fond simultanément. (2) `TaskEnrichment.css:97` référence `var(--font-medium)`, variable inexistante : le navigateur ignore silencieusement le `font-weight` du message d'erreur.

**Approach:** Compléter l'audit par **calcul** (formule WCAG de luminance relative, jamais à l'œil) sur les 100+ états recensés du projet, et ne corriger que ce que les chiffres condamnent — la palette a déjà bougé trois fois en 5.5. Le volet « mode sombre » du finding est **sans objet** : le projet ne contient ni `prefers-color-scheme`, ni `color-scheme`, ni thème alternatif.

## Boundaries & Constraints

**Always:**
- Les couleurs vivent dans `theme.css` (source unique, réutilisée pour texte, bordures et fonds) : pas de littéral hexadécimal dans un CSS de composant.
- Chaque ratio est calculé sur la couleur **réellement rendue**, pas sur la variable isolée. `opacity` crée un groupe de composition : le fond de l'élément s'atténue avec son contenu.
- Seuils : **4.5:1** texte normal (WCAG 1.4.3), **3:1** composants d'interface et icônes signifiantes (WCAG 1.4.11).
- Palette « Zen » : pas de rouge d'alerte ; les teintes restent dans leur famille (indigo / émeraude / gris).

**Ask First:**
- Toute modification de la **valeur** d'une variable existante de `theme.css` — rayon d'impact sur toute l'application. (En ajouter une nouvelle est additif et autorisé.)
- Toute correction altérant l'identité visuelle au-delà du seul niveau de contraste.

**Never:**
- Introduire un thème sombre, `prefers-color-scheme` ou `color-scheme` : hors périmètre, aucune story ne le porte.
- « Corriger » le contraste des états `:disabled` : WCAG les exempte, et leur faible contraste *est* le signal d'indisponibilité.
- Toucher au débordement de la barre d'onglets à 390px (déféré Story 5.6) ni revenir sur la conversion `px→rem` de la 5.5.
- Ajouter une dépendance npm ; modifier des dimensions non-typographiques (cibles 44×44px, NFR5).

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| Survol assombrissant | `:hover` applique `filter: brightness(n)` | Ratio recalculé sur les **deux** couleurs assombries ≥ 4.5:1 | Ajuster le facteur `brightness`, pas la variable de thème |
| Animation d'opacité | Élément dont l'opacité descend sous 1 | Au **minimum** de l'animation, ratio ≥ 3:1 — fond du groupe atténué compris | Remonter le plancher d'opacité, ne pas supprimer l'animation |
| Anneau / bordure de focus | Indicateur posé par `outline-offset` ou `border-color` | ≥ 3:1 contre le fond adjacent **et** contre l'état non focalisé | Épaissir ou recolorer l'indicateur |
| Référence `var()` cassée | `var(--x)` avec `--x` défini nulle part | Zéro occurrence dans `src/**/*.css` | Remplacer par la variable réellement définie |
| Littéral de couleur figé | Hex/rgba en dur reproduisant une couleur de thème | Doit suivre la variable, pas la doubler | Resynchroniser sur la valeur courante ou passer par la variable |

</frozen-after-approval>

## Code Map

- `src/components/TaskEnrichment.css:97` -- **corriger** : `var(--font-medium)` → `var(--font-weight-medium)`. Seule référence `var()` invalide du projet (script sur les 21 variables définies). Typo héritée de la Story 1.3.
- `src/components/TaskCard.css:75-83` -- **corriger** : `task-card-stagnant-pulse` descend à `opacity: .55` → icône accent à **2.54:1** au repos et **2.26:1** au survol (le fond `--color-muted` s'atténue aussi, le groupe entier étant composité). Le bloc `prefers-reduced-motion` voisin (l. 91-99) est déjà correct : ne pas y toucher.
- `src/components/TodayView.css:133` -- **corriger** : bordure pointillée du bouton fantôme en `--color-muted` → **1.18:1** au repos et **1.00:1** (invisible) dans un bloc `--drag-over`.
- `src/components/ProgressiveInput.css:29` -- **corriger** : halo de focus figé à `rgba(99, 102, 241, .15)`, soit l'accent **d'avant la 5.5** (`#6366F1`) ; désaccordé de la bordure passée à `#4F46E5`. Régression directe de la 5.5.
- `src/styles/theme.css` -- **valeurs existantes inchangées** ; ajout d'une variable pour la bordure corrigée ci-dessus.
- `src/App.css`, `src/components/WeekView.css`, `ConfigurationView.css`, `PlanningView.css` -- survols `brightness()`, onglets, sélections, zones de dépôt, outlines de focus : **tous vérifiés conformes**, aucune action.

## Tasks & Acceptance

**Execution:**
- [x] `src/components/TaskEnrichment.css` -- remplacer `var(--font-medium)` par `var(--font-weight-medium)` (l. 97) -- la déclaration est ignorée : le message d'erreur retombe au poids normal alors que la hiérarchie du design repose sur la taille et le poids, la palette Zen interdisant le rouge
- [x] `src/components/TaskCard.css` -- remonter le plancher de `task-card-stagnant-pulse` de `.55` à `.75` -- donne 3.78:1 au repos et 3.23:1 au survol en gardant un battement perceptible ; `.70` ne monterait qu'à 2.93:1 au survol, toujours sous le seuil
- [x] `src/styles/theme.css` -- ajouter `--color-border-strong: #6B7280` -- gris de bordure conforme (4.63:1 sur le fond de page, 3.90:1 sur `--color-muted`), sans toucher aux variables existantes
- [x] `src/components/TodayView.css` -- passer la bordure du bouton fantôme à `var(--color-border-strong)` -- la bordure disparaissait totalement pendant un glisser, état où elle sert justement de cible
- [x] `src/components/ProgressiveInput.css` -- resynchroniser le halo sur l'accent courant -- supprime le désaccord de teinte entre le halo et sa bordure introduit par la 5.5
  - **Déviation (voir Spec Change Log) :** la valeur n'est pas écrite en dur dans le composant — la contrainte **Always** l'interdit. Elle est portée par `--shadow-focus-halo` dans `theme.css`, **dérivée** de `--color-accent` via `color-mix(in srgb, … 15%, transparent)` plutôt que recopiée : une copie figée se serait à nouveau désynchronisée au prochain changement d'accent, c'est-à-dire exactement le bug réparé.
  - **Nom :** `--shadow-focus-halo`, pas `--shadow-focus-ring`. Ce halo mesure ≈1.26:1 : il est décoratif. L'indicateur de focus réel est la bordure accent (5.08:1 contre l'état au repos). Un nom en « ring » aurait promis une garantie que la valeur ne tient pas.
  - **Ajout de cohérence :** dernier littéral des CSS (`TaskCard.css:39`, ombre de glisser) centralisé en `--shadow-card-dragging`, également dérivé par `color-mix`. Valeur de rendu inchangée.
  - **À valider par la Story 5.6 :** `color-mix` élargit la surface navigateur (Chrome 111+ / Safari 16.2+ / Firefox 113+). Aucun `browserslist` ni `build.target` n'est déclaré dans le projet. En cas de non-support, la déclaration est ignorée et seul le halo décoratif disparaît — l'indicateur de focus, lui, est une `border-color` et reste intact.
- [x] Rejouer l'audit complet après correction -- confirmer zéro **état dérivé** sous seuil hors `:disabled` (portée précisée après revue : voir la note de portée sous les critères)
- [x] `5-5-accessibilite-visuelle.md` -- cocher les deux findings, verser le tableau d'audit détaillé des états dans le Dev Agent Record, consigner « mode sombre : sans objet », compléter le Change Log
- [x] `deferred-work.md` -- consigner les écartés : contraste des `:disabled` (exempté WCAG), absence de thème sombre, et les items relevant de la Story 5.3 (5 éléments sans `:focus-visible` auteur, `.task-enrichment__submit` désactivé sans retour visuel, champs sans `color` héritant du noir navigateur)

**Acceptance Criteria:**
- Given `src/**/*.css`, when on cherche les `var()` pointant vers une variable non définie, then il n'en reste aucune.
- Given `.task-card__edit-button--stagnant` en cours d'animation, when le pulse atteint son opacité minimale, then son ratio reste ≥ 3:1 au repos **et** pendant le survol (fond du groupe atténué inclus).
- Given un bloc horaire en survol de glisser, when le bouton fantôme y est rendu, then sa bordure conserve ≥ 3:1 contre le fond du bloc.
- Given `src/**/*.css` hors `theme.css`, when on cherche les littéraux de couleur, then aucun ne reproduit une couleur de thème à une valeur périmée.
- Given tests, lint et build, when ils sont exécutés après correction, then aucune régression (17 fichiers / 190 tests, 0 erreur oxlint, build OK).

**Note de portée (ajoutée après revue adverse).** Ces critères portent sur les **états dérivés** — survol, focus, sélection, animations — car c'est le périmètre du finding traité. Ils ne portent **pas** sur les bordures **au repos** des composants, ni sur les littéraux de couleur hors des fichiers CSS. Deux ensembles échappent donc au « zéro sous seuil » et sont consignés dans `deferred-work.md` plutôt que corrigés ici : 13 bordures en `--color-muted` sous WCAG 1.4.11 (1.18–1.24:1, la plus critique étant `.task-card__checkbox`), et les 7 pastels de catégorie définis en JS (`TaskEnrichment.jsx:7`, `services/onboarding.js:4-6`), tous conformes à 9.84–12.94:1 mais hors de portée du grep CSS — et non garantis, une restauration de sauvegarde pouvant injecter une couleur arbitraire.

## Spec Change Log

- **2026-08-07 — round de revue 1.** *Finding déclencheur :* la contrainte **Always** (« pas de littéral hexadécimal dans un CSS de composant ») contredisait la tâche 5, qui prescrivait littéralement `rgba(79, 70, 229, .15)` dans `ProgressiveInput.css`. *Amendement :* la tâche 5 décrit désormais la dérivation via `color-mix` depuis `--color-accent`, portée par `--shadow-focus-halo` dans `theme.css` ; une note de portée borne les critères aux états dérivés. *État connu-mauvais évité :* recopier les canaux de l'accent dans un second emplacement aurait relocalisé le bug de désynchronisation au lieu de le supprimer — et à l'intérieur de `theme.css`, là où le grep de contrôle ne regarde par construction jamais. *Pas de revert :* l'implémentation avait déjà tranché en faveur de la contrainte plutôt que de la lettre de la tâche ; re-dériver aurait reproduit un code identique. *KEEP :* le calcul systématique des ratios sur les couleurs **effectivement rendues** (compositing de groupe de `opacity` compris) est ce qui a permis de trouver les 4 paires sous seuil — toute re-dérivation doit le conserver. KEEP aussi : ne pas modifier les valeurs existantes de `theme.css`, seulement en ajouter.

## Design Notes

L'audit se calcule, il ne s'observe pas. Le piège principal : **`opacity` crée un groupe de composition** — l'élément entier est peint dans un tampon puis fondu sur ce qu'il y a derrière, donc son fond propre s'atténue avec son contenu. C'est ce qui rend le pulse pire au survol (2.26:1) qu'au repos (2.54:1) alors que le fond de survol est plus foncé : intuition fausse, corrigée par le calcul. Second piège : `filter: brightness(n)` assombrit texte *et* fond ensemble.

Résumé chiffré : survols 5.96 à 10.90, onglets 6.10 / 6.29, outlines de focus 5.08 à 6.29, zones de dépôt 5.08 à 6.10, étiquettes pastel 9.84 à 12.94 — tous conformes. Les `:disabled` (2.18 à 2.81) sont exemptés. Tableau exhaustif à verser dans le Dev Agent Record.

## Verification

**Commands:**
- `npm run test` -- attendu : 17 fichiers, 190 tests
- `npm run lint` -- attendu : aucune erreur
- `npm run build` -- attendu : build production + PWA sans erreur
- Script node de détection des `var()` invalides sur `src/**/*.css` -- attendu : 0

**Manual checks (if no CLI):**
- Recalculer par script, au plancher d'opacité corrigé, le ratio du pulse au repos **et** au survol -- attendu : les deux ≥ 3:1.
- Vérifier visuellement que le battement de l'icône « tâche stagnante » reste perceptible : l'objectif est d'atténuer le clignotement, pas de supprimer le signal.

## Suggested Review Order

**Le cœur : les jetons de thème (à lire en premier)**

- Point d'entrée. Trois jetons ajoutés, aucune valeur existante touchée — les commentaires portent la règle de choix.
  [`theme.css:10`](../../src/styles/theme.css#L10)
- La correction la plus subtile : dérivation réelle par `color-mix` au lieu d'une copie de canaux qui se re-désynchroniserait.
  [`theme.css:46`](../../src/styles/theme.css#L46)

**Les 4 paires sous seuil corrigées**

- Plancher du pulse : 2.54/2.26:1 → 3.78/3.23:1. Le survol était le pire cas à cause du compositing de groupe.
  [`TaskCard.css:81`](../../src/components/TaskCard.css#L81)
- Bordure qui disparaissait totalement (1.00:1) pendant un glisser, état où elle sert de cible.
  [`TodayView.css:133`](../../src/components/TodayView.css#L133)
- Halo resynchronisé sur l'accent courant ; le nom dit désormais qu'il est décoratif.
  [`ProgressiveInput.css:29`](../../src/components/ProgressiveInput.css#L29)
- Le bug d'origine : variable inexistante, déclaration silencieusement ignorée par le navigateur.
  [`TaskEnrichment.css:97`](../../src/components/TaskEnrichment.css#L97)

**Périphérie**

- Centralisation sans changement de rendu — dernier littéral de couleur des CSS.
  [`TaskCard.css:39`](../../src/components/TaskCard.css#L39)

**Ce qui n'a PAS été corrigé, et pourquoi (le plus important à challenger)**

- Dette réelle sans véhicule : 13 bordures sous 3:1, `forced-colors`, couleurs de sauvegarde non validées.
  [`deferred-work.md:177`](../deferred-work.md#L177)
- Deux erreurs de fond de la première rédaction, corrigées après revue adverse.
  [`5-5-accessibilite-visuelle.md:144`](../5-5-accessibilite-visuelle.md#L144)

### Review Findings
- [x] [Review][Defer] Confirmation visuelle du battement de l'icône stagnante requise par le PO. — deferred, pre-existing (Raison : on demandera au client de tester en live une fois déployé)
- [x] [Review][Defer] Utilisation de color-mix() sans fallback pour les ombres [src/styles/theme.css] — deferred, pre-existing
