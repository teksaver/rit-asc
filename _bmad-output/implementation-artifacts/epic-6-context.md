# Epic 6 Context: Le Moteur de Routines et Journées Types (Issue #7)

<!-- Compiled from planning artifacts. Edit freely. Regenerate with compile-epic-context if planning docs change. -->

## Goal

Rendre les Journées Types réellement exploitables dans la durée : permettre à l'utilisateur de faire évoluer ses modèles (renommer/supprimer des Journées Types et des Plages Horaires) et d'y attacher des tâches récurrentes (Routines) qui se replanifient seules à chaque usage du modèle, pour supprimer la corvée de replanifier chaque jour les tâches répétitives.

## Stories

- Story 6.1: Gestion complète des Journées Types et Plages Horaires (édition/suppression, intégrité référentielle, retrait accessible)
- Story 6.2: Attacher une Routine à une Journée Type (instanciation de clones à l'assignation d'un modèle)

## Requirements & Constraints

- Récurrence *basique* uniquement : une tâche récurrente peut être planifiée dans une Journée Type, cochée comme réalisée pour le jour, tout en restant disponible dans le Dépôt pour les jours suivants. Récurrence complexe (type CRON) et heures limites strictes explicitement hors périmètre.
- Prérequis simplifiés (checklist textuelle interne à la tâche) — sans lien avec les Routines, mais même philosophie de simplicité.
- Toute suppression d'une entité de structure (Journée Type, Plage Horaire) doit préserver l'intégrité référentielle : aucune tâche ne doit se retrouver avec un `plannedDayId`/`timeBlockId` pointant vers une ligne disparue.
- Toute vue affichant une tâche rattachée à un `PlannedDay` doit lui offrir un chemin de retrait (vers le Dépôt ou réaffectation), y compris quand `timeBlockId` est `null` (état « Jour entier », valide et délibéré).

## Technical Decisions

- **AD-9 (Routines attachées aux Journées Types) :** une tâche marquée `isRoutine: true` reste indéfiniment dans le Dépôt et n'en sort jamais. Elle s'attache à un `TIME_BLOCK` d'un `DAY_TEMPLATE` (le *modèle*), jamais à une date. Quand l'utilisateur assigne explicitement ce modèle à une date (création d'un `PLANNED_DAY`, y compris par duplication de semaine), le système instancie un clone `isRoutine: false` portant `sourceRoutineId`, `plannedDayId` et `timeBlockId`. Modifier/compléter le clone n'altère jamais la routine source, réinstanciée à l'occurrence suivante. Instanciation uniquement sur action explicite (AD-2) — jamais autonome.
- **ERD (table à venir pour 6.2) :** `TEMPLATE_ROUTINE { id, timeBlockId FK, taskId FK }` — associe une routine à une plage horaire d'un modèle, sans date. Migration Dexie additive (AD-5), pas de schéma anticipé avant que 6.2 n'en ait besoin.
- **AD-2 (Planification Manuelle Isolée) :** aucune génération autonome de `PlannedDay` ou de clone — toujours déclenchée par une action utilisateur explicite (assignation d'un modèle à une date).
- **AD-7 (Concurrence et Sécurité d'Écriture) :** toute mutation Dexie est gardée par un verrou anti-concurrence ; pour une liste d'éléments indépendants (modèles, plages), le verrou doit être scopé par id (`Set` d'ids en attente), jamais un booléen global qui bloquerait visuellement toute la liste.
- Un `timeBlockId` absent (`null`) sur une tâche assignée à un `PlannedDay` est un état valide (« Jour entier »), pas une référence morte — à ne jamais confondre avec un vrai orphelin lors d'une passe de nettoyage.

## UX & Interaction Patterns

- 4 onglets (Aujourd'hui, Semaine, Dépôt, Configuration) — la gestion des Journées Types/Plages Horaires vit dans l'onglet Configuration.
- Toute suppression destructive (Journée Type ou Plage Horaire) exige une confirmation explicite avant exécution.
- Ton bienveillant, jamais punitif : pas de rouge d'alerte, vocabulaire doux même pour les actions de retrait/suppression.
- Une tâche « Jour entier » offre le même chemin de retrait qu'une tâche affectée à une plage précise (bouton « Retirer », swipe vers la gauche), plus un sélecteur accessible pour l'affecter directement à une plage si souhaité (EXPERIENCE.md §6, mis à jour par la Story 6.1).
- Le pattern visuel d'une Routine dans une Journée Type (badge, icône distinctive ?) n'est pas encore spécifié — à définir lors de l'implémentation de la Story 6.2.

## Cross-Story Dependencies

- Aucune dépendance technique entre 6.1 et 6.2 : elles opèrent sur des aspects disjoints du modèle Journée Type. L'ordre 6.1 puis 6.2 est un choix de séquencement, pas une contrainte.
- Story 6.1 recoupe et absorbe l'action item ouvert de la rétro Epic 3 sur les orphelins `plannedDayId` (nettoyage à la suppression d'un `PlannedDay`).
- Story 6.1 s'appuie sur l'instanciation de `PlannedDay` déjà livrée par les Stories 2.2 et 5.4 (assignation d'un modèle à une date) — dépendance amont déjà satisfaite, pas de travail futur requis.
