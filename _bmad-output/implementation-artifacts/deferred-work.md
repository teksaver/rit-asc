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

## Deferred from: code review of 5-5-accessibilite-visuelle.md (2026-08-07)
- L'application possède 5 onglets au lieu de 4 [src/App.jsx] — deferred, pre-existing

## Deferred from: corrections des findings de revue de la story 5.5 (2026-08-07)

_Source : `_bmad-output/implementation-artifacts/spec-5-5-corrections-findings-revue.md`. L'audit de contraste des états interactifs a été complété par calcul (formule WCAG de luminance relative sur les couleurs effectivement rendues). Les 4 paires sous seuil ont été corrigées ; ce qui suit est délibérément écarté, avec sa justification._

> **Correction du 2026-08-07 après revue adverse.** La rédaction initiale de cette section comportait deux erreurs de fond, corrigées ci-dessous : (a) l'exemption WCAG des composants « inactifs » avait été appliquée en bloc à des contrôles qui sont en réalité *occupés* pendant une écriture, ce qui n'est pas la même chose ; (b) des écarts avaient été aiguillés vers la Story 5.3 alors que sa charte réelle (`epics.md:210`) ne les couvre pas. Le périmètre réellement audité a par ailleurs été précisé : **les états dérivés** (survol, focus, animations), **pas** les bordures au repos des composants.

**Écarté à juste titre**

- **Mode sombre — sans objet** [tout le projet] — le volet « impact sur le mode sombre » du finding `[Review][Patch]` ne s'applique pas : le projet ne contient **ni `prefers-color-scheme`, ni `color-scheme`, ni thème alternatif** (vérifié par grep sur `src/**/*.css` et `index.html`). Il n'existe donc aucun second jeu de couleurs sur lequel l'assombrissement des variables de la 5.5 pourrait avoir un effet. Introduire un thème sombre est explicitement hors périmètre — aucune story ne le porte.
- **Contraste des contrôles réellement inactifs** [`src/components/WeekView.jsx:280,294,305` — bornes `isCurrentWeek` / `isMaxWeek`] — ces boutons de navigation sont désactivés parce que la semaine visée n'existe pas, pas parce qu'une écriture est en cours. WCAG 1.4.3 et 1.4.11 exemptent explicitement les composants d'interface inactifs, et ici le faible contraste (`opacity: .4`, 2.18:1) **est** le signal d'indisponibilité. Non-action assumée.
- **3 champs de saisie ne déclarent pas de `color`** et héritent du noir par défaut du navigateur au lieu de `var(--color-text-primary)` : `.configuration-view__input` [`src/components/ConfigurationView.css:80`], `.task-enrichment__new-category` [`src/components/TaskEnrichment.css:43`], `.task-enrichment__checklist-input` [`:68`]. Le contraste obtenu est **meilleur** que la cible (noir pur > `#1F2937`), donc aucun risque d'accessibilité — incohérence de thème, pas violation. Sans véhicule à ce jour.

**Relève de la Story 5.3 (verrous de soumission), et de rien d'autre**

- **Contrôles verrouillés pendant une écriture, sans retour perceptible** [`src/components/ConfigurationView.css:98-100,135,239`, `src/components/PlanningView.css:44,131`, `src/components/WeekView.css:92`, `src/components/TaskCard.css:230`] — contrairement à ce qui était écrit ici initialement, ces `disabled` ne sont **pas** des composants inactifs : ils sont pilotés par `isSubmitting` / `isBusy` / `isLoading` (vérifié sur l'ensemble des `disabled=` du code). Un contrôle occupé doit *annoncer* son occupation ; or `opacity: .6` donne 2.18:1 à 2.81:1, imperceptible, et **`grep -rn 'aria-busy' src` ne rend rien**. C'est exactement l'AC 3 de la Story 5.3 (« ajout d'attributs `aria-busy="true"` sur les éléments verrouillés pendant une sauvegarde »). L'exemption WCAG ne s'applique pas à ce cas.
- **`.task-enrichment__submit` reçoit `disabled` en JSX** (`disabled={isSubmittingCategory}`, [`src/components/TaskEnrichment.jsx:167`]) **sans aucune règle `:disabled` en CSS** — le bouton devient inopérant pendant la soumission **sans le moindre retour visuel**, pas même une `opacity`. Cas le plus aigu de la famille ci-dessus.

**Dette d'accessibilité réelle, SANS VÉHICULE — à rattacher explicitement à une story**

> Ces items ne relèvent pas de la Story 5.3, dont la charte est bornée aux « états de soumission et erreurs UI » de la Vue Semaine et de la Configuration. Les y ranger reviendrait à les blanchir : 5.3 se clôturerait sans les avoir traités, et cette liste les enregistrerait comme pris en charge. Ils attendent un véhicule.

- **Bordures de contrôles sous le seuil WCAG 1.4.11 (3:1) — 13 emplacements.** `--color-muted` mesure 1.18:1 sur le fond de page et 1.24:1 sur une surface blanche. Le round de correctifs n'en a traité qu'un (le bouton fantôme) et a introduit `--color-border-strong` pour cela ; les autres restent en `--color-muted` : `.task-card__checkbox` [`src/components/TaskCard.css:136`] — **le plus critique** : contrôle de complétion principal, `role="checkbox"`, sans texte ni glyphe, dont le contour de 2px est la *seule* information identifiante ; puis `TaskCard.css:248`, `ProgressiveInput.css:12`, `TaskEnrichment.css:44,69`, `ConfigurationView.css:82,115`, `PlanningView.css:105`, `TodayView.css:176`, et `WeekView.css:403,410` (branche `@media print`, où la suppression des ombres laisse la bordure seule séparer les jours sur papier blanc).
- **Indicateur de focus de `.task-card__edit-button`** [`src/components/TaskCard.css:70-73`] — son seul indicateur *auteur* est un passage de fond transparent → `--color-muted`, soit **1.24:1 contre l'état non focalisé** (1.17:1 quand la carte est en état stagnant). L'anneau par défaut du navigateur reste peint (la règle ne pose pas `outline: none`), donc le focus n'est pas invisible, mais l'élément est le seul focusable du projet à ne pas poser l'idiome `outline: 2px solid var(--color-accent)`.
- **5 éléments sans règle `:focus-visible` auteur**, qui retombent sur l'anneau par défaut du navigateur (couleur dépendante de l'OS, sans garantie de contraste contre nos fonds) : `.task-card__checkbox` [`src/components/TaskCard.css:129`], `.task-card__checklist-checkbox` [`:193`], `.task-enrichment__pill` [`src/components/TaskEnrichment.css:27`], `.task-enrichment__submit` [`:83`], et le lien de `.app__not-found` [`src/App.jsx:249`] — ce dernier n'a *aucune* règle CSS propre (le sélecteur `src/App.css:56` ne stylise que le conteneur), il hérite donc entièrement des couleurs de lien du navigateur, y compris son `:active` rouge, ce qui contrevient à la palette « Zen ».
- **Mode `forced-colors` (contraste élevé Windows) non pris en charge** [tout le projet] — dans ce mode le navigateur ne peint aucune `box-shadow`. Or plusieurs signaux d'état ne reposent que sur elle : l'anneau de sélection des modèles et des pastilles (`box-shadow: 0 0 0 2px`), les anneaux `inset` des zones de dépôt, et le halo du champ de saisie. Ce dernier est le cas grave : `.progressive-input__field:focus` pose `outline: none` (seule occurrence du projet), donc en `forced-colors` **il ne reste aucun indicateur de focus**. Distinct du mode sombre : `forced-colors` est un rendu alternatif qui existe sans que le projet ait à l'activer.
- **Les couleurs de catégorie ne forment pas un ensemble fermé à l'exécution** [`src/services/backupService.js:39`] — `db.import(blob, { overwriteValues: true })` écrit les catégories restaurées **sans validation ni assainissement de la couleur**. L'audit « les 7 pastels sont tous conformes (9.84–12.94:1) » ne vaut donc que pour les catégories issues de `PASTEL_PALETTE` et de l'onboarding. `backupService.test.js:72` exerce déjà une restauration portant `color: '#FCA5A5'` — un **rouge**, qui viole en prime la contrainte « palette Zen, pas de rouge d'alerte ». Une sauvegarde éditée à la main ou produite avant une correction de palette peut faire tomber le texte `#1F2937` sous 4.5:1.
- **Deux ombres de `theme.css` recopient encore les canaux d'une variable au lieu d'en dériver** : `--shadow-card` (`rgba(31,41,55,0.1)` = `--color-text-primary`) et `--color-overlay` (`rgba(31,41,55,0.4)`). Les deux ombres ajoutées par le round de correctifs utilisent désormais `color-mix(in srgb, var(--…) N%, transparent)`, qui rend la dérivation réelle ; convertir ces deux-là toucherait des valeurs existantes de `theme.css` (décision produit) et élargit la surface `color-mix` à valider par la Story 5.6.
- **Aucun garde-fou automatisé sur les régressions CSS.** Les deux critères présentés comme « vérifiables mécaniquement » (aucune référence `var()` orpheline, aucun littéral de couleur hors `theme.css`) ont été contrôlés par des scripts ad hoc jamais commités : `package.json` n'expose que `dev`, `dev:lan`, `build`, `lint`, `preview`, `test`. Or `vitest`, `oxlint` et `vite build` sont tous structurellement incapables de détecter une déclaration CSS silencieusement ignorée — c'était précisément la nature du bug `--font-medium`. Un script Node sans dépendance (~30 lignes) branché sur `npm run` fermerait la classe entière.

