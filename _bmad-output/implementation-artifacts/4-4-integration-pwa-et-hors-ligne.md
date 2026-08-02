---
epic: 4
story: 4
id: 4.4
status: ready-for-dev
title: Intégration PWA et Hors-ligne
---

# Story 4.4 : Intégration PWA et Hors-ligne

**Status:** ready-for-dev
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

- [ ] **Task 1: Préparation des Assets PWA (Icônes)**
  - [ ] Ajouter les icônes nécessaires au manifeste dans le dossier `public/` (ex. icônes 192x192 et 512x512, incluant une option maskable pour Android).
  
- [ ] **Task 2: Installation et Configuration de `vite-plugin-pwa`**
  - [ ] Installer le package npm `vite-plugin-pwa` (dernière version ~1.3.0).
  - [ ] Dans `vite.config.js`, importer et configurer le plugin `VitePWA`.
  - [ ] Configurer le `manifest` avec les informations de la marque (name: "RouteIn", short_name: "RouteIn", display: "standalone", theme_color: "#FFFFFF", background_color: "#F9FAFB").

- [ ] **Task 3: Configuration du Service Worker (Workbox)**
  - [ ] Configurer l'option de gestion des assets statiques (`workbox`) pour mettre en cache l'`index.html`, les scripts JS compilés, et les ressources CSS afin d'assurer un accès 100% hors-ligne.
  - [ ] Activer `registerType: 'autoUpdate'` pour que le service worker se mette à jour facilement, ou intégrer un prompt discret si l'équipe le préfère (avec composants UI zen).

- [ ] **Task 4: Vérifications et Tests**
  - [ ] S'assurer que le build (`npm run build`) passe avec succès et que le dossier `dist/` contient bien le `manifest.webmanifest` et le script `sw.js`.
  - [ ] Vérifier que l'intégration du plugin ne casse pas la suite de tests (`npm run test`).
  - [ ] Indiquer dans les Dev Notes l'obligation de tester sur `npm run preview` car Vite désactive les Service Workers en mode développement normal.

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
