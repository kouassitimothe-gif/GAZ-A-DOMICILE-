# État par rapport au cahier des charges

| Domaine | Fait | Reste à faire |
|---|---|---|
| Comptes | Inscription OTP (SMS simulé), connexion, récupération (API + web), rôles | Activation/test SMS réel (adaptateur Twilio disponible), profil, suppression de compte, récupération sur mobile |
| Catalogue | 2 formats, ajout et modification de produits dans l'administration | Photos (téléversement) |
| Commande | Panier, frais par commune, code promo (API), anti-doublon, réservation de stock | Gestion des codes promo, horaires de zone appliqués |
| Adresses | Commune, quartier, repère, GPS, modification et suppression (web et mobile) | Quartiers par zone |
| Paiements | Espèces ; création d'une session Wave, retour navigateur et webhook Wave signé (activation par variables serveur) | Accès marchand Orange Money, remboursements, reçus |
| Suivi | Statuts, historique | Carte en temps réel, évaluation, fidélité, recommander |
| Livreur | Disponibilité, missions, refus, appel, itinéraire, code client, encaissement, échec, incidents | Signature électronique, notifications push |
| Stocks | États, mouvements tracés, alerte faible | Inventaires, transferts entre dépôts, rapports |
| Administration | Tableau de bord, commandes, livreurs, prix, zones, finances par livreur, consultation clients et incidents | Collaborateurs, règlements, rapprochement |
| Rapports | Export CSV des finances | Excel et PDF, export des commandes |
| Notifications | OTP simulé en développement ; SMS de statut de commande via l'adaptateur notifier | Configuration/test du fournisseur SMS réel, push, WhatsApp, e-mail, modèles |
| Exploitation | Journal des principales opérations | Hébergement, sauvegardes, publication sur les stores |