## Deferred from: code review (spec-5-5-corrections-findings-revue.md)
- Utilisation de color-mix() sans fallback pour les ombres — deferred, pre-existing
- Confirmation visuelle du battement de l'icône stagnante requise par le PO — Raison : on demandera au client de tester en live une fois déployé

## Deferred from: code review (spec-5-3-corrections-findings-revue.md)

- source_spec: `_bmad-output/implementation-artifacts/spec-5-3-corrections-findings-revue.md`
  summary: L'état d'erreur de `WeekView` reste global alors que le verrou est désormais scopé par `taskId` — une affectation qui réussit efface silencieusement l'erreur d'une autre tâche encore non affectée.
  evidence: `assignTask` fait `setError(null)` en entrée. Scénario : A échoue → bannière ; l'utilisateur lance B → bannière effacée ; B réussit → l'échec de A est perdu et sa tâche reste au Dépôt sans que rien ne le signale. Asymétrie introduite par le passage au verrou par tâche (Story 5.3) ; la corriger suppose une erreur par tâche (ou porteuse du `taskId`), soit un changement de modèle hors du périmètre approuvé de cette spec.

- source_spec: `_bmad-output/implementation-artifacts/spec-5-3-corrections-findings-revue.md`
  summary: Sur mobile, la bannière d'erreur n'est rendue qu'à l'intérieur du `<dialog>` du Dépôt — tiroir fermé, l'erreur est invisible et jamais annoncée.
  evidence: `WeekView.jsx` rend `{!isDesktopDepot && errorBanner}` uniquement dans le `<dialog>` (contrainte du top layer, Story 5.2). Si l'utilisateur ferme le tiroir avant que l'écriture Dexie n'échoue, le `role="alert"` naît dans un sous-arbre non affiché. Dans ce cas le remontage du nœud apporté par cette spec est sans effet. Antérieur à cette spec (design 5.2/5.3), non couvert par les tests.

- source_spec: `_bmad-output/implementation-artifacts/spec-5-3-corrections-findings-revue.md`
  summary: Un `importDatabase` qui échoue en cours de route laisse l'application sur une base partiellement remplacée, sans rechargement.
  evidence: La branche `catch` de `confirmRestore` affiche l'erreur et libère le verrou, mais ne planifie aucun rechargement. Le raisonnement qui justifie le rechargement sur le chemin de succès (« la base sur disque a bougé ») vaut tout autant ici si l'import a déjà écrit avant d'échouer. Antérieur à cette spec ; toucher à la sémantique du rechargement est explicitement en *Ask First*.

## Deferred from: code review (2026-08-08)
- Révocation d'URL Blob peu fiable (utilisation de setTimeout 0 pour la révocation)
- Dégradation de performance par renders non mémoïsés dans WeekView
- Media query hover inadéquate (@media hover: hover au lieu de any-hover)

## Deferred from: code review (spec-5-3-corrections-findings-revue-2.md)

- source_spec: `_bmad-output/implementation-artifacts/spec-5-3-corrections-findings-revue-2.md`
  summary: Une écriture Dexie qui ne se règle jamais verrouille le `taskId` définitivement — la carte reste `aria-busy` et inerte sans issue.
  evidence: `assignTask` ne purge `pendingTaskIdsRef` que dans son `finally` ; si la promesse ne se règle ni ne rejette (upgrade Dexie bloqué par un autre onglet, par exemple), le `finally` n'est jamais atteint. Le défaut préexiste au verrou par `taskId` (il était identique avec le booléen global). Traiter demanderait un `Promise.race` avec délai d'expiration, soit une décision de conception sur la sémantique d'échec, hors périmètre de ce round.

- source_spec: `_bmad-output/implementation-artifacts/spec-5-3-corrections-findings-revue-2.md`
  summary: Le refus d'action pendant une écriture est muet — un contrôle `aria-disabled` reste opérable et jette l'interaction sans rien annoncer.
  evidence: Depuis la conversion, le `<select>` d'affectation et le bouton « Retirer » acceptent l'interaction puis l'ignorent ; le `<select>` affiche même brièvement l'option choisie avant que le `setTimeout` de `TaskCard` ne la rende au placeholder. `aria-busy` sur la carte explique l'inaction aux technologies d'assistance, mais rien ne le fait pour un utilisateur voyant. Un nœud `aria-live` de refus relève d'une décision UX (ton non punitif, palette Zen) qui dépasse ce round.

- source_spec: `_bmad-output/implementation-artifacts/spec-5-3-corrections-findings-revue-2.md`
  summary: La garde `if (disabled) return` du bouton « Retirer » de `TaskCard`, son `aria-disabled` et la règle CSS associée ne sont exercés par aucun test.
  evidence: `WeekView` ne passe pas `onUnassign`, le bouton n'y est donc jamais rendu ; `TaskCard.test.jsx` ne couvre que les gestes ; `TodayView.test.jsx` teste « Retirer » mais jamais en état `isSubmitting`. Le chemin est correct par construction mais non couvert — à traiter avec la couverture de `TodayView`.

## Deferred from: code review (spec-5-4-corrections-findings-revue.md)

- source_spec: `_bmad-output/implementation-artifacts/spec-5-4-corrections-findings-revue.md`
  summary: La détection de conflit d'écrasement s'appuie sur le snapshot `useLiveQuery` alors que l'écriture relit la base — une journée créée par un autre onglet peut donc être écrasée sans la confirmation prévue.
  evidence: `assignTemplate` et `duplicateWeek` décident d'afficher la modale à partir de `plannedDaysByDate` / `nextWeekPlannedDaysByDate`, snapshots du rendu. Depuis la lecture transactionnelle, ce cas ne lève plus de `ConstraintError` : il aboutit silencieusement. L'arbitrage est réel — avant, l'utilisateur voyait un message d'erreur ; désormais il ne voit rien. Corriger demande de détecter le conflit DANS la transaction et de remonter une demande de confirmation, soit un changement de « quand la confirmation est demandée », explicitement placé sous « Ask First » par la spec de ce round.

- source_spec: `_bmad-output/implementation-artifacts/spec-5-4-corrections-findings-revue.md`
  summary: Supprimer un `plannedDay` lors d'une duplication laisse orphelines les tâches qui le référencent — elles disparaissent du Dépôt comme de la semaine.
  evidence: La branche `else if (existingNext) await db.plannedDays.delete(existingNext.id)` de `performDuplicate` ne touche pas `db.tasks`, et la portée de la transaction (`'rw', db.plannedDays`) le lui interdirait de toute façon. Les tâches concernées gardent un `plannedDayId` pointant vers une ligne disparue : leur `status`/`plannedDayId` ne correspond plus au sentinelle `UNASSIGNED_PLANNED_DAY_ID`, elles ne reviennent donc jamais au Dépôt. Défaut préexistant à ce round (la branche `delete` vient de la Story 5.4 elle-même) ; le traiter demande d'élargir la portée transactionnelle et de décider du sort des tâches (retour au Dépôt ? suppression ?), soit une décision produit.

