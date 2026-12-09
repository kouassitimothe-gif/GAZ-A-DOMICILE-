CREATE TABLE users (
  id SERIAL PRIMARY KEY,
  full_name TEXT NOT NULL,
  phone TEXT NOT NULL UNIQUE,
  email TEXT,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'client' CHECK (role IN
    ('client','livreur','super_admin','admin','resp_commandes','resp_stocks','resp_livreurs','comptable','service_client')),
  verified BOOLEAN NOT NULL DEFAULT FALSE,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE otp_codes (
  phone TEXT PRIMARY KEY,
  code_hash TEXT NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  attempts INT NOT NULL DEFAULT 0
);
CREATE TABLE drivers (
  user_id INT PRIMARY KEY REFERENCES users(id),
  kind TEXT NOT NULL CHECK (kind IN ('salarie','independant')),
  available BOOLEAN NOT NULL DEFAULT FALSE,
  commission_type TEXT NOT NULL DEFAULT 'fixe' CHECK (commission_type IN ('fixe','pourcentage','zone')),
  commission_value INT NOT NULL DEFAULT 0
);
CREATE TABLE zones (
  id SERIAL PRIMARY KEY,
  commune TEXT NOT NULL UNIQUE,
  delivery_fee INT NOT NULL CHECK (delivery_fee >= 0),
  driver_fee INT NOT NULL DEFAULT 0,
  delay_minutes INT NOT NULL DEFAULT 60,
  opens TIME NOT NULL DEFAULT '07:00',
  closes TIME NOT NULL DEFAULT '20:00',
  active BOOLEAN NOT NULL DEFAULT TRUE
);
CREATE TABLE addresses (
  id SERIAL PRIMARY KEY,
  user_id INT NOT NULL REFERENCES users(id),
  zone_id INT NOT NULL REFERENCES zones(id),
  quartier TEXT NOT NULL,
  landmark TEXT,
  latitude DOUBLE PRECISION,
  longitude DOUBLE PRECISION
);
CREATE TABLE products (
  id SERIAL PRIMARY KEY,
  brand TEXT,
  name TEXT NOT NULL,
  weight_kg INT NOT NULL,
  price INT NOT NULL CHECK (price >= 0),
  description TEXT,
  photo_url TEXT,
  active BOOLEAN NOT NULL DEFAULT TRUE
);
ALTER TABLE products ADD COLUMN IF NOT EXISTS brand TEXT;
CREATE TABLE stock (
  product_id INT PRIMARY KEY REFERENCES products(id),
  full_available INT NOT NULL DEFAULT 0 CHECK (full_available >= 0),
  reserved INT NOT NULL DEFAULT 0 CHECK (reserved >= 0),
  in_delivery INT NOT NULL DEFAULT 0 CHECK (in_delivery >= 0),
  delivered INT NOT NULL DEFAULT 0 CHECK (delivered >= 0),
  empty_returned INT NOT NULL DEFAULT 0 CHECK (empty_returned >= 0),
  consigned INT NOT NULL DEFAULT 0 CHECK (consigned >= 0),
  damaged INT NOT NULL DEFAULT 0 CHECK (damaged >= 0),
  low_threshold INT NOT NULL DEFAULT 10
);
CREATE TABLE stock_movements (
  id SERIAL PRIMARY KEY,
  product_id INT NOT NULL REFERENCES products(id),
  quantity INT NOT NULL CHECK (quantity > 0),
  source TEXT NOT NULL,
  destination TEXT NOT NULL,
  note TEXT,
  user_id INT REFERENCES users(id),
  order_id INT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE promo_codes (
  code TEXT PRIMARY KEY,
  discount INT NOT NULL CHECK (discount > 0),
  expires_at TIMESTAMPTZ,
  active BOOLEAN NOT NULL DEFAULT TRUE
);
CREATE TABLE orders (
  id SERIAL PRIMARY KEY,
  client_id INT NOT NULL REFERENCES users(id),
  address_id INT NOT NULL REFERENCES addresses(id),
  driver_id INT REFERENCES users(id),
  status TEXT NOT NULL DEFAULT 'recue' CHECK (status IN
    ('recue','en_attente','confirmee','preparation','livreur_affecte','en_livraison','livree','annulee')),
  payment_method TEXT NOT NULL CHECK (payment_method IN ('orange_money','mtn_momo','wave','moov_money','especes')),
  payment_status TEXT NOT NULL DEFAULT 'en_attente' CHECK (payment_status IN ('en_attente','paye','echoue','a_rembourser','rembourse')),
  subtotal INT NOT NULL,
  delivery_fee INT NOT NULL,
  discount INT NOT NULL DEFAULT 0,
  total INT NOT NULL,
  instructions TEXT,
  delivery_code TEXT NOT NULL,
  code_attempts INT NOT NULL DEFAULT 0,
  cash_collected INT,
  driver_commission INT,
  failure_reason TEXT,
  idempotency_key TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  delivered_at TIMESTAMPTZ,
  UNIQUE (client_id, idempotency_key)
);
CREATE TABLE order_items (
  order_id INT NOT NULL REFERENCES orders(id),
  product_id INT NOT NULL REFERENCES products(id),
  quantity INT NOT NULL CHECK (quantity > 0),
  unit_price INT NOT NULL,
  PRIMARY KEY (order_id, product_id)
);
CREATE TABLE payments (
  id SERIAL PRIMARY KEY,
  order_id INT NOT NULL REFERENCES orders(id),
  method TEXT NOT NULL,
  amount INT NOT NULL,
  reference TEXT NOT NULL UNIQUE,
  status TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  checkout_url TEXT
);
ALTER TABLE payments ADD COLUMN IF NOT EXISTS checkout_url TEXT;
CREATE TABLE incidents (
  id SERIAL PRIMARY KEY,
  order_id INT REFERENCES orders(id),
  reporter_id INT NOT NULL REFERENCES users(id),
  kind TEXT NOT NULL,
  description TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE audit_log (
  id SERIAL PRIMARY KEY,
  user_id INT,
  action TEXT NOT NULL,
  detail TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS subscription_receipts (
  user_id INT NOT NULL REFERENCES users(id),
  period TEXT NOT NULL CHECK (period ~ '^[0-9]{4}-(0[1-9]|1[0-2])$'),
  amount INT NOT NULL CHECK (amount > 0),
  reference TEXT NOT NULL,
  recorded_by INT NOT NULL REFERENCES users(id),
  paid_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id,period)
);
