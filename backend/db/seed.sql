INSERT INTO zones (commune, delivery_fee, driver_fee) VALUES
 ('Abobo',1000,600),('Adjamé',1000,600),('Anyama',1500,900),('Attécoubé',1000,600),('Bingerville',1500,900),
 ('Cocody',1000,600),('Koumassi',1000,600),('Marcory',1000,600),('Plateau',1000,600),('Port-Bouët',1500,900),
 ('Songon',2000,1200),('Treichville',1000,600),('Yopougon',1000,600);
UPDATE products SET price = CASE weight_kg WHEN 6 THEN 2500 WHEN 12 THEN 5500 END
WHERE weight_kg IN (6, 12);
INSERT INTO products (brand, name, weight_kg, price, description)
SELECT v.brand, v.name, v.weight_kg, v.price, v.description
FROM (VALUES
 ('Pétro Ivoire','Gaz Pétro Ivoire 6 kg',6,2500,'Format pratique pour les petits foyers.'),
 ('Petroci','Gaz Petroci 6 kg',6,2500,'Format pratique pour les petits foyers.'),
 ('Corlay','Gaz Corlay 6 kg',6,2500,'Format pratique pour les petits foyers.'),
 ('BAAO Energy','Gaz BAAO Energy 6 kg',6,2500,'Format pratique pour les petits foyers.'),
 ('SIMAM','Gaz SIMAM 6 kg',6,2500,'Format pratique pour les petits foyers.'),
 ('Pétro Ivoire','Gaz Pétro Ivoire 12 kg',12,5500,'Format familial et professionnel.'),
 ('Petroci','Gaz Petroci 12 kg',12,5500,'Format familial et professionnel.'),
 ('Corlay','Gaz Corlay 12 kg',12,5500,'Format familial et professionnel.'),
 ('BAAO Energy','Gaz BAAO Energy 12 kg',12,5500,'Format familial et professionnel.'),
 ('SIMAM','Gaz SIMAM 12 kg',12,5500,'Format familial et professionnel.')
) AS v(brand, name, weight_kg, price, description)
WHERE NOT EXISTS (SELECT 1 FROM products p WHERE p.brand=v.brand AND p.weight_kg=v.weight_kg);
INSERT INTO stock (product_id, full_available) SELECT id, 0 FROM products ON CONFLICT (product_id) DO NOTHING;

