---
title: 'Story 5.3 — Application des findings de revue retenus'
type: 'bugfix'
created: '2026-08-07'
status: 'done'
baseline_commit: '8725404e64fea837f5022cd9cb788b0b9422fce1'
review_loop_iteration: 0
context: ['{project-root}/_bmad-output/implementation-artifacts/5-3-chore-assainissement-etats-ui.md']
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** Sur les 5 findings de revue de la Story 5.3, 4 sont retenus. Deux sont des régressions introduites par la story : (a) la garde `isMountedRef` englobe la planification du rechargement après restauration de sauvegarde — si la vue Configuration est démontée avant la résolution, l'app reste sur une base échangée sans jamais recharger ; (b) le verrou désormais scopé par `taskId` autorise deux échecs concurrents au **même** libellé — React court-circuite le re-rendu, le nœud `role="alert"` n'est pas remonté, rien n'est réannoncé. S'ajoutent un bouton de fermeture d'erreur visuellement disproportionné et une exigence de test de la story restée non couverte.

**Approach:** Corriger les deux régressions à la source, alléger l'affordance du bouton sans toucher à sa hitbox, compléter la couverture de test. Le finding sur `useIsMounted` est écarté : l'effet repositionne `isMountedRef.current = true` au montage, donc le double-montage StrictMode est couvert et le seul cas divergent (rendu jamais commité) n'est pas atteignable ici.

## Boundaries & Constraints

**Always:** Hitbox minimale 44×44 px du bouton de fermeture (NFR5). Double présentation de `errorBanner` (dans/hors `<dialog>` mobile) avec un seul `role="alert"` rendu à la fois. Gardes `isMountedRef` existantes préservées sur les `setState` post-`await`. Mutations Dexie sous `try/catch`. Palette Zen : aucune couleur d'alerte.

**Ask First:** Toute modification de `src/hooks/useIsMounted.js`. Tout changement du délai `BACKUP_RESTORE_RELOAD_DELAY_MS` ou de la sémantique du rechargement après restauration.

**Never:** Ajouter une dépendance NPM. Réintroduire un verrou global dans `WeekView`. Réécrire `useIsMounted`. Traiter des findings d'autres stories.

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| Restauration réussie, vue montée | `importDatabase` résout | Message de succès **et** rechargement planifié | N/A |
| Restauration réussie, vue démontée | résolution après `unmount` | Aucun `setState`, rechargement **quand même** planifié | N/A |
| Deux échecs d'affectation concurrents | 2 rejets, libellé identique | Nœud `role="alert"` remonté à chaque échec | Verrou libéré |
| Affectation échouée | `db.tasks.update` rejeté | Carte non `aria-busy`, sélecteur réactivé | Message affiché |
| Fermeture du message | Clic sur le bouton dédié | Bannière retirée du DOM | N/A |

</frozen-after-approval>

## Code Map

- `src/components/ConfigurationView.jsx` -- `confirmRestore` (~l.256-280) : la garde `isMountedRef` englobe à tort le `setTimeout` du rechargement. `BACKUP_RESTORE_RELOAD_DELAY_MS` (l.38) n'est pas exporté, contrairement à `BACKUP_FILE_MAX_SIZE_BYTES`.
- `src/components/WeekView.jsx` -- `errorMsg` (l.90), `assignTask` (~l.158), `clearErrorMsg`, `errorBanner` (~l.257) rendu en deux points (l.346 / l.471) selon `isDesktopDepot`.
- `src/components/WeekView.css` -- `.week-view__error-dismiss` (l.119) : pastille pleine `--color-muted` 44×44 accolée à un texte de 0.8125rem.
- `*.test.jsx` des deux vues -- bloc `describe('Assainissement des états asynchrones (Story 5.3)')` en fin de fichier, à compléter.
- `src/hooks/useIsMounted.js` -- **ne pas modifier**.

## Tasks & Acceptance

