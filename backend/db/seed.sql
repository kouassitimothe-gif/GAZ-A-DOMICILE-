-- PRIX ET FRAIS FICTIFS : à remplacer par vos tarifs validés (cahier des charges, section 18).
INSERT INTO zones (commune, delivery_fee, driver_fee) VALUES
 ('Abobo',1000,600),('Adjamé',1000,600),('Anyama',1500,900),('Attécoubé',1000,600),('Bingerville',1500,900),
 ('Cocody',1000,600),('Koumassi',1000,600),('Marcory',1000,600),('Plateau',1000,600),('Port-Bouët',1500,900),
 ('Songon',2000,1200),('Treichville',1000,600),('Yopougon',1000,600);
INSERT INTO products (name, weight_kg, price, description) VALUES
 ('Bouteille de gaz butane 6 kg',6,2000,'Format pratique pour les petits foyers.'),
 ('Bouteille de gaz butane 12 kg',12,5200,'Format familial et professionnel.');
INSERT INTO stock (product_id, full_available) SELECT id, 0 FROM products;
