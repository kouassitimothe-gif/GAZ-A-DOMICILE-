# Déploiement cloud — environnement de test

Le Blueprint Render à la racine prépare l'API Express et PostgreSQL. Netlify publie le frontend.
Les offres gratuites Render ont des limites (veille, expiration de PostgreSQL) et ne sont pas adaptées à la production. Voir https://render.com/docs/free.

## 1. Render

Dans https://dashboard.render.com/blueprints, créer un Blueprint et sélectionner le dépôt et la branche validée. Vérifier les plans et coûts avant de confirmer. Fournir ADMIN_PHONE (10 chiffres), ADMIN_PASSWORD (10 caractères minimum, 72 octets maximum), et CORS_ORIGIN (URL HTTPS exacte du site Netlify, sans slash final). Les secrets JWT et webhook sont générés par Render. Aucun secret dans GitHub.

La commande de démarrage initialise uniquement une base sans table users. Si une base existe, elle ne modifie rien ; les évolutions de schéma doivent passer par des migrations dédiées. Sauvegarder toute base existante avant changement. Pour un service derrière un autre proxy, revoir TRUST_PROXY.

Après démarrage, vérifier https://VOTRE-API.onrender.com/api/health (réponse {"ok":true}), puis /api/products. Le premier administrateur est créé uniquement lors de l'initialisation. Modifier ADMIN_PASSWORD ensuite ne change pas le compte existant.

## 2. Netlify

Importer le dépôt sur https://app.netlify.com/ ; netlify.toml définit le build. Définir VITE_API_BASE_URL=https://VOTRE-API.onrender.com/api dans les variables de build, puis relancer le déploiement. Mettre CORS_ORIGIN sur l'adresse exacte du site Netlify côté Render. Les variables VITE_* sont publiques.

## 3. SMS

L'adaptateur Twilio est facultatif jusqu'à activation du fournisseur. Dans Render ajouter TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN et TWILIO_MESSAGING_SERVICE_SID ensemble. Créer un Messaging Service et vérifier les droits d'envoi vers la Côte d'Ivoire, les expéditeurs autorisés et les coûts. L'API utilise le format +225 suivi des 10 chiffres. Voir https://www.twilio.com/docs/messaging/api/message-resource.

Sans ces valeurs, en production, aucun OTP ne peut être envoyé. Ne jamais utiliser NODE_ENV=development sur un serveur public : le simulateur journalise les codes. Ne pas partager les clés dans le chat ou GitHub.

## 4. Tests avant ouverture

Exécuter cd backend && npm ci && npm test, puis cd web && npm ci && npm run build depuis la racine. Tester avec des comptes dédiés : inscription, OTP, connexion, mot de passe oublié, refus des mauvais rôles, commande en espèces, stock et livraison. Configurer les applications Expo avec EXPO_PUBLIC_API_URL sur l'URL HTTPS de l'API.

Les JWT expirent après 24 heures et les anciens JWT sont invalidés à la mise à jour. Les changements de mot de passe invalident les JWT associés. Les OTP en cours avant migration doivent être redemandés. Le web utilise encore localStorage ; refresh tokens, révocation individuelle, cookies HttpOnly/CSRF et MFA administrateurs restent à implémenter. Les limites par IP/numéro utilisent la mémoire du serveur et ne sont pas distribuées.

## 5. Production

Prévoir une base durable et des sauvegardes testées, une instance adaptée, une revue de sécurité, HTTPS et les clés marchandes de paiement. Ne pas activer Wave avant validation du compte marchand et du webhook. Aucune commande réelle ni SMS payant ne doit être envoyé lors des tests sans accord.

## Catalogue sur une base existante

