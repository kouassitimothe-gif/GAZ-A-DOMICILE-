# Tarification des livraisons

- Minimum : 500 FCFA de 0 à 1 km de trajet routier.
- Au-delà du premier kilomètre, ajouter 100 FCFA par kilomètre commencé : 1,1 km = 600 FCFA ; 2 km = 600 FCFA ; 2,1 km = 700 FCFA.
- Le trajet est calculé par le service de routage OSRM à partir des données OpenStreetMap. L’adresse client doit inclure une position GPS ; l’application mobile peut la récupérer avec le téléphone.
- Point de départ temporaire pour le test : Abatta, Carrefour Cyber, coordonnées 5.35035, -3.92352. Les variables `DELIVERY_ORIGIN_NAME`, `DELIVERY_ORIGIN_LATITUDE` et `DELIVERY_ORIGIN_LONGITUDE` peuvent le remplacer côté serveur.
- Le prototype web utilise le même point de départ et demande la position GPS au moment du calcul.

Le backend actuel n’a pas encore de comptes vendeurs ni de dépôts associés à chaque vendeur. Le point de départ par vendeur nécessitera de relier les profils vendeurs et leurs dépôts aux produits et commandes ; le point temporaire ne devra pas être conservé comme origine de tous les vendeurs.
