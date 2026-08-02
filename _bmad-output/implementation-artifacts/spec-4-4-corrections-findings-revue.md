---
title: 'Corrections des findings de revue - Story 4.4 (PWA et hors-ligne)'
type: 'bugfix'
created: '2026-08-02'
status: 'done'
route: 'one-shot'
context: []
baseline_commit: '6148f0178d93a9b39156290dfa666a271bb6882f'
---

# Corrections des findings de revue - Story 4.4 (PWA et hors-ligne)

## Intent

**Problem:** La revue de code de la Story 4.4 (Intégration PWA et Hors-ligne) a identifié 5 findings `[Patch]` non résolus dans `4-4-integration-pwa-et-hors-ligne.md` : exclusions Workbox precache, lien manifest manquant en HTML, icône Apple Touch manquante, contrainte de version `vite-plugin-pwa` trop permissive, et absence de notes développeur persistantes sur `npm run preview`.

**Approach:** Vérifier chaque finding contre l'état réel du build (`dist/sw.js`, `dist/index.html`) avant d'agir. 2 findings se sont révélés être des faux positifs (déjà couverts automatiquement par `vite-plugin-pwa` — précache sans doublon des icônes/manifest via `manifest.icons`/`includeAssets`, et injection automatique du `<link rel="manifest">` au build) : rejetés avec justification dans la story. Les 3 findings restants ont été appliqués directement. Une revue adversariale (Blind Hunter) sur ces 3 correctifs a ensuite relevé des points additionnels, traités de la même façon (patch immédiat si trivial, sinon différé dans `deferred-work.md`).

## Suggested Review Order

**Icône Apple Touch (iOS Add to Home Screen)**

- Ajout du lien `apple-touch-icon` référençant l'icône PWA 512x512 existante (aucun nouvel asset généré), avec attribut `sizes` explicite.
  [`index.html:6`](../../index.html#L6)

**Politique de version de dépendance (`vite-plugin-pwa`)**

- Contrainte resserrée de `^1.3.0` à `~1.3.0` (patch-only) ; version résolue inchangée (1.3.0), volontairement asymétrique par rapport aux autres devDependencies car ce paquet a déjà causé un bug de précache dupliqué (voir Debug Log de la story 4.4).
  [`package.json:31`](../../package.json#L31)
- `package-lock.json` resynchronisé via `npm install` (diff volumineux car l'arbre de dépendances de `vite-plugin-pwa` n'avait jamais été committé jusqu'ici).

**Documentation développeur persistante**

- Nouveau fichier documentant l'obligation de passer par `npm run build && npm run preview` pour tester Service Worker/manifest (Vite désactive les SW en mode dev), le chemin `base` `/rit-asc/` à utiliser, et comment lever un Service Worker obsolète en cache.
  [`DEV_NOTES.md:1`](../../DEV_NOTES.md#L1)

**Traçabilité**

- Findings cochés/rejetés avec justification, entrée de Change Log ajoutée.
  [`4-4-integration-pwa-et-hors-ligne.md:128`](../4-4-integration-pwa-et-hors-ligne.md#L128)
- 2 nouvelles entrées de travail différé (meta tags iOS standalone, README manquant).
  [`deferred-work.md:33`](../deferred-work.md#L33)
