---
title: 'Corrections des findings de revue - Story 5.2 (Dépôt sur la Vue Semaine)'
type: 'bugfix'
created: '2026-08-07'
status: 'done'
route: 'one-shot'
context: []
baseline_commit: '8ded216351bb4e5ade150b4ae1a7b8bda05b79f0'
---

# Corrections des findings de revue - Story 5.2 (Dépôt sur la Vue Semaine)

## Intent

**Problem:** La revue de code de la Story 5.2 (Affichage du Dépôt sur la Vue Semaine) avait identifié 4 findings `[Patch]` (parité A11Y du sélecteur accessible, message d'erreur masqué par le tiroir mobile, crash sur double-clic du bouton Dépôt, tiroir fantôme au redimensionnement desktop) déjà corrigés dans une session précédente, mais la finalisation (trace de spec, commit) avait été interrompue par une erreur API — laissant le code corrigé mais non committé, et le fichier de trace `spec-5-2-corrections-findings-revue.md` référencé dans le Change Log de la story sans jamais avoir existé.

**Approach:** Vérifier l'état réel du code (tests, lint, build) avant toute chose, puis lancer une revue adversariale (Blind Hunter) sur ce round de correctifs pour détecter ce qu'une session interrompue aurait pu laisser incohérent. 1 finding rejeté (numéros de ligne obsolètes dans le journal de revue — pattern déjà présent sur les stories précédentes), les autres appliqués en patch trivial : trou de documentation dans `deferred-work.md`, timing d'effet (`useLayoutEffect`) sur la fermeture du tiroir fantôme, cohérence de formatage du sélecteur accessible, couverture de test complétée. Statut de la story maintenu à "review" (pas "done") : la vérification tactile réelle sur appareil physique (action item NFR2) reste ouverte.

## Suggested Review Order

**Correctifs de revue round 1 (session précédente, déjà en place)**

- Garde contre le double-clic : `showModal()` lève `InvalidStateError` en conditions réelles si le `<dialog>` est déjà ouvert ; `openDepot` vérifie l'état avant d'appeler `showModal()`.
  [`WeekView.jsx:168`](../../src/components/WeekView.jsx#L168)
- Sélecteur accessible : ajout d'une option "jour entier" par jour planifié, en plus des plages horaires, pour ne pas être une version dégradée du glisser-déposer.
  [`WeekView.jsx:220`](../../src/components/WeekView.jsx#L220)
- Bandeau d'erreur rendu à l'intérieur du tiroir mobile plutôt qu'à l'extérieur (le `<dialog>` en top layer masque tout ce qui est rendu hors de lui).
  [`WeekView.jsx:313`](../../src/components/WeekView.jsx#L313)

**Finalisation (2026-08-07) : timing et cohérence**

- Fermeture du tiroir fantôme passée de `useEffect` à `useLayoutEffect` (évite une frame peinte avec le tiroir encore visible juste avant sa fermeture) ; garde `?.open` ajoutée pour ne pas appeler `close()` sans raison à chaque montage déjà en largeur desktop.
  [`WeekView.jsx:182`](../../src/components/WeekView.jsx#L182)
- Formatage de l'option "jour entier" aligné sur le séparateur `·` déjà utilisé par les options de plage horaire.
  [`WeekView.jsx:231`](../../src/components/WeekView.jsx#L231)
- Commentaire du polyfill `showModal` dans `setupTests.js` reformulé pour ne pas surclaimer sa fidélité au spec (ne couvre que le cas "déjà ouvert", pas les autres motifs de rejet réels).
  [`setupTests.js:9`](../../src/setupTests.js#L9)

**Couverture de test complétée**

- Nouveau test : l'option "jour entier" précède bien l'option de plage horaire pour un jour qui a aussi une plage (le test existant ne couvrait qu'un jour sans plage).
  [`WeekView.test.jsx:552`](../../src/components/WeekView.test.jsx#L552)
- Test de fermeture du tiroir fantôme renforcé : vérifie maintenant que le panneau desktop prend réellement le relais (pas seulement que le `<dialog>` se ferme).
  [`WeekView.test.jsx:623`](../../src/components/WeekView.test.jsx#L623)

**Traçabilité**

- Trou de documentation comblé : les 2 findings `[Review][Defer]` du round 1 qui pointaient vers `deferred-work.md` sans y être n'avaient jamais été ajoutés.
  [`deferred-work.md:135`](../deferred-work.md#L135)
- Findings de la revue de finalisation consignés, Change Log complété.
  [`5-2-affichage-du-depot-sur-la-vue-semaine.md:112`](../5-2-affichage-du-depot-sur-la-vue-semaine.md#L112)