**Execution:**
- [x] `src/components/ConfigurationView.jsx` -- exporter `BACKUP_RESTORE_RELOAD_DELAY_MS` ; dans `confirmRestore`, garder `setBackupSuccessMsg` sous la garde `isMountedRef` mais planifier le `setTimeout` du rechargement inconditionnellement, commentaire à l'appui (la base ayant été remplacée, le rechargement doit survivre au démontage).
- [x] `src/components/ConfigurationView.test.jsx` -- test : restauration résolue **après** `unmount`, rechargement toujours planifié (technique de spy en Design Notes).
- [x] `src/components/WeekView.jsx` -- remplacer l'état `errorMsg` (string) par un état porteur d'identité (`{ text, key }` ou `null`), clé incrémentée à chaque échec via un compteur `useRef` ; poser `key={error.key}` sur le nœud `role="alert"` ; réduire l'icône `X` à `size={16}`.
- [x] `src/components/WeekView.css` -- `.week-view__error-dismiss` : `background: transparent` + `padding: 0`, `var(--color-muted)` réservé au `:hover` ; `min-height`/`min-width: 44px` inchangés.
- [x] `src/components/WeekView.test.jsx` -- (a) après un échec d'affectation, la carte n'a plus `aria-busy` et son sélecteur est réactivé ; (b) deux échecs successifs au même libellé produisent un nouveau nœud `role="alert"`.
- [x] `_bmad-output/implementation-artifacts/5-3-chore-assainissement-etats-ui.md` -- cocher les 4 findings traités, annoter le finding `useIsMounted` comme écarté avec sa justification, entrée au Change Log.

**Acceptance Criteria:**
- Given une restauration réussie, when la vue est démontée avant la résolution, then aucun `setState` n'est déclenché mais le rechargement reste planifié.
- Given le message d'erreur déjà affiché, when une seconde affectation échoue au même libellé, then le nœud `role="alert"` est retiré puis réinséré dans le DOM.
- Given une affectation échouée, when la promesse est rejetée, then la carte n'a plus `aria-busy` et redevient interactive.
- Given le bouton de fermeture, when il est mesuré, then sa boîte reste ≥ 44×44 px sans fond plein au repos.
- Given `src/hooks/useIsMounted.js`, when la story est terminée, then le fichier est inchangé.

## Spec Change Log

## Design Notes

**Identité du message d'erreur (`WeekView`)** — un compteur monotone en `useRef` suffit, il ne déclenche pas de rendu par lui-même :

```js
const errorSeqRef = useRef(0)
const [error, setError] = useState(null)
// échec : setError({ text: "Impossible d'affecter…", key: ++errorSeqRef.current })
const errorBanner = error ? (
  <div key={error.key} className="week-view__error" role="alert">…</div>
) : null
```

**Test du rechargement** — ne pas toucher à `window.location` (non redéfinissable sous jsdom récent). Espionner `setTimeout` en neutralisant le seul appel du rechargement, pour ne casser ni les attentes internes de Testing Library ni provoquer un vrai reload après la fin du test :

```js
const realSetTimeout = globalThis.setTimeout
const spy = vi.spyOn(globalThis, 'setTimeout').mockImplementation((fn, delay, ...rest) =>
  delay === BACKUP_RESTORE_RELOAD_DELAY_MS ? 0 : realSetTimeout(fn, delay, ...rest),
)
expect(spy).toHaveBeenCalledWith(expect.any(Function), BACKUP_RESTORE_RELOAD_DELAY_MS)
```

## Verification

**Commands:**
- `npx vitest run` -- expected: tous les tests passants (≥ 199 + les nouveaux), aucune régression.
- `npx oxlint` -- expected: 0 erreur.
- `git diff --stat -- src/hooks/useIsMounted.js` -- expected: sortie vide.

**Manual checks:**
- Vue Semaine, erreur d'affectation provoquée : le bouton se lit comme une icône discrète, pas comme une pastille grise pleine, tout en restant confortablement cliquable au pouce.

## Suggested Review Order

**Rechargement après restauration (régression de la 5.3)**

