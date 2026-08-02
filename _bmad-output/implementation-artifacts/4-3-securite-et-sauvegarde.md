---
epic: 4
story: 3
id: 4.3
status: in-progress
title: Sécurité et Sauvegarde (Import/Export JSON)
baseline_commit: 6f03ddb50ca76757c7df750718be757d8b135f14
---

# Story 4.3 : Sécurité et Sauvegarde (Import/Export JSON)

**Status:** in-progress
**Epic:** 4 (Vue d'Ensemble, Suggestions et Sauvegardes)

## 📖 Story Requirements (Foundation)

**User Story Statement:**
As a Utilisateur, I want pouvoir sauvegarder ma base de données locale dans un fichier, et la restaurer, So that je ne perds jamais mon organisation.

**Acceptance Criteria (BDD):**
- **Given** je suis dans la vue "Configuration"
- **When** je clique sur "Sauvegarder"
- **Then** le système génère un fichier `.json` de l'intégralité de la base IndexedDB (NFR4)
- **And** quand j'utilise la fonction "Restaurer" avec un fichier `.json` valide, alors la base est remplacée par le contenu du fichier.
- **And** si le fichier importé ne correspond pas au schéma attendu, un message d'erreur clair est affiché et la base existante n'est pas touchée.

**Business Context & Value:**
L'utilisateur investit du temps à organiser ses tâches, catégories, journées types et plannings. Une sauvegarde JSON téléchargeable est le filet de sécurité ultime : elle permet de migrer de navigateur, de récupérer après une réinstallation, ou simplement d'avoir la paix d'esprit. C'est le complément indispensable de l'écran de récupération (Story 4.5) et des migrations versionnées (AD-5).

## 📋 Tasks / Subtasks

- [x] **Task 1: Ajouter la dépendance `dexie-export-import`**
  - [x] Installer le package npm `dexie-export-import` (compatible Dexie ^4.x). Ce package officiel gère l'export/import streamé de toute la base, avec support des types exotiques (Date, etc.).
  - [x] Vérifier que l'import ne casse pas les tests existants (`npx vitest run`).

- [x] **Task 2: Service d'exportation — `src/services/backupService.js` (TDD/ATDD)**
  - [x] Écrire les tests de l'export : `backupService.test.js` avec `fake-indexeddb` — tester que `exportBackup(db)` retourne un Blob avec les données de toutes les tables (`tasks`, `categories`, `dayTemplates`, `timeBlocks`, `plannedDays`).
  - [x] Implémenter `exportBackup(db)` qui appelle `db.export()` (depuis `dexie-export-import`) et retourne le Blob.
  - [x] Tester que l'export ne mute pas la base (pas d'effet de bord).
  - [x] Tester que l'export inclut bien TOUTES les tables de la version courante (v8).

- [x] **Task 3: Service d'import — `src/services/backupService.js` (TDD/ATDD)**
  - [x] Écrire les tests : `importDatabase(db, blob)` remplace les données, rejette les fichiers invalides (JSON malformé, schéma incompatible, fichier vide), ne touche pas la base en cas d'erreur.
  - [x] Implémenter `importDatabase(db, blob)` : utilise `db.import(blob)` depuis `dexie-export-import`, entouré de try/catch. En cas d'échec, remonter un message clair sans corrompre la base existante.

- [x] **Task 4: Intégration UI dans ConfigurationView**
  - [x] Ajouter une section "Sauvegarde & Restauration" dans `ConfigurationView` sous les plages horaires.
  - [x] Bouton "Sauvegarder" : appelle `exportBackup(db)`, déclenche le téléchargement via un lien `<a download>` ou `URL.createObjectURL`.
  - [x] Bouton "Restaurer" : `<input type="file" accept=".json">` caché, déclenché par un bouton. À la sélection, lire le fichier, appeler `importDatabase(db, blob)`, et recharger la page (car Dexie a été recréée).
  - [x] Message de confirmation "Sauvegarde téléchargée" et "Données restaurées avec succès" via un micro-état local.
  - [x] Message d'erreur si l'import échoue : "Le fichier sélectionné n'est pas une sauvegarde valide" — sans perte de données.
  - [x] État `isBusy` partagé bloquant les deux boutons pendant l'opération (conformité AD-7).
  - [x] Protection `isSubmitting` sur chaque bouton pour éviter les doubles-clics.

- [x] **Task 5: Styles du composant de sauvegarde**
  - [x] Styles dans `ConfigurationView.css` : section cohérente avec le reste (surface, padding, gap, arrondis `radius-lg`). Boutons aux couleurs du thème Zen (accent indigo).

