# VEYRO Backend

Backend indépendant de VEYRO Gold. Il regroupe les premières versions de VEYRO Search, Index, Crawler et Account. Le code du navigateur Electron reste dans les dossiers racine `src/`.

## Prérequis
- Node.js 22+
- PostgreSQL 16+

## Installation
```sh
cd services/backend
npm install
cp .env.example .env
```
Renseigner `DATABASE_URL` dans l'environnement. Ne jamais publier le fichier `.env`.

## Démarrage local
```sh
npm run migrate
npm start
```
Dans un second terminal, démarrer le worker :
```sh
npm run start:crawler
```
L'API écoute sur `PORT` (8080 par défaut). Ouvrir `http://localhost:8080/` pour VEYRO Search et `http://localhost:8080/account.html` pour VEYRO Account.

## Routes
- `POST /account/register` : crée un compte (email, username, password) et remet un code de récupération.
- `POST /account/login` : ouvre une session et renvoie un jeton Bearer.
- `GET /account/me` : retourne le compte connecté.
- `POST /account/logout` : ferme la session.
- `POST /account/password` : change le mot de passe et renouvelle le code de récupération.
- `POST /account/recover` : réinitialise le mot de passe avec l'adresse e-mail et le code de récupération.
- `GET /search?q=...` : recherche plein texte dans l'index PostgreSQL.
- `POST /submit` avec `{"url":"https://example.org"}` : vérifie l'adresse et la place dans la file du Crawler.
- `GET /health` : vérifie que l'API répond.

Le code de récupération est affiché une seule fois à la création, au changement ou à la récupération du mot de passe : il doit être conservé en lieu sûr. L'envoi d'e-mails et la vérification d'adresse ne sont pas encore implémentés. Le jeton de l'interface web est conservé dans la session du navigateur, puis supprimé à la déconnexion.

## Sécurité et limites
- Le Crawler vérifie `robots.txt`, les directives `noindex` / `nofollow`, limite la profondeur, la taille des pages et la fréquence par hôte.
- Les URL sont limitées à HTTP(S), les ports non standards et les destinations privées sont refusés. La résolution DNS validée est épinglée à la requête pour réduire le risque de DNS rebinding.
- Le workflow GitHub Actions applique les migrations PostgreSQL, exécute les tests et vérifie le démarrage de l'API.

Cette version est une base de développement, pas encore un service public prêt à être exposé. Avant la production : revue de sécurité indépendante, HTTPS, secrets de production, sauvegardes, surveillance, limitation de débit distribuée, tests réseau réels du Crawler et configuration de l'hébergement. VEYRO Gold n'est pas encore relié au serveur déployé. `ORAMAIL_URL` permet de renseigner le lien externe vers Oramail sans embarquer sa messagerie dans VEYRO.
