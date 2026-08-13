---
id: SPEC-epic-2-journees-types
companions:
  - ../../project-context.md
  - ../../architecture/architecture-RouteIn-2026-07-02/ARCHITECTURE-SPINE.md
sources:
  - ../../prds/prd-RouteIn-2026-07-02/prd.md
  - ../../epics.md
---

> **Canonical contract.** This SPEC and the files in `companions:` are the complete, preservation-validated contract for what to build, test, and validate. Source documents listed in frontmatter are for traceability only — consult them only if you need narrative rationale or prose color this contract intentionally omits.

# Epic 2 - Les Journées Types

## Why

L'utilisateur souffre de la fragmentation de ses outils et de l'effort cognitif lié à la planification de ses tâches récurrentes. Pour réduire cette charge mentale, l'application doit lui permettre de structurer son temps de manière souple grâce à des routines réutilisables (Journées types) constituées de blocs de temps (Plages horaires) positionnés sur une trame de 24h. Ce cadre soulage l'utilisateur du besoin de décider "quoi faire et quand", en automatisant l'organisation de ses journées.

## Capabilities

- **CAP-1**
  - **intent:** Créer, éditer et supprimer des "Journées types" contenant des "Plages horaires" typées.
  - **success:** Une interface de configuration permet d'ajouter, modifier ou supprimer des modèles et des plages. Les plages s'affichent sous forme de conteneurs visuels colorés par "Activité".

- **CAP-2**
  - **intent:** Assigner un modèle de "Journée type" à une date du calendrier directement depuis la vue Semaine.
  - **success:** L'assignation génère et stocke la structure correspondante (dont les clones des routines attachées au modèle) pour cette date précise en base de données locale. L'onglet "Planification" séparé n'existe plus.

- **CAP-3**
  - **intent:** Dupliquer l'organisation d'une semaine entière sur la semaine suivante.
  - **success:** Un simple clic sur un bouton permet de copier toutes les journées types de la semaine courante vers la semaine suivante.

- **CAP-4**
  - **intent:** Offrir une expérience d'intégration (Onboarding) fluide et sans écran vide à la première utilisation.
  - **success:** Dès la première ouverture de l'application, un modèle "Journée Standard" est généré silencieusement et assigné à la date du jour, visible immédiatement dans la vue "Aujourd'hui".

- **CAP-5**
  - **intent:** Afficher une trame complète de 24h pour permettre l'utilisation des espaces vides.
  - **success:** Les vues journalières (Aujourd'hui, modèle) exposent une grille de 24h. Les tâches assignées au jour entier (sans plage horaire) s'affichent au-dessus de la première plage occupée.

## Constraints

- Le stockage local IndexedDB ne doit jamais être inondé par une génération automatique de jours dans le futur (AD-2). La structure n'est créée qu'à l'assignation explicite ou à la duplication.
- L'interface doit respecter les règles d'accessibilité (cibles tactiles >= 44x44px, état `:focus-visible` obligatoire, lisibilité dynamique) et la palette "Zen" (sans rouge d'alerte).
- Toute mutation en base de données Dexie.js doit être englobée d'un `try/catch` avec gestion de l'état de soumission (`isSubmitting`) scopée localement pour empêcher les doublons liés aux saisies très rapides (AD-7).
- **Tâches minimalistes (AD-4) :** Le temps n'est structuré que par les Plages Horaires (`TIME_BLOCK`) ; l'entité `TASK` ne porte explicitement aucune notion de durée, de récurrence complexe ou d'heure limite.
- **Robustesse des interactions tactiles :** Les actions de base (clics, boutons) doivent être protégées des interférences avec les gestes complexes (swipe/drag).
- **Catégories et Activités :** Les plages horaires sont liées à des "Activités" (créées par l'utilisateur) qui héritent d'une "Catégorie" fixe non modifiable, définissant ainsi la couleur de la plage.
- **Migrations résilientes (AD-5) :** Les migrations Dexie doivent être strictement additives. L'application intègre un écran de récupération en cas d'échec d'ouverture de la base pour éviter le blocage silencieux.
- **Routines sur modèles (AD-9) :** Le système permet d'héberger des tâches récurrentes sur les plages horaires d'une journée type. Leurs occurrences ne naissent qu'au moment de l'assignation du modèle au calendrier.

## Non-goals

- Pas de glisser-déposer de tâches de l'Inbox vers les plages horaires (cette fonctionnalité appartient à l'Epic 3).
- Pas de vue de synthèse hebdomadaire complète ni d'export PDF dans cette itération (cette fonctionnalité appartient à l'Epic 4).
- Pas d'intégration technique en lecture/écriture avec des agendas natifs (ex: Google Calendar, Apple Calendar).

## Success signal

- L'utilisateur peut créer un modèle "Télétravail" basé sur des activités spécifiques, le lier à des routines, l'assigner à la journée de demain depuis la vue semaine, et voir ses plages horaires (sur une trame 24h) et ses routines clonées s'afficher correctement, le tout 100% hors-ligne avec une garantie contre la perte de données en cas d'erreur de migration.
