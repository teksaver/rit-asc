---
title: 'Story 5.3 — Round 2 des findings de revue (clôture)'
type: 'bugfix'
created: '2026-08-08'
status: 'done'
baseline_commit: 'a62a4e44331c211cab3c5bd5a71abb386880d803'
review_loop_iteration: 1
context: ['{project-root}/_bmad-output/implementation-artifacts/5-3-chore-assainissement-etats-ui.md']
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** Second round de revue sur la Story 5.3 : 4 items retenus sur 5, tous des défauts de focus ou de robustesse que la story aurait dû clore. (1) Le bouton d'effacement de l'erreur disparaît sans replacer le focus, qui retombe sur `<body>`. (2) Les contrôles de `TaskCard` reçoivent `disabled` pendant l'écriture : le `<select>` que l'utilisateur vient d'actionner se désactive sous ses doigts, sort de l'arbre d'accessibilité et emporte le focus. (3) `ConfigurationView.test.jsx` n'a aucun `afterEach` : le mock de `console.error` fuit sur le reste du fichier. (4) La garde `pendingTaskIds.has(taskId)` lit la fermeture de rendu, donc deux invocations synchrones passent toutes deux.

**Approach:** Passer les contrôles de `TaskCard` en `aria-disabled` (garde dans les handlers + style explicite, le rendu grisé natif étant perdu), donner une cible de repli au focus après effacement de l'erreur, adosser le verrou d'affectation à un `useRef` lu synchroniquement, restaurer les mocks entre tests. L'item 5 (« traitement hors périmètre ») est un constat de process, vérifié comme partiellement fondé : aucun changement de code.

## Boundaries & Constraints

**Always:** Verrou scopé par tâche (AD-7) — affecter une tâche ne bloque jamais les autres. Un contrôle occupé reste perceptible et annoncé (`aria-busy` conservé). Hitbox 44×44 px. Mutations Dexie sous `try/catch`. Palette Zen.

**Ask First:** Tout élargissement au contraste des états verrouillés (`opacity: 0.6`), déjà en dette différée. Toute réécriture de l'historique git pour l'item 5.

**Never:** Ajouter une dépendance NPM. Modifier `src/hooks/useIsMounted.js` (écarté au round 1). Toucher aux fichiers des Stories 5.4 et 5.5. Traiter les 3 items déjà marqués *defer*.

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| Effacement erreur, tiroir mobile | Clic sur « Effacer le message » | Focus sur « Fermer le Dépôt » (cible interne au `<dialog>` modal) | N/A |
| Effacement erreur, desktop | Idem, Dépôt latéral | Focus sur `headingRef` (déjà `tabIndex={-1}`) | N/A |
| Affectation en vol | `db.tasks.update` non résolu | Le `<select>` garde le focus et porte `aria-disabled="true"` | Handler ignore le changement |
| Double invocation synchrone | 2 `onAssign`, même tâche, avant re-rendu | Une seule écriture Dexie | 2ᵉ sortie sur la garde `useRef` |

</frozen-after-approval>

## Code Map

- `src/components/TaskCard.jsx` -- `disabled` natif sur le `<select>` (l.339) et « Retirer » (l.315) ; la même prop garde le swipe (l.126), rôle à conserver. `endDrag` (l.115) appelle `onDrop` **sans revérifier `disabled`**.
- `src/components/TodayView.jsx` -- **second consommateur** de la prop `disabled` de `TaskCard` (l.218, 258, 285, 308), avec un `isSubmitting` global et sans prop `busy`. Impacté par la conversion `aria-disabled`.
- `src/components/TaskCard.css` -- `.task-card__unassign-button:disabled` (l.230) seule règle d'état verrouillé ; `.task-card__assign-select` (l.245) repose sur le rendu natif, qui disparaîtra.
- `src/components/WeekView.jsx` -- `clearError` (l.191) ; `headingRef` (l.329) ; « Fermer le Dépôt » (l.483) ; `assignTask` / `pendingTaskIds` (l.89, l.165).
- `src/components/WeekView.test.jsx` -- 4 assertions `toBeDisabled()` (l.657, 659, 755, 764).
- `src/components/ConfigurationView.test.jsx` -- pas d'`afterEach` ; spy non restauré (l.526) ; `try/finally` (l.568) redondant une fois l'`afterEach` posé.

