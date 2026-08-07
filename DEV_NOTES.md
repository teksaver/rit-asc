# Notes de développement

## Tester la PWA / le Service Worker en local

`vite dev` désactive les Service Workers : les changements liés au cache
Workbox, au manifeste ou au fonctionnement hors-ligne ne sont **pas**
visibles en mode développement normal.

Pour vérifier ces aspects, builder puis lancer le serveur de preview :

```bash
npm run build
npm run preview
```

Ouvrir ensuite Chrome DevTools > onglet **Application** (Service Workers /
Manifest) pour confirmer que l'application est reconnue comme installable
et que le mode hors-ligne fonctionne (couper le réseau ou arrêter le
serveur `preview` puis recharger la page).

> L'app est servie sous le chemin `/rit-asc/` (voir `base` dans
> `vite.config.js`) : accéder à `http://localhost:4173/rit-asc/`, pas à la
> racine `localhost:4173/`, sous peine de 404.

Si un Service Worker d'un build précédent semble encore actif (assets
obsolètes malgré un rebuild), le désinscrire manuellement dans DevTools
(Application > Service Workers > Unregister) puis recharger, ou faire un
rechargement forcé (Cmd/Ctrl+Shift+R).
