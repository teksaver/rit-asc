---
title: Application mobile d'organisation du quotidien
status: final
created: 2026-07-02
updated: 2026-07-28
---

# 1. Vision & Proposition de valeur
L'application est un outil d'organisation personnelle destiné à réduire la charge mentale liée à la gestion du quotidien.
Elle ne remplace pas un agenda classique ou un gestionnaire de tâches (To-Do list) traditionnel. Son objectif est d'aider l'utilisateur à structurer son temps, installer ses routines et réaliser les tâches courantes sans devoir constamment décider "quoi faire" ni "quand le faire".

**Le postulat fondamental :** Les tâches sont souvent reportées parce qu'elles demandent un effort cognitif d'initiation (s'en souvenir, les préparer, choisir le moment). L'application diminue cette charge mentale via un cadre hebdomadaire souple basé sur des routines (Journées types) et des blocs de temps (Plages horaires). L'utilisateur garde le contrôle total de son historique, lui permettant de mesurer son accomplissement réel sans culpabilité.

# 2. Public cible
- Utilisateurs individuels en recherche de structuration de leur quotidien.
- Personnes souvent sur-outillées (multiples agendas, carnets, listes éparpillées) qui souffrent de la fragmentation de leur système actuel.
- Personnes dont le défi n'est pas la compréhension d'outils complexes, mais la **maintenance des routines dans la durée** (risques de décrochages et d'abandon dus à la culpabilité).

# 3. Fonctionnalités Principales (Core Features)

## 3.1. Saisie et enrichissement progressif
- **Création sans friction (Saisie "mitraillette") :** La création d'une tâche ne requiert que son nom. Aucun autre champ (catégorie, durée, priorité, récurrence) n'est obligatoire.
- **Enrichissement à la carte :** L'utilisateur peut renseigner les détails (métadonnées) dès la création s'il le souhaite, ou plus tard.
- **Enrichissement contextuel au report :** Lorsqu'une tâche incomplète n'est pas réalisée, l'interface profite de cet événement pour suggérer à l'utilisateur de l'enrichir (ex: lui attribuer une catégorie) afin d'automatiser et faciliter son prochain placement.

## 3.2. Structuration du temps (Journées & Plages de 24h)
- **Journées types :** Création de modèles de journées (ex: Télétravail) contenant par défaut des plages d'une heure sur 24h (de 00h à minuit). Les espaces vides (ex: sommeil) restent modifiables sans altérer le modèle. Ces modèles servent de trame de départ pour planifier la semaine.
- **Catégories et Activités :** Le système distingue les catégories (pré-paramétrées, nombre limité, codes couleurs liés à l'équilibre : Obligations, Activité Physique, Travail, Repas, Détente, Trajets) et les activités (créées librement par l'utilisateur : Ménage, Kiné...).
- **Plages horaires typées :** Chaque plage d'une journée type peut être dédiée à une activité spécifique, héritant de la couleur de sa catégorie parente, afin de donner une « tonalité » à la journée.

## 3.3. Fiche Tâche, Routines & Checklists internes
- Chaque tâche est indépendante du calendrier et possède une fiche détaillée optionnelle pour l'enrichissement (catégorie, priorité). Note : La récurrence *complexe* (règles de type CRON) et les heures limites strictes sont exclues du périmètre pour garder le système simple.
- **Tâches Récurrentes (Routines) :** Le système supporte une récurrence *basique*. Des tâches répétitives (ex: "vider le lave-vaisselle") peuvent être planifiées dans les journées types, cochées comme réalisées pour la journée, tout en restant disponibles dans le dépôt pour les jours suivants.
- **Prérequis simplifiés :** Plutôt qu'un graphe de dépendance complexe entre plusieurs tâches indépendantes, les actions préparatoires prennent la forme d'une simple checklist textuelle à l'intérieur même de la fiche (ex: "Tâche: Peindre la chambre" -> Checklist interne: "[ ] Acheter peinture, [ ] Protéger le sol"). L'interface permet de repérer si une tâche nécessite encore de la préparation.

## 3.4. Historisation & Niveaux de priorité
- **3 Niveaux de priorité :** Non négociable, Reportable, Vraiment pas obligé (niveau par défaut pour réduire la pression).
- **Conservation de l'historique :** L'application conserve l'historique complet de ce qui a été fait ou non. L'utilisateur peut consulter les semaines précédentes et reprogrammer une tâche passée si le besoin s'en fait sentir. Les tâches terminées restent visibles dans la journée de leur réalisation.

## 3.5. Moteur de suggestion (Fonctionnalité optionnelle)
- Un outil à la demande qui propose des tâches pertinentes (selon la priorité, la catégorie et l'état de préparation) pour remplir les plages horaires creuses ou génériques d'une journée.
- *Note : la notion d'échéance est volontairement absente des critères de suggestion. Les tâches sont intemporelles — seules les plages horaires portent le temps (invariant AD-4).*

## 3.6. Vue Hebdomadaire, Backlog & Export
- **Navigation temporelle globale :** L'utilisateur peut naviguer d'une semaine à l'autre, y compris dans le passé (historique) et dans le futur (jusqu'à au moins 4 semaines) pour planifier.
- **Accès au dépôt :** Le dépôt (backlog) de tâches est visible directement sur la vue semaine pour permettre le glisser-déposer et la programmation hebdomadaire.
- **Tâches journée entière :** Les tâches planifiées sans plage horaire spécifique s'affichent au-dessus de la première plage occupée de la journée.
- Fonction d'export au format PDF et possibilité d'impression.

## 3.7. Fonctionnement Hors-ligne (Local-first)
- L'application fonctionne intégralement sans connexion Internet.
- Les données sont stockées localement sur l'appareil de l'utilisateur.

## 3.8. Interactions Fluides
- **Manipulation intuitive :** L'utilisateur peut manipuler ses tâches et son calendrier de manière naturelle grâce à des interactions tactiles avancées telles que le Drag & Drop (pour assigner une tâche) et le Swipe-to-edit (pour modifier ou reporter rapidement).

---
# 5. Hors Périmètre (Out of Scope)
- **Intégration Calendrier :** L'application est un système fermé. Il n'y a pas d'intégration technique prévue en lecture/écriture avec l'agenda natif du téléphone ou de l'ordinateur (ex: Google Calendar, Apple Calendar).
- **Widgets natifs :** L'application s'appuie sur son interface web. Il n'est pas prévu de développer de widgets d'écran d'accueil natifs.

# 4. Exigences Non-Fonctionnelles (NFR)

## 4.1. Architecture & Plateformes
- **Type d'application :** Application web responsive, conçue potentiellement comme une PWA (Progressive Web App).
- **Compatibilité :** Doit fonctionner de manière fluide sur l'ensemble des principaux navigateurs web (Chrome, Safari, Firefox, Edge) et s'adapter à toutes les tailles d'écrans (Mobile, Tablette, Bureau).
- **Stockage local :** Utilisation exclusive du stockage local du navigateur (IndexedDB, LocalStorage, ou équivalent) pour garantir le fonctionnement 100% hors-ligne.

## 4.2. Sauvegarde & Intégrité des données
- **Risque ciblé :** Le stockage local via navigateur est volatil (peut être effacé lors d'un nettoyage du cache ou en cas de perte de l'appareil).
- **Mécanisme manuel d'import/export :** L'application doit impérativement fournir un moyen d'exporter l'intégralité des données (Journées types, tâches, historiques) sous forme de fichier structuré (ex: `.json`) pour que l'utilisateur puisse le stocker manuellement (email, cloud personnel). Une fonction d'importation doit permettre de restaurer l'état complet.
- **Fiabilité des données locales :** Les opérations de mutation en base (ex: Dexie.js) doivent être systématiquement protégées (gestion des erreurs, éviter les conditions de course) pour empêcher toute perte de données silencieuse.
- **Récupérabilité d'une base illisible :** Si la base locale ne peut pas être ouverte (ex: migration de schéma avortée, store corrompu), l'application ne doit jamais rester bloquée sur un écran vide sans issue. Elle doit afficher un écran de récupération permettant à l'utilisateur de réinitialiser la base locale — avec avertissement explicite de perte de données — afin de repartir sur un état sain.

## 4.3. Accessibilité et Ergonomie
- **Cibles tactiles (Hitboxes) :** Toutes les zones interactives doivent faire au minimum 44x44px pour assurer une manipulation confortable sur mobile.
- **Accessibilité visuelle :** L'interface doit respecter les normes de contrastes (textes sombres sur fonds clairs) et supporter le Dynamic Type pour l'adaptation de la taille du texte.
- **Robustesse des interactions tactiles :** Les gestes complexes (comme le swipe ou le drag & drop) ne doivent pas interférer avec les actions de base (comme cliquer sur un bouton ou cocher une case).

# 6. Gouvernance et Priorisation des Issues
Afin de gérer le backlog des anomalies et évolutions, les niveaux de gravité suivants sont définis :
- **Niveau 1 (Critique / Bloquant) :** Empêche l'atteinte de l'objectif principal de l'outil. Correction prioritaire.
- **Niveau 2 (Majeur / Essentiel) :** N'empêche pas le fonctionnement, mais ne répond pas aux spécifications de base (rendant l'outil moins pertinent). Correction à planifier à court terme.
- **Niveau 3 (Amélioration) :** Amélioration significative, conforme au document de vision, à planifier pour une version suivante.
