---
title: 'Story 5.4 — Application des findings de revue'
type: 'bugfix'
created: '2026-08-08'
status: 'done'
baseline_commit: 'c9566d25d712159431cadefa49b1d2da1b443121'
review_loop_iteration: 0
context: ['{project-root}/_bmad-output/implementation-artifacts/5-4-assignation-journee-type-depuis-vue-semaine.md']
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** Le chemin d'écriture de la planification ajouté par la Story 5.4 dans `WeekView` n'a repris aucun des patterns déjà établis dans le même fichier. (a) Les gardes `if (isPlanBusy) return` lisent un état React issu de la fermeture de rendu, donc deux clics synchrones passent tous les deux — et le bouton « Confirmer » n'a aucune garde ; comme `plannedDays.date` est un index unique (`db.js:78`), la seconde écriture lève une `ConstraintError`. (b) Sur le chemin direct, cliquer « Assigner » ou « Dupliquer » passe le bouton en `disabled` : le focus clavier retombe sur `<body>` sans être restitué. (c) `performAssign` et `performDuplicate` écrivent avec des `id` lus dans les snapshots `useLiveQuery` du rendu, jusque dans la transaction — un second onglet ou une modale laissée ouverte les rend périmés.

**Approach:** Aligner ce chemin sur les patterns du composant : verrou miroir `useRef` de `assignTask`, `aria-disabled` + garde de handler de `TaskCard`, et résolution des `id` cibles *à l'intérieur* de la transaction. Les `useLiveQuery` restent la source de la détection de conflit UI ; elles cessent d'être la source des `id` écrits.

## Boundaries & Constraints

**Always:** Verrou global sur les mutations de structure de semaine (AD-7) — une seule à la fois. `useIsMounted` sur tout `setState` post-`await`. Mutations Dexie sous `try/catch`. `planError` garde son identité à clé incrémentale. Cibles ≥ 44×44 px (NFR5). Palette Zen.

**Ask First:** Toute modification de `src/db.js`. Tout changement du comportement fonctionnel (ce qui est écrit, quand la confirmation est demandée).

**Never:** Ajouter une dépendance NPM. Modifier `src/hooks/useIsMounted.js`. Toucher au chemin du Dépôt (`assignTask`, `pendingTaskIds`, `error`) ni à la navigation temporelle. Traiter des findings d'autres stories. Retirer `disabled={isLoading}` des boutons.

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| Double clic synchrone « Assigner » | jour libre, 2 clics avant re-rendu | Une seule ligne créée | Aucune `ConstraintError` |
| Double clic synchrone « Confirmer » | 2 clics dans la modale | Une seule écriture, fermeture unique | Verrou libéré en `finally` |
| Assignation/duplication directe au clavier | focus sur le déclencheur | Le focus y reste pendant et après l'écriture | N/A |
| Date reprise par un autre onglet | `existingId` du rendu périmé | La transaction relit la date, réutilise l'`id` réel | Pas de `ConstraintError` |
| Écriture rejetée | Dexie lève | Verrou libéré, `aria-busy` retombe | Nouveau nœud `role="alert"` |

</frozen-after-approval>

## Code Map

- `src/components/WeekView.jsx` -- `isPlanBusy` (l.111) lu par `assignTemplate` (l.294) et `duplicateWeek` (l.335) ; `confirmPendingPlanAction` (l.352) sans garde. `upsertPlannedDay` (l.248) reçoit un `existingId` venu du rendu ; `performDuplicate` (l.310) lit les snapshots dans sa transaction. `disabled={isPlanBusy}` en l.539, l.655, l.671 ; boutons de modale l.727/730.
- `src/components/WeekView.jsx` -- **patterns à répliquer, ne pas modifier** : `assignTask` + `pendingTaskIdsRef` (l.206-235, le commentaire y énonce déjà la règle) ; effet de rapatriement du focus (l.269-274).
- `src/components/TaskCard.jsx:343` -- précédent `aria-disabled` + `if (disabled) return`.
- `src/db.js:78` -- `plannedDays: 'id, &date, dayTemplateId'`. **Ne pas modifier.**
- `src/components/WeekView.test.jsx:925+` -- bloc Story 5.4 à compléter. Les tests l.1046 (rafale) et l.1059 (annulation + focus) doivent rester verts sans changer d'intention.

## Tasks & Acceptance

