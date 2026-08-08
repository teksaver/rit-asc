---
baseline_commit: 56a6b78296c349da6c544107d7e2d00311551592
---

# Story 5.6: Validation de la Compatibilité Multi-Navigateurs et Écrans

**Status:** done
**Epic:** 5
**Story ID:** 5.6

## Story Foundation
**As a** Utilisateur
**I want** que l'application fonctionne de manière fiable quel que soit mon navigateur ou la taille de mon écran
**So that** je peux l'utiliser aussi bien sur mon téléphone que sur mon ordinateur sans mauvaise surprise.

### Acceptance Criteria
- **Given** l'application **When** elle est ouverte sur Chrome, Safari, Firefox et Edge **Then** les fonctionnalités cœur (saisie, planification, drag & drop, swipe) se comportent de manière identique (PRD §4.1).
- **Given** l'application **When** elle est ouverte sur mobile, tablette et bureau **Then** la mise en page s'adapte sans perte de fonctionnalité, conformément au runbook `runbook-verification-navigateur-mobile.md`.
- Les interactions tactiles avancées (drag & drop, swipe) sont vérifiées sur au moins un navigateur mobile réel, pas seulement `jsdom` (limite documentée dans `project-context.md`).
- Les éléments différés identifiés dans les stories précédentes (`deferred-work.md`) liés à la responsivité et à la couverture de test multi-appareils sont corrigés.

### Business Context & Value
L'application cible une utilisation mobile-first mais doit pouvoir être exploitée sur tous les appareils pour assurer un suivi fluide des routines et de la planification sans friction, un pilier central pour réduire la charge mentale de l'utilisateur. Toute anomalie visuelle ou d'interaction (comme un débordement d'interface ou des éléments non testables) rompt cette promesse.

