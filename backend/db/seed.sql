INSERT INTO zones (commune, delivery_fee, driver_fee) VALUES
 ('Abobo',1000,600),('Adjamé',1000,600),('Anyama',1500,900),('Attécoubé',1000,600),('Bingerville',1500,900),
 ('Cocody',1000,600),('Koumassi',1000,600),('Marcory',1000,600),('Plateau',1000,600),('Port-Bouët',1500,900),
 ('Songon',2000,1200),('Treichville',1000,600),('Yopougon',1000,600);
-- BAAO Energy était une référence de démonstration ; les 10 marques ci-dessous sont celles à proposer.
UPDATE products SET active=FALSE WHERE lower(brand)='baao energy';
UPDATE products SET price = CASE weight_kg WHEN 6 THEN 2500 WHEN 12 THEN 5500 END
WHERE weight_kg IN (6, 12);
INSERT INTO products (brand, name, weight_kg, price, description)
SELECT v.brand, v.name, v.weight_kg, v.price, v.description
FROM (VALUES
 ('Shell Gaz','Gaz Shell Gaz 6 kg',6,2500,'Bouteille bleu nuit. Petit format pratique.'),
 ('Pétro Ivoire','Gaz Pétro Ivoire 6 kg',6,2500,'Bouteille bleu violacé. Petit format pratique.'),
 ('Oryx Gaz','Gaz Oryx Gaz 6 kg',6,2500,'Bouteille bleu clair. Petit format pratique.'),
 ('Ola Energy','Gaz Ola Energy 6 kg',6,2500,'Bouteille rouge bordeaux. Petit format pratique.'),
 ('Total','Gaz Total 6 kg',6,2500,'Bouteille orange. Petit format pratique.'),
 ('Corlay','Gaz Corlay 6 kg',6,2500,'Bouteille verte. Petit format pratique.'),
 ('Petroci','Gaz Petroci 6 kg',6,2500,'Bouteille grise (ancienne référence). Petit format pratique.'),
 ('SIMAM Gaz','Gaz SIMAM 6 kg',6,2500,'Bouteille jaune. Petit format pratique.'),
 ('Saphyr Gaz','Gaz Saphyr Gaz 6 kg',6,2500,'Bouteille bleue et blanche. Petit format pratique.'),
 ('Kama Gaz','Gaz Kama Gaz 6 kg',6,2500,'Bouteille blanche. Petit format pratique.'),
 ('Shell Gaz','Gaz Shell Gaz 12 kg',12,5500,'Bouteille bleu nuit. Format familial et professionnel.'),
 ('Pétro Ivoire','Gaz Pétro Ivoire 12 kg',12,5500,'Bouteille bleu violacé. Format familial et professionnel.'),
 ('Oryx Gaz','Gaz Oryx Gaz 12 kg',12,5500,'Bouteille bleu clair. Format familial et professionnel.'),
 ('Ola Energy','Gaz Ola Energy 12 kg',12,5500,'Bouteille rouge bordeaux. Format familial et professionnel.'),
 ('Total','Gaz Total 12 kg',12,5500,'Bouteille orange. Format familial et professionnel.'),
 ('Corlay','Gaz Corlay 12 kg',12,5500,'Bouteille verte. Format familial et professionnel.'),
 ('Petroci','Gaz Petroci 12 kg',12,5500,'Bouteille grise (ancienne référence). Format familial et professionnel.'),
 ('SIMAM Gaz','Gaz SIMAM 12 kg',12,5500,'Bouteille jaune. Format familial et professionnel.'),
 ('Saphyr Gaz','Gaz Saphyr Gaz 12 kg',12,5500,'Bouteille bleue et blanche. Format familial et professionnel.'),
 ('Kama Gaz','Gaz Kama Gaz 12 kg',12,5500,'Bouteille blanche. Format familial et professionnel.')
) AS v(brand, name, weight_kg, price, description)
WHERE NOT EXISTS (SELECT 1 FROM products p WHERE p.brand=v.brand AND p.weight_kg=v.weight_kg)
ORDER BY v.weight_kg, CASE WHEN v.brand='Shell Gaz' THEN 0 ELSE 1 END, v.brand;
INSERT INTO stock (product_id, full_available) SELECT id, 0 FROM products ON CONFLICT (product_id) DO NOTHING;

