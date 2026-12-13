# VEYRO Gold

Première version du navigateur de l’écosystème VEYRO (Electron, moteur Chromium).

## Installer et lancer
1. Installer [Node.js](https://nodejs.org) (version LTS).
2. Dans ce dossier : `npm install`
3. Lancer : `npm start`
4. Tester l’analyse des adresses : `npm test`

## Fonctions codées
Onglets (+ et ×), barre d’adresse, barre de recherche séparée, précédent, suivant, actualiser, page d’accueil.
Raccourcis : Ctrl/Cmd + T, W, L, R.

## Pas encore disponible
- VEYRO Search, Index, Account, AI et Crawler. La recherche utilise provisoirement DuckDuckGo.
- Favoris, historique consultable, téléchargements gérés, réouverture des onglets.
- Demandes de caméra, micro et position (toujours refusées).
- Installateur `.exe` / `.dmg`.

## Envoyer sur GitHub
Créer un dépôt vide nommé `VEYRO`, puis :

    git init
    git add .
    git commit -m "VEYRO Gold 0.1"
    git branch -M main
    git remote add origin https://github.com/VOTRE-NOM/VEYRO.git
    git push -u origin main