- source_spec: `_bmad-output/implementation-artifacts/spec-5-4-corrections-findings-revue.md`
  summary: `isPlanBusyRef` est rendu un commit avant que `aria-disabled`/`aria-busy` ne retombent — brève fenêtre où un contrôle annoncé indisponible accepte un clic.
  evidence: Le `finally` de `performAssign`/`performDuplicate` remet le ref à `false` de façon synchrone, alors que `setIsAssigning(false)` n'est commité qu'au rendu suivant. C'est le miroir exact de la désynchronisation que le verrou visait à supprimer, mais dans le sens inoffensif : le clic accepté démarre une opération légitime qui reprend le verrou, aucune double écriture n'est possible. Corriger demanderait de libérer le verrou depuis un effet post-commit, soit une pièce mobile de plus pour un défaut purement cosmétique.

## Deferred from: vérification manuelle mobile de la Story 5.6 (2026-08-08)

- source_spec: `_bmad-output/implementation-artifacts/runbook-verification-navigateur-mobile.md`
  summary: Une tâche assignée à une plage, marquée « terminée » (checkbox), puis retirée (swipe ou bouton « Retirer ») disparaît de toute l'interface — plus visible ni dans le Dépôt, ni dans la journée, ni nulle part ailleurs.
  evidence: Repéré par Sylvain en test tactile réel (Chrome/Safari mobile). `unassignTask` [`src/components/TodayView.jsx:129`] remet `plannedDayId` à `UNASSIGNED_PLANNED_DAY_ID` et `timeBlockId` à `null`, mais ne touche jamais `status`. Le Dépôt (`WeekView.jsx`, `TaskList.jsx`, `TodayView.jsx`) interroge l'index composé `[status+plannedDayId]` avec `status: 'inbox'` : une tâche restée `completed` ne matche donc plus cette requête, ni celle du jour d'origine (dont le `plannedDayId` a changé). La ligne reste bien dans Dexie (pas de perte de données), simplement injoignable depuis l'UI — aucune vue « Terminées » n'existe pour la retrouver. Repéré en 2.3 (2026-07-04, 2e passe) comme « actuellement impossible à atteindre via l'UI » ; désormais atteignable depuis que la checkbox de complétion est exposée sur les tâches déjà assignées à une plage (Epic 3). Nécessite une décision produit (dé-cocher automatiquement au retrait ? vue « Terminées » dédiée ?) — action item ouvert dans `sprint-status.yaml` (epic 5), en attente d'une story dédiée. Hors périmètre NFR2 de la Story 5.6 (compatibilité multi-navigateurs/écrans).

## Deferred from: revue adversariale de la Story 5.6 (2026-08-08)

_Note : le constat « le dernier onglet n'entre pas dans le champ au focus clavier », d'abord consigné ici, a finalement été **corrigé dans le même round** (`App.jsx`, gestionnaire `onFocus`) plutôt que différé — il n'apparaît donc plus ci-dessous. De même, l'anneau de focus rogné par `overflow-x` a été corrigé (`App.css`, padding + marges négatives compensatoires)._

- source_spec: `_bmad-output/implementation-artifacts/5-6-validation-multi-navigateurs.md`
  summary: Si la prop `draggable` d'une `TaskCard` repasse à `false` pendant qu'un minuteur de pression longue court, la carte peut quand même décoller et déclencher un `onDrop`.
  evidence: `draggable` est dynamique en pratique (`assignOptions.length > 0` dans `TodayView.jsx`, `hasAnyPlannedDay` dans `WeekView.jsx`) et peut donc changer sous l'effet d'un `useLiveQuery` pendant l'appui. Le rappel du minuteur capture `draggable` par fermeture au `pointerdown` et ne le revérifie jamais : `beginDrag()` s'exécute sur une carte devenue non déplaçable. La fenêtre est étroite mais s'est **élargie avec le ré-armement** introduit par ce round — le minuteur peut désormais tirer bien après les 350ms initiales tant que le doigt balaye. Corriger demande une `ref` miroir de `draggable` lue dans le rappel ; laissé de côté faute de scénario utilisateur observé.

- source_spec: `_bmad-output/implementation-artifacts/5-6-validation-multi-navigateurs.md`
  summary: Masquer la barre de défilement de la barre d'onglets supprime la seule affordance à la souris pour atteindre un onglet hors champ.
  evidence: `scrollbar-width: none` et `::-webkit-scrollbar { display: none }` (App.css) ont été ajoutés sur demande explicite d'un finding de revue, pour éviter qu'une barre native ne rogne les hitboxes de 44px (NFR5). Contrepartie relevée par la revue adversariale suivante : sur une fenêtre de bureau étroite (~390px), un utilisateur à la souris sans molette horizontale ni réflexe Maj+molette n'a plus d'indice visuel ni de poignée pour faire défiler le bandeau. Le clavier est désormais couvert (gestionnaire `onFocus`) et le tactile n'a jamais eu besoin de barre. Traiter demanderait une affordance de substitution (dégradé de bord, chevrons), soit une décision UX — palette « Zen », pas de rouge d'alerte — qui dépasse ce round.

- source_spec: `_bmad-output/implementation-artifacts/5-6-validation-multi-navigateurs.md`
  summary: Le mock `matchMedia` par défaut de `setupTests.js` a un `addEventListener` inerte : aucun test ne peut simuler un changement de media query sans réécrire son propre échafaudage.
  evidence: Le défaut installé dans `src/setupTests.js` renvoie `matches: false` et des écouteurs no-op. Tout composant réagissant à une transition (le `prefers-reduced-motion` ou le `forced-colors` déjà signalés dans ce fichier, par exemple) impose de dupliquer à la main un faux `MediaQueryList` — ce que `WeekView.test.jsx` fait déjà à deux endroits. L'exigence technique de la Story 5.6 (« le mock doit permettre la surcharge de sa valeur de retour ») est satisfaite, mais par copier-coller. Un utilitaire de test partagé exposant un `MediaQueryList` pilotable serait le bon véhicule ; hors périmètre NFR2.

## Deferred from: checkpoint review de la PR #9 — Epic 5 (2026-08-10)

- source_spec: `_bmad-output/implementation-artifacts/5-2-affichage-du-depot-sur-la-vue-semaine.md`
  summary: Une tâche affectée à un jour **sans plage horaire** n'a aucun chemin de retrait : elle reste visible mais inerte dans la Vue Semaine, et sans bouton « Retirer », sans swipe ni sélecteur dans la Vue Aujourd'hui.
  evidence: Deux entrées produisent cet état, toutes deux livrées par la Story 5.2 — l'option « Jour entier » du sélecteur accessible [`src/components/WeekView.jsx:518`] et la dépose sur le `<li>` du jour, qui porte lui-même `data-time-block={dayDropKey}` [`src/components/WeekView.jsx:675`]. Les deux passent par `assignTask`, où `timeBlockId || null` [`src/components/WeekView.jsx:230`] écrit un `null` délibéré. La tâche s'affiche ensuite sous « Tâches sans plage horaire », rendue par `TaskListItem` [`src/components/TaskListItem.jsx:2`], un `<li>{title}</li>` sans aucune interaction ; `WeekView` ne passe `onUnassign` à aucun `TaskCard`. Depuis `TodayView`, et seulement le jour même, elle tombe dans « Tâches non classées » [`src/components/TodayView.jsx:279`] : `isAssignedToBlock` vaut `false`, donc ni le bouton « Retirer » [`src/components/TaskCard.jsx:363`] ni la désaffectation par swipe [`src/components/TaskCard.jsx:244`] ne sont rendus, et `assignOptions` n'y étant pas passé, le sélecteur « Affecter à » [`src/components/TaskCard.jsx:384`] non plus. Seul le glisser-déposer vers une plage l'en sort. **Distinct des orphelins déjà consignés** dans ce fichier (branche `delete` de `performDuplicate`, `PlannedDay` supprimé) et de l'action item Epic 3 : ceux-là portent tous sur une **référence morte** (`plannedDayId`/`timeBlockId` vers une ligne disparue), ici la référence est valide et le `null` intentionnel. L'AC de la Story 6.1 (« ne laisse aucune tâche orpheline ») ne couvrait donc pas ce cas — AC ajoutée le 2026-08-10 dans `epics.md` pour porter l'invariant d'accessibilité du retrait. Correctif = décision produit : rendre la grille de la semaine interactive (`TaskListItem` → `TaskCard` avec `onUnassign`, ou bouton « Retirer » sur la section « sans plage horaire »), ce qui fermerait aussi le cas plus large d'une tâche posée sur un jour futur et récupérable seulement ce jour-là ; ou retirer **les deux** entrées au niveau jour, au prix d'une affordance délibérée — le sélecteur clavier ne doit pas être une version dégradée du glisser-déposer [`src/components/WeekView.jsx:501`].