- Entrée : le rechargement sort de la garde de montage, seul le message y reste.
  [`ConfigurationView.jsx:265`](../../src/components/ConfigurationView.jsx#L265)

- La constante devient publique pour que le test puisse cibler ce seul timer.
  [`ConfigurationView.jsx:38`](../../src/components/ConfigurationView.jsx#L38)

**Identité du message d'erreur (réannonce vocale)**

- Le modèle change : `{ text, key }` au lieu d'une chaîne, compteur monotone.
  [`WeekView.jsx:90`](../../src/components/WeekView.jsx#L90)

- Chaque échec incrémente la clé, y compris à libellé identique.
  [`WeekView.jsx:172`](../../src/components/WeekView.jsx#L172)

- `key` + `role="alert"` sur le seul texte : le bouton d'effacement garde le focus.
  [`WeekView.jsx:274`](../../src/components/WeekView.jsx#L274)

**Affordance du bouton de fermeture**

- Fond retiré au repos, hitbox 44×44 conservée (NFR5).
  [`WeekView.css:122`](../../src/components/WeekView.css#L122)

- `:hover` gardé derrière `(hover: hover)`, `:active` pour le retour tactile.
  [`WeekView.css:137`](../../src/components/WeekView.css#L137)

**Tests**

- Le rechargement survit au démontage ; spy `setTimeout` sélectif en try/finally.
  [`ConfigurationView.test.jsx:546`](../../src/components/ConfigurationView.test.jsx#L546)

- Le verrou est d'abord posé, puis libéré après rejet — assertion discriminante.
  [`WeekView.test.jsx:726`](../../src/components/WeekView.test.jsx#L726)

- Deux échecs concurrents au même libellé produisent bien deux nœuds distincts.
  [`WeekView.test.jsx:767`](../../src/components/WeekView.test.jsx#L767)

### Review Findings

- [x] [Review][Patch] Perte du focus clavier à la fermeture de l'erreur — Le bouton de fermeture est détruit sans replacer le focus ailleurs, brisant la navigation clavier. [src/components/WeekView.jsx]
- [x] [Review][Patch] Perte du focus au clic sur le bouton Assign (disabled) — Désactiver la TaskCard pendant la soumission avec `disabled={isPending}` supprime l'élément actif de l'arbre d'accessibilité. Utiliser `aria-disabled` à la place. [src/components/TaskCard.jsx]
- [x] [Review][Patch] Fuite du mock de console.error — Les tests de WeekView et ConfigurationView mockent `console.error` mais oublient d'appeler `.mockRestore()`, silenciant les erreurs pour le reste de la suite. [src/components/WeekView.test.jsx]
- [x] [Review][Patch] Condition de course sur double-clic rapide — `if (pendingTaskIds.has(taskId))` ne protège pas contre un double clic synchrone avant le prochain rendu React. [src/components/WeekView.jsx]
- [x] [Review][Patch] Traitement de findings hors périmètre — Le diff modifie les fichiers de la Story 5.5 et le sprint-status, violant la contrainte stricte d'isolation de la spécification.

> **Clôture rétroactive (2026-08-08).** Ce spec était resté en `in-progress` alors que la Story 5.3 et son round 2 (`spec-5-3-corrections-findings-revue-2.md`) sont clos depuis le 2026-08-08 : seul le statut n'avait pas été basculé. Les quatre findings techniques ci-dessus ont été vérifiés comme effectivement appliqués dans le code au moment de la clôture — `aria-disabled` dans `TaskCard.jsx`, verrou synchrone `pendingTaskIdsRef` dans `WeekView.jsx`, restauration du focus via le repli de `WeekView.jsx`, et filet `vi.restoreAllMocks()` en `afterEach` dans `WeekView.test.jsx` comme dans `ConfigurationView.test.jsx`. Le cinquième est un constat de process (périmètre du diff), sans correctif de code associé.
- [x] [Review][Defer] Révocation d'URL Blob peu fiable — L'utilisation de `setTimeout(..., 0)` pour révoquer l'URL de l'export peut échouer sur des navigateurs lents. — deferred, pre-existing
- [x] [Review][Defer] Dégradation de performance par renders non mémoïsés — Le clonage du Set `pendingTaskIds` provoque un re-render complet du dépôt à chaque assignation. — deferred, pre-existing
- [x] [Review][Defer] Media query hover inadéquate — Utilisation de `@media (hover: hover)` au lieu de `any-hover`, ce qui casse les styles sur les appareils tactiles mixtes. — deferred, pre-existing
