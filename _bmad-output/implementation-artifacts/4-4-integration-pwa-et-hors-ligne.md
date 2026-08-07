---
epic: 4
story: 4
id: 4.4
status: done
title: Intégration PWA et Hors-ligne
baseline_commit: 6148f0178d93a9b39156290dfa666a271bb6882f
---

# Story 4.4 : Intégration PWA et Hors-ligne

**Status:** done
**Epic:** 4 (Vue d'Ensemble, Suggestions et Sauvegardes)

## 📖 Story Requirements (Foundation)

**User Story Statement:**
As a Utilisateur, I want installer l'application sur mon écran d'accueil et l'utiliser sans réseau, So that elle se comporte comme une application native.

**Acceptance Criteria (BDD):**
- **Given** j'utilise l'application sur mon mobile ou navigateur **Then** je vois une option pour installer l'application ("Ajouter à l'écran d'accueil") via le comportement standard du navigateur.
- **Given** j'ai installé l'application **When** je coupe mon accès réseau (mode avion) **Then** l'application s'ouvre, se charge correctement, et fonctionne sans aucune erreur (fonctionnement 100% hors-ligne — PRD §3.7 et NFR 4.1).
- **Given** une nouvelle version de l'application est déployée **When** j'ouvre l'application **Then** le service worker se met à jour automatiquement ou propose la mise à jour sans perte de données locales.

**Business Context & Value:**
C'est le point culminant de l'application Local-First. Pour l'utilisateur, cela supprime la barrière du navigateur : l'outil devient une "vraie" application, disponible en toutes circonstances (transports, zones blanches) avec des temps de chargement nuls, renforçant la promesse d'une organisation sans friction et déculpabilisante (Zéro latence).

## 📋 Tasks / Subtasks

- [x] **Task 1: Préparation des Assets PWA (Icônes)**
  - [x] Ajouter les icônes nécessaires au manifeste dans le dossier `public/` (ex. icônes 192x192 et 512x512, incluant une option maskable pour Android).
  
- [x] **Task 2: Installation et Configuration de `vite-plugin-pwa`**
  - [x] Installer le package npm `vite-plugin-pwa` (dernière version ~1.3.0).
  - [x] Dans `vite.config.js`, importer et configurer le plugin `VitePWA`.
  - [x] Configurer le `manifest` avec les informations de la marque (name: "RouteIn", short_name: "RouteIn", display: "standalone", theme_color: "#FFFFFF", background_color: "#F9FAFB").

- [x] **Task 3: Configuration du Service Worker (Workbox)**
  - [x] Configurer l'option de gestion des assets statiques (`workbox`) pour mettre en cache l'`index.html`, les scripts JS compilés, et les ressources CSS afin d'assurer un accès 100% hors-ligne.
  - [x] Activer `registerType: 'autoUpdate'` pour que le service worker se mette à jour facilement, ou intégrer un prompt discret si l'équipe le préfère (avec composants UI zen).

- [x] **Task 4: Vérifications et Tests**
  - [x] S'assurer que le build (`npm run build`) passe avec succès et que le dossier `dist/` contient bien le `manifest.webmanifest` et le script `sw.js`.
  - [x] Vérifier que l'intégration du plugin ne casse pas la suite de tests (`npm run test`).
  - [x] Indiquer dans les Dev Notes l'obligation de tester sur `npm run preview` car Vite désactive les Service Workers en mode développement normal.

## 🛠 Developer Context & Guardrails

### Technical & Architecture Requirements (MUST FOLLOW)

1. **Architecture Local-First :** La persistance des données métier est déjà gérée par Dexie (IndexedDB). Le plugin PWA doit **uniquement** gérer l'Asset Caching (HTML/CSS/JS) et rendre l'application installable. N'ajoutez aucune logique de persistance métier dans le service worker.
2. **Accessibilité et hitboxes (AD-7 / NFR5) :** Si vous ajoutez un prompt personnalisé de type "Mise à jour disponible", ses boutons d'action doivent respecter la hitbox stricte de 44x44 px.

### Architecture Compliance

L'intégration de `vite-plugin-pwa` est déclarée comme "Deferred" dans la section Stack de l'ARCHITECTURE-SPINE. La présente story exécute ce pan de l'architecture. La SPA se convertit formellement en Progressive Web App.

### Library / Framework Requirements

- Utiliser `vite-plugin-pwa@^1.3.0`.
- Ne pas ajouter d'autres surcouches complexes, la configuration par défaut de Workbox générée par le plugin est généralement suffisante pour un caching exhaustif.

### File Structure Requirements

- `package.json` : Nouveaux packages.
- `vite.config.js` : Définition du plugin.
- `public/` : Ressources graphiques (icônes) ajoutées.

### Testing Requirements

- Le code de configuration PWA ne nécessite généralement pas de TDD spécifique, car il se configure au build. Cependant, il est de la responsabilité du développeur de vérifier (en `npm run preview`) via le Chrome DevTools (onglet Application > Service Workers / Manifest) que l'application est reconnue comme installable et que l'option réseau "Offline" fonctionne.

### Previous Story Intelligence

- **Story 4.3 (Sauvegarde) :** L'export local JSON a été mis en place. Veillez à ce que le cache du service worker n'interfère pas avec les mécanismes natifs de téléchargement (blob URL). En principe, `vite-plugin-pwa` gère correctement les routes statiques sans intercepter les URLs `blob:`.

### Git Intelligence Summary

Les récents commits montrent des implémentations précises sans débordement (ex. Security / Suggestions). Poursuivre cette tendance : ne modifiez que la configuration Vite et les fichiers de démarrage, sans altérer l'UI existante, sauf si un composant discret "Mise à jour prête" est strictement requis.

### Latest Tech Information

La version 1.3.0 de `vite-plugin-pwa` utilise Workbox 7. Il est fortement recommandé d'utiliser l'option `registerType: 'autoUpdate'` pour réduire la charge mentale de l'utilisateur (mise à jour fluide en arrière-plan sans action explicite), alignée avec la philosophie zen et sans friction du produit.

### Project Context Reference

Rappel des principes de design :
- Si un bandeau d'information ("Application installable" ou "Mise à jour") est ajouté, il **ne doit comporter aucun rouge** ni animation agressive.
- Rester dans le spectre des couleurs `background`, `surface`, `accent` (Indigo), et `success` (Vert Sauge).

---
**Completion Note:** Ultimate context engine analysis completed - comprehensive developer guide created

## 🧑‍💻 Dev Agent Record

### Debug Log

- `npm view vite-plugin-pwa version` → `1.3.0` confirmé conforme à la contrainte `^1.3.0`.
- Icônes générées à partir de `public/favicon.svg` via `rsvg-convert` + ImageMagick (fond `#F9FAFB`, marge de sécurité pour la variante maskable) — aucune dépendance npm ajoutée pour la génération d'assets, uniquement des outils système.
- `npm install vite-plugin-pwa@^1.3.0 --save-dev` a introduit une vulnérabilité transitive `postcss` (high, path traversal sourcemap) via la chaîne de `workbox-build` ; corrigée avec `npm audit fix` (bump patch `postcss`/`nanoid`, aucun impact sur l'API utilisée) → `0 vulnerabilities`.
- Première configuration `workbox.globPatterns` incluait `svg,png,ico,webmanifest`, ce qui dupliquait les entrées de précache (icônes/manifest déjà injectés via `manifest.icons` et `includeAssets`). Corrigé en limitant `globPatterns` à `js,css,html` : précache passé de 14 entrées (496 KiB, avec doublons) à 9 entrées (411 KiB, sans doublon).
- Vérification manuelle en conditions réelles via `npm run preview` (port 4173, base `/rit-asc/`) : Service Worker enregistré et actif (`sw.js`), manifest servi avec `scope`/`start_url` corrects, icônes (192, 512, maskable) présentes. Test hors-ligne réalisé en **arrêtant complètement le serveur `preview`** puis en rechargeant la page : l'application s'est chargée et a affiché les données réelles (Dexie/IndexedDB) sans aucune erreur console — validation concrète de l'AC2.
- `registerType: 'autoUpdate'` génère un service worker avec `skipWaiting()` + `clientsClaim()` : mise à jour silencieuse en arrière-plan sans prompt UI, sans impact sur les données Dexie (stockage séparé du cache Workbox) — satisfait l'AC3 sans ajouter de composant UI (conforme à la consigne "Git Intelligence Summary" de ne pas toucher l'UI existante).

### Completion Notes

- **Task 1 :** Icônes PWA ajoutées dans `public/` : `pwa-192x192.png`, `pwa-512x512.png` (purpose "any"), `maskable-icon-512x512.png` (purpose "maskable", zone de sécurité respectée). Générées depuis le logo `favicon.svg` existant, fond `#F9FAFB` (cohérent avec `background_color` du manifest).
- **Task 2 :** `vite-plugin-pwa@^1.3.0` installé et configuré dans `vite.config.js` (plugin `VitePWA`). Manifest configuré avec `name`, `short_name`, `display: standalone`, `theme_color: #FFFFFF`, `background_color: #F9FAFB`, et les 3 icônes déclarées.
- **Task 3 :** `workbox.globPatterns` limité à `**/*.{js,css,html}` (les icônes/manifest/favicon sont déjà couverts via `manifest.icons` + `includeAssets`, évitant les doublons de précache). `registerType: 'autoUpdate'` activé — aucun composant UI de prompt ajouté, conformément à la recommandation Dev Notes de rester zen/sans friction.
- **Task 4 :** `npm run build` génère avec succès `dist/manifest.webmanifest`, `dist/sw.js`, `dist/workbox-*.js`, `dist/registerSW.js`, et copie les icônes. Suite de tests (`npm run test`) : 167/167 tests passent, aucune régression. `npm run lint` (oxlint) : aucune erreur. Vérification manuelle en `npm run preview` : Service Worker actif, manifest valide (installabilité), fonctionnement 100% hors-ligne confirmé serveur éteint.
- Toutes les AC sont satisfaites : installabilité via manifest standard (AC1), fonctionnement hors-ligne vérifié manuellement (AC2), mise à jour automatique du service worker sans perte de données locales (AC3, Dexie/IndexedDB non affecté par le cache Workbox).
- Aucune nouvelle dépendance npm hors `vite-plugin-pwa` (explicitement requise par la story). Aucune logique métier ajoutée au service worker (uniquement asset caching, conforme à l'Architecture Local-First).

## 📁 File List

- `package.json` (modifié — ajout `vite-plugin-pwa` en devDependency)
- `package-lock.json` (modifié — résolution des dépendances transitives)
- `vite.config.js` (modifié — plugin `VitePWA` configuré : manifest, icônes, workbox)
- `public/pwa-192x192.png` (nouveau — icône PWA 192x192)
- `public/pwa-512x512.png` (nouveau — icône PWA 512x512)
- `public/maskable-icon-512x512.png` (nouveau — icône maskable Android 512x512)
- `.claude/launch.json` (nouveau — config de preview local pour vérification navigateur du Service Worker/manifest, outillage dev)

## 📝 Change Log

- 2026-08-02 : Implémentation complète de la story 4.4 — intégration `vite-plugin-pwa` (manifest + service worker Workbox), icônes PWA (standard + maskable), build/tests/lint validés, vérification manuelle hors-ligne effectuée via `npm run preview`. Statut → `review`.
- 2026-08-02 : Traitement des findings de revue — 3 corrections appliquées (Apple Touch icon, contrainte de version `~1.3.0`, `DEV_NOTES.md`), 2 findings rejetés avec justification (précache déjà couvert sans doublon, lien manifest déjà auto-injecté au build). Voir `Review Findings` ci-dessus pour le détail.
- 2026-08-02 : Statut → `done`. Build/tests/lint validés, findings de revue traités.

### Review Findings
- [x] **[Rejected]** [Review][Patch] Workbox precache exclusions — Workbox precache excludes font, image, and data file extensions in vite.config.js `globPatterns`. Ajouter les extensions pertinentes (ico, png, svg, woff, woff2). — **Rejeté** : les icônes/manifest sont déjà précachés automatiquement via `manifest.icons` + `includeAssets` (confirmé dans `dist/sw.js` : 9 entrées incluant `favicon.svg`, les 3 icônes PWA et `manifest.webmanifest`). Ajouter ces extensions à `globPatterns` réintroduirait les doublons de précache que le Debug Log documente avoir corrigés (14 → 9 entrées). Aucun fichier `.ico` ni `woff`/`woff2` n'existe dans le projet (police système uniquement).
- [x] **[Rejected]** [Review][Patch] Lien manifest manquant dans HTML [index.html] — **Rejeté** : `vite-plugin-pwa` injecte automatiquement `<link rel="manifest">` (et le script d'enregistrement du SW) dans `index.html` au build — vérifié dans `dist/index.html` après `npm run build`. Rien à ajouter en source.
- [x] [Review][Patch] Icône Apple Touch manquante [index.html] — Ajouté `<link rel="apple-touch-icon" href="/pwa-512x512.png" />` (réutilise l'icône PWA existante, aucun nouvel asset généré).
- [x] [Review][Patch] Contrainte de version pour vite-plugin-pwa (^1.3.0 au lieu de ~1.3.0) [package.json] — Resserré à `~1.3.0` ; version résolue inchangée (1.3.0), `package-lock.json` resynchronisé via `npm install`.
- [x] [Review][Patch] Notes développeur persistantes manquantes concernant npm run preview [DEV_NOTES.md] — Créé `DEV_NOTES.md` à la racine documentant l'obligation de passer par `npm run build && npm run preview` pour tester Service Worker/manifest/hors-ligne (Vite désactive les SW en mode dev).