## Deferred from: code review of 6-1-gestion-complete-des-journees-types.md (2026-08-10)

- [Review][Defer] Orphaned Status Inconsistency (Tasks returned to Depot retain 'planned' status instead of 'inbox') — deferred, pre-existing (already an action item in sprint status)
- [Review][Defer] Hardcoded CSS gap in `.configuration-view__block-info` — deferred, pre-existing
- [Review][Defer] Vague, Useless Error Handling (no collision check on rename) — deferred, pre-existing
- [Review][Defer] Alert Remounting (Reckless unmount of error banner during mobile depot toggle) — deferred, pre-existing

## Deferred from: revue adversariale à froid (Blind Hunter) des correctifs de revue de la Story 6.1 (2026-08-10)

- source_spec: `_bmad-output/implementation-artifacts/spec-6-1-corrections-findings-revue.md`
  summary: `addTimeBlock` et `submitEditBlock` valident le chevauchement des plages horaires contre l'instantané `useLiveQuery` du rendu, sans revérifier à l'intérieur d'une transaction Dexie au moment de l'écriture.
  evidence: Contrairement à `upsertPlannedDay` dans `WeekView.jsx` (Story 5.4), qui relit explicitement la base dans sa transaction pour éviter ce TOCTOU, `ConfigurationView.jsx` s'appuie uniquement sur `timeBlocks.some(...)` calculé au rendu. Deux écritures quasi simultanées (deux onglets, ou ajout + édition rapprochés) peuvent chacune passer la vérification périmée et persister des plages réellement chevauchantes. Pattern pré-existant depuis la Story 2.1 (`addTimeBlock`), repris à l'identique par la Story 6.1 (`submitEditBlock`) pour rester cohérent avec le code voisin plutôt que d'introduire une divergence.

- source_spec: `_bmad-output/implementation-artifacts/spec-6-1-corrections-findings-revue.md`
  summary: Rien n'empêche un ajout/une édition de plage horaire de s'intercaler pendant la cascade de suppression d'une Journée Type, pouvant créer un `timeBlock` orphelin ou faire aboutir silencieusement une édition sur une plage déjà supprimée.
  evidence: `performDeleteDayTemplate` (transaction `rw` sur 4 tables) et `addTimeBlock`/`submitEditBlock` (transactions séparées, plus courtes) ne se coordonnent pas entre elles. Un `db.timeBlocks.add`/`update` concurrent qui s'intercale entre les étapes de la cascade peut soit créer une ligne référençant un `dayTemplateId` qui vient de disparaître (jamais nettoyée), soit cibler un `blockId` que la cascade a déjà supprimé — Dexie ne lève alors aucune erreur sur un `update` à 0 ligne affectée, donc le formulaire d'édition se referme comme si l'écriture avait réussi alors que rien n'a été persisté. Fenêtre étroite (deux actions humaines quasi simultanées, ou deux onglets), mais aucun verrou ne l'empêche.

- source_spec: `_bmad-output/implementation-artifacts/spec-6-1-corrections-findings-revue.md`
  summary: `templateErrorMsg`/`blockErrorMsg` sont des emplacements uniques par section (pas scopés par id) et sans clé de séquence, alors que le verrouillage lui-même est scopé par élément (AD-7) — deux échecs concurrents sur des lignes différentes peuvent s'écraser l'un l'autre, ou ne pas être réannoncés aux lecteurs d'écran s'ils partagent le même libellé.
  evidence: Contrairement à `WeekView.jsx` (`error`/`planError`, chacun avec un `errorSeqRef` incrémental garantissant un nœud `role="alert"` neuf par échec), `ConfigurationView.jsx` n'a qu'un seul `templateErrorMsg` et un seul `blockErrorMsg` pour toute la liste, sans indication de QUEL modèle/plage est concerné, et sans clé de remontage : deux échecs consécutifs produisant le même texte littéral (ex. deux suppressions de modèles différents échouant toutes deux avec « Impossible de supprimer ce modèle. ») ne provoquent qu'une seule annonce. Corriger correctement demanderait de scoper l'erreur par id, à l'image du verrou lui-même — au-delà d'un correctif trivial.

- source_spec: `_bmad-output/implementation-artifacts/spec-6-1-corrections-findings-revue.md`
  summary: Le `<div role="alert">` de statut Sauvegarde/Restauration reste monté en permanence (seuls sa classe et son texte changent), contrairement au motif « nœud neuf par message » déjà établi ailleurs dans ce même fichier et dans `WeekView.jsx` — probable absence d'annonce aux lecteurs d'écran lors d'un changement de statut.
  evidence: Pré-existant depuis la Story 4.3 (Sécurité et Sauvegarde), non touché par la Story 6.1 ni par ses correctifs de revue. Le motif correct (nœud `role="alert"` remonté via une `key` incrémentale à chaque nouveau message) est déjà appliqué à `templateErrorMsg`/`blockErrorMsg` dans ce même fichier et à `error`/`planError` dans `WeekView.jsx` ; il manque ici.

- source_spec: `_bmad-output/implementation-artifacts/spec-6-1-corrections-findings-revue.md`
  summary: Ouvrir un formulaire de renommage/édition inline ne déplace jamais le focus dans son premier champ, et l'annuler ne le restitue pas au bouton « Modifier » déclencheur — contrairement à toutes les autres transitions transitoires de ce fichier (dialogues de confirmation, formulaires de création).
  evidence: `startRenameTemplate`/`startEditBlock`/`cancelRenameTemplate`/`cancelEditBlock` ne portent aucune gestion de focus. Pré-existant depuis l'implémentation initiale de la Story 6.1 ; distinct du correctif de focus déjà appliqué (celui-ci ne couvre que la restitution de focus après une action de **suppression**, dialogue de confirmation compris — cf. `deleteTriggerRef`/`deleteFallbackFocusRef`).

- source_spec: `_bmad-output/implementation-artifacts/spec-6-1-corrections-findings-revue.md`
  summary: La liste des Journées Types (et les `<option>` de catégorie) s'affiche dans l'ordre brut renvoyé par `db.dayTemplates.toArray()` (ordre des clés UUID), non trié par nom — contrairement à `sortedTimeBlocks`, explicitement trié par heure de début quelques lignes plus bas.
  evidence: Pré-existant depuis la Story 2.1. Un nouveau modèle peut apparaître n'importe où dans la liste, et l'ordre peut changer d'une session à l'autre selon l'ordre de création. Non touché par la Story 6.1 ni ses correctifs.

- source_spec: `_bmad-output/implementation-artifacts/spec-6-1-corrections-findings-revue.md`
  summary: La couleur de fond d'une plage horaire provient directement de la couleur brute stockée sur sa catégorie, sans jamais être confrontée aux couleurs de texte fixes (`--color-text-primary`/`--color-text-secondary`) des libellés et boutons posés dessus — aucun calcul ni garde-fou de contraste.
  evidence: Pré-existant depuis la Story 2.1 (`style={{ backgroundColor: category?.color }}`) ; la Story 6.1 n'a fait qu'ajouter un ternaire pour neutraliser ce fond pendant l'édition, sans toucher au fond lui-même. Une couleur de catégorie saturée ou sombre peut faire échouer le contraste NFR8 pour le texte/les boutons « Modifier »/« Supprimer » qui se superposent.

