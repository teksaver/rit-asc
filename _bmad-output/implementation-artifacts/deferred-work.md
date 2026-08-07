# Deferred Work

## Deferred from: code review of 1-1-saisie-mitraillette-de-taches-simples.md (2026-07-02)

- Ignorance des préférences utilisateur (Reduced Motion) [`src/components/TaskCard.css`] — Pas de `@media (prefers-reduced-motion: reduce)`
- CSS Reset incomplet et Viewport Units [`src/index.css`] — Manque un reset complet et un fallback `100vh` pour `100svh`
- Missing Error Boundary et Graceful Degradation [`src/main.jsx`] — L'application crashera silencieusement si Dexie ne peut pas s'initialiser (ex: mode navigation privée)

## Deferred from: code review of spec-1-1-corrections-findings-revue.md (2026-07-02)

- Absence de tests pour les nouveaux chemins d'erreur/chargement [`src/components/ProgressiveInput.jsx`, `src/components/TaskList.jsx`] — le rollback optimiste en cas d'échec Dexie et les états `loading`/`error` de `TaskList` n'ont aucune couverture de test
- Sentinelle magique (`'error'`) au lieu d'une union discriminée propre pour l'état de la requête [`src/components/TaskList.jsx`] — fonctionne mais fragile si l'état doit évoluer

## Deferred from: code review of spec-1-2-environnement-de-test-local.md (2026-07-02)

- Severe Host CPU Degradation via Aggressive Polling (CHOKIDAR) — Polling conservé temporairement pour assurer le HMR sur macOS
- Brittle Base Image Versioning (`node:22-bookworm-slim` sans SHA) — Pinning strict reporté
- Missing Container Health Observability — Healthcheck non critique pour l'instant
- Paquets apt non épinglés (`python3 make g++`) [`.devcontainer/Dockerfile`] — reproductibilité stricte des builds non requise pour un devcontainer local solo
- `npm install` (pas `npm ci`) sur le volume `node_modules` persistant [`docker-compose.yml`] — le volume peut dériver du lockfile dans le temps (deps supprimées non purgées) ; `npm ci` casserait le gain de vitesse `--prefer-offline`
- Aucune politique de redémarrage en cas d'échec transitoire de `npm install` [`docker-compose.yml`] — un blip réseau fait échouer tout le conteneur (`set -e`) sans retry automatique

## Deferred from: code review of 1-4-checklists-internes.md (2026-07-02)

- Flawed Checksum Logic in Docker Compose: Concatenating package.json and package-lock.json directly into cmp without delimiters.
- Invalid VS Code Extension ID: devcontainer recommends "vitest.explorer" instead of "ZixuanChen.vitest-explorer".
- Performance Degradation via Unmemoized Prop Generation: TaskList rebuilds categoriesMap using reduce on every single render.

## Deferred from: test manuel de l'Epic 1 (checkpoint review, 2026-07-04)

- Confusion visuelle entre la case "terminer la tâche" (`task-card__checkbox`, le grand cercle à gauche du titre) et les cases de checklist juste en dessous [`src/components/TaskCard.jsx`, `src/components/TaskCard.css`] — repéré en testant manuellement l'Epic 1 : plusieurs tâches ont été marquées `completed` par erreur (clic sur le mauvais cercle), les faisant disparaître instantanément et irréversiblement de la liste "Dépôt" (pas de vue "terminé", pas d'annulation). Pas une perte de données (la tâche reste en base, juste plus affichée), mais un vrai risque UX tant que les deux cases ne sont pas plus distinctes visuellement ou que l'action n'a pas de filet de rattrapage.

## Deferred from: code review of spec-4-4-corrections-findings-revue.md (2026-08-02)

- source_spec: `_bmad-output/implementation-artifacts/spec-4-4-corrections-findings-revue.md`
  summary: `index.html` manque les meta tags iOS `apple-mobile-web-app-capable` / `apple-mobile-web-app-title` pour un mode standalone fiable via "Ajouter à l'écran d'accueil".
  evidence: Gap pré-existant, non introduit par ce fix (qui n'a ajouté que l'`apple-touch-icon`) ; validation fiable nécessite un test réel sur iOS Safari, hors de portée d'une correction automatisée.