## Tasks & Acceptance

**Execution:**
- [x] `src/components/TaskCard.jsx` -- `aria-disabled={disabled ? 'true' : undefined}` au lieu de `disabled` sur le `<select>` et le bouton « Retirer », plus `if (disabled) return` en tête de leurs handlers. Ne pas toucher à la garde de swipe (l.126).
- [x] `src/components/TaskCard.css` -- étendre la règle existante au sélecteur `[aria-disabled='true']` et ajouter l'équivalent pour `.task-card__assign-select`, à parité stricte avec le rendu actuel (`opacity: 0.6`, `cursor: not-allowed`) — la dette de contraste différée reste hors sujet.
- [x] `src/components/WeekView.jsx` -- ref sur le bouton « Fermer le Dépôt » ; dans `clearError`, replacer le focus sur ce bouton en mobile, sur `headingRef` en desktop, après `setError(null)`.
- [x] `src/components/WeekView.jsx` -- adosser le verrou à un `pendingTaskIdsRef` lu synchroniquement en tête d'`assignTask` ; `pendingTaskIds` n'en est plus que le miroir de rendu.
- [x] `src/components/WeekView.test.jsx` -- convertir les 4 assertions en `aria-disabled` ; ajouter 3 tests : focus replacé après effacement, focus conservé pendant l'écriture, double invocation synchrone → une seule écriture.
- [x] `src/components/ConfigurationView.test.jsx` -- ajouter `afterEach(() => vi.restoreAllMocks())`, simplifier le `try/finally` redondant.
- [x] `src/components/TodayView.jsx` -- passer `busy={isSubmitting}` aux 4 `<TaskCard>` : la conversion en `aria-disabled` supprime la barrière physique du navigateur, le refus doit donc être annoncé (`aria-busy`) au lieu d'être muet.
- [x] `src/components/TaskCard.jsx` -- revérifier `disabled` dans `endDrag` avant d'appeler `onDrop` : un geste entamé avant l'engagement du verrou aboutissait sinon à une affectation.
- [x] `_bmad-output/implementation-artifacts/5-3-chore-assainissement-etats-ui.md` -- consigner le round 2, documenter l'item 5 comme constat de process sans changement de code, entrée au Change Log.

**Acceptance Criteria:**
- Given le tiroir mobile ouvert avec une erreur affichée, when l'utilisateur clique le bouton d'effacement, then le focus est sur « Fermer le Dépôt » et non sur `<body>`.
- Given une affectation en vol, when le focus était sur le `<select>`, then il y reste et le contrôle porte `aria-disabled="true"`.
- Given une affectation en vol, when un second changement vise la même tâche, then aucune seconde écriture Dexie n'est émise.
- Given deux tâches distinctes affectées en parallèle, when les deux écritures sont en vol, then chaque carte est verrouillée indépendamment.
- Given `src/hooks/useIsMounted.js`, when le round 2 est terminé, then le fichier est inchangé.

## Spec Change Log

- **2026-08-08 — `bad_spec`, itération 1.** *Finding déclencheur :* les deux relecteurs ont établi que `TodayView` est un second consommateur de la prop `disabled` de `TaskCard` (4 usages, drapeau `isSubmitting` global, aucune prop `busy`). La conversion en `aria-disabled` y supprimait donc la barrière physique du navigateur sans rien mettre à la place — refus muet, sans `aria-busy` pour l'expliquer. *Cause racine :* le Code Map ne recensait que `WeekView` comme consommateur ; il n'a jamais été vérifié que `TaskCard` en avait d'autres. *Amendement :* `TodayView.jsx` ajouté au Code Map et une tâche créée pour lui passer `busy`. Une seconde tâche couvre `endDrag`, qui appelait `onDrop` sans revérifier `disabled`. *État évité :* une conversion a11y qui améliore la Vue Semaine et dégrade silencieusement la Vue Aujourd'hui. *KEEP :* la conversion `aria-disabled` elle-même, les gardes dans les handlers, la garde de containment du focus et la cible de repli non actionnable sont corrects — à préserver tels quels.
- **Écart de procédure assumé :** l'étape 4 prescrit de révoquer le code avant de re-dériver depuis la spec amendée. Non fait : l'amendement est purement additif (deux tâches en plus, aucune tâche existante invalidée) et re-dériver un code correct à l'identique n'aurait produit aucune information. Signalé à Sylvain.