Ne pas créer un deuxième Blueprint si gaz-api, gaz-web et gaz-db existent déjà. Utiliser les services existants et conserver leurs variables. Après validation des tests et déploiement de la branche fusionnée, ouvrir l'administration > Produits et zones > Synchroniser le catalogue. La confirmation ajoute seulement les références manquantes, conserve les prix, stocks, identifiants et historiques, et désactive BAAO sans supprimer ses données. Les alias SIMAM/SIMAM Gaz sont reconnus. Les doublons existants sont signalés et restent à vérifier. Les produits ajoutés sont à stock zéro et les tarifs initiaux doivent être validés. La synchronisation est répétable sans réinsérer les références. Les entrées de stock se font uniquement à partir de quantités réellement reçues.

## Installation Render existante et préparation du lancement
Pour gaz-web, définir VITE_API_BASE_URL=https://gaz-api-5op8.onrender.com/api ; dans gaz-api, conserver CORS_ORIGIN incluant https://gaz-web.onrender.com et les origines effectivement nécessaires. Conserver gaz-db. Ne pas relancer le Blueprint en échec. Sauvegarder la base avant déploiement. Après reconnexion admin, synchroniser le catalogue depuis Produits et zones. Les 10 marques restent visibles côté client même si une référence est absente ou en rupture ; seules les références réelles disponibles sont commandables.
Saisir les stocks réels, valider les prix, les zones et les tarifs, créer les comptes livreurs réels. Le tarif client est calculé par trajet GPS (500 FCFA jusqu'à 1 km, +100 par km commencé au-delà) et ne correspond pas au champ historique frais client par commune ; le dépôt de départ doit être confirmé. Tester les SMS après configuration Twilio, puis un parcours contrôlé avec des données de test. Les tests automatisés n'envoient pas de SMS et n'effectuent pas de paiement réel. Wave nécessite des clés marchandes et un webhook signé ; Orange Money, MTN et Moov nécessitent des intégrations marchandes supplémentaires. Les modes non configurés sont désactivés dans le web. Le suivi affiche les vrais statuts, sans prétendre disposer d'une géolocalisation en temps réel.
La déconnexion retire le JWT local et revient à l'accueil ; elle ne révoque pas individuellement un JWT déjà copié. Les anciens JWT ne sont plus acceptés après déploiement de la correction d'authentification.

## Comptes clients de test sans SMS
Dans l'espace administrateur > Clients, le formulaire « Créer un client de test sans SMS » permet aux administrateurs de provisionner un compte à partir d'un numéro qu'ils contrôlent. Une inscription client non vérifiée peut être activée uniquement si son mot de passe exact est fourni. Aucun compte vérifié, inactif ou d'un autre rôle n'est écrasé. Les opérations sont auditées. Ne pas utiliser des numéros de tiers. Les inscriptions publiques et la récupération de mot de passe exigent toujours la vérification SMS ; ne pas passer NODE_ENV en development sur Internet. Avant lancement commercial, retirer cette fonctionnalité de provisionnement de test et vérifier les comptes créés.

## Inscription autonome des testeurs
Dans Render > gaz-api > Environment, ajouter TEST_REGISTRATION_INVITE : un code privé aléatoire d'au moins 16 caractères, transmis uniquement aux testeurs autorisés. Ne jamais le mettre dans GitHub, dans le frontend ou dans une variable VITE_. Après redéploiement, les clients et livreurs peuvent créer leurs comptes directement avec ce code et un numéro qu'ils contrôlent, sans SMS. Les livreurs de test sont indisponibles par défaut, commission fixe à zéro. Les comptes existants vérifiés ne sont jamais écrasés. Retirer la variable pour fermer cette inscription avant lancement. Les comptes de test restent dans la base : vérifier et désactiver ceux qui ne doivent pas être utilisés commercialement. Le parcours public normal du client reste avec OTP et les livreurs commerciaux nécessitent une validation administrative.

## Aperçu des paiements Mobile Money
Les moyens de paiement sans intégration marchande sont sélectionnables sur le web sous la mention « Mode test ». Le bouton de simulation n'envoie aucune requête de création de commande ni de paiement, n'appelle aucun opérateur ou webhook, ne touche pas aux stocks ou aux finances et ne demande aucun code PIN. Le résultat est uniquement visuel et le panier reste intact. Les moyens réellement configurés continuent d'utiliser leur parcours normal, et les espèces restent un mode réel de commande. Avant lancement commercial, retirer la simulation publique ou la déplacer dans un environnement de test distinct ; activer les paiements réels avec les comptes marchands et webhooks nécessaires.

## Commissions et abonnements
Commission de 5 % du sous-total des bouteilles au prix enregistré à la commande, avant remise, hors frais de livraison. Arrondi au franc sur le total de la commande, pour tous les livreurs, uniquement à la livraison. Aucun recalcul historique. Abonnements par mois civil UTC (Abidjan) : livreur 700 FCFA, responsable stocks 1 200 FCFA ; aucun abonnement client ou administrateur. Le démarrage applique une migration additive de la table des règlements. L'administration/finance enregistre uniquement des règlements effectivement reçus, une fois par compte et par mois. Pas de prélèvement automatique, pas de blocage des comptes ni de facturation rétroactive. Le suivi affiche le mois courant, les justificatifs restent stockés. Aucun montant n'est déduit automatiquement des commissions.

## Google Maps
Les liens Maps URLs de navigation fonctionnent sans clé. Les adresses enregistrées et les missions utilisent les coordonnées GPS réelles ; aucun suivi en direct du livreur n'est simulé. Pour afficher la carte intégrée, activer Maps Embed API dans Google Cloud, créer une clé limitée à cette API et aux référents HTTPS du site (https://gaz-web.onrender.com/*), puis définir VITE_GOOGLE_MAPS_EMBED_KEY sur gaz-web et reconstruire le site. Cette clé est publique dans le navigateur : ne jamais y mettre une clé serveur ou non restreinte. Les cartes se chargent sur demande de l'utilisateur. La facturation du trajet demeure calculée par le backend OSRM ; Google Maps peut proposer un trajet différent. Aucun service Google payant ni suivi GPS continu n'est activé. Le suivi client affiche la destination, pas la position du livreur.

## Suivi après paiement simulé
La validation d'un moyen Mobile Money non configuré ouvre un suivi de commande fictive dans l'espace client. Les étapes sont avancées manuellement jusqu'à la livraison. Le panier est conservé, aucun appel de commande ou de paiement n'est effectué, et aucun code de réception réel n'est généré. La simulation reste en mémoire pendant la session d'affichage uniquement (perdue au rechargement ou à la déconnexion). Les vraies commandes restent séparées. Les moyens de paiement marchands effectivement configurés gardent leur parcours réel.

## Simulation du déplacement livreur
Le suivi de paiement fictif contient une carte Leaflet avec vues satellite Esri et plan OpenStreetMap. Le trajet fixe de démonstration part d'Abatta vers un point fictif à Abidjan, calculé par OSRM ou représenté par un segment schématique explicitement indiqué en cas d'échec. La moto peut être animée, mise en pause et relancée ; l'arrivée après 25 secondes marque la livraison de démonstration terminée. Aucune coordonnée client n'est transmise par cette animation, aucun GPS réel ni opération backend n'est déclenché. Les liens et la carte Google Maps de l'adresse client restent séparés. Le suivi réel nécessitera une transmission GPS consentie et authentifiée.

## Intégration du ZIP de déploiement du 9 décembre 2026
Les corrections utiles de l'archive ont été réconciliées avec la branche main plus récente : healthcheck PostgreSQL, nettoyage des origines CORS, écoute sur toutes les interfaces et profils Expo EAS preview/production. Conserver les services Render existants (gaz-api, gaz-web, gaz-db), le paramètre TRUST_PROXY actuel et les migrations déjà présentes. Ne pas recréer de Blueprint ni écraser les variables existantes. Les deux profils EAS permettent de préparer des APK de test Android et les builds production, mais nécessitent des projets Expo EAS distincts, la configuration EXPO_PUBLIC_API_URL et la validation des builds. Aucune compilation mobile n'est lancée automatiquement.
