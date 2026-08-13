---
title: 'Correctifs de revue de code — Story 6.1 (focus, formulaires concurrents, illusion de désactivation)'
type: 'bugfix'
created: '2026-08-10'
status: 'done'
route: 'one-shot'
---

## Intent

**Problem:** La revue de code de la Story 6.1 (`ConfigurationView.jsx`) a relevé 3 correctifs non triviaux encore ouverts : un focus perdu sur un bouton « Supprimer » démonté après une suppression effective (Zombie Focus), des formulaires d'édition/suppression qui donnent l'illusion d'être neutralisés pendant l'écriture alors qu'ils restent pleinement actifs (Illusion of Disabled Forms), et une fermeture abrupte du formulaire d'édition d'un élément quand la sauvegarde tardive d'un AUTRE élément aboutit (Abrupt edit form closure on concurrent save completion).

**Approach:** Traiter les 3 correctifs dans `ConfigurationView.jsx`/`.css` : repli du focus sur le titre de section stable quand le déclencheur a été démonté ; `aria-busy` + `aria-disabled` cohérents sur les formulaires inline et leur bouton Annuler pendant l'écriture ; verrou par id **et** par génération (compteur incrémenté à chaque frappe) pour ne fermer un formulaire que s'il correspond encore à l'élément ET à l'état qui viennent d'être sauvegardés. Une revue adversarielle à froid (Blind Hunter) a ensuite été lancée sur les fichiers modifiés ; ses constats triviaux ont été corrigés dans la foulée (garde défensive dupliquée sur les fonctions de demande de suppression, fusion des règles CSS `:disabled`/`[aria-disabled]` dupliquées, 2 tests manquants ajoutés), le reste consigné dans `deferred-work.md` (pré-existant ou hors périmètre).

## Suggested Review Order

**Focus fantôme à la suppression**

- Repli sur le titre de section si le déclencheur a été démonté par la suppression, sinon focus normal (branche « Annuler » testée séparément).
  [`ConfigurationView.jsx:148`](ConfigurationView.jsx#L148)

- Deux titres de section rendus focusables (`tabIndex={-1}`) comme cibles de repli.
  [`ConfigurationView.jsx:577`](ConfigurationView.jsx#L577), [`ConfigurationView.jsx:709`](ConfigurationView.jsx#L709)

- Le repli approprié (modèle vs plage) est choisi au moment de la demande de suppression, pas à la fermeture.
  [`ConfigurationView.jsx:429`](ConfigurationView.jsx#L429)

**Fermeture abrupte sur sauvegarde concurrente**

- Verrou id + génération : ne referme/efface le formulaire de renommage que s'il porte encore sur le même modèle ET qu'aucune frappe n'a eu lieu depuis l'envoi.
  [`ConfigurationView.jsx:278`](ConfigurationView.jsx#L278)

- Même garde, dupliquée à l'identique pour le formulaire d'édition de plage.
  [`ConfigurationView.jsx:341`](ConfigurationView.jsx#L341)

- Le compteur de génération est incrémenté à l'ouverture, à l'annulation, et à chaque frappe dans les champs concernés.
  [`ConfigurationView.jsx:611`](ConfigurationView.jsx#L611)

**Illusion de formulaires désactivés**

- `aria-busy` sur les deux formulaires inline, `aria-disabled` + garde synchrone sur leurs boutons Annuler (annuler ne peut pas interrompre une écriture déjà en vol).
  [`ConfigurationView.jsx:601`](ConfigurationView.jsx#L601)

- Règles CSS `:disabled`/`[aria-disabled='true']` fusionnées en un seul bloc pour les deux mécanismes du fichier.
  [`ConfigurationView.css:102`](ConfigurationView.css#L102)

**Durcissements issus de la revue adversarielle à froid (Blind Hunter)**

- Garde défensive dupliquée dans les fonctions de demande de suppression elles-mêmes, en plus de celle déjà présente dans `confirmDelete`.
  [`ConfigurationView.jsx:429`](ConfigurationView.jsx#L429)

**Tests**

- Couverture des deux branches de l'effet de restitution de focus (déclencheur démonté vs toujours présent) et des gardes de génération.
  [`ConfigurationView.test.jsx:931`](ConfigurationView.test.jsx#L931)