- source_spec: `_bmad-output/implementation-artifacts/spec-6-1-corrections-findings-revue.md`
  summary: `backupFileName` horodate le nom de fichier de sauvegarde via `date.toISOString()` (UTC), qui peut différer d'une à deux heures de l'heure murale locale de l'utilisateur selon la saison/le fuseau.
  evidence: Pré-existant depuis la Story 4.3, sans rapport avec la Story 6.1 ou ses correctifs. Un utilisateur sauvegardant à 23h30 heure locale (UTC+2 l'été) obtient un fichier horodaté du lendemain.

## Deferred from: code review of 6-1-gestion-complete-des-journees-types.md (2026-08-11)

- No Screen Reader Announcements for Async Actions — No aria-live region for save/delete success/failure.
- Global Error State for Concurrent Operations — Singular state variables for errors.
- Inconsistent Error Clearing — Opening a dialog blindly clears existing errors.
- Zombie Focus Fallback is Fragile — Relies on headers, disrupts keyboard flow.
- Hardcoded Magic Numbers in CSS — min-height: 44px; etc.
- Renamed template name matches an existing template — pre-existing, collision check absent.

- source_spec: `_bmad-output/implementation-artifacts/spec-6-1-corrections-findings-revue-3.md`
  summary: Le bouton de sélection d'une Journée Type utilise `aria-pressed`, qui déclare une sémantique de bouton bascule (peut se dépresser lui-même) alors que ce groupe se comporte en réalité comme une sélection unique parmi plusieurs (un radiogroup) — cliquer sur un bouton déjà sélectionné ne le désélectionne jamais, seul le choix d'un AUTRE élément change l'état.
  evidence: Relevé indépendamment par deux passes de revue adversarielle. Corrige déjà la violation plus grave qui existait avant (un `<form>` apparaissant dans un `role="listbox"` à l'édition, et l'option sélectionnée qui en disparaissait) ; un pattern `radiogroup`/`role="radio"`/`aria-checked` serait plus juste mais dépasse le périmètre des 2 findings ARIA traités ici.
- source_spec: `_bmad-output/implementation-artifacts/spec-6-1-corrections-findings-revue-3.md`
  summary: Quand une sauvegarde tardive d'**édition de plage horaire** fait suivre le formulaire ouvert vers son clone pendant que l'utilisateur a le focus sur un bouton du formulaire (ex. « Annuler ») plutôt que sur un champ, le focus retombe sur `<body>` après le remontage du `<li>` sous le nouvel id, au lieu d'être restitué au bouton équivalent du nouveau rendu.
  evidence: Le correctif empêche déjà le pire cas (le focus était auparavant arraché de force VERS le champ de saisie, quel que soit l'endroit où l'utilisateur se trouvait) ; ce résidu est de la même nature que « Zombie Focus Fallback is Fragile » ci-dessus (accepté), et nécessiterait une `Map` de refs supplémentaire pour les boutons internes au formulaire ouvert, pour un cas déjà étroit (frappe tardive + focus déplacé sur un bouton + sauvegarde qui aboutit dans cette fenêtre précise). Portée RÉDUITE le 2026-08-11 (`spec-6-1-corrections-findings-revue-4.md`) : ne concerne plus le renommage d'une Journée Type, dont l'archive+clone a été réverté — sans bascule d'id, il n'y a plus de remount, donc le bouton ciblé garde réellement son focus (test de régression dédié). Seule l'édition de plage, qui archive+clone toujours, reste concernée.

## Deferred from: code review of 6-1-gestion-complete-des-journees-types.md (2026-08-11, 3e revue)

- Unsafe edit cancellation masking race conditions [src/components/ConfigurationView.jsx]
- Redundant database queries in archive [src/components/ConfigurationView.jsx]
- Direct DOM Focus Manipulation Interleaved with React [src/components/WeekView.jsx]
- Full Table Scans in Memory (timeBlocks) [src/services/cycleJump.js]
- Missing Database Indexes for Soft Deletes [src/db.js] — ⛓️ **Bloqué par « Incomplete Data Migration Strategy » ci-dessous, et l'inverse est faux : les traiter dans cet ordre est obligatoire.** IndexedDB n'indexe pas une ligne dont la propriété indexée vaut `undefined` ; tant qu'aucune migration n'a rempli `archived: false` sur les lignes existantes, aucun index sur `archived` ne peut servir à quoi que ce soit. Pris séparément, celui-ci sera tenté puis abandonné.
- Diary-Entry Code Comments [src/db.js]
- Inefficient Relational Joining [src/services/cycleJump.js]
- Missing Critical Edge-Case Tests [tests]
- Bypassing Test Factories [tests]
- Process IDs Leaking into Test Names [tests]
- Incomplete Data Migration Strategy (archived is undefined instead of false) [src/db.js] — ⛓️ **Prérequis de « Missing Database Indexes for Soft Deletes » ci-dessus.**
- Product decisions buried in implementation artifacts [docs]
- E2E test coverage absent [docs]
- epics.md structural rot [docs]
- sprint-status.yaml unstructured notes abuse [docs]
- Missing History Preservation Acceptance Criterion for DayTemplate Renames [spec]

- source_spec: `_bmad-output/implementation-artifacts/spec-6-1-corrections-findings-revue-4.md`
  summary: Rendre à l'écran les plages horaires historiques — une journée devrait afficher, en lecture seule et en plus de ses plages actives, les plages archivées de son propre modèle encore référencées par une de ses tâches, pour qu'une tâche terminée retrouve son créneau d'époque au lieu de tomber dans le seau « sans plage ».
  evidence: Découpé de la spec-4 le 2026-08-11 sur décision de Sylvain, la spec atteignant ~4 050 tokens contre 1 600 recommandés. C'est le seul des trois sujets qui n'est pas un constat de la 3e revue : il a été découvert en analysant le finding sur le renommage. Son rayon d'explosion lui est propre — il touche le rendu de `TodayView.jsx` et `WeekView.jsx`, et se heurte à trois pièges identifiés (toute plage rendue portant `data-time-block` devient cible de dépôt via `TaskCard.jsx:36-39` ; `assignOptions` de `TodayView` dérive de la liste rendue `L114-121` ; le moteur de suggestions tourne par plage rendue `L197`), donc la plage historique doit se rendre en lecture seule. Le préjudice actuel est de navigation, pas de perte de donnée : `submitEditBlock` préserve déjà le `timeBlockId` des tâches terminées, seul l'affichage l'ignore. Règle retenue si repris : plage historique = `archived` ET `dayTemplateId` du modèle de la journée ET référencée par une tâche de cette journée — aucune arithmétique de dates nécessaire. Constat adjacent à traiter en même temps : `timeBlockId: null` (« Jour entier », délibéré) et « pointe vers une plage archivée » tombent aujourd'hui dans le même seau, d'où le titre trompeur de `TodayView.jsx:283-285`.

## Deferred from: revue adversariale (Blind Hunter + Edge Case Hunter) de spec-6-1-corrections-findings-revue-4.md (2026-08-12)

- source_spec: `_bmad-output/implementation-artifacts/spec-6-1-corrections-findings-revue-4.md`
  summary: `ensureOnboarding` (`src/services/onboarding.js:53`) compte `db.dayTemplates.count()` sans filtrer `archived`, et la sortie anticipée `if (dayTemplateCount > 0) return` (`L74`) se trouve au-dessus de tout le reste — un utilisateur qui supprime sa dernière Journée Type laisse une ligne archivée derrière lui, et l'onboarding ne re-sème plus jamais ni le modèle standard ni la journée du jour.
  evidence: Relevé indépendamment par les deux revues. La spec-4 avait diagnostiqué la mauvaise ligne (`L90`, la lecture du `plannedDay`) : son correctif était inatteignable, puisqu'il faut `dayTemplateCount === 0` pour l'atteindre alors qu'archiver un modèle laisse sa ligne. Correctif inerte, commentaire mensonger et test à fixture impossible retirés le 2026-08-12 ; `onboarding.js` est revenu à son état d'origine. **Statu quo décidé par Sylvain le 2026-08-12** : l'utilisateur a supprimé son modèle délibérément, le lui faire réapparaître au redémarrage serait pire, et ce n'est pas une impasse — il peut recréer une Journée Type dans Configuration. L'onboarding reste « premier lancement uniquement ». À rouvrir seulement si le parcours « j'ai tout supprimé » devient un vrai cas d'usage.
- source_spec: `_bmad-output/implementation-artifacts/spec-6-1-corrections-findings-revue-4.md`
  summary: `upsertPlannedDay` (`src/components/WeekView.jsx`) relit la journée planifiée dans sa transaction mais ne revalide jamais que le modèle visé est encore actif ; sa transaction ne couvre que `db.plannedDays`, donc `performArchiveDayTemplate` peut committer entre-temps et laisser une journée ACTIVE pointer vers un modèle ARCHIVÉ — la journée s'affiche alors sous le nom d'un modèle supprimé, avec zéro plage horaire.
  evidence: Relevé par les deux revues. Falsifie l'invariant affirmé en commentaire dans `WeekView.jsx` (« un `plannedDay` non archivé ne pointe jamais vers un `dayTemplateId` archivé, car les deux s'archivent ensemble »), qui reste vrai pour le chemin de suppression mais pas pour une assignation concurrente. Exige deux onglets : la modale de confirmation, elle, bloque l'accès à Configuration dans le même onglet. Conforme au précédent du projet, qui diffère les courses multi-onglets comme « risque théorique hors scope pour une PWA locale mono-utilisateur » (cf. entrée du 2026-07-04 sur `hasOverlap`). Le correctif tient en 4 lignes : élargir la transaction à `db.dayTemplates` et refuser d'écrire si le modèle est archivé.
