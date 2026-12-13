# VEYRO Backend

Backend indépendant de VEYRO Gold. Il fournit VEYRO Search, l'index PostgreSQL, la file du Crawler et les routes VEYRO Account.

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

## Démarrage
```sh
npm run migrate
npm start
```
Dans un second processus, démarrer le crawler :
```sh
npm run start:crawler
```
Le serveur écoute sur `PORT` (8080 par défaut). `GET /health` vérifie l'API.

## Routes principales
- `POST /account/register`, `POST /account/login`, `POST /account/logout`
- `GET /account/me`, `POST /account/password`, `POST /account/recover`
- `GET /search?q=...`
- `POST /submit` avec `{"url":"https://example.org"}`

Le code de récupération est remis à la création du compte et lors d'un changement/réinitialisation de mot de passe : il doit être conservé en lieu sûr par l'utilisateur. L'envoi d'e-mails et la vérification d'adresse ne sont pas encore implémentés.

## Limites à valider avant production
Cette première intégration nécessite encore des tests d'intégration PostgreSQL, une revue sécurité indépendante, HTTPS via un reverse proxy, secrets robustes, sauvegardes et surveillance. Le crawler respecte robots.txt et limite les requêtes, mais doit faire l'objet de tests réseau réels avant exposition publique.