- source_spec: `_bmad-output/implementation-artifacts/spec-4-4-corrections-findings-revue.md`
  summary: Aucun `README.md` à la racine du projet ne référence `DEV_NOTES.md` — un nouveau contributeur peut ne jamais le découvrir.
  evidence: Gap pré-existant (aucun README n'existait avant ce fix) ; créer un README complet dépasse le périmètre de "appliquer les findings pertinents de la 4.4".

## Deferred from: code review of 2-1-creation-de-modeles-de-journees-et-plages-horaires (2026-07-04)

- Implémentation PWA différée [`ARCHITECTURE-SPINE.md`]
- Écart dans le rapport de readiness [`implementation-readiness-report-2026-07-04.md`]
- Mises à jour de dépendances fantômes [`ARCHITECTURE-SPINE.md`]
- Dette technique assumée dans Epic 2 [`epics.md`]
- Logique domaine dans les composants UI [`ConfigurationView.jsx`]
- Absence de fallback pour les API critiques (crypto.randomUUID) [`db.test.js`]
- Modification/Suppression de plages/modèles [`ConfigurationView.jsx`] — (Raison : Non prévu dans cette story)
- Animations de sortie manquantes [`ConfigurationView.css`] — (Raison : aucune fonctionnalité de suppression n'existe encore ; rien à animer en sortie tant que la suppression de plages/modèles reste différée)

## Deferred from: code review (quick-dev) of 2-1-creation-de-modeles-de-journees-et-plages-horaires (2026-07-04, 2e passe)

- Pas de protection contre les doublons de noms de journées types [`ConfigurationView.jsx`] — (Raison : non requis par les AC de cette story ; décision produit à prendre sur l'unicité case-insensitive)
- Sélecteur de catégorie sans message d'aide quand la liste est vide [`ConfigurationView.jsx`] — le formulaire d'ajout de plage horaire reste utilisable en apparence mais bloqué tant qu'aucune catégorie n'existe, sans indication à l'utilisateur
- Race condition sur la détection de chevauchement en cas d'usage multi-onglets/fenêtres simultané sur le même modèle de journée [`ConfigurationView.jsx`] — la vérification `hasOverlap` n'est pas transactionnelle (lecture puis écriture Dexie non atomiques) ; risque théorique hors scope pour une PWA locale mono-utilisateur

## Deferred from: code review of 2-2-planification-dune-semaine-et-duplication (2026-07-04)

- Logique de routage fragile (Ternaires imbriquées) [`src/App.jsx`] — deferred, pre-existing
- Utilisation non sécurisée de Dialog natif (risque de blocage si démonté) [`src/components/PlanningView.jsx`] — deferred, pre-existing
- Mocking de test inutile pour `<dialog>` [`src/setupTests.js`] — deferred, pre-existing
- `crypto.randomUUID` indisponible si contexte non sécurisé [`src/components/PlanningView.jsx`] — deferred, pre-existing
- Jour assigné supprimé pendant que la boîte de dialogue de duplication est ouverte [`src/components/PlanningView.jsx`] — deferred, pre-existing

## Deferred from: code review of 2-3-vue-aujourdhui-et-peuplement-initial (2026-07-04)

- Suppression destructive silencieuse (duplicateWeek) [src/components/PlanningView.jsx] — duplicateWeek supprime silencieusement les PlannedDay
- Formatage de langue codé en dur (fr-FR) [src/components/PlanningView.jsx] — utilisation de fr-FR en dur
- Exécutions concurrentes redondantes d'upsert [src/components/PlanningView.jsx] — double clic sur le bouton de confirmation

## Deferred from: code review (quick-dev) of 2-3-vue-aujourdhui-et-peuplement-initial (2026-07-04, application des action items)

- Onboarding non déclenché en dehors de "Aujourd'hui" [src/components/TodayView.jsx] — `ensureOnboarding()` ne tourne que dans un `useEffect` de `TodayView` ; un accès direct à `#/depot`/`#/configuration`/`#/planification` (lien profond, favori) au tout premier lancement contourne le peuplement initial. Rare en pratique car "Aujourd'hui" est la route par défaut.
- Résultat de `db.tasks.update()` non vérifié [src/components/TodayView.jsx] — `assignTask`/`unassignTask` traitent la promesse résolue comme un succès même si Dexie retourne `0` ligne modifiée (tâche supprimée entre-temps par un autre onglet) ; risque théorique hors scope pour une PWA locale mono-utilisateur.
- Boîte de dialogue d'affectation non fermée si le `PlannedDay`/la plage disparaît pendant qu'elle est ouverte [src/components/TodayView.jsx] — nécessiterait une fonctionnalité de suppression de plages/modèles qui n'existe pas encore (Configuration).
- Boîte de dialogue d'affectation sans titre accessible réel (`aria-labelledby`/`h2`) [src/components/TodayView.jsx] — pré-existant, `aria-label` seul reste une expérience lecteur d'écran plus faible qu'un titre associé.
- Aucun moyen de retrouver une tâche déjà marquée "completed" après désaffectation (`Retirer`) [src/components/TodayView.jsx] — actuellement impossible à atteindre via l'UI (aucune case à cocher n'est exposée pour les tâches déjà affectées à une plage) ; relève de la manipulation de tâches planifiées, prévue en Epic 3.
- Index unique `&date` introduit en `db.version(6)` sans migration de dédoublonnage [src/db.js] — pré-existant, pas de garde-fou si des données locales avaient déjà des doublons de date avant cette version.

## Deferred from: code review of 3-1-manipulation-et-affectation-des-taches.md (2026-07-06)
- Création d'index uniques Dexie (AD-7) — deferred, pre-existing
- Verrouillage global de la vue TodayView lors de la soumission — deferred, pre-existing


## Deferred from: code review of 3-2-le-saut-de-cycle.md (2026-07-06)
- Infinite Capacity Black Hole
- N+1 Database Updates
- Unbounded Query for Future Days & Time Blocks
- Incomplete manual testing step

## Deferred from: patch-round review of 3-2-le-saut-de-cycle.md (2026-07-06)
- `plannedDayId` orphelin après suppression d'un `PlannedDay` [src/components/PlanningView.jsx:141] — pré-existant (introduit en story 2.2) : `performDuplicate` supprime un `PlannedDay` sans jamais réaffecter les tâches qui le référencent encore, ce qui les rend invisibles à la fois du Dépôt et du saut de cycle (leur `plannedDayId` ne matche plus aucune ligne, ni passée ni future).
- Duplication des chaînes de priorité [src/services/cycleJump.js] — `REPOSITIONABLE_PRIORITIES` redéfinit localement les valeurs `should`/`could` déjà exposées via `PRIORITY_OPTIONS` (`src/components/TaskEnrichment.jsx`) ; une extraction vers un module de constantes partagé permettrait d'éviter la dérive si ces valeurs changent, mais implique de toucher plusieurs fichiers UI et dépasse le cadre d'un patch trivial.

## Deferred from: code review of 3-3-suggestions-denrichissement-sur-report.md (2026-07-06)

- Hardcoded Business Logic in UI Layer [src/components/TaskCard.jsx] — The 48-hour threshold is hardcoded in the presentation component.

## Deferred from: code review of 4-1-vue-semaine-et-export.md (2026-07-06)

- Données obsolètes si l'application reste ouverte: todayISO() est calculé une fois au montage. Si on laisse la page ouverte plusieurs jours, la semaine ne se met pas à jour.

## Deferred from: patch-round review of 4-1-vue-semaine-et-export.md (2026-07-06)

- Chargement intégral de `dayTemplates`/`timeBlocks`/`categories` [src/components/WeekView.jsx, src/components/TodayView.jsx] — pré-existant, pattern déjà en place dans `TodayView`/`PlanningView` : ces tables de configuration sont chargées en entier via `useLiveQuery(... .toArray())` sans borne. Sans risque au volume actuel (créées manuellement, en petit nombre), mais à surveiller si un utilisateur accumule beaucoup de modèles/plages horaires.
- Aucune gestion d'erreur/boundary sur le rejet d'un `useLiveQuery` [toute l'app, ex. src/components/WeekView.jsx, TodayView.jsx, PlanningView.jsx] — pré-existant, systémique : si une requête Dexie échoue (ex. IndexedDB indisponible), l'état de chargement reste bloqué indéfiniment sans message d'erreur pour l'utilisateur. Nécessiterait une Error Boundary ou un état d'erreur explicite au niveau de l'app, hors périmètre d'une story individuelle.

## Deferred from: code review (2026-07-07) 4-1-vue-semaine-et-export

- Poor Accessibility for Empty Task Titles [src/components/WeekView.jsx] — If a task title is inadvertently saved as an empty string, the markup blindly renders an empty tag (<li className="week-view__block-task"></li>).

## Deferred from: code review round 4 (2026-07-08) 4-1-vue-semaine-et-export

- Tâches orphelines invisibles si leur `plannedDayId` pointe vers un `PlannedDay` supprimé [src/components/WeekView.jsx, src/components/PlanningView.jsx] — pré-existant, systémique : `performDuplicate` (`PlanningView.jsx`) peut supprimer un `PlannedDay` sans réaffecter/nettoyer les tâches qui le référencent. `WeekView` ne scope ses tâches qu'aux `plannedDayId` des `PlannedDay` actuellement existants pour la semaine, donc une tâche orpheline disparaît silencieusement de la vue (sans apparaître dans la section « sans plage horaire », qui ne couvre que les `timeBlockId` orphelins d'un `plannedDay` existant). Recoupe l'action item ouverte de la rétro Epic 3 : « Résorber les orphelins plannedDayId (réaffecter/nettoyer les tâches à la suppression d'un PlannedDay) avant de démarrer 4.1 » (sprint-status.yaml).

## Deferred from: code review of 4-2-moteur-de-suggestion.md (2026-07-08)
- Condition d'affichage du bouton (divergence spec vs BDD) — à voir avec la chef!

## Deferred from: code review (patch round) of 5-1-navigation-temporelle-s-4.md (2026-07-30)
- Transition CSS inopérante sur `.week-view__export` [src/components/WeekView.css] — pré-existant depuis la story 4.1 : `transition: background 0.2s ease` alors que le `:hover` change `filter: brightness(0.92)`, pas `background` — la propriété transitionnée ne correspond à rien de réellement animé, donc le survol du bouton « Exporter » reste instantané. Le même bug venait d'être corrigé sur `.week-view__nav-button`/`.week-view__today-button` dans ce round (transition retargetée sur `filter`), ce qui rend l'incohérence visuelle plus visible juste à côté, mais `.week-view__export` lui-même n'est pas touché par cette story.

## Deferred from: code review of 4-3-securite-et-sauvegarde.md (2026-08-02)
- Pas d'indicateur de chargement visuel (spinner) pendant l'opération [src/components/ConfigurationView.jsx:346]
- Absence de suivi de progression pour les bases de données volumineuses [src/services/backupService.js:15]

## Deferred from: code review round 2 (Blind Hunter + Edge Case Hunter) of 4-3-securite-et-sauvegarde.md (2026-08-02)
- Aucun avertissement visible qu'un rechargement de page est imminent après la restauration [src/components/ConfigurationView.jsx] — le message de succès ne prévient pas l'utilisateur du `window.location.reload()` déclenché ~1,2s plus tard
- Chargement non paresseux de `dexie-export-import` [src/db.js] — le patch du prototype Dexie (et le poids du bundle associé) s'applique à toutes les sessions dès le démarrage, alors que la sauvegarde/restauration n'est utilisée que depuis la Configuration
- Aucune indication visible en amont du type de fichier accepté (.json) ou de la limite de taille (50 Mo) avant la sélection d'un fichier [src/components/ConfigurationView.jsx] — l'utilisateur ne le découvre qu'après un rejet
- Absence de garde contre les mises à jour d'état après démontage pendant une opération asynchrone en cours [src/components/ConfigurationView.jsx] — pré-existant et systémique : aucun des gestionnaires async du fichier (templates, plages horaires, sauvegarde) ne vérifie que le composant est toujours monté ; un `useIsMounted` partagé serait une décision d'architecture dépassant le cadre de cette story
- Aucun test ne simule un échec de `db.import()` lui-même après que `peakImportFile` a réussi (distinct de l'échec du nettoyage des tables obsolètes, désormais couvert) [src/services/backupService.js] — construire un fichier de sauvegarde qui passe la vérification de métadonnées mais échoue à l'import réel nécessiterait de corrompre le contenu d'une manière non triviale/fragile, vu le niveau de tolérance déjà élevé des `IMPORT_OPTIONS`


## Deferred from: code review of 4-7-fiabilisation-des-ecritures.md (2026-08-02)

- Casse de l"index unique (Maison vs maison) via concurrence — deferred, pre-existing
- Nettoyage incomplet des doublons par sensibilité à la casse — deferred, pre-existing
- Destruction silencieuse des métadonnées lors de la fusion — deferred, pre-existing
- Mises à jour d"état sur des composants démontés (.finally) — deferred, pre-existing
- Mocking inefficace dans les tests de double soumission — deferred, pre-existing
- Tâche supprimée concurremment ignorée — deferred, pre-existing

## Deferred from: code review round 2 (Blind Hunter + Edge Case Hunter) of 4-7-fiabilisation-des-ecritures.md (2026-08-02)

- source_spec: `_bmad-output/implementation-artifacts/4-7-fiabilisation-des-ecritures.md`
  summary: `TaskEnrichment.createAndAssignCategory` guards against double-submit with a plain `isSubmittingCategory` state read (`if (isSubmittingCategory) return`) instead of a synchronous ref, unlike `ProgressiveInput`'s `isBusyRef`.
  evidence: Pre-existing (the guard line predates this patch pass, which only added the focus-restoration effect next to it) and explicitly out of scope for the originally-scoped finding, which named only `ProgressiveInput.jsx`. Empirically, reverting `ProgressiveInput`'s ref-based guard back to a plain state read still passes its "mitraillette" regression test, because RTL's `fireEvent` flushes React's commit synchronously between calls — the same applies here, so the gap is real only against event dispatch patterns that bypass React's per-event synchronous flush, not reachable via normal keyboard/touch/RTL-`fireEvent` interaction.
- source_spec: `_bmad-output/implementation-artifacts/4-7-fiabilisation-des-ecritures.md`
  summary: No timeout or cancellation exists around `isBusy`/`isSubmitting*` states in `ProgressiveInput.jsx`, `TaskEnrichment.jsx`, or `ConfigurationView.jsx` — a hung Dexie write leaves the affected input(s) disabled indefinitely with no way for the user to retry or cancel.
  evidence: Pre-existing (the busy-state pattern itself predates this patch pass; this round only added ref-based guards and focus restoration on top of it). Realistic trigger is narrow (e.g. a blocked cross-tab version-change transaction) but the failure mode — a permanently frozen input — is severe enough to track.
- source_spec: `_bmad-output/implementation-artifacts/4-7-fiabilisation-des-ecritures.md`
  summary: Disabling an input during a pending write gives no accessible signal (`aria-busy`, live region, visible "en cours…" text) explaining the unavailability to assistive-tech users, across `ProgressiveInput.jsx`, `TaskEnrichment.jsx`, and `ConfigurationView.jsx`.
  evidence: Real gap, but establishing an `aria-busy`/announcement convention is an app-wide a11y pattern decision, not a trivial patch scoped to this story's 5 named findings.
- source_spec: `_bmad-output/implementation-artifacts/4-7-fiabilisation-des-ecritures.md`
  summary: `mergeDuplicatesByName`'s `referencingFields` lists (`src/db.js`) are hardcoded per call site with nothing enforcing they stay exhaustive as the schema evolves — a future foreign key into `categories`/`dayTemplates` not added to the list would silently produce dangling references after a merge.
  evidence: Pre-existing design from the original story implementation (this patch pass only changed how referencing rows are looked up — indexed `.where().anyOf()` instead of a full-table scan — not the caller-supplied field lists themselves). A schema-introspection-based fix would be a real refactor, not a trivial patch.
- source_spec: `_bmad-output/implementation-artifacts/4-7-fiabilisation-des-ecritures.md`
  summary: `ConfigurationView`'s `isSubmittingBlock`/`isSubmittingTemplate` state is a single flag for the whole component rather than scoped per selected day template — switching to a different day template while a previous time-block submission is still in flight shows the newly-selected template's fields as disabled (and later re-enables them) for a request that was never theirs.
  evidence: Pre-existing scoping gap (the button was already wrongly disabled in this scenario before this story); this patch pass widened its visible surface by also disabling the input/select fields (finding 5), but fixing the root cause needs scoping submission state per day-template id, which is a larger state-ownership change than a trivial patch.

## Deferred from: code review of 5-2-affichage-du-depot-sur-la-vue-semaine.md (2026-08-02)

- Erreurs silencieuses lors de mutations Dexie (`db.tasks.update()` ne vérifie pas le nombre de lignes modifiées) [src/components/WeekView.jsx:156] — même gap assumé, déjà différé, sur `TodayView.jsx`
- Style visuel du message d'erreur insuffisant [src/components/WeekView.css] — reprend verbatim le style déjà utilisé dans `TodayView.css`/`ConfigurationView.css`/`PlanningView.css` (pattern systémique)
- Verrouillage silencieux de l'interface (isSubmitting) [src/components/WeekView.jsx:150]
- Permanence de l'état d'erreur [src/components/WeekView.jsx:88-102]

## Deferred from: dev de la story 5-5-accessibilite-visuelle.md (2026-08-07)

- Débordement horizontal de la barre d'onglets sur mobile (390px de large) [src/App.css] — pré-existant, non introduit par cette story : à 390px de large, la rangée d'onglets ("Aujourd'hui", "Semaine", "Dépôt", "Configuration", "Planification") dépasse la largeur du viewport (`scrollWidth` 543px vs `clientWidth` 390px) **même sans zoom**, ce qui force un défilement horizontal pour atteindre "Planification". Vérifié identique sur le commit de base (`62a89f9`, avant tout changement de cette story) via Playwright headless — donc non aggravé par la conversion `px→rem`. Aucun texte n'est tronqué/masqué (pas d'`overflow:hidden`), juste hors-écran. Relève probablement de la Story 5.6 (validation multi-navigateurs, NFR2) plutôt que de l'accessibilité visuelle (NFR8).

## Deferred from: code review of 5-5-accessibilite-visuelle.md (2026-08-07)
- L'application possède 5 onglets au lieu de 4 [src/App.jsx] — deferred, pre-existing