- source_spec: `_bmad-output/implementation-artifacts/spec-6-1-corrections-findings-revue-4.md`
  summary: Depuis le retrait de `&date` en v12, une sauvegarde contenant DEUX journées ACTIVES sur une même date s'importe silencieusement au lieu d'être rejetée par une `ConstraintError` ; l'IHM tranche ensuite de façon non déterministe (`reduce` dernier-gagnant en Vue Semaine, `.first()` de l'index en Vue Aujourd'hui).
  evidence: Relevé par les deux revues. Contrepartie assumée du retrait de l'index, qui rejetait aussi le cas LÉGITIME (une ligne archivée + une ligne active sur la même date) — c'est précisément le blocage que la v12 lève. `backupService.js` ne fait aucune validation de domaine : la refermer proprement demande une passe de validation post-import (dédoublonner par date, archiver les surnuméraires), qui est un travail à part entière et concerne toutes les tables, pas seulement `plannedDays`. Aucun chemin de l'app ne produit cet état : seul un fichier fabriqué ou corrompu le peut.
- source_spec: `_bmad-output/implementation-artifacts/spec-6-2-attacher-une-routine-a-une-journee-type.md`
  summary: Détacher une Routine d'une Plage Horaire s'exécute sans confirmation, contrairement aux autres actions destructives de ConfigurationView.jsx.
  evidence: Relevé en revue (Blind Hunter). Blast radius plus faible qu'une suppression réelle (la tâche source et les clones déjà instanciés restent intacts, seule l'instanciation future s'arrête) — pas un blocage, mais une incohérence UX avec le pattern de confirmation déjà en place pour la suppression d'un modèle/d'une plage.
- source_spec: `_bmad-output/implementation-artifacts/spec-6-2-attacher-une-routine-a-une-journee-type.md`
  summary: Attacher/détacher une Routine ne produit aucun retour `aria-live` de succès pour un utilisateur de lecteur d'écran, seule l'erreur est annoncée.
  evidence: Relevé en revue (Blind Hunter). Même classe que le constat différé pré-existant "No Screen Reader Announcements for Async Actions" (Story 6.1, ConfigurationView.jsx) — nouvelle instance du même gap sur du code neuf, pas un défaut spécifique à cette story.
- source_spec: `_bmad-output/implementation-artifacts/spec-6-2-attacher-une-routine-a-une-journee-type.md`
  summary: Aucune règle ne définit si une tâche Routine (source, pas un clone) peut elle-même être marquée `completed`, ni si elle doit alors rester proposée à l'attachement/au clonage.
  evidence: Relevé en revue (Blind Hunter). Ni les AC de l'Epic 6 ni le spec 6.2 n'abordent ce cas ; nécessite une décision produit avant d'ajouter un filtre `status` côté sélecteur/instanciation.
- source_spec: `_bmad-output/implementation-artifacts/spec-6-2-attacher-une-routine-a-une-journee-type.md`
  summary: Un clone de Routine déplacé manuellement (glisser-déposer) vers une autre Plage du même jour, puis suivi d'une nouvelle instanciation pour cette date (réassignation ou re-duplication de semaine), peut produire un second clone au niveau de la Plage d'origine.
  evidence: Relevé en revue round 2 (Blind Hunter). La clé d'idempotence de `instantiateRoutineClones` (couple `sourceRoutineId`/`timeBlockId`) est dérivée de la position COURANTE des tâches déjà présentes sur le jour, pas d'une identité stable du clone — un déplacement manuel rend l'ancienne clé "libre" à nouveau. Déclencheur à plusieurs étapes (déplacer PUIS retrigger l'instanciation), non couvert par les AC actuelles.
- source_spec: `_bmad-output/implementation-artifacts/spec-6-2-attacher-une-routine-a-une-journee-type.md`
  summary: Réassigner une date déjà planifiée à un AUTRE modèle de Journée Type ne nettoie pas les clones de Routine instanciés sous l'ancien modèle ; ils restent, référençant des Plages qui n'appartiennent plus au modèle courant du jour.
  evidence: Relevé en revue round 2 (Blind Hunter). Aucune AC ne couvre le sort souhaité (archiver ? repasser en « Jour entier » ? supprimer ?) — nécessite une décision produit avant correctif.
- source_spec: `_bmad-output/implementation-artifacts/spec-6-2-attacher-une-routine-a-une-journee-type.md`
  summary: Le contrôle d'attache d'une Routine (`<select>` + bouton « Attacher ») dans ConfigurationView.jsx est un `<div>`, pas un `<form>` : la touche Entrée ne soumet rien, contrairement aux autres formulaires de création/édition du même fichier.
  evidence: Relevé en revue round 2 (Blind Hunter). Incohérence UX mineure, aucun impact fonctionnel (le bouton reste cliquable).
- source_spec: `_bmad-output/implementation-artifacts/spec-6-2-attacher-une-routine-a-une-journee-type.md`
  summary: Un `templateRoutines` peut référencer une tâche dont `isRoutine` est redevenu `false` si une sauvegarde restaurée réintroduit un état incohérent (aucune validation de domaine à l'import).
  evidence: Relevé en revue round 2 (Edge Case Hunter). État normalement inatteignable via l'UI (le garde de démarquage bloque tant qu'un attachement actif existe) ; même classe que les autres gaps de validation d'import déjà différés (cf. entrées du 2026-08-12 sur `spec-6-1-corrections-findings-revue-4.md`).
- source_spec: `_bmad-output/implementation-artifacts/spec-6-2-attacher-une-routine-a-une-journee-type.md`
  summary: Le toggle « Routine » de TaskEnrichment.jsx échoue silencieusement (aucun message) si la tâche a été supprimée entre le rendu et le clic (course multi-onglets).
  evidence: Relevé en revue round 2 (Edge Case Hunter). Même famille de risque théorique que les courses multi-onglets déjà différées ailleurs dans le projet (cf. entrées `hasOverlap`/`upsertPlannedDay`) — hors scope pour une PWA locale mono-utilisateur.
- source_spec: `_bmad-output/implementation-artifacts/spec-6-2-attacher-une-routine-a-une-journee-type.md`
  summary: Dans le `<select>` d'attache d'une Plage, une nouvelle sélection faite pendant qu'un envoi précédent sur ce même bloc est encore en vol peut être silencieusement écrasée à la résolution de l'envoi précédent.
  evidence: Relevé en revue round 2 (Edge Case Hunter). Fenêtre de course étroite, cohérente avec le niveau de tolérance déjà accepté pour des races similaires ailleurs dans ConfigurationView.jsx.
- source_spec: `_bmad-output/implementation-artifacts/spec-6-2-attacher-une-routine-a-une-journee-type.md`
  summary: Plusieurs boutons "Détacher" d'un même bloc peuvent partager un `aria-label` identique quand deux Routines attachées ont le même titre, ou quand l'une d'elles est un attachement orphelin ("Tâche supprimée"), bien que chacun cible un `templateRoutine.id` différent.
  evidence: Relevé en revue round 3 (Blind Hunter). Ambiguïté pour les utilisateurs de lecteur d'écran, aucun impact fonctionnel (chaque bouton agit correctement sur sa propre ligne). ✅ **CLOS le 2026-08-13** — relevé une 2ᵉ fois par la revue de code (round 4) sous le titre « Ambiguous ARIA Labels », remonté dans le périmètre sur décision de Sylvain et corrigé (`aria-label` suffixé par les horaires de la Plage).
