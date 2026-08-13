# Epic 6 Context: Le Moteur de Routines et Journées Types (Issue #7)

<!-- Compiled from planning artifacts. Edit freely. Regenerate with compile-epic-context if planning docs change. -->

## Goal

Rendre les Journées Types réellement exploitables dans la durée. Deux volets : permettre à l'utilisateur de faire évoluer ses modèles (modifier et supprimer Journées Types et Plages Horaires) pour qu'ils suivent son mode de vie, puis y attacher des tâches récurrentes (Routines) qui se replanifient d'elles-mêmes à chaque usage du modèle. L'enjeu produit est de supprimer la corvée de replanifier chaque jour les tâches répétitives, qui coûte du temps et de l'énergie et finit par provoquer le décrochage.

## Stories

- Story 6.1 : Gestion complète des Journées Types et Plages Horaires
- Story 6.2 : Attacher une Routine à une Journée Type
- Story 6.3 : Grille de 24h et Tâches journée entière

## Requirements & Constraints

- **Récurrence basique uniquement.** Une tâche récurrente est planifiable dans une Journée Type, cochable comme réalisée pour le jour, tout en restant disponible dans le Dépôt pour les jours suivants. Récurrence complexe (règles de type CRON) et heures limites strictes sont explicitement hors périmètre.
- **Intégrité référentielle.** La suppression d'une Journée Type ou d'une Plage Horaire ne doit laisser aucune tâche orpheline (`plannedDayId` / `timeBlockId` pointant vers une ligne disparue), et ne doit pas effacer la trace des tâches déjà terminées qui y étaient rattachées.
- **Confirmation explicite** avant toute suppression destructive.
- **Accessibilité des actions de retrait.** Toute vue affichant une tâche rattachée à un `PlannedDay` doit lui offrir un chemin de retrait (retour au Dépôt ou réaffectation), y compris quand son `timeBlockId` est `null`. Un `timeBlockId` absent est un état valide et délibéré (« Jour entier »), pas une référence morte. Intégrité référentielle et accessibilité des actions sont deux exigences distinctes : une passe de réparation des références ne détecte pas la seconde.
- **Grille 24h (6.3).** Les vues de journée doivent représenter la trame complète de 00h à minuit, y mapper les plages existantes, et permettre la création d'une plage ponctuelle sur un jour planifié sans modifier le modèle (`DayTemplate`) dont il dérive.

## Technical Decisions

