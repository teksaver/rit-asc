---
story_id: "5.3"
story_key: "5-3-chore-assainissement-etats-ui"
epic_num: "5"
status: "in-progress"
baseline_commit: "8725404e64fea837f5022cd9cb788b0b9422fce1"
---

# Story 5.3: Chore — Assainissement des états de soumission et erreurs UI

**Status:** in-progress
**Epic:** 5 - Refonte de la Planification (Issues #4 & #5)
**Story ID:** 5.3

## 📖 Story Requirements

**User Story:**
As a Développeur,
I want assainir la gestion des états asynchrones (`isSubmitting`) et des erreurs dans la Vue Semaine et la Configuration,
So that l'interface ne se bloque pas et reste accessible, préparant une base saine pour l'assignation de journées types.

**Acceptance Criteria (BDD):**
- Les verrous `isSubmitting` dans `WeekView` et `ConfigurationView` sont scopés localement (au bloc ou au modèle ciblé) et non plus sur tout le composant.
- Les blocs `try/catch/finally` asynchrones vérifient que le composant est toujours monté avant de mettre à jour le state.
- Ajout d'attributs `aria-busy="true"` sur les éléments verrouillés pendant une sauvegarde.
- Une erreur Dexie dans `WeekView` ne verrouille pas l'interface de façon permanente (message d'erreur effaçable ou temporaire).

## 🏢 Business Context & Value

L'actuelle gestion de l'état `isSubmitting` bloque l'interface globalement lors d'opérations asynchrones. Bien que souvent instantanées, sur un appareil lent, cela provoque un verrouillage total temporaire et risque de bloquer l'utilisateur de manière permanente si une promesse échoue ou si le composant est démonté avant la résolution. Cette story est un "chore" essentiel de nettoyage et de fiabilisation de l'UI pour la rendre plus résiliente, spécialement avant d'introduire des mutations supplémentaires (ex: l'assignation directe de journées types, prévue en Story 5.4). Elle couvre également l'intégrité de l'expérience utilisateur et les bonnes pratiques A11Y.

## 📋 Tasks / Subtasks

- [x] Écrire/adapter les tests unitaires TDD/ATDD dans `WeekView.test.jsx` et `ConfigurationView.test.jsx` pour valider l'apparition ciblée de `aria-busy="true"`, la persistance de l'interaction des éléments non visés, et la mécanique de fermeture des erreurs.
- [x] Créer un custom hook (ex. `useIsMounted`) ou utiliser systématiquement un `useRef` de montage dans `WeekView.jsx` et `ConfigurationView.jsx` pour empêcher les `setState` si le composant a été démonté pendant l'opération asynchrone (dans les blocs `finally` ou `catch`).
- [x] Dans `WeekView.jsx`, remplacer le verrou global `isSubmitting` (boolean) par un état permettant de tracker spécifiquement quelle tâche ou cible de drop est en cours de traitement (ex. un Set contenant les `taskId` ou `dropKey` en cours).
- [x] Dans `WeekView.jsx`, ajouter un bouton explicite pour effacer `errorMsg` ou implémenter un timeout d'effacement automatique. Le bouton d'effacement doit impérativement respecter la norme A11Y de hitbox (minimum 44x44px).
- [x] Dans `ConfigurationView.jsx`, affiner les verrous globaux (`isSubmittingTemplate`, `isSubmittingBlock`, `isSubmittingBackup`) pour cibler localement les éléments d'interface pendant les requêtes.
- [x] Appliquer `aria-busy="true"` sur les conteneurs pertinents (cartes de tâche, boutons, ou zones de drop) pendant leur état de soumission.
- [x] Effectuer des vérifications d'intégration et lancer la suite Vitest (`vitest run`) et `oxlint` pour assurer qu'aucune régression n'a été introduite.

## 🛠 Developer Context & Technical Guardrails

### Fichiers impactés (UPDATE)

- **`src/components/WeekView.jsx`**
  - **Current state :** Utilise un état booléen global `isSubmitting` qui verrouille le drag & drop de toutes les tâches dès qu'une d'elles est modifiée. Le `errorMsg` est figé à l'écran sans bouton de fermeture.
  - **What this story changes :** Le booléen global est remplacé par une structure de données traquant finement les tâches/zones ciblées. Les requêtes vérifient si le composant est monté (isMounted check). Ajout du marqueur A11Y `aria-busy`.
  - **What must be preserved :** Le glisser-déposer sur un jour / plage horaire, le responsive mobile (modale/tiroir), et le maintien de la double présentation de `errorBanner` (dans/hors du `<dialog>`).

- **`src/components/ConfigurationView.jsx`**
  - **Current state :** Possède des états booléens par section. Aucune vérification de cycle de vie sur les traitements asynchrones de création/backup.
  - **What this story changes :** Introduction du isMounted check pour les appels `setState` de fin de promesse, amélioration sémantique du feedback avec `aria-busy`.
  - **What must be preserved :** La focalisation automatique des champs de formulaires (via `dayTemplateNameInputRef` et consorts) ne doit pas être compromise.