**Execution:**
- [x] `src/components/WeekView.jsx` -- introduire `isPlanBusyRef`, miroir synchrone posé en tête de `assignTemplate`, `duplicateWeek` et `confirmPendingPlanAction`, libéré dans les `finally` et sur les sorties anticipées. Motif : une garde sur état React laisse passer deux clics synchrones.
- [x] `src/components/WeekView.jsx` -- boutons « Assigner » / « Dupliquer » : `disabled={isLoading}` + `aria-disabled={isPlanBusy}` ; retirer `disabled` du `<select>` (changer une sélection n'écrit rien). Motif : un `disabled` commité arrache le focus, sans bénéfice puisque le verrou ref protège l'écriture.
- [x] `src/components/WeekView.jsx` -- `upsertPlannedDay` résout l'`id` cible en relisant la date dans sa transaction ; supprimer le paramètre `existingId` et le champ homonyme de `pendingPlanAction`. Dans `performDuplicate`, relire les deux semaines depuis Dexie dans la transaction. Les `useLiveQuery` restent pour la détection de conflit UI.
- [x] `src/components/WeekView.jsx` -- corriger le commentaire l.257-263 : le déclencheur n'est plus `disabled`, l'effet subsiste pour restituer le focus après le commit de fermeture.
- [x] `src/components/WeekView.test.jsx` -- couvrir la matrice : double clic sur « Assigner » puis sur « Confirmer », focus conservé sur les deux déclencheurs en opération directe, duplication correcte quand la ligne cible a changé d'`id` en base après le rendu.
- [x] `_bmad-output/implementation-artifacts/5-4-assignation-journee-type-depuis-vue-semaine.md` -- cocher les 3 findings, entrée au Change Log.

**Acceptance Criteria:**
- Given une opération en vol, when un second contrôle de planification est actionné, then l'appel est un no-op et aucune seconde écriture n'atteint Dexie.
- Given un utilisateur au clavier, when il déclenche une opération sans confirmation, then le focus reste sur le bouton déclencheur du début à la fin.
- Given `src/db.js` et `src/hooks/useIsMounted.js`, when la spec est terminée, then ces fichiers sont inchangés.
- Given la suite existante, when `vitest run` est lancé, then les 210 tests antérieurs passent toujours.

## Spec Change Log

## Design Notes

**Verrou miroir** — réplique du pattern de `assignTask`. Le ref est posé avant tout `await`, et couvre aussi la fenêtre modale (`openPlanConfirm` le pose, `closePlanConfirm` le libère). `isPlanBusy` (l'état) ne sert plus qu'à l'affichage.

```js
const isPlanBusyRef = useRef(false)
const assignTemplate = (date, triggerElement) => {
  if (isPlanBusyRef.current) return
  // validation… puis SOIT openPlanConfirm (verrou conservé), SOIT :
  isPlanBusyRef.current = true
  performAssign(date, dayTemplateId)
}
```

**Résolution transactionnelle** — lecture et écriture dans la même transaction, la date ne peut être prise entre les deux :

```js
const upsertPlannedDay = (date, dayTemplateId) =>
  db.transaction('rw', db.plannedDays, async () => {
    const existing = await db.plannedDays.where('date').equals(date).first()
    await db.plannedDays.put({ id: existing?.id ?? crypto.randomUUID(), date, dayTemplateId })
  })
```

Dans `performDuplicate`, écrire via `db.plannedDays.put` sur la map relue en transaction, sans repasser par `upsertPlannedDay` : évite d'imbriquer sept transactions.

## Verification

**Commands:**
- `npx vitest run` -- expected: tous verts (≥ 210 + nouveaux), aucune régression.
- `npx oxlint` -- expected: 0 erreur.
- `git diff --stat -- src/db.js src/hooks/useIsMounted.js` -- expected: sortie vide.

**Manual checks:**
- Vue Semaine au clavier : Tab jusqu'à « Assigner », Entrée sur un jour libre — le focus ne doit pas sauter en tête de document pendant l'écriture.

## Suggested Review Order

**Le verrou et son cycle de vie (finding 1)**

- Point d'entrée : le ref est la vérité, l'état n'en est que l'affichage.
  [`WeekView.jsx:119`](../../src/components/WeekView.jsx#L119)

- Le verrou n'est pris qu'après un `showModal()` réussi — sinon il fuit à jamais.
  [`WeekView.jsx:269`](../../src/components/WeekView.jsx#L269)

- Ne rend le verrou que si l'action n'a pas démarré : Échap pendant l'écriture.
  [`WeekView.jsx:291`](../../src/components/WeekView.jsx#L291)

- « Confirmer » n'avait aucune garde : le ref d'action en attente la lui donne.
  [`WeekView.jsx:428`](../../src/components/WeekView.jsx#L428)

- `onClose` : la seule voie que toute fermeture déclenche, quelle qu'elle soit.
  [`WeekView.jsx:813`](../../src/components/WeekView.jsx#L813)

**Lecture transactionnelle et perte de données (finding 3 + revue)**

- L'`id` cible est résolu dans la transaction, plus jamais transporté.
  [`WeekView.jsx:263`](../../src/components/WeekView.jsx#L263)

- Invariant revérifié sur la base : sans lui, « dupliquer » effaçait la cible.
  [`WeekView.jsx:369`](../../src/components/WeekView.jsx#L369)

- Deux lectures bornées remplacent les snapshots du rendu.
  [`WeekView.jsx:359`](../../src/components/WeekView.jsx#L359)

**Focus clavier et affordance visuelle (finding 2)**

- `aria-disabled` garde le bouton dans l'arbre d'accessibilité, donc focusable.
  [`WeekView.jsx:764`](../../src/components/WeekView.jsx#L764)

- L'estompage revient par l'attribut, le navigateur ne le fournissant plus.
  [`WeekView.css:412`](../../src/components/WeekView.css#L412)

- Le survol cesse aussi de s'appliquer à un bouton qui refuse les clics.
  [`WeekView.css:114`](../../src/components/WeekView.css#L114)

**Tests**

- Le bloc dédié ; 5 de ses 9 cas tombent si le correctif est annulé.
  [`WeekView.test.jsx:1193`](../../src/components/WeekView.test.jsx#L1193)

- Le verrou est bien rendu après annulation puis après écriture échouée.
  [`WeekView.test.jsx:1231`](../../src/components/WeekView.test.jsx#L1231)

- Semaine source vidée : la cible survit — le test de la perte de données.
  [`WeekView.test.jsx:1286`](../../src/components/WeekView.test.jsx#L1286)

- Staleness démontrée via la modale, seul chemin qu'aucun live query ne guérit.
  [`WeekView.test.jsx:1390`](../../src/components/WeekView.test.jsx#L1390)