- [x] **Task 6: Tests UI des boutons**
  - [x] Ajouter des tests dans `ConfigurationView.test.jsx` : le bouton Sauvegarder est présent, le bouton Restaurer est présent, les états de feedback s'affichent.

## 🛠 Developer Context & Guardrails

### Technical & Architecture Requirements (MUST FOLLOW)

1. **AD-1 (Single Source of Truth) :** L'export JSON doit sérialiser **toutes** les tables Dexie. L'import doit **remplacer** l'intégralité de la base. L'addon officiel `dexie-export-import` est fait pour ça.
2. **AD-7 (Concurrence) :** Les boutons Sauvegarder/Restaurer doivent être désactivés pendant l'opération. `isSubmitting` partagé entre les deux (un seul à la fois).
3. **AD-5 (Migrations) :** Une restauration remplace toute la base. Après l'import, la page est rechargée (`window.location.reload()`) pour que Dexie ré-ouvre la base importée à la bonne version de schéma.
4. **Architecture spine :** `resetDatabase()` dans `src/db.js` ferme et supprime la base. Le mécanisme de restauration est similaire mais inverse : import des données avant reload.

### Existing Code Patterns to Preserve

- Utiliser `crypto.randomUUID()` pour tout nouvel ID (déjà standardisé dans le projet).
- Styles avec variables CSS du Design System Zen (`--color-surface`, `--color-accent`, `--color-text-primary`, etc.).
- État de message feedback : utiliser `errorMsg`/`successMsg` comme fait dans `ConfigurationView` pour les templates et blocks.
- Réutiliser le pattern `isSubmittingTemplate`/`isSubmittingBlock` existant pour `isSubmittingBackup`.
- Hitbox min 44x44px sur les boutons de sauvegarde/restauration.

### Library / Framework Requirements