- **AD-9 — Routines attachées aux Journées Types.** Une tâche marquée `isRoutine: true` reste indéfiniment dans le Dépôt et n'en sort jamais. Elle s'attache à une `TIME_BLOCK` d'un `DAY_TEMPLATE` — au *modèle*, jamais à une date. Quand l'utilisateur assigne explicitement ce modèle à une date (création d'un `PLANNED_DAY`, y compris par duplication de semaine), le système instancie un clone « enfant » : tâche classique `isRoutine: false` portant `sourceRoutineId`, `plannedDayId` et `timeBlockId`. Compléter ou modifier le clone n'altère jamais la routine source, réinstanciée à l'occurrence suivante.
- **AD-2 — Planification manuelle isolée.** Aucun `PlannedDay` ni clone n'est généré de façon autonome : l'instanciation n'a lieu qu'au moment d'une action utilisateur explicite. Pas de moteur de récurrence en arrière-plan.
- **Sort d'un clone non coché (décision produit revue le 2026-08-12).** Un clone non coché à la fin de sa plage horaire **reste visible tel quel dans l'historique**, à son emplacement d'origine — il ne disparaît pas. Ce choix aligne le cycle de vie du clone sur l'invariant de conservation d'historique porté par l'Epic 7 (fin de l'amnésie bienveillante) : plus aucun mécanisme de report ou de disparition silencieuse ne s'applique à une tâche planifiée, routine ou non.
- **Modèle de données à venir (6.2).** `TEMPLATE_ROUTINE { id, timeBlockId FK, taskId FK }` associe une routine à une plage horaire d'un modèle, sans aucune date ; plus `isRoutine` et `sourceRoutineId` sur la tâche. Ces éléments n'arrivent qu'au moment où la story en a besoin — pas de schéma anticipé — via une migration Dexie additive (AD-5).
- **Soft Delete des structures.** Supprimer une Journée Type, une Plage Horaire ou un `PlannedDay` signifie archiver (`archived: true`), pas effacer physiquement — c'est la réponse retenue à l'exigence de rétention de l'historique. Toute lecture de structure doit filtrer les entités archivées ; une routine peut se retrouver attachée à une plage archivée. Les vues d'un jour passé se rendent avec la structure *actuelle* du modèle, pas celle en vigueur au moment vécu — sujet connu, explicitement différé.
- **AD-7 — Concurrence et sécurité d'écriture.** Toute écriture Dexie est gardée côté UI, et l'unicité est re-vérifiée de façon atomique **à l'intérieur de la transaction d'écriture**, jamais via un index unique Dexie seul (un tel index couvrirait aussi les lignes archivées et interdirait définitivement de réutiliser une valeur soft-deleted). Pour une liste d'éléments indépendants (modèles, plages), le verrou doit être scopé par id, jamais un booléen global figeant visuellement toute la liste.
- **AD-4 — Tâches intemporelles.** Aucun champ `duration`, `dueTime` ni `recurrence` sur la tâche : la récurrence est portée par l'association au modèle, jamais par un champ sur la tâche.

## UX & Interaction Patterns

- La gestion des Journées Types et Plages Horaires vit dans l'onglet **Configuration** (4 onglets : Aujourd'hui, Semaine, Dépôt, Configuration).
- **Ton bienveillant, jamais punitif.** Pas de rouge d'alerte, pas de pop-up intrusif, pas de badge « en retard ». Le vocabulaire punitif est proscrit y compris pour les actions de retrait et de suppression : on « retire », on ne « rejette » ni n'« annule ».
- **Tâche « Jour entier »** : même chemin de retrait qu'une tâche affectée à une plage précise (bouton « Retirer », swipe vers la gauche), plus un sélecteur accessible pour l'affecter directement à une plage. Elle s'affiche visuellement au-dessus de la première plage occupée sur la grille 24h (6.3).
- **Non spécifié à ce jour :** le pattern visuel d'une Routine dans une Journée Type (badge ? icône distinctive ?) n'existe dans aucun document UX. À définir et documenter lors de la Story 6.2.

## Cross-Story Dependencies

- **Aucune dépendance technique entre 6.1, 6.2 et 6.3** : elles opèrent sur des aspects disjoints du modèle Journée Type. L'ordre dans l'epic est un choix de séquencement, pas une contrainte.
- **Dépendance amont déjà satisfaite** : l'epic s'appuie sur l'instanciation d'un `PlannedDay` par assignation d'un modèle à une date, livrée par les Stories 2.2 et 5.4.
- **Story 6.1 a absorbé** l'action item de longue date de la rétro Epic 3 sur les orphelins `plannedDayId`.
- **Dépendance croisée avec l'Epic 7.** Le comportement retenu pour un clone de Routine non coché (Story 6.2) présuppose la conservation d'historique portée par l'Epic 7 (Story 7.1, suppression du saut de cycle). Si 6.2 est implémentée avant que 7.1 n'ait retiré le mécanisme de report existant, les clones de Routine doivent être explicitement exclus de ce mécanisme pour ne pas disparaître.
- **Décision produit ouverte, distincte des ACs de l'epic** : rendre la grille de la semaine interactive (glisser-déposer vers un jour) ou retirer les deux points d'entrée qui créent des tâches « Jour entier » ? Non tranchée — ne bloque pas l'epic mais peut en faire évoluer la surface. Peut converger avec la Story 6.3 (grille 24h).
