# Architecture

- `src/main/` : fenêtre, sécurité, menu et raccourcis (Electron)
- `src/renderer/` : interface (onglets, barres, page d’accueil)
- `src/shared/url.js` : adresses et moteur de recherche
- `assets/` : logo officiel et logos proposés

## Ajouter les autres services plus tard
- VEYRO Search, Index, Account et AI : chacun dans `services/<nom>/` (son propre serveur ou site).
- Brancher VEYRO Search : changer `SEARCH_URL` dans `src/shared/url.js`.
- VEYRO Crawler : outil interne, à placer dans un dépôt privé séparé, jamais dans l’application.