## 📋 Tasks / Subtasks
- [x] Mocker `window.matchMedia` dans `src/setupTests.js` pour permettre la simulation des media queries (`(min-width: 720px)`) dans les tests unitaires.
- [x] Écrire/étendre les tests unitaires dans `src/components/WeekView.test.jsx` pour couvrir spécifiquement la branche desktop (`isDesktopDepot === true`), garantissant que le Dépôt latéral et ses composants (y compris la bannière d'erreur) sont rendus correctement (couvre un finding de `deferred-work.md`).
- [x] Corriger le débordement horizontal de la barre d'onglets (Tab 1 à 4) sur mobile à 390px de large dans `src/App.css` (ex: utiliser `flex-wrap`, `overflow-x: auto`, ou un redimensionnement proportionnel) pour assurer la visibilité et l'accès à tous les onglets sans casser le scroll (couvre le finding issu de 5.5).
- [x] Auditer le code pour garantir l'absence de blocages natifs par `setPointerCapture` qui gênerait les clics natifs sur mobiles réels, selon les consignes `project-context.md`.
- [x] Vérifier et exécuter le protocole `runbook-verification-navigateur-mobile.md` pour valider les comportements de swipe et de drag-and-drop sur de véritables appareils (Chrome Android et Safari iOS).
- [x] Mettre à jour `deferred-work.md` pour retirer les éléments résolus (branche `WeekView` testée et débordement barre d'onglets corrigé).

### Review Follow-ups (AI)
- [x] [AI-Review] Corriger l'absorption du balayage droit (swipe) par la détection de pression longue sur les cartes `draggable` [src/components/TaskCard.jsx] — découvert lors de la vérification manuelle mobile de cette story.

### Review Findings
- [x] [Review][Patch] Fragile Long-Press Detection ignores thumb jitter [src/components/TaskCard.jsx:148]
- [x] [Review][Patch] Visible Scrollbars on Tab Bar [src/App.css:217]
- [x] [Review][Patch] Le mock `matchMedia` écrase la fonction globale [src/components/WeekView.test.jsx:643]
- [x] [Review][Patch] Missing Scroll Padding on Tab Bar [src/App.css]
- [x] [Review][Patch] Missing CSS scroll snapping [src/App.css]

### Review Findings — round adversarial (Blind Hunter + Edge Case Hunter, 2026-08-08)
- [x] [Review][Patch] L'anneau de `:focus-visible` est entièrement rogné par `overflow-x` sur la barre d'onglets [src/App.css]
- [x] [Review][Patch] Le focus clavier n'amène pas le dernier onglet dans le champ visible à 390px [src/App.jsx]
- [x] [Review][Patch] Le garde-fou de pression longue mesure la position finale et non le mouvement — un balayage qui revient près de son origine rouvre le bug d'origine [src/components/TaskCard.jsx]
- [x] [Review][Patch] Une dérive horizontale précoce condamne le glisser-déposer pour tout le reste de l'appui (minuteur jamais ré-armé) [src/components/TaskCard.jsx]
- [x] [Review][Patch] Seuil vertical 30 codé en dur au relâchement, incohérent avec `DRAG_VERTICAL_THRESHOLD` [src/components/TaskCard.jsx]
- [x] [Review][Patch] La désaffectation par balayage ne revérifie pas `disabled`, contrairement à `endDrag` [src/components/TaskCard.jsx]
- [x] [Review][Patch] `-webkit-overflow-scrolling: touch` est une propriété morte depuis iOS 13 [src/App.css]
- [x] [Review][Patch] Assertions incapables d'échouer : `not.toContain('dragging')` après `pointerUp`, et `*ByRole` dans un `<dialog>` fermé [src/components/TaskCard.test.jsx, src/components/WeekView.test.jsx]
- [x] [Review][Patch] Le mock desktop renvoie `matches: true` pour toute requête — une dérive du point d'arrêt JS/CSS passerait inaperçue [src/components/WeekView.test.jsx]

## Developer Context

### Technical Requirements
- Le mock de `matchMedia` doit être robuste et permettre la surcharge de sa valeur de retour au sein des tests pour basculer facilement entre les états mobile (`false`) et desktop (`true`).
- Le fix CSS de la barre d'onglets ne doit introduire aucune troncature ni perte de hauteur ou d'accessibilité des cibles tactiles (hitboxes de 44x44px minimum).

### Architecture Compliance
- **NFR2 :** Compatibilité multi-navigateurs et écrans (PRD §4.1). L'application doit s'adapter à toutes les tailles sans perte de fonctionnalité.
- **NFR5 :** Cibles tactiles 44x44px obligatoires.
- Interdiction stricte de recourir à des dépendances tierces pour la gestion du responsive. Utilisation exclusive de CSS Vanilla.
- Respecter l'invariant de test `jsdom` : sachant que `jsdom` ne simule pas l'API Touch réelle, toute modification d'événements Pointer/Touch demande une validation manuelle.

### Library & Framework Requirements
- **Vitest & jsdom :** Utiliser les patterns natifs de tests de l'écosystème Vitest. Mocker les API navigateurs absentes de `jsdom` (ex. `matchMedia`).
- **React 19 :** Conserver l'utilisation des hooks fonctionnels.

### File Structure Requirements
Fichiers attendus pour modification :
- `src/App.css` (pour le correctif de la barre d'onglets)
- `src/setupTests.js` (pour configurer le mock `matchMedia`)
- `src/components/WeekView.test.jsx` (pour la nouvelle couverture de la branche desktop)
- `_bmad-output/implementation-artifacts/deferred-work.md` (pour marquer les items pris en compte)

### Testing Requirements
- **Tests TDD/ATDD :** Avant de toucher à `WeekView.jsx`, ajouter le test unitaire simulant `isDesktopDepot = true` qui échouera initialement ou révélera la lacune de couverture.
- La couverture (coverage) de `WeekView.jsx` doit augmenter et spécifiquement inclure l'état où le `<dialog>` n'est pas utilisé au profit du rendu desktop latéral.
- Une vérification manuelle via le runbook mobile doit être attestée dans le `Dev Agent Record` à la clôture de la story.

## Previous Story Intelligence
- La story 5.5 a révélé que la barre d'onglets débordait déjà du viewport (`scrollWidth` 543px) à 390px, rendant les onglets extrêmes difficilement accessibles.
- La revue de la story 5.3 a révélé que la branche desktop de `WeekView` (activée par `matchMedia('(min-width: 720px)')`) n'était exercée par absolument aucun test, car l'API n'est pas mockée.

## Git Intelligence Summary
Les commits récents montrent l'intégration réussie de fonctionnalités asynchrones transactionnelles (story 5.4 et correctifs 5.3) et la sécurisation des verrous. Ces changements ont renforcé la dépendance aux tests unitaires robustes, justifiant d'autant plus le comblement de la dette technique de test sur `WeekView`.

## Project Context Reference
Rappel de `project-context.md` :
- Les mutations Dexie doivent être sécurisées par blocs `try/catch` et `isSubmitting`.
- Interactions Tactiles : Le *Swipe-to-edit* ne doit **jamais** bloquer les clics natifs. Éviter `setPointerCapture`.
- Les cibles tactiles doivent faire 44x44px.

## Dev Agent Record

### Completion Notes

- `matchMedia` est mocké globalement dans `src/setupTests.js` (retombe sur `matches: false`, comme l'ancien fallback silencieux de `useMediaQuery`) ; les tests qui ont besoin de la branche desktop surchargent l'implémentation le temps du test puis la restaurent, à l'identique du pattern déjà utilisé dans `WeekView.test.jsx`.
- Deux tests ajoutés dans `WeekView.test.jsx` (describe « Compatibilité multi-écrans — branche desktop ») couvrent `isDesktopDepot === true` : rendu du Dépôt dans le panneau latéral (pas dans le tiroir mobile), et rendu de la bannière d'erreur hors du `<dialog>` en desktop. Comble le finding de la revue de 5.3 (`spec-5-3-corrections-findings-revue.md`).
- Débordement horizontal de la barre d'onglets (`App.css`) corrigé par `overflow-x: auto` scopé à `.app__nav` (+ `flex-shrink: 0` sur les boutons) plutôt que `flex-wrap`, pour garder une seule ligne et les hitboxes de 44px inchangées. Vérifié avec Playwright headless réel (jsdom ne calcule pas de mise en page) à 390px : `body.scrollWidth === body.clientWidth === 390` après le correctif (543px avant, cf. `deferred-work.md`), seule la barre d'onglets défile en interne, tous les onglets restent cliquables après défilement.
- Audit de `setPointerCapture` (`TaskCard.jsx`) : l'appel est déjà conditionné par `isInteractiveTarget(event)`, qui exclut `button, input, select, a, label, [role="checkbox"], [role="button"]` — jamais de capture sur un clic destiné à un contrôle interactif. Aucun changement de code nécessaire.
- **Vérification manuelle mobile réelle attestée par Sylvain** (runbook `runbook-verification-navigateur-mobile.md`, via `npm run dev:lan`) : `crypto.randomUUID` opérationnel en contexte sécurisé LAN, checkbox/checklist tactiles OK, drag & drop et responsive de la Vue Semaine OK, barre d'onglets plus de débordement, swipe OK (après le correctif ci-dessous).
- **Bug découvert pendant la vérification manuelle, corrigé dans cette story** : un balayage horizontal lent sur une carte `draggable` (tâche déjà assignée) pouvait se faire accaparer par le minuteur de pression longue (350ms) avant que le mode « swipe » ne soit tranché, empêchant l'ouverture du panneau d'enrichissement par balayage droit. Correctif dans `TaskCard.jsx` : le minuteur ne bascule en glisser-déposer que si le déplacement accumulé au moment de son déclenchement reste majoritairement vertical ou nul (`|deltaX| <= |deltaY|`), laissant la décision au balayage déjà engagé sinon. Reproduit et vérifié par un test à minuteurs simulés avant correctif (rouge), confirmé après (vert), puis re-testé et confirmé fonctionnel par Sylvain sur mobile réel.
- **Bug découvert pendant la vérification manuelle, hors périmètre NFR2, consigné pour véhicule dédié** : une tâche assignée puis marquée « terminée » puis retirée (swipe/« Retirer ») redevient invisible partout (ni Dépôt, ni journée) car son `status` reste `completed` alors que `plannedDayId` repasse à `UNASSIGNED_PLANNED_DAY_ID` — aucune requête (`[status+plannedDayId]` exige `status: 'inbox'`) ni aucune vue « Terminées » ne la retrouve. Donnée non perdue en base. Action item ajouté dans `sprint-status.yaml` (epic 5) et détaillé dans `deferred-work.md`, en attente d'une décision produit et d'une story dédiée.
- `deferred-work.md` mis à jour : retrait des deux findings résolus par cette story (branche desktop `WeekView` non testée ; débordement de la barre d'onglets), ajout du nouveau finding sur la disparition des tâches terminées puis retirées.
- Suite complète : `vitest run` 222/222 verts (dont les 3 tests ajoutés par cette story), `oxlint` clean.

#### Round de findings de revue (2026-08-08)

Les 5 findings de revue ont été appliqués. Suite complète après correctifs : `vitest run` **223/223** verts, `oxlint` clean.

- **Pression longue fragile face au tremblement du pouce** (`TaskCard.jsx`) — le garde-fou posé plus haut dans cette story (`|deltaX| > |deltaY|` ⇒ on laisse la main au balayage) annulait le glisser-déposer dès **1px** de dérive horizontale avec 0px de dérive verticale, or un pouce posé ne reste jamais parfaitement immobile. Ajout d'une zone morte `LONG_PRESS_JITTER_THRESHOLD = 4` (sous `SWIPE_DECIDE_THRESHOLD`) : on n'abandonne la pression longue que si la dérive horizontale sort du tremblement **et** domine la verticale. Test de régression ajouté (dérive de 2px ⇒ la carte décolle bien) ; le test anti-régression inverse (balayage à 6px ⇒ pas de décollement) reste vert.
- **Mock `matchMedia` qui écrase la fonction globale** (`WeekView.test.jsx`, `setupTests.js`) — les tests réaffectaient `window.matchMedia`, jetant le mock global de `setupTests.js`. Passage à `vi.spyOn(...).mockRestore()` aux **deux** endroits concernés (le finding n'en citait qu'un, le défaut était identique dans le test « ferme le tiroir Dépôt »). Correction en amont nécessaire : `vi.spyOn` sur une propriété **déjà** mockée renvoie le mock existant au lieu de l'envelopper — le `vi.restoreAllMocks()` de l'`afterEach` en effaçait alors l'implémentation et `matchMedia` renvoyait `undefined` pour 30 tests. Le défaut de `setupTests.js` est donc désormais une **fonction ordinaire** et non un `vi.fn()`, ce qui rend l'espionnage et la restauration corrects (commentaire consigné sur place).
- **Barre de défilement visible sur la barre d'onglets** (`App.css`) — `scrollbar-width: none` + `::-webkit-scrollbar { display: none }` (le second reste nécessaire pour les WebKit/Blink mobiles ciblés par la NFR2). Vérifié en navigateur réel : `offsetHeight === clientHeight === 44px`, donc aucune gouttière ne rogne les hitboxes NFR5.
- **`scroll-padding` et `scroll-snap` manquants** (`App.css`) — `scroll-padding-inline: var(--spacing-md)`, `scroll-snap-type: inline proximity`, `scroll-snap-align: start` sur les boutons.

**Vérification en navigateur réel** (Chromium headless via le cache `npx`, aucune dépendance ajoutée au projet ; `jsdom` ne calcule pas de mise en page) :

| Contrôle | Résultat |
| --- | --- |
| Débordement horizontal de la page à 390px | Aucun (`scrollWidth === clientWidth === 390`) — non régressé |
| Bandeau toujours défilable | Oui (`scrollWidth` 408 > `clientWidth` 358) |
| Hitboxes NFR5 | 4 boutons à 44px, gouttière de scrollbar = 0 |
| Accroche `scroll-snap` | Active : défilement demandé à 20px retombe sur 0, à 45px sur 50 |
| Dernier onglet après défilement | Entièrement visible et cliquable (bascule bien en actif) |
| Absence de page overflow à 320 / 360 / 390px | Aucun débordement aux trois largeurs |

- **Portée réelle de `scroll-padding-inline`, mesurée** : l'effet est observable à **320px** (position d'accroche à 97px au lieu de 113px, soit l'onglet aligné à 16px du bord au lieu du ras). À **390px** il n'a **aucun effet** : la plage défilable (50px) est plus courte que l'écart entre deux onglets (~95px), donc toutes les accroches intermédiaires sont écrêtées aux bornes. La propriété est conservée (elle sert les écrans plus étroits et un éventuel 5e onglet) mais son commentaire dans `App.css` a été réécrit pour ne plus affirmer un effet non vérifié — la justification initialement rédigée (anneau de focus rogné) s'est révélée invérifiable, cf. le point ci-dessous.
- **Non-régression clavier du `scroll-snap`** : comportement du défilement au focus mesuré identique avec et sans `scroll-snap-type` — l'accroche n'entrave pas la navigation au clavier.

#### Round de revue adversariale (Blind Hunter + Edge Case Hunter, 2026-08-08)

Deux relecteurs lancés en parallèle sur le diff complet depuis `baseline_commit`. 26 constats bruts, dédoublonnés puis triés : **9 corrigés**, 3 différés, le reste écarté (dont un factuellement faux — le reproche d'un commentaire évoquant 5 onglets, alors que `App.jsx` en rend bien 4, vérifié en navigateur). Suite après correctifs : `vitest run` **229/229** verts, `oxlint` clean.

**Accessibilité — deux régressions réelles introduites par cette story, corrigées :**

- **Anneau de focus intégralement rogné.** Les outlines ne font pas partie du débordement défilable (CSS Overflow 3) : avec un bandeau de 44px de haut contenant des boutons de 44px, l'`outline: 2px` + `outline-offset: 2px` de `:focus-visible` tombait entièrement hors de la zone de défilement créée par le `overflow-x: auto`. Vérifié **au pixel** (capture décodée en canvas) sur Chromium, Firefox et WebKit : **0 rangée** d'anneau visible au-dessus comme en dessous du bouton focalisé. Correctif : `padding: 4px` sur `.app__nav` avec marges négatives compensatoires exactes, donc position visuelle des onglets inchangée. Après correctif : **4 rangées** d'anneau de chaque côté, sur les trois moteurs. Violation directe de la règle « maintenir impérativement un état de focus clavier visible » du `project-context.md`.
- **Onglet focalisé hors du champ visible.** À 390px, atteindre le dernier onglet au clavier laissait `.app__nav` à `scrollLeft: 0` alors que le bouton débordait de ~46px : le navigateur ne le ramenait pas de lui-même (mesuré identique sur les trois moteurs, et indépendant de `scroll-snap`/`scroll-padding` — vérifié en les neutralisant). Corriger l'anneau sans corriger cela n'aurait rendu visible qu'un anneau hors écran. Correctif : gestionnaire `onFocus` unique sur `<nav>` (React s'appuie sur `focusin`, qui remonte) appelant `scrollIntoView({ inline: 'nearest', block: 'nearest' })`. Après correctif, sur Chromium / Firefox / WebKit et à 320 comme à 390px : `scrollLeft` 120 / 50, onglet entièrement visible avec 4,2px de marge.

**Machine à états des gestes (`TaskCard.jsx`) — trois défauts corrigés :**

- **Le garde-fou anti-accaparement mesurait la position finale, pas le mouvement.** Il consultait `lastPointerPositionRef` au tir du minuteur : un balayage lent qui « roule » vers son point de départ (0 → 8px → 1px) se présentait comme un doigt immobile et se faisait accaparer par le glisser-déposer — exactement le bug que cette story avait corrigé, réintroduit par un autre chemin. Remplacé par le suivi de l'**excursion horizontale maximale** depuis l'origine de la fenêtre courante.
- **Une dérive précoce condamnait le geste entier.** Le minuteur abandonnait par un `return` sans se ré-armer : après 6px d'hésitation initiale, le doigt avait beau s'immobiliser trois secondes, plus rien ne pouvait décoller la carte, et le relâchement (< 60px) ne déclenchait rien non plus. Le minuteur se ré-arme désormais depuis la position courante — la règle devient « décoller dès que le doigt est resté horizontalement immobile pendant 350ms ». Cela supprime aussi l'asymétrie relevée par la revue, où une dérive diagonale (8,8) était acceptée alors qu'une dérive horizontale plus courte (8,0) était refusée.
- **Seuil vertical incohérent au relâchement.** Le `30` codé en dur dans `handlePointerUp` s'écartait du `DRAG_VERTICAL_THRESHOLD` (24) qui décide du mode dans `handlePointerMove`, ouvrant deux trous symétriques : un geste à 24 < |deltaY| < 30 agissait **sans avoir jamais donné de retour visuel**, et un balayage engagé (carte déjà translatée sous le doigt) puis dérivé au-delà de 30 **n'agissait pas malgré son retour visuel**. Le mode déjà tranché fait désormais foi, sinon c'est `DRAG_VERTICAL_THRESHOLD` qui s'applique.
- **`disabled` non revérifié sur la désaffectation par balayage**, alors que `endDrag` le fait déjà avec un commentaire expliquant pourquoi : le verrou d'écriture peut s'engager pendant le geste. Aligné.

**Qualité des tests — trois assertions incapables d'échouer, corrigées :**

- `expect(card.className).not.toContain('task-card--dragging')` placé **après** un `pointerUp` : `endDrag` remet toujours `isDragging` à `false`, l'assertion était donc vraie quel que soit le mode retenu. Déplacée avant le relâchement.
- `within(dialog).queryByRole('alert')` et `getAllByRole('alert')` sur un `<dialog>` **fermé** : jsdom lui applique `display: none` et les requêtes `*ByRole` ignorent tout ce qui est masqué — une bannière dupliquée dans le tiroir aurait échappé aux deux. Remplacées par des requêtes DOM brutes.
- Le mock desktop renvoyait `matches: true` pour **n'importe quelle** requête : une dérive entre le point d'arrêt JS (`useMediaQuery('(min-width: 720px)')`) et celui du CSS (`@media` dans `WeekView.css`) serait passée inaperçue, alors que c'est précisément ce que ces tests existent pour attraper. Le mock reproduit désormais le point d'arrêt à l'identique (concordance des deux vérifiée : 720px de part et d'autre).

6 tests de régression ajoutés (2 sur l'excursion et le ré-armement, 2 sur les seuils au relâchement, 1 sur `disabled` pendant le geste, 1 sur le défilement au focus).

**Couverture de l'AC1 — lacune relevée par la revue, en partie comblée.** La revue a justement noté que l'AC1 exige Chrome, Safari, **Firefox et Edge**, alors que le dossier n'attestait que Chrome Android, Safari iOS et Chromium headless — or `scrollbar-width` est précisément le mécanisme Gecko et `::-webkit-scrollbar` le mécanisme WebKit, tous deux ajoutés sans avoir été vus tourner sur le moteur qui les porte. Les trois moteurs ont donc été exercés (binaires Playwright déjà en cache, aucune dépendance ajoutée au projet) :

| | Chromium (Chrome/Edge) | Firefox (Gecko) | WebKit (Safari) |
| --- | --- | --- | --- |
| Débordement de page à 320 / 390 / 768px | aucun | aucun | aucun |
| Bandeau défilable quand il le faut (et pas au-delà) | oui | oui | oui |
| Gouttière consommée par une barre native | 0 | 0 | 0 |
| Hauteur minimale des onglets (NFR5) | 44px | 44px | 44px |
| Dernier onglet atteignable et actionnable | oui | oui | oui |
| Anneau de focus visible (pixels, avant → après) | 0 → 4 | 0 → 4 | 0 → 4 |
| Onglet focalisé ramené dans le champ (320 / 390px) | oui | oui | oui |

**Ce qui reste non attesté pour l'AC1** : ces mesures sont *headless*. Edge est couvert par équivalence de moteur (Chromium) mais n'a pas été lancé en tant que tel, et aucun Firefox ou Safari **de bureau, en usage réel** n'a été vérifié par un humain — seule la vérification mobile réelle (Chrome Android + Safari iOS) l'a été, par Sylvain le 2026-08-08.

> **Décision de clôture (Sylvain, 2026-08-08)** : la story est close en `done` en connaissance de ce constat. La couverture headless des trois moteurs est actée comme suffisante pour l'AC1 ; aucune passe bureau réelle n'est exigée. Gap assumé, au même titre que celui de la Story 5.2.

### File List

- `src/setupTests.js` (UPDATE)
- `src/components/WeekView.test.jsx` (UPDATE)
- `src/App.css` (UPDATE)
- `src/App.jsx` (UPDATE)
- `src/App.test.jsx` (UPDATE)
- `src/components/TaskCard.jsx` (UPDATE)
- `src/components/TaskCard.test.jsx` (UPDATE)
- `_bmad-output/implementation-artifacts/deferred-work.md` (UPDATE)
- `_bmad-output/implementation-artifacts/sprint-status.yaml` (UPDATE)

## Change Log

- 2026-08-08 : Mock global de `matchMedia` (`setupTests.js`) et couverture de la branche desktop de `WeekView` (2 tests) ; correctif CSS du débordement de la barre d'onglets mobile (`overflow-x: auto` scopé) ; audit `setPointerCapture` sans anomalie. Vérification manuelle mobile réelle effectuée par Sylvain via `npm run dev:lan` (crypto.randomUUID, tactile checkbox/checklist, drag & drop, responsive, barre d'onglets — tout OK).
- 2026-08-08 : Bug découvert pendant cette vérification (balayage droit absorbé par la détection de pression longue sur les cartes `draggable`) corrigé dans `TaskCard.jsx`, avec test à minuteurs simulés (rouge → vert) ; re-confirmé fonctionnel sur mobile réel par Sylvain après correctif.
- 2026-08-08 : Second bug découvert pendant cette vérification (tâche assignée + terminée + retirée devient invisible partout) jugé hors périmètre NFR2 de cette story ; consigné dans `deferred-work.md` et `sprint-status.yaml` (action item epic 5) pour une story dédiée. `vitest run` (222/222) et `oxlint` verts.
- 2026-08-08 : Application des 5 findings de revue — zone morte de tremblement sur la pression longue (`TaskCard.jsx` + test de régression) ; mock `matchMedia` par espion restaurable (`WeekView.test.jsx` aux 2 endroits, défaut de `setupTests.js` repassé en fonction ordinaire) ; barre de défilement masquée, `scroll-padding-inline` et `scroll-snap` sur la barre d'onglets (`App.css`). Vérifié en Chromium headless à 320/360/390px. `vitest run` (223/223) et `oxlint` verts. Constat clavier hors périmètre (dernier onglet non amené dans le champ au focus à 390px) consigné dans `deferred-work.md`.
- 2026-08-08 : Round de revue adversariale (Blind Hunter + Edge Case Hunter). 9 findings corrigés — dont deux régressions d'accessibilité réelles introduites par cette story (anneau de focus intégralement rogné par `overflow-x`, onglet focalisé laissé hors champ), trois défauts de la machine à états des gestes (garde-fou mesurant la position au lieu du mouvement, minuteur jamais ré-armé, seuil vertical incohérent au relâchement) et trois assertions de test incapables d'échouer. Le constat clavier consigné plus haut est donc **résolu**, pas différé. AC1 étendue aux trois moteurs (Chromium/Gecko/WebKit) en headless. 3 findings différés dans `deferred-work.md`. `vitest run` (229/229) et `oxlint` verts.

## Suggested Review Order

**Accessibilité de la barre d'onglets — les deux régressions introduites par cette story**

- Point d'entrée : le conteneur de défilement qui a tout déclenché ; padding + marges négatives rendent l'anneau de focus visible sans bouger les onglets.
  [`App.css:21`](../../src/App.css#L21)

- Sans lui, l'anneau redevenu visible restait hors écran : le focus ramène l'onglet dans le champ.
  [`App.jsx:198`](../../src/App.jsx#L198)

- Barre de défilement masquée pour préserver les hitboxes de 44px — contrepartie souris consignée en différé.
  [`App.css:45`](../../src/App.css#L45)

- Accroche et marge d'accroche : effet mesuré à 320px, nul à 390px, commentaire aligné sur le mesuré.
  [`App.css:60`](../../src/App.css#L60)

**Arbitrage des gestes tactiles — le cœur du risque de régression**

- La décision du minuteur repose désormais sur l'excursion maximale, pas sur la position au moment du tir.
  [`TaskCard.jsx:152`](../../src/components/TaskCard.jsx#L152)

- L'excursion s'accumule au fil du geste : c'est elle qui distingue un balayage d'un pouce qui tremble.
  [`TaskCard.jsx:183`](../../src/components/TaskCard.jsx#L183)

- Le mode déjà tranché fait foi au relâchement ; sinon le seuil partagé, plus le `disabled` revérifié.
  [`TaskCard.jsx:238`](../../src/components/TaskCard.jsx#L238)

**Fiabilité du socle de test**

- Défaut `matchMedia` en fonction ordinaire : c'est ce qui rend `vi.spyOn` et sa restauration corrects.
  [`setupTests.js:21`](../../src/setupTests.js#L21)

- Le mock desktop reproduit le point d'arrêt réel au lieu de répondre vrai à tout.
  [`WeekView.test.jsx:652`](../../src/components/WeekView.test.jsx#L652)

- Requêtes DOM brutes : `*ByRole` ne voit rien dans un `<dialog>` fermé, l'assertion ne pouvait pas échouer.
  [`WeekView.test.jsx:714`](../../src/components/WeekView.test.jsx#L714)

**Tests de régression ajoutés**

- Le balayage qui « roule » vers son origine — le cas qui rouvrait le bug corrigé par la story.
  [`TaskCard.test.jsx:296`](../../src/components/TaskCard.test.jsx#L296)

- Le ré-armement : une hésitation initiale ne condamne plus tout le geste.
  [`TaskCard.test.jsx:318`](../../src/components/TaskCard.test.jsx#L318)

- Les deux trous symétriques de l'ancien seuil vertical codé en dur, plus le verrou pendant le geste.
  [`TaskCard.test.jsx:362`](../../src/components/TaskCard.test.jsx#L362)

- Défilement au focus : jsdom ne calculant pas de mise en page, on vérifie l'appel, pas la position.
  [`App.test.jsx:30`](../../src/App.test.jsx#L30)