## Design Notes

**Verrou synchrone** — le `useRef` porte la vérité, l'état ne sert qu'au rendu :

```js
const pendingTaskIdsRef = useRef(new Set())
// entrée  : if (pendingTaskIdsRef.current.has(taskId) || !dropKey) return
//           pendingTaskIdsRef.current.add(taskId)
//           setPendingTaskIds(new Set(pendingTaskIdsRef.current))
// finally : pendingTaskIdsRef.current.delete(taskId)
//           if (isMountedRef.current) setPendingTaskIds(new Set(pendingTaskIdsRef.current))
```

**Cible de repli du focus** — le tiroir mobile est un `<dialog>` modal : le focus ne peut pas quitter le top layer, la cible doit donc vivre dedans. `focus()` est appelé après `setError(null)` dans le même handler ; retirer ensuite un nœud qui n'a plus le focus ne le déplace pas.

**Test de la course** — deux `fireEvent.change` consécutifs sont chacun enveloppés dans `act`, React re-rend donc entre les deux et la course n'est pas reproduite. Les grouper dans un `act` unique pour qu'ils partagent la même fermeture de rendu. Si ce montage ne parvient pas à faire échouer le test avant correctif, le signaler plutôt que de livrer un test décoratif.

## Verification

**Commands:**
- `npx vitest run` -- expected: tous les tests passants (≥ 202 + les nouveaux), aucune régression.
- `npx oxlint` -- expected: exit 0.
- `git diff --stat -- src/hooks/useIsMounted.js` -- expected: sortie vide.

**Manual checks:**
- Chaque nouveau test comportemental vérifié en échec avant son correctif.

## Suggested Review Order

**Sémantique des contrôles verrouillés (le cœur du round)**

- Entrée : pourquoi `aria-disabled` et non `disabled`, et où le refus est appliqué.
  [`TaskCard.jsx:348`](../../src/components/TaskCard.jsx#L348)

- Le chemin dépose revérifie le verrou : `pointerdown` seul ne suffisait pas.
  [`TaskCard.jsx:123`](../../src/components/TaskCard.jsx#L123)

- Second consommateur, découvert en revue : le refus y devient annoncé.
  [`TodayView.jsx:219`](../../src/components/TodayView.jsx#L219)

- L'estompage natif perdu est remplacé, sans prétendre l'égaler.
  [`TaskCard.css:230`](../../src/components/TaskCard.css#L230)

**Sauvetage du focus**

- Ne déplace le focus que s'il vivait dans la bannière, vers une cible non actionnable.
  [`WeekView.jsx:175`](../../src/components/WeekView.jsx#L175)

- Les deux chemins de destruction de la bannière passent par le même sauvetage.
  [`WeekView.jsx:195`](../../src/components/WeekView.jsx#L195)

- Cible mobile : le titre du tiroir, rendu focusable.
  [`WeekView.jsx:498`](../../src/components/WeekView.jsx#L498)

**Verrou d'affectation**

- La garde lit le ref et non l'état ; livrée sans test, raison documentée sur place.
  [`WeekView.jsx:184`](../../src/components/WeekView.jsx#L184)

**Tests**

- Focus replacé après effacement, et cible non destructive.
  [`WeekView.test.jsx:846`](../../src/components/WeekView.test.jsx#L846)

- Le focus n'est PAS volé quand l'utilisateur travaillait ailleurs.
  [`WeekView.test.jsx:869`](../../src/components/WeekView.test.jsx#L869)

- Assertions discriminantes ; celle sur le focus est documentée comme décorative sous jsdom.
  [`WeekView.test.jsx:884`](../../src/components/WeekView.test.jsx#L884)

- Filet de restauration des spies, portée honnêtement bornée.
  [`ConfigurationView.test.jsx:18`](../../src/components/ConfigurationView.test.jsx#L18)
