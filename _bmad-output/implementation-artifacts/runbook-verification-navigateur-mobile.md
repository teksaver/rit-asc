# Mini-Runbook : Vérification Navigateur Réel (Mobile / HTTPS Local)

**Origine :** Action item ouvert de la rétrospective Epic 3 — "Établir et appliquer un mini-runbook de vérification navigateur réel (HTTPS local + contexte sécurisé crypto.randomUUID)". Owner : Sylvain/Murat. Bloquant avant la Story 5.2 (drag & drop mobile depuis un tiroir). Couvre aussi NFR2 (compatibilité multi-navigateurs/écrans).

## Pourquoi

- `crypto.randomUUID()` n'est exposé par le navigateur que dans un **contexte sécurisé** (HTTPS, ou `localhost`). Un mobile qui rejoint le serveur de dev via l'IP du réseau local (ex: `http://192.168.x.x:5173`) n'est **ni** l'un ni l'autre : `crypto.randomUUID` y est `undefined`, ce qui casse silencieusement toute création de tâche/modèle/plage tant que ce n'est pas testé sur un vrai appareil.
- Le drag & drop tactile (Story 5.2, tiroir Dépôt sur la Vue Semaine) et les interactions checkbox/checklist (Story 4.7) doivent être validés à la main sur un vrai écran tactile — `jsdom` (utilisé par les tests unitaires) ne simule pas les événements tactiles réels ni les gestes de swipe/scroll.

## Prérequis

- Le mobile de test et la machine de dev sont sur le **même réseau Wi-Fi**.
- `npm install` a été exécuté dans le worktree (ajoute `@vitejs/plugin-basic-ssl` en devDependency).

## Étapes

1. Lancer le serveur de dev en HTTPS, accessible sur le LAN :
   ```
   npm run dev:lan
   ```
   Le terminal affiche une ligne `➜  Network: https://<IP-LAN>:5173/rit-asc/`.

2. Sur le mobile, ouvrir cette URL `https://<IP-LAN>:5173/rit-asc/` dans le navigateur à tester.
   - Le certificat est auto-signé (généré par `@vitejs/plugin-basic-ssl`) : le navigateur affiche un avertissement de sécurité. C'est attendu pour ce test ponctuel — accepter/continuer ("Avancé" → "Continuer vers le site").

3. **Vérifier le contexte sécurisé et `crypto.randomUUID`** :
   - Créer une tâche via la saisie rapide (Dépôt), une nouvelle catégorie (Enrichissement), un modèle de journée ou une plage horaire (Configuration).
   - ✅ Réussite attendue : la création aboutit sans erreur silencieuse.
   - ❌ Si rien ne se passe au clic/tap sans message d'erreur visible : ouvrir la console distante (Safari iOS : Réglages > Safari > Avancé > Inspecteur Web, puis Safari sur Mac > Développement > [nom de l'iPhone] ; Android Chrome : `chrome://inspect` sur Chrome desktop, câble USB) et chercher une erreur du type `crypto.randomUUID is not a function`.

4. **Vérifier les interactions tactiles checkbox/checklist (Story 4.7)** :
   - Cocher une tâche depuis une carte (`TaskCard`) et un élément de checklist.
   - ✅ Réussite attendue : l'état coché est enregistré sans déclencher de swipe ou de drag involontaire, cible tactile perçue comme confortable (44×44px min).

5. **Vérifier le rendu responsive de la Vue Semaine** (desktop côte-à-côte vs mobile) une fois la Story 5.2 avancée : le Dépôt doit être accessible via tiroir/modale sur mobile sans casser le scroll de la grille des 7 jours.

6. **Vérifier le focus clavier de la planification (Story 5.4)** — à faire au clavier, sur desktop :
   - Vue Semaine, Tab jusqu'au bouton « Assigner » d'un jour non planifié, choisir une journée type, puis Entrée.
   - ✅ Réussite attendue : pendant l'écriture, le bouton s'estompe (`aria-disabled`) mais **garde le focus** ; la touche Tab repart de ce bouton, pas du début du document.
   - Même vérification sur « Dupliquer sur la semaine suivante ».
   - **Pourquoi manuellement :** `jsdom` ne reproduit pas la perte de focus d'un élément passé en `disabled`. Les tests unitaires ne peuvent donc vérifier que le choix d'implémentation (absence de `disabled`, présence d'`aria-disabled`), jamais le comportement de focus lui-même. C'est le seul endroit où il se constate.

7. Répéter sur les navigateurs cibles disponibles (NFR2) : au minimum Safari iOS + Chrome Android. Firefox/Edge mobile en best-effort si disponibles.

## Résultats

| Navigateur | Appareil | Date | crypto.randomUUID OK | Checkbox/checklist OK | Notes |
|---|---|---|---|---|---|
| _(à remplir après vérification manuelle)_ | | | | | |

## Clôture

Une fois ce tableau rempli avec au moins Safari iOS et Chrome Android validés, marquer l'action item correspondant comme `done` dans `sprint-status.yaml` (section `action_items`, epic 3) et lever le blocage sur la Story 5.2.
