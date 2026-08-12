---
name: 'RouteIn - Application mobile d organisation'
type: architecture-spine
purpose: build-substrate
altitude: initiative
paradigm: 'Local-First Single Page Application (PWA)'
scope: 'PWA locale hors-ligne, données et comportement'
status: final
created: '2026-07-02'
updated: '2026-07-28'
binds: []
sources: ['prd.md', 'EXPERIENCE.md']
companions: []
---

# Architecture Spine — RouteIn

## Design Paradigm

**Local-First Single Page Application (SPA / PWA)**
L'application est exécutée entièrement dans le navigateur du client sans aucun backend (ni serveur d'API, ni base de données distante). L'état est géré localement (IndexedDB via Dexie.js). Le paradigme garantit des temps de réponse instantanés (Zéro latence), une confidentialité totale, et une indépendance réseau absolue.

## Invariants & Rules

### AD-1 — Single Source of Truth Locale
- **Binds:** Couche de stockage de données.
- **Prevents:** La perte de données due aux purges de cache navigateur, et la désynchronisation de l'état.
- **Rule:** Toutes les écritures de données métiers se font via Dexie.js (IndexedDB). Le LocalStorage ne doit être utilisé *que* pour les préférences non critiques de l'UI (ex: dernier onglet ouvert). La fonction d'export JSON manuel doit sérialiser l'intégralité des tables Dexie.

### AD-2 — Planification Manuelle Isolée
- **Binds:** Logique d'affectation temporelle.
- **Prevents:** L'implémentation d'un moteur de récurrence infinie complexe ou imprévisible.
- **Rule:** Le système ne génère jamais de `PlannedDay` (Journée réelle) dans le futur de façon autonome. La planification résulte exclusivement d'une action explicite (duplication de semaine) liant une Date à un `DayTemplate`.

### AD-3 — Conservation de l'historique (Fin de l'amnésie bienveillante)
- **Binds:** Logique d'affichage et de conservation des données temporelles.
- **Prevents:** La perte de trace des tâches terminées ou non réalisées dans le passé, et la disparition invisible des tâches lors du retrait de leur affectation.
- **Rule:** Le système ne repousse plus automatiquement les tâches non faites. L'amnésie bienveillante est supprimée au profit de la maîtrise de l'historique : les tâches planifiées, qu'elles soient réalisées ou non, restent sur leur journée d'affectation (`PlannedDay`). La vue Semaine permet la navigation dans le passé pour consulter cet historique et reprogrammer des tâches si l'utilisateur le souhaite.

### AD-4 — Tâches Minimalistes (Pas de gestion du temps intra-tâche)
- **Binds:** Modèle de données de la Tâche (`TASK`).
- **Prevents:** La création d'un moteur de récurrence complexe ou d'un gestionnaire d'échéances anxiogène qui contredirait l'amnésie bienveillante.
- **Rule:** L'entité `TASK` ne contient intentionnellement aucun champ `duration`, `dueTime`, ou `recurrence`. La notion de temps n'existe qu'au niveau des conteneurs (`TIME_BLOCK`), les tâches elles-mêmes sont intemporelles.

### AD-5 — Migrations de schéma versionnées et récupérables
- **Binds:** Couche de stockage Dexie (versions `db.version(n)`) et amorçage de l'application.
- **Prevents:** Une base locale rendue définitivement illisible par une migration qui échoue (typiquement un index unique posé sur des données non conformes), laissant l'application bloquée sans recours sur un écran vide.
- **Rule:** Les migrations Dexie sont versionnées et additives — on ne réécrit jamais le sens d'une version déjà livrée. Une contrainte d'unicité (`&index`) et le nettoyage de données qui la rend satisfiable doivent vivre dans **deux versions consécutives distinctes** (nettoyage en version N, `&index` en N+1) : Dexie construit et valide l'index **avant** d'exécuter le `.upgrade()` de la même version, donc un nettoyage placé dans la même version que la contrainte s'exécuterait trop tard. L'amorçage gâte explicitement sur `db.open()` ; tout échec d'ouverture affiche un écran de récupération permettant de réinitialiser la base locale, afin qu'aucune migration avortée ne bloque l'application silencieusement.

### AD-6 — Standardisation de la Manipulation des Dates
- **Binds:** Logique métier de gestion du temps et dates (fuseaux horaires, minuit).
- **Prevents:** Le décalage de dates lié aux fuseaux horaires ou au passage à l'heure d'été/hiver.
- **Rule:** Toute manipulation de date dans le code doit explicitement utiliser les API natives ISO (ex: `Intl.DateTimeFormat('en-CA')` pour forcer `YYYY-MM-DD` dans le fuseau local de manière déterministe) sans dépendances tierces lourdes, pour éviter les dérives.

### AD-7 — Concurrence et Sécurité d'Écriture par Défaut
- **Binds:** Couche d'écriture Dexie (IndexedDB) et UI des formulaires/modales.
- **Prevents:** Les doublons silencieux en base causés par des clics multiples ("mitraillette") ou par la concurrence entre onglets.
- **Rule:** Chaque écriture Dexie doit impérativement inclure une protection UI (un état `isBusy` ou `isSubmitting` partagé bloquant les inputs) ET être adossée à une contrainte d'unicité au niveau du schéma (ex: index unique `&...` ou index composé), posée dès la conception.

### AD-8 — Test-First (TDD) pour la Logique Métier
- **Binds:** Processus de développement des nouvelles implémentations.
- **Prevents:** L'accumulation de cas limites (edge cases) non gérés, découverts tardivement lors des Checkpoints ou Code Reviews.
- **Rule:** L'échafaudage des tests (ou au minimum les cas de tests critiques) doit obligatoirement être défini et discuté en TDD ou ATDD *avant* le début de l'implémentation de la logique métier complexe.

