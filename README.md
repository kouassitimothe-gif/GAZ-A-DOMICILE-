# GAZ À DOMICILE — version de base (début de MVP)

```
backend/          API Node.js (Express) + PostgreSQL
web/              Site client + administration (React, Vite)
mobile/client/    Application client (React Native, Expo)
mobile/livreur/   Application livreur (React Native, Expo)
docs/             État d'avancement par rapport au cahier des charges
```

## Démarrage

Prérequis : Node.js 22 ou plus, et Docker (ou un PostgreSQL installé).

### 1. Base de données et API
    docker compose up -d
    cd backend
    npm install
    cp .env.example .env     # remplir JWT_SECRET, PAYMENT_WEBHOOK_SECRET, ADMIN_PASSWORD
    npm run db:init          # une seule fois
    npm run dev

### 2. Site web et administration
    cd web
    npm install
    npm run dev              # http://localhost:5173

Connectez-vous avec ADMIN_PHONE / ADMIN_PASSWORD pour l'administration. À la connexion, l'utilisateur choisit son espace : client, livreur ou gérant de dépôt. Ce choix ne change pas ses droits : le compte client peut s'inscrire, tandis que les comptes livreur et `resp_stocks` doivent être créés par l'administration. Après connexion, chaque rôle est dirigé vers son interface. Pour prévisualiser les trois espaces dans le navigateur de développement, ouvrez `http://localhost:5173/?apercu=espaces`.

### Paiement Wave
Le parcours de paiement Wave est intégré côté serveur et reste désactivé tant que les variables `WAVE_API_KEY`, `WAVE_WEBHOOK_SECRET` et `PUBLIC_WEB_URL` ne sont pas renseignées dans `backend/.env`. `PUBLIC_WEB_URL` doit être l'adresse HTTPS publique du site. Configurez aussi l'URL webhook publique `https://votre-domaine/api/payments/webhook` dans le portail Wave Business avec la signature HMAC activée. Le site et l'application mobile ouvrent la page de paiement Wave dans le navigateur. La clé API et le secret webhook doivent rester côté serveur.

Orange Money reste désactivé jusqu'à l'activation du compte marchand et la remise des informations d'intégration propres au compte.

### 3. Applications mobiles (dans mobile/client ou mobile/livreur)
    npm install
    cp .env.example .env     # mettre l'adresse IP de votre ordinateur
    npx expo start           # scanner le QR code avec Expo Go

Si Expo Go refuse la version du projet, mettez Expo Go à jour.

## Catalogue des marques de gaz
Le catalogue comprend Shell Gaz, Pétro Ivoire, Oryx Gaz, Ola Energy, Total, Corlay, Petroci, SIMAM Gaz, Saphyr Gaz et Kama Gaz, en 6 kg et 12 kg. Le tarif initial est de 2 500 FCFA en 6 kg et 5 500 FCFA en 12 kg. Des visuels de bouteilles publiés par Shell, TotalEnergies, Corlay et SIMAM s’affichent selon la marque et le format ; pour les autres marques, la bouteille reste illustrative et sa couleur est indicative. Les sources et détails sont dans `web/public/bottle-photos/SOURCES.md`. Sur une base vide, `cd backend && npm run db:init` charge les références ; sur une base existante, une migration dédiée est nécessaire ; les stocks débutent à zéro et se remplissent depuis l’espace dépôt.

## Premier essai
1. Administration > Stocks : entrer des bouteilles (Extérieur → Pleines).
2. Administration > Livreurs : créer un livreur, qui se déclare disponible dans son application.
3. Créer un compte client (le code OTP s'affiche dans la console de l'API).
4. Commander en espèces, confirmer, affecter le livreur, livrer avec le code client.

## Tests
    cd backend && npm test

## Avant toute mise en production
- Les prix et frais dans `backend/db/seed.sql` sont **fictifs**.
- Configurer et tester le fournisseur SMS Twilio (`backend/src/services/notify.js`) ; sans lui, aucun code ne part hors développement.
- Renseigner les clés Wave du compte marchand ; Orange Money nécessite son accès marchand/API distinct.
- Héberger en HTTPS, planifier et tester les sauvegardes.
- Vérifier les obligations ARTCI (données personnelles) et les règles de sécurité sur le gaz.
- Faire relire la sécurité par un développeur.

## Publier le site web avec GitHub et Netlify

Le fichier `netlify.toml` règle le répertoire `web`, la commande `npm run build` et le dossier publié `dist`. Le fichier `web/public/_redirects` permet au site React de gérer ses routes. Netlify construit le site à chaque envoi sur la branche principale.

1. Créez un dépôt GitHub nommé `gaz-a-domicile`.
2. Dans un terminal ouvert dans le dossier du projet, envoyez les fichiers :
   ```sh
   git init
   git add .
   git commit -m "Première version de GAZ À DOMICILE"
   git branch -M main
   git remote add origin https://github.com/VOTRE-NOM/gaz-a-domicile.git
   git push -u origin main
   ```
3. Dans Netlify, choisissez **Add new project → Import an existing project → GitHub**, sélectionnez `gaz-a-domicile`, puis lancez le déploiement.
4. Netlify vous attribue une adresse publique `*.netlify.app`. À chaque `git push`, le site se redéploie.

### API et base de données

Netlify publie le site web statique ; il n'héberge pas automatiquement l'API Express ni PostgreSQL de ce projet. Pour que connexion, catalogue, commandes et paiements fonctionnent sur le site publié, hébergez aussi `backend/` et PostgreSQL, puis définissez dans les variables Netlify `VITE_API_BASE_URL=https://VOTRE-API/api`. Dans l'environnement du serveur API, définissez `CORS_ORIGIN` sur l'adresse `https://*.netlify.app` de votre site. Gardez les secrets de paiement et la base de données uniquement sur le serveur API, jamais dans les variables `VITE_*`.

## Déploiement cloud préparé
Voir [le guide de déploiement](docs/DEPLOIEMENT.md). Le script db:init est désormais réservé à l’initialisation d’une base vide ; il conserve une base existante. Les mises à jour du catalogue sur une base existante nécessitent une migration dédiée. Le fichier render.yaml est prévu pour un environnement de test. L'adaptateur Twilio est disponible après configuration des trois variables SMS côté serveur. Sans fournisseur configuré, les OTP ne sont pas envoyés en production. Les JWT expirent après 24 h et les anciens jetons doivent être renouvelés par reconnexion.