- source_spec: `_bmad-output/implementation-artifacts/spec-6-2-attacher-une-routine-a-une-journee-type.md`
  summary: Ouvrir "Modifier" sur une Plage Horaire masque entièrement sa section "Routines attachées" et ses contrôles d'attache, forçant à enregistrer/annuler l'édition avant de pouvoir gérer les routines de cette Plage.
  evidence: Relevé en revue round 3 (Blind Hunter). Friction UX introduite par la structure du composant (les deux sections sont des branches soeurs du ternaire d'édition) ; aucune AC n'exige leur coexistence.
- source_spec: `_bmad-output/implementation-artifacts/spec-6-2-attacher-une-routine-a-une-journee-type.md`
  summary: Le `<select>` d'attache d'une Routine ne désactive pas préventivement une Routine déjà attachée à ce bloc ; le doublon n'est découvert qu'après clic sur "Attacher", via le message d'erreur déjà géré.
  evidence: Relevé en revue round 3 (Blind Hunter). Amélioration UX possible (griser l'option), le rejet du doublon lui-même est déjà correct et testé.
- source_spec: `_bmad-output/implementation-artifacts/spec-6-2-attacher-une-routine-a-une-journee-type.md`
  summary: Le refus de l'assignation manuelle d'une tâche Routine hors du Dépôt (glisser-déposer, sélecteur, dans WeekView.jsx/TodayView.jsx) est silencieux — aucun message n'explique pourquoi rien ne s'est passé, contrairement aux autres gardes ajoutées par cette même story qui affichent toutes un message explicite.
  evidence: Relevé en revue round 3 (Verification Gap). Incohérence UX, pas un défaut fonctionnel (le refus lui-même est correct et testé). ✅ **CLOS le 2026-08-13** — relevé une 2ᵉ fois par la revue de code (round 4) sous le titre « Silent Rejection on Drag & Drop », remonté dans le périmètre sur décision de Sylvain et corrigé (message explicite via les canaux d'erreur existants de `WeekView.jsx` et `TodayView.jsx`).
- source_spec: `_bmad-output/implementation-artifacts/spec-6-2-attacher-une-routine-a-une-journee-type.md`
  summary: "`npm test` (exécution parallèle par défaut des fichiers) devient intermittent (~2 échecs sur 3) sur le test pré-existant \"ne renomme jamais une journée type archivée\" (`ConfigurationView.test.jsx`, issu de spec-6-1-corrections-findings-revue-4) une fois la volumétrie de tests de la Story 6.2 ajoutée (302→353 tests) ; stable à 100% (3/3) avec `vitest run --no-file-parallelism` et à l'isolement du fichier."
  evidence: Diagnostiqué en clôture de Story 6.2 (2026-08-12) — confirmé PRÉ-EXISTANT (stable 3/3 sur la baseline `f3cc137`, avant tout code de cette story) et non causé par le code applicatif de 6.2 (le test qui échoue est inchangé octet pour octet dans le diff, et sa propre suite de fichier passe 88/88 à l'isolement). C'est une marge de timing déjà fragile dans ce test pré-existant, exposée par la contention CPU d'un plus grand nombre de fichiers de test tournant en parallèle sur cette machine — pas une pollution de données inter-tests (confirmé : le run séquentiel `--no-file-parallelism` est stable 3/3, ce qui élimine l'hypothèse de pollution). Root cause précise du timing non creusée plus avant (hors périmètre de cette story, fichier de test différent, Story 6.1). Recommandation : soit durcir ce test spécifique (probablement un `getByRole`/`getByLabelText` synchrone qui devrait être un `findBy`), soit configurer `--no-file-parallelism` en CI si la volumétrie de tests continue de croître.

## Deferred from: code review of spec-6-2-attacher-une-routine-a-une-journee-type.md (2026-08-12)

- Orphaned Clones on Week Duplication [src/components/WeekView.jsx] — En dupliquant une semaine sur une semaine existante, les anciens clones de Routine restent rattachés au jour écrasé mais avec l'id de plage de l'ancien modèle.
- ~~Poor Error Message Placement [src/components/ConfigurationView.jsx] — Le message d'erreur `routineErrorMsg` est affiché tout en bas de la liste des Plages au lieu d'être contextuel.~~ ✅ **REMONTÉ dans le périmètre et TRAITÉ le 2026-08-13** (décision Sylvain) — rendu scopé à la Plage concernée, état d'erreur unique conservé.
- ~~Incomplete Input Disabling [src/components/ConfigurationView.jsx] — Le `<select>` d'attachement a `aria-disabled` mais pas `disabled`.~~ ⚠️ **REQUALIFIÉ FAUX POSITIF le 2026-08-13** — `aria-disabled` seul est la convention délibérée du projet pour un verrou scopé par id (`WeekView.jsx:110-112`) ; ajouter `disabled` aurait fait perdre le focus clavier au commit. L'écart réel au même endroit (garde inline `if (pending) return` manquant sur le `onClick`/`onChange`) a été traité le 2026-08-13.
- Race Condition on Selection Reset [src/components/ConfigurationView.jsx] — La réinitialisation asynchrone du `<select>` peut écraser un choix utilisateur ultérieur.
- Form Submission Inconsistency [src/components/ConfigurationView.jsx] — Les champs d'attachement sont dans un simple `div` (la touche Entrée ne valide pas).
- Missing Confirmation on Destructive Action [src/components/ConfigurationView.jsx] — Détacher une routine est immédiat, sans boîte de dialogue de confirmation.
- Missing Screen Reader Feedback [src/components/ConfigurationView.jsx] — L'attache/détache de Routine ne déclenche pas d'annonce `aria-live` pour les lecteurs d'écran.
- Idempotence Flaw on Manual Move [src/services/routines.js] — Déplacer manuellement un clone puis réassigner la journée va recréer un clone à l'emplacement original.
- ~~Silent Rejection on Drag & Drop [src/components/WeekView.jsx] — L'assignation manuelle d'une Routine est refusée silencieusement sans message explicatif dans WeekView.~~ ✅ **REMONTÉ dans le périmètre et TRAITÉ le 2026-08-13** (décision Sylvain) — message explicite branché sur les canaux d'erreur existants de `WeekView.jsx` et `TodayView.jsx`. Clôt aussi le doublon du round 3 plus haut dans ce fichier.
- UI State Mutually Exclusive [src/components/ConfigurationView.jsx] — Éditer une Plage masque la section "Routines attachées", obligeant l'utilisateur à annuler d'abord.
- ~~Ambiguous ARIA Labels [src/components/ConfigurationView.jsx] — Plusieurs boutons "Détacher" dans une même Plage peuvent avoir un `aria-label` identique.~~ ✅ **REMONTÉ dans le périmètre et TRAITÉ le 2026-08-13** (décision Sylvain) — `aria-label` suffixé par les horaires de la Plage. Clôt aussi le doublon du round 3 plus haut dans ce fichier.

## Deferred from: revue round 4b de spec-6-2-attacher-une-routine-a-une-journee-type.md (2026-08-13)

- source_spec: `_bmad-output/implementation-artifacts/spec-6-2-attacher-une-routine-a-une-journee-type.md`
  summary: La case « Routine » de `TaskEnrichment.jsx` utilise `disabled` alors que son verrou est scopé par id, ce qui contredit la convention `aria-disabled` + garde inline que le round 4 vient précisément de réaffirmer dans ce même spec ; le même handler écrit aussi son état après `await` sans garde `isMounted`, contrairement aux deux autres composants touchés par la story.
  evidence: Relevé en revue round 4b (Blind Hunter). Incohérence interne réelle : la règle est écrite dans `WeekView.jsx:110-112` (un contrôle réellement désactivé perd le focus clavier au commit) et citée dans `ConfigurationView.jsx`, mais la case Routine y échappe. Non corrigé dans ce round pour ne pas élargir davantage un périmètre déjà étendu de 1 à 8 correctifs, et parce que le changement touche des tests existants qui assertent `disabled`.
- source_spec: `_bmad-output/implementation-artifacts/spec-6-2-attacher-une-routine-a-une-journee-type.md`
  summary: `instantiateRoutineClones` ne re-vérifie pas `isRoutine` sur la tâche source avant de cloner : il fait confiance à la ligne d'attachement, là où `attachRoutine` re-vérifie pourtant `liveTask.isRoutine` dans sa transaction.
  evidence: Relevé en revue round 4b (Blind Hunter + Edge Case Hunter). Asymétrie réelle entre l'écrivain et le lecteur de la table. Le seul état connu qui y mène est l'import d'une sauvegarde incohérente, déjà différé séparément ; le correctif tient en une ligne (`if (!sourceTask?.isRoutine) continue`) mais mérite d'être traité avec la passe de validation d'import, pas seule.
- source_spec: `_bmad-output/implementation-artifacts/spec-6-2-attacher-une-routine-a-une-journee-type.md`
  summary: L'ordre d'affichage des Routines — options du `<select>` d'attache comme liste des routines attachées — dérive de `.toArray()` sur une clé primaire UUID, donc arbitraire et susceptible de changer d'un rechargement à l'autre, alors que tout le reste du fichier trie ce qu'il liste (`sortedTimeBlocks`, `dayTemplates`).
  evidence: Relevé en revue round 4b (Blind Hunter). Incohérence réelle avec le reste de `ConfigurationView.jsx`. Un tri par `title` suffirait pour le `<select>` ; la liste des attachements n'a en revanche aucun champ de rang ni `createdAt` sur lequel s'appuyer, ce qui en fait une décision de modèle de donnée, pas un simple tri.
- source_spec: `_bmad-output/implementation-artifacts/spec-6-2-attacher-une-routine-a-une-journee-type.md`
  summary: La pastille d'une Routine attachée (`.configuration-view__routine-item`) est peinte en `--color-surface` (#FFFFFF) à l'intérieur d'une section elle-même en `--color-surface` : contraste 1:1, la pastille est invisible.
  evidence: Relevé en revue round 4b (Blind Hunter). La puce comparable du même fichier, `.configuration-view__template`, utilise `--color-muted` exactement pour cette raison. Cosmétique mais réel et trivial à corriger.
- source_spec: `_bmad-output/implementation-artifacts/spec-6-2-attacher-une-routine-a-une-journee-type.md`
  summary: `ConfigurationView.jsx` live-query désormais deux tables entières (`db.tasks.toArray()` + `db.templateRoutines.toArray()`), donc tout changement de tâche n'importe où dans l'app re-rend l'écran Configuration, et les maps dérivées (`tasksById`, `routineTasks`, `templateRoutinesByBlockId`) sont reconstruites à chaque rendu sans `useMemo`, contrairement à `TodayView.jsx`.
  evidence: Relevé en revue round 4b (Blind Hunter). Réel mais sans impact perceptible à la volumétrie actuelle d'une PWA locale mono-utilisateur ; même famille que les constats de performance déjà différés en 6.1 (« Full Table Scans in Memory », « Inefficient Relational Joining »). `templateRoutines` pourrait être scopé par `.where('timeBlockId').anyOf(visibleBlockIds)`, forme déjà utilisée par `instantiateRoutineClones`.
- source_spec: `_bmad-output/implementation-artifacts/spec-6-2-attacher-une-routine-a-une-journee-type.md`
  summary: `detachRoutine` appelle `db.templateRoutines.delete(id)`, qui résout sans erreur sur une ligne disparue entre le rendu et le clic : un « Détacher » périmé rapporte donc un succès, alors que `submitEditBlock`/`submitRenameTemplate` lèvent délibérément `MissingRowError` et affichent « …n'existe plus. » pour cette classe de course.
  evidence: Relevé en revue round 4b (Blind Hunter). Écart réel avec la convention d'erreur du fichier, que cette story a par ailleurs adoptée pour l'attache. Conséquence bénigne (l'état final voulu par l'utilisateur est atteint : la ligne n'est plus là).
- source_spec: `_bmad-output/implementation-artifacts/spec-6-2-attacher-une-routine-a-une-journee-type.md`
  summary: L'erreur de routine désormais scopée à la Plage ne s'efface que sur une nouvelle action de routine ou un changement de modèle : changer la valeur du `<select>`, ouvrir « Modifier » ou agir sur une autre Plage laisse l'alerte périmée en place, sans bouton de fermeture ni `aria-describedby` la reliant au `<select>` fautif.
  evidence: Relevé en revue round 4b (Blind Hunter), sur le code que le round 4 vient d'écrire. `WeekView.jsx` a, lui, un bouton d'effacement dédié (`clearError`). Résidu du correctif de placement, pas une régression : avant le round 4, la bannière globale avait exactement le même cycle de vie.
- source_spec: `_bmad-output/implementation-artifacts/spec-6-2-attacher-une-routine-a-une-journee-type.md`
  summary: Le test de migration sur la « vraie » base de `db.migrations.test.js` supprime `RouteInDB`, ouvre le `db` applicatif et laisse derrière lui `templateRoutines#tr1` et `dayTemplates#d1`, sans `finally` de nettoyage — contrairement à son test voisin qui fait `close()` + `Dexie.delete()`.
  evidence: Relevé en revue round 4b (Blind Hunter). Pollution réelle du singleton partagé, dans une suite déjà documentée comme intermittente sous parallélisme de fichiers (cf. entrée du 2026-08-12 sur `--no-file-parallelism`). Aucun test existant n'en souffre aujourd'hui ; le risque porte sur le prochain test ajouté après lui dans ce fichier.
- source_spec: `_bmad-output/implementation-artifacts/spec-6-2-attacher-une-routine-a-une-journee-type.md`
  summary: Le clone créé par `instantiateRoutineClones` omet le champ legacy `category` que `ProgressiveInput.jsx` écrit (`category: null`) sur toute tâche créée, faisant des clones les seules tâches de la base avec `category === undefined` sur un champ encore indexé.
  evidence: Relevé en revue round 4b (Blind Hunter). Divergence réelle de forme, sans conséquence observée (aucune requête ne filtre sur `category`). Symptôme d'un manque plus large : aucun endroit unique ne définit « une nouvelle tâche ». À traiter avec une factory partagée plutôt qu'en rustine locale.
- source_spec: `_bmad-output/implementation-artifacts/spec-6-2-attacher-une-routine-a-une-journee-type.md`
  summary: `attachRoutine` re-vérifie `isRoutine` sur la tâche dans sa transaction mais pas que la Plage Horaire visée est encore active : un attachement peut donc s'écrire sur une Plage archivée entre-temps (autre onglet), invisible en UI et jamais instancié.
  evidence: Relevé en revue round 4b (Edge Case Hunter). Ré-vérification à sens unique déjà relevée au round 3 et rejetée alors comme équivalente à un attachement orphelin accepté sans nettoyage ; conservée cette fois en différé car la revue en donne un déclencheur concret (course multi-onglets), classe de risque déjà tolérée ailleurs dans le projet.
- source_spec: `_bmad-output/implementation-artifacts/spec-6-2-attacher-une-routine-a-une-journee-type.md`
  summary: La bascule Routine de `TaskEnrichment.jsx` calcule l'état à écrire depuis la tâche relue en base plutôt que depuis l'intention de l'utilisateur, si bien qu'une divergence entre la case rendue et la base fait exécuter l'inverse de l'action demandée ; une tâche introuvable produit par ailleurs un clic sans effet ni message.
  evidence: Relevé en revue round 4b (Edge Case Hunter). Course multi-onglets uniquement — même classe que les autres courses déjà différées dans ce projet (`hasOverlap`, `upsertPlannedDay`) et que le différé round 2 sur l'échec silencieux de cette même bascule.
- source_spec: `_bmad-output/implementation-artifacts/spec-6-2-attacher-une-routine-a-une-journee-type.md`
  summary: Retirer manuellement un clone (« Retirer » dans WeekView/TodayView) libère sa clé d'idempotence : réassigner ensuite la même date recrée un clone, tandis que le clone retiré reste au Dépôt en portant `sourceRoutineId` — et ne pourra donc jamais être marqué Routine.
  evidence: Relevé en revue round 4b (Verification Gap). Variante non couverte du différé round 2 « clé d'idempotence dérivée de la position courante » : celui-ci visait le déplacement manuel, celui-ci le retrait. Le retrait manuel d'un clone est explicitement autorisé par le texte gelé, donc ce n'est pas une violation d'invariant — mais le cumul retrait + réassignation n'est couvert par aucune AC.
- source_spec: `_bmad-output/implementation-artifacts/spec-6-2-attacher-une-routine-a-une-journee-type.md`
  summary: `ActiveRoutineAttachmentError` invite à « détacher cette routine de ses plages horaires » sans nommer une seule Plage ni Journée Type, et aucune vue ne liste les attachements d'une Routine : l'utilisateur doit ouvrir Configuration et parcourir chaque modèle bloc par bloc.
  evidence: Relevé en revue round 4b (Blind Hunter). Le message de blocage est donc exact mais non actionnable. Distinct du finding round 1 rejeté (UI de nettoyage global des attachements ORPHELINS, écartée par symétrie avec le Soft Delete) : il s'agit ici de rendre visibles les attachements VALIDES depuis la tâche, ce qu'aucune décision actée n'a écarté. Nécessite une décision produit sur la surface à ajouter.