### AD-9 — Routines Attachées aux Journées Types
- **Binds:** Modèle de données des tâches récurrentes (Epic 6) et instanciation d'un `PLANNED_DAY`.
- **Prevents:** La complexité d'une gestion d'état temporelle (où une même tâche a un statut différent selon la date), l'usage d'un moteur de règles de type CRON, et la corvée de replanifier manuellement chaque occurrence d'une tâche répétitive.
- **Rule:** Une tâche peut être marquée comme routine (`isRoutine: true`) ; elle reste alors indéfiniment dans le dépôt et n'en sort jamais. Une routine s'attache à une **`TIME_BLOCK` d'un `DAY_TEMPLATE`** — c'est-à-dire au *modèle*, jamais à une date. Lorsque l'utilisateur assigne explicitement ce `DAY_TEMPLATE` à une date (création d'un `PLANNED_DAY`, y compris par duplication de semaine), le système instancie un clone « enfant » pour cette occurrence : tâche classique `isRoutine: false`, portant `sourceRoutineId`, `plannedDayId` et `timeBlockId`. Compléter ou modifier le clone n'altère jamais la routine source, qui sera réinstanciée à l'occurrence suivante. L'instanciation ne se produit **qu'au moment d'une action explicite de l'utilisateur** — jamais de façon autonome, conformément à **AD-2**.

## Consistency Conventions

| Concern | Convention |
| --- | --- |
| Naming (entities, files, interfaces) | camelCase pour les propriétés DB, PascalCase pour les composants React. |
| Data & formats (ids, dates, checklists) | IDs : UUID v4. Dates : format ISO-8601 (`YYYY-MM-DD`). Checklists stockées en tant que structure JSON simple dans la tâche. |
| State & cross-cutting | Mutation d'état via requêtes Dexie réactives (`useLiveQuery`) qui redessinent l'UI automatiquement au moindre changement local. |

## Stack

| Name | Version |
| --- | --- |
| Vite | 8.x |
| React | 19.x |
| Dexie.js | 4.x |
| vite-plugin-pwa | 0.x |
| Vanilla CSS | N/A |

## Deployment & Hosting

Puisque l'application n'a pas de backend et si le code est publié en Open Source sur GitHub :

- **Hébergeur :** GitHub Pages.
- **Déploiement :** Automatique via GitHub Actions (totalement gratuit et illimité pour les dépôts publics). À chaque modification du code (push), GitHub compile l'application React/Vite et la met en ligne.
- **Distribution PWA :** Les utilisateurs accèdent à l'URL `pseudo.github.io/RouteIn` via le navigateur mobile et cliquent sur "Ajouter à l'écran d'accueil" pour l'installer.

## Structural Seed

```mermaid
erDiagram
    TASK {
        string id PK
        string title
        string status "inbox | planned | completed"
        string priority "must | should | could"
        string activityId FK "nullable"
        string plannedDayId FK "nullable"
        string checklist "JSON array"
        boolean isRoutine "définit si c'est un modèle de routine"
        string sourceRoutineId FK "nullable, lien vers la routine parente"
    }
    CATEGORY {
        string id PK
        string name "pré-paramétrées (Obligations, Santé...)"
        string color
    }
    ACTIVITY {
        string id PK
        string name
        string categoryId FK
    }
    DAY_TEMPLATE {
        string id PK
        string name
    }
    TIME_BLOCK {
        string id PK
        string dayTemplateId FK
        string activityId FK "nullable"
        string startTime "HH:mm"
        string endTime "HH:mm"
    }
    PLANNED_DAY {
        string id PK
        string date "YYYY-MM-DD"
        string dayTemplateId FK
    }
    TEMPLATE_ROUTINE {
        string id PK
        string timeBlockId FK "plage horaire du modèle"
        string taskId FK "tâche marquée isRoutine"
    }

    DAY_TEMPLATE ||--o{ TIME_BLOCK : contains
    CATEGORY ||--o{ ACTIVITY : groups
    ACTIVITY ||--o{ TIME_BLOCK : classifies
    ACTIVITY ||--o{ TASK : categorizes
    PLANNED_DAY }o--|| DAY_TEMPLATE : instantiates
    PLANNED_DAY ||--o{ TASK : hosts
    TIME_BLOCK ||--o{ TEMPLATE_ROUTINE : schedules
    TASK ||--o{ TEMPLATE_ROUTINE : "recurs via"
    TASK ||--o{ TASK : "clones per occurrence (sourceRoutineId)"
```

> **AD-9 en pratique :** `TEMPLATE_ROUTINE` associe une routine à une plage horaire d'un **modèle**, sans aucune date. Les clones datés naissent uniquement lors de l'assignation explicite du modèle à un jour (`PLANNED_DAY`), et portent `sourceRoutineId` vers la routine mère.

## Deferred

- **Intégration `vite-plugin-pwa` (Manifest & Service Worker) :** Bien que l'application soit conçue comme une PWA (Local-first), l'implémentation formelle du manifest web et du Service Worker (pour l'installabilité et le cache des assets hors-ligne) est repoussée à la fin du projet (Epic 4 ou ultérieur) afin de se concentrer d'abord sur la logique métier.
- **Stratégie de migration de schéma (Dexie Migrations) :** ~~Repoussé~~ → **Promue hors de « Deferred » depuis Epic 2**, voir l'invariant **AD-5**. Les migrations Dexie versionnées sont désormais actives (plusieurs versions avec `.upgrade()` de nettoyage). L'export/import JSON reste un filet de sécurité complémentaire, pas un substitut aux migrations.
- **Service Worker pour Push Notifications locales :** L'UI réactive suffit pour le moment ; le système de notifications Push natives est repoussé à une v2 pour limiter la complexité de lancement.