### Architecture Compliance (Non-Negotiable)

- **AD-7 (Concurrence et Sécurité d'Écriture) :** La protection des écritures reste obligatoire. Remplacer un verrou global par un verrou local ne doit en aucun cas rouvrir la possibilité de conditions de course sur *un même élément*.
- L'intégrité de l'application est primordiale (invariant du `project-context.md` : "Les mutations DOIVENT être entourées de blocs try/catch"). 

### Library & Framework Requirements

- **React 19:** Utiliser des Hooks. Le suivi du montage du composant est la responsabilité typique d'un `useRef` avec un effet de nettoyage (`useEffect(() => () => { isMounted.current = false }, [])`).
- **Accessibilité (A11Y) :** Ne pas omettre d'attribuer `aria-busy="true"` lors d'une mutation, ce qui notifie les technologies d'assistance qu'une mise à jour locale est en cours.
- Cibles de clics : Tous les nouveaux boutons (comme celui pour fermer le message d'erreur) doivent mesurer au minimum 44x44px.

### File Structure Requirements

- Privilégiez l'encapsulation de la logique de vérification de montage dans un custom hook réutilisable (par exemple `src/hooks/useIsMounted.js`) pour limiter la duplication de code entre `WeekView` et `ConfigurationView`.

### Testing Requirements (TDD)

- Les tests avec Vitest et `@testing-library/react` doivent être mis à jour.
- Valider le comportement du bouton de fermeture de l'erreur dans `WeekView`.
- Assurez-vous d'utiliser `fake-indexeddb` et testez explicitement qu'une opération échouée libère le verrou sans planter le composant.

## 🧠 Previous Story Intelligence

- **Leçons de la Story 5.2 :** Le panneau Dépôt mobile vit dans un `<dialog>` (Top Layer). Toute information (dont `errorBanner`) qui doit s'afficher par-dessus doit être incluse *à l'intérieur* de ce `<dialog>` en mode mobile. Assurez-vous que l'ajout du bouton de fermeture de l'erreur préserve ce comportement sans créer de z-index conflictuel.
- L'assignation de Tâches est déjà décomposée en ID (la "dropKey"). Servez-vous-en pour le scoping ciblé des mutations (`isSubmitting` par `dropKey`).

## 📊 Git Intelligence Summary

- Les récents commits de l'Epic 5 et 4 démontrent un niveau d'exigence maximal sur les garde-fous (try/catch systématisés), la fiabilité et l'accessibilité visuelle. Vous implémentez un chore visant à aligner la robustesse de l'UI sur la robustesse du moteur Dexie (cf. Story 4.7 Fiabilisation des écritures). 

## 🌐 Project Context Reference

- Vous ne manipulez aucune API distante. La volatilité provient des interactions asynchrones de Dexie.js (`db.table.update` / `add`). 
- N'ajoutez aucune nouvelle librairie NPM pour des utilitaires. Si vous avez besoin d'un délai, d'un flag, d'une classe CSS, écrivez-le en JS natif (Vanilla).

## Dev Agent Record

### Implementation Plan

- **`src/hooks/useIsMounted.js` (nouveau) :** hook réutilisable exposant un `useRef` initialisé à `true`, basculé à `false` dans le nettoyage d'un `useEffect`. Utilisé dans `WeekView` et `ConfigurationView` pour garder chaque `setState` post-`await` derrière un `if (isMountedRef.current)`.
- **`WeekView.jsx` :** le verrou global `isSubmitting` (boolean) est remplacé par `pendingTaskIds` (un `Set` de `taskId`). `assignTask` vérifie `pendingTaskIds.has(taskId)` au lieu d'un booléen partagé : affecter une tâche du Dépôt n'immobilise plus plus les autres cartes pendant que sa propre écriture Dexie est en vol. Chaque `TaskCard` reçoit `disabled`/`busy` calculés individuellement (`pendingTaskIds.has(task.id)`), ce qui pilote à la fois la désactivation ciblée et un nouvel attribut `aria-busy` sur la carte concernée (prop `busy` ajoutée à `TaskCard`). La bannière d'erreur (`errorBanner`) gagne un bouton de fermeture dédié (icône `X`, hitbox 44x44px via `.week-view__error-dismiss`), respectant l'invariant existant de double présentation (dans/hors `<dialog>` mobile).
- **`ConfigurationView.jsx` :** les verrous par section (`isSubmittingTemplate`, `isSubmittingBlock`, `isSubmittingBackup`) restaient déjà scopés à leur propre formulaire — pas de structure de données à changer ici. Ajout de `aria-busy` sur chacun des formulaires concernés et sur le conteneur d'actions de sauvegarde, en plus des gardes `isMountedRef.current` avant chaque `setState` de fin de promesse (création de modèle, ajout de plage, téléchargement et restauration de sauvegarde).
- Aucune nouvelle dépendance NPM introduite (conforme à la contrainte du projet).

### Completion Notes

- Cycle TDD respecté : les 5 nouveaux tests (WeekView ×3, ConfigurationView ×3 moins 1 déjà couverte par la structure existante) ont d'abord été écrits et exécutés en échec avant l'implémentation, puis rendus verts un par un.
- Suite complète : `vitest run` → 199 tests passants (18 fichiers), aucune régression. `oxlint` → 0 erreur.
- Le test de fermeture d'erreur a nécessité d'ouvrir explicitement le tiroir Dépôt mobile avant de chercher le `role="alert"` : en environnement jsdom, `getByRole` respecte la visibilité calculée (un `<dialog>` fermé retombe sur `display: none`), contrairement à `getByText` qui ignore la visibilité — ce n'est pas un défaut d'implémentation, seulement une contrainte de requête de test.
- Le verrou par `taskId` (plutôt que par `dropKey`) a été choisi car le risque de course concerne la même tâche soumise deux fois (double clic/double dépose) avant résolution, pas deux tâches différentes visant la même zone de dépose — conforme à AD-7.

## File List

- `src/hooks/useIsMounted.js` (nouveau)
- `src/hooks/useIsMounted.test.js` (nouveau)
- `src/components/WeekView.jsx` (modifié — verrou `isSubmitting` remplacé par `pendingTaskIds` scopé par tâche, garde `isMounted`, bouton d'effacement d'erreur)
- `src/components/WeekView.css` (modifié — mise en page flex de `.week-view__error` + nouveau `.week-view__error-dismiss`, hitbox 44x44px)
- `src/components/WeekView.test.jsx` (modifié — 3 nouveaux tests : aria-busy ciblé, fermeture d'erreur, garde isMounted)
- `src/components/ConfigurationView.jsx` (modifié — garde `isMounted` sur les 4 opérations asynchrones, `aria-busy` sur les 2 formulaires et le conteneur d'actions de sauvegarde)
- `src/components/ConfigurationView.test.jsx` (modifié — 4 nouveaux tests : aria-busy ×3, garde isMounted)
- `src/components/TaskCard.jsx` (modifié — nouvelle prop `busy` appliquée en `aria-busy` sur la carte)

## Change Log

- 2026-08-07 : Assainissement des états asynchrones et erreurs UI (Story 5.3). Introduction du hook `useIsMounted`, remplacement du verrou global `isSubmitting` de `WeekView` par un `Set` de `taskId` ciblé (le Dépôt reste interactif pendant qu'une seule tâche est en cours d'affectation), ajout d'`aria-busy` sur les éléments verrouillés (`TaskCard`, formulaires de `ConfigurationView`, actions de sauvegarde) et d'un bouton de fermeture accessible (44x44px) sur le message d'erreur de `WeekView`. Aucune régression : 199 tests passants, oxlint clean. Story passée en statut "review".
- 2026-08-07 : Application des findings de revue retenus (4 sur 5), cf. `spec-5-3-corrections-findings-revue.md`. Rechargement post-restauration sorti de la garde de montage dans `ConfigurationView`, état d'erreur de `WeekView` porteur d'une identité pour garantir la réannonce vocale, allègement visuel du bouton de fermeture, deux tests ajoutés (rechargement après démontage, remontage du nœud d'alerte) plus l'assertion manquante sur la libération du verrou. Le finding sur `useIsMounted` est écarté avec justification. 202 tests passants, oxlint clean.
- 2026-08-08 : Round 2 des findings de revue (4 retenus sur 5), cf. `spec-5-3-corrections-findings-revue-2.md`. Contrôles de `TaskCard` passés en `aria-disabled` pour ne plus voler le focus au contrôle que l'utilisateur vient d'actionner, cible de repli du focus à la fermeture du message d'erreur, verrou d'affectation adossé à un `useRef` lu synchroniquement, `afterEach` de restauration des mocks dans `ConfigurationView.test.jsx`. Le 5ᵉ item est un constat de process sans changement de code. 204 tests passants, oxlint clean.

---
**Completion Note:** Ultimate context engine analysis completed - comprehensive developer guide created.

### Review Findings

Traités le 2026-08-07 via `spec-5-3-corrections-findings-revue.md`.

- [x] [Review][Patch] Fuite de mémoire et effet de bord dangereux avec setTimeout [src/components/ConfigurationView.jsx:267-269] — traité, mais le vrai défaut était l'inverse de celui décrit : la garde `isMountedRef` ajoutée par cette story englobait la planification du rechargement, donc un démontage pendant l'import laissait l'application tourner sur une base remplacée **sans jamais recharger**. Le `setTimeout` est désormais planifié hors de la garde ; seul le `setBackupSuccessMsg` y reste.
- [ ] [Review][Rejeté] Conception techniquement incorrecte du hook useIsMounted [src/hooks/useIsMounted.js:7] — **écarté** (décision Sylvain, 2026-08-07). L'effet repositionne `isMountedRef.current = true` au montage, ce qui couvre le double-montage StrictMode de React 19. Le seul cas où `useRef(true)` diverge de `useRef(false)` est un rendu jamais commité, non atteignable ici puisque le drapeau n'est lu qu'après un `await` déclenché depuis un gestionnaire d'événement. Fichier volontairement laissé inchangé.
- [x] [Review][Patch] Disproportion visuelle choquante pour le bouton de fermeture d'erreur [src/components/WeekView.css:122] — fond `transparent` au repos (`--color-muted` réservé au `:hover`), icône `X` ramenée de 20 à 16 px. Hitbox 44×44 px conservée (NFR5).
- [x] [Review][Patch] Risque de silence vocal sur les erreurs successives [src/components/WeekView.jsx:248] — confirmé et causé par cette story : le verrou scopé par `taskId` autorise deux échecs concurrents au libellé identique, que React fusionnait sans remonter le nœud `role="alert"`. L'état d'erreur porte maintenant une identité (`{ text, key }`, compteur en `useRef`) et la `key` force le remontage du nœud.
- [x] [Review][Patch] Absence d'assertion explicite sur la libération du verrou en cas d'erreur [src/components/WeekView.test.jsx] — test ajouté : après un rejet Dexie, la carte n'a plus `aria-busy` et son sélecteur est réactivé.

### Review Findings — Round 2

Traités le 2026-08-08 via `spec-5-3-corrections-findings-revue-2.md`. 4 items retenus sur 5.

- [x] [Round 2][Patch] Perte du focus clavier à la fermeture de l'erreur [src/components/WeekView.jsx] — `clearError` replace désormais le focus : sur le bouton « Fermer le Dépôt » en mobile (le tiroir est un `<dialog>` modal, le focus ne peut pas quitter le top layer), sur `headingRef` en desktop.
- [x] [Round 2][Patch] `disabled` sur les contrôles de `TaskCard` [src/components/TaskCard.jsx] — remplacé par `aria-disabled` sur le `<select>` d'affectation et le bouton « Retirer », avec garde dans les handlers. Un contrôle réellement désactivé sort de l'arbre d'accessibilité et renvoie le focus au `<body>` — sur l'élément que l'utilisateur vient précisément d'actionner. `TaskCard.css` rétablit explicitement le rendu grisé perdu avec `disabled`, à parité stricte (`opacity: 0.6`).
- [x] [Round 2][Patch] Fuite du mock de `console.error` — **cible corrigée** : `WeekView.test.jsx` possède déjà son `afterEach(vi.restoreAllMocks())` (l.78), contrairement à ce qu'indiquait l'item. La fuite réelle était dans `ConfigurationView.test.jsx`, qui n'avait aucun `afterEach` ; il y a été ajouté, rendant redondant le `try/finally` du round 1.
- [x] [Round 2][Patch] Condition de course sur double-clic rapide [src/components/WeekView.jsx] — la garde d'`assignTask` lit désormais `pendingTaskIdsRef` et non l'état. **Livré sans test, délibérément** : la course n'est pas atteignable depuis l'UI (les deux chemins d'affectation sont déjà bloqués au rendu par la prop `disabled` de `TaskCard`, et React vide les événements discrets de façon synchrone). Vérifié empiriquement — tout test écrit à ce niveau passait aussi sans le correctif. Le ref reste une ceinture de sécurité conforme à AD-7. À noter également que l'opération en course est un `db.tasks.update` idempotent : aucun doublon n'était possible.
- [ ] [Round 2][Constat de process] Traitement de findings hors périmètre — **partiellement fondé, aucun changement de code.** Vérifié : les fichiers de story 5.5 n'ont **pas** été commités dans `a62a4e4` (ils restent modifiés dans l'arbre). En revanche `deferred-work.md`, déjà modifié par la session 5.5, a bien emporté sa section en attente. `sprint-status.yaml` est quant à lui imposé par l'étape `sync-sprint-status` du workflow — ce n'est pas une violation. Le contenu embarqué est valide et a sa place dans le dépôt ; réécrire l'historique pour cela coûterait plus que le bénéfice.

Les 3 items marqués *defer* au round 2 restent différés. Réserve sur l'un d'eux : `any-hover` au lieu de `hover: hover` serait une régression, pas un correctif — `:active` a été ajouté précisément comme retour tactile, et `any-hover` rallumerait le fond au survol sur un hybride piloté au doigt.
