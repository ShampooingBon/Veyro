# VEYRO Gold

Première version du navigateur de l’écosystème VEYRO (Electron, moteur Chromium).

## Installer et lancer Gold

1. Installer [Node.js](https://nodejs.org) (version LTS).
2. À la racine du dépôt : `npm install`.
3. Démarrer le navigateur : `npm start`.

## Connecter Gold au backend VEYRO

Gold communique avec le backend uniquement depuis le processus principal Electron. Le renderer utilise le preload et des appels IPC limités ; les pages web visitées ne reçoivent ni jeton de compte ni accès direct à l’API.

Pour un test local :

1. Démarrer PostgreSQL et configurer `DATABASE_URL` dans `services/backend/.env`.
2. Dans `services/backend`, exécuter `npm install`, puis `npm run migrate`.
3. Démarrer l’API avec `npm start` (port 8080 par défaut).
4. Dans un autre terminal, à la racine, lancer Gold avec `npm start`.

Par défaut, Gold utilise `http://127.0.0.1:8080`. Pour un serveur distant, définir la variable d’environnement `VEYRO_API_URL` sur une adresse HTTPS, par exemple :

```sh
VEYRO_API_URL=https://api.example.invalid npm start
```

Sous Windows PowerShell :

```powershell
$env:VEYRO_API_URL = "https://api.example.invalid"
npm start
```

Remplacer l’adresse d’exemple par l’URL réelle du serveur VEYRO. Ne pas utiliser une adresse HTTP publique. Le jeton de compte reste en mémoire dans le processus principal Electron et n’est pas transmis aux pages consultées.

## Fonctions du navigateur

Onglets (+ et ×), barre d’adresse, barre de recherche VEYRO, précédent, suivant, actualiser, page d’accueil et affichage des résultats fournis par VEYRO Search.

Le panneau Compte de Gold permet déjà de créer un compte VEYRO et de se connecter. Les appels Account passent par le preload sécurisé et le processus principal Electron ; le jeton reste en mémoire pendant l’exécution de l’application.

## Limites actuelles

- Le backend doit être démarré séparément et disposer d’une base PostgreSQL migrée.
- Sans pages enregistrées par le Crawler dans Index, Search renvoie zéro résultat.
- L’interface de compte intégrée à Gold, l’hébergement public, les installateurs et les tests complets restent à faire.
- Cette version est une intégration de développement, pas encore une bêta publique.

## Tests

```sh
npm test
```