- **NOUVELLE DÉPENDANCE :** `dexie-export-import@^1` (addon officiel Dexie, compatible ^4.x). Ce package est léger et ne gonfle pas la PWA — il bundle ses dépendances (clarinet, typeson) directement.
- Usage : `import 'dexie-export-import'` (side-effect import qui patche `db.export()` et `db.import()` sur l'instance Dexie).
- **INTERDICTION** d'utiliser une approche manuelle (lire chaque table avec `toArray()`, faire du JSON.stringify/parse) — l'addon gère le streaming, les types exotiques et les transactions atomiques.

### File Structure Requirements

- `src/services/backupService.js` — fonctions `exportBackup(db)` et `importDatabase(db, blob)`, testées en isolation.
- `src/services/backupService.test.js` — tests TDD de l'export et de l'import (mock IndexedDB via `fake-indexeddb`).
- `src/components/ConfigurationView.jsx` — MODIFIÉ : ajout de la section Sauvegarde/Restauration.
- `src/components/ConfigurationView.css` — MODIFIÉ : styles de la nouvelle section.
- `src/components/ConfigurationView.test.jsx` — MODIFIÉ : tests de présence et d'interaction des boutons.

### Testing Requirements

1. **Service pur (backupService.test.js)** :
   - `fake-indexeddb` doit être importé et installé **avant** Dexie dans le setup de test ([`src/setupTests.js`](../../src/setupTests.js)).
   - Tester que `exportBackup` retourne bien un Blob.
   - Tester que l'import remplace les données d'une table.
   - Tester que l'import rejette un fichier JSON invalide (Content-Type non-JSON, structure incorrecte).
   - Tester qu'une erreur d'import ne corrompt pas la base existante.

2. **Tests UI (ConfigurationView.test.jsx)** :
   - Le bouton "Sauvegarder" est présent dans la section.
   - Le bouton "Restaurer" est présent dans la section.
   - Les boutons sont désactivés pendant `isSubmitting`.

### Previous Story Intelligence & Action Items

- **Depuis Action Items Epic 3 (orphelins plannedDayId) :** Non applicable directement, mais l'export/import doit être cohérent — les données importées doivent respecter les sentinelles (ex: `''` au lieu de `null/undefined` pour `plannedDayId`). L'addon `dexie-export-import` exporte les données telles qu'elles sont en base, donc les sentinelles sont conservées.
- **Depuis Epic 3 (tests fake-indexeddb) :** Les tests Dexie utilisent déjà `fake-indexeddb`. La configuration est déjà en place dans `src/setupTests.js` — ne pas la dupliquer.
- **Depuis Story 4.1 (WeekView) :** Les re-rendus multiples sont gérés. Pour l'import, le reload de page est intentionnel.
- **Depuis Story 4.2 (moteur de suggestion) :** Le pattern `isSubmitting` est bien établi dans tout le projet. L'appliquer pour les deux boutons.

### Dev Notes (Files Being Modified)

**ConfigurationView.jsx (actuel) :**
- Structure : `dayTemplates` section → `timeBlocks` sous-section → fin.
- La nouvelle section "Sauvegarde & Restauration" sera la **dernière** section (`<section className="configuration-view__section">`) dans le retour JSX, après le bloc conditionnel `{selectedDayTemplate && ...}`.
- Ajouter deux nouveaux états : `backupMessage` (string, pour feedback), `isSubmittingBackup` (booléen).
- Le bloc de message de feedback doit être affiché avec `role="alert"` comme les messages d'erreur existants.
- Le bouton Sauvegarder : utilise `exportBackup(db)` → crée une URL objet → déclenche le téléchargement → révoque l'URL.
- Le bouton Restaurer : déclenche un `<input type="file" accept=".json">` caché. À la sélection du fichier, lit avec `FileReader` en blob → `importDatabase(db, blob)` → si succès, `window.location.reload()` après une courte notification.

**`ConfigurationView.css` (actuel) :**
- Ajouter les classes `.configuration-view__backup`, `.configuration-view__backup-actions`, `.configuration-view__success`.
- Styles cohérents : section avec `--color-surface`, boutons existants réutilisés (`.configuration-view__submit`), message de succès avec `--color-success`.

### Git Intelligence

Le dernier commit (`6f03ddb`) a introduit le moteur de suggestion (Story 4.2). Les 3 commits avant cela concernent l'application des patches de revue sur la Story 4.1 (Vue Semaine et Export). Le pattern de travail montre :
- Chaque story est dans un commit distinct.
- Les patches de code review sont dans des commits séparés après la feature.
- Les fichiers de service purs sont créés dans `src/services/` avec leurs tests en TDD.

## 📚 Project Context Reference

- **Interactions tactiles (A11y/NFR5) :** Hitbox minimum 44x44px pour les boutons Sauvegarder et Restaurer.
- **Génération d'IDs :** Uniquement avec `crypto.randomUUID()` — bien que l'import/export gère les IDs existants.
- **CSS :** Vanilla CSS via variables (Design System "Zen"). Pas de Tailwind.
- **Tests existants :** 136 tests passent au dernier commit (`npx vitest run`). Ne pas casser cette suite.
- **Base de données :** L'export/export via `dexie-export-import` utilise les API Dexie standards — `db.export()` et `db.import()`. L'addon est un side-effect import : `import 'dexie-export-import'`.

---

**Completion Note:** Ultimate context engine analysis completed - comprehensive developer guide created

## 🧑‍💻 Dev Agent Record

### Implementation Plan
- Écart assumé vs. spec : la story demandait `dexie-export-import@^1`, mais la v1.x a pour peer dependency `dexie ^2.0.4 || ^3.0.0`, incompatible avec `dexie@^4.4.4` déjà présent dans le projet (`npm install` échoue en `ERESOLVE`). Installé `dexie-export-import@^4.4.0` à la place, dont le `peerDependencies` déclare `dexie: ^4.4.0` — c'est la version correcte pour ce projet, l'addon officiel n'a simplement jamais republié sa doc README (restée à v1/dexie v2-v3).
- Créé `src/services/backupService.js` : `exportBackup(db)` délègue à `db.export()` (patché par l'import side-effect `import 'dexie-export-import'`), `importDatabase(db, blob)` délègue à `db.import(blob, options)` avec des options forçant le remplacement intégral (`overwriteValues`, `clearTablesBeforeImport`, `acceptVersionDiff`, `acceptNameDiff`, `acceptMissingTables`, `acceptChangedPrimaryKey` — AD-1) et un try/catch qui remonte un message unique et générique en cas d'échec (JSON malformé, fichier vide, schéma incompatible), sans jamais laisser une exception Dexie brute fuiter vers l'UI.
- Intégré la section "Sauvegarde & Restauration" en dernière section de `ConfigurationView`, avec `isSubmittingBackup` partagé entre les deux boutons (AD-7 — un seul à la fois, doubles-clics bloqués) et un état `backupMessage` unique `{ type, text }` affiché avec `role="alert"`, stylé en succès (`--color-success`, classe `.configuration-view__success`) ou en erreur (classe `.configuration-view__error` déjà existante).
- Le bouton "Restaurer" déclenche un `<input type="file" accept=".json">` caché (`hidden`, `aria-hidden`, `tabIndex={-1}`) via une ref. Après un import réussi, `window.location.reload()` est appelé pour que Dexie ré-ouvre la base importée (AD-5) ; en cas d'échec, la base n'est jamais touchée (testé) et `isSubmittingBackup` est relâché pour permettre un nouvel essai.
- `jsdom` ne fournit ni `URL.createObjectURL`/`revokeObjectURL` ni de vraie navigation : polyfill minimal ajouté dans `src/setupTests.js` (même pattern que le polyfill `<dialog>` déjà en place) pour que le flux de téléchargement soit testable ; le clic sur le lien `<a download>` et l'appel à `window.location.reload()` déclenchent chacun un avertissement `Not implemented: navigation` dans la console de test — attendu et sans incidence sur les assertions.

### Completion Notes
- Task 1 : dépendance installée (version `^4.4.0`, voir écart ci-dessus). Suite existante (136 tests) toujours verte après installation.
- Task 2 & 3 : `backupService.js` + `backupService.test.js` (7 tests TDD) — export retourne un Blob incluant toutes les tables (`tasks`, `categories`, `dayTemplates`, `timeBlocks`, `plannedDays`), export sans effet de bord, import remplace le contenu d'une table, import rejette fichier JSON malformé / vide / schéma incompatible sans toucher la base existante.
- Task 4 & 5 : section UI "Sauvegarde & Restauration" avec boutons Sauvegarder/Restaurer, feedback succès/erreur, hitbox 44px (classe `.configuration-view__submit` réutilisée), styles Zen cohérents.
- Task 6 : 4 nouveaux tests dans `ConfigurationView.test.jsx` — présence des boutons, téléchargement + message de succès, restauration valide (remplace les données), restauration invalide (message d'erreur, base intacte).
- Suite complète : 147 tests passent (`npx vitest run`), lint propre (`npx oxlint`).
- Vérification manuelle recommandée sur navigateur réel : le téléchargement effectif du fichier `.json` et le rechargement de page après restauration ne sont pas observables sous `jsdom` (limite connue, cf. Story 3.x/4.1/4.2).

## 📁 File List
- `package.json` (modifié : ajout dépendance `dexie-export-import`)
- `package-lock.json` (modifié)
- `src/services/backupService.js` (nouveau)
- `src/services/backupService.test.js` (nouveau)
- `src/components/ConfigurationView.jsx` (modifié : section Sauvegarde & Restauration)
- `src/components/ConfigurationView.css` (modifié : styles `.configuration-view__backup`, `.configuration-view__backup-actions`, `.configuration-view__success`)
- `src/components/ConfigurationView.test.jsx` (modifié : 4 nouveaux tests)
- `src/setupTests.js` (modifié : polyfill `URL.createObjectURL`/`revokeObjectURL` pour jsdom)

## 📝 Change Log
- Ajout de la sauvegarde/restauration JSON complète de la base IndexedDB via l'addon officiel `dexie-export-import` (`src/services/backupService.js`).
- Ajout de la section UI "Sauvegarde & Restauration" dans `ConfigurationView` (boutons Sauvegarder/Restaurer, feedback succès/erreur, protection contre les doubles-clics).
- Installation de `dexie-export-import@^4.4.0` (au lieu de `^1` prévu en story — voir Implementation Plan pour la justification de l'écart).
### Review Findings
- [ ] [Review][Patch] Message de succès invisible avant le rechargement [src/components/ConfigurationView.jsx:311]
- [ ] [Review][Patch] Risque de fusion de données : les tables absentes de la sauvegarde ne sont pas vidées [src/services/backupService.js:21]
- [ ] [Review][Patch] Validation manquante du type et de la taille du fichier avant import [src/components/ConfigurationView.jsx:302]
- [ ] [Review][Patch] Nom du fichier de sauvegarde sans horodatage (risque d'écrasement) [src/components/ConfigurationView.jsx:284]
- [ ] [Review][Patch] Import à effet de bord de dexie-export-import mal placé (devrait être dans db.js) [src/services/backupService.js:1]
- [ ] [Review][Patch] URL.revokeObjectURL non sécurisé par un bloc finally [src/components/ConfigurationView.jsx:286]
- [ ] [Review][Patch] Tests manquants sur l'état désactivé des boutons PENDANT l'opération [src/components/ConfigurationView.test.jsx:176]
- [ ] [Review][Patch] L'élément role="alert" est injecté dynamiquement (problème d'accessibilité) [src/components/ConfigurationView.jsx:333]
- [ ] [Review][Patch] Déviation du pattern d'état UI : utilisation d'un objet au lieu de strings séparées [src/components/ConfigurationView.jsx:44]
- [x] [Review][Defer] Pas d'indicateur de chargement visuel (spinner) pendant l'opération [src/components/ConfigurationView.jsx:346] — deferred, pre-existing
- [x] [Review][Defer] Absence de suivi de progression pour les bases de données volumineuses [src/services/backupService.js:15] — deferred, pre-existing
