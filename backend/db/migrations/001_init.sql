-- 001: initial Phase 1 schema (plan pp. 18-20). Applied once by db/migrate.js; never edit after it has run anywhere.
-- Change the schema with a new numbered file (002_...sql) instead.

CREATE TABLE cities (
  id   serial PRIMARY KEY,
  name text NOT NULL UNIQUE,
  lat  double precision NOT NULL,
  lng  double precision NOT NULL
);

CREATE TABLE localities (
  id      serial PRIMARY KEY,
  city_id int NOT NULL REFERENCES cities,
  name    text NOT NULL,
  lat     double precision NOT NULL,
  lng     double precision NOT NULL,
  UNIQUE (city_id, name)
);

CREATE TABLE users (
  id            serial PRIMARY KEY,
  name          text NOT NULL CHECK (length(name) BETWEEN 2 AND 80),
  email         text NOT NULL,
  password_hash text NOT NULL,
  role          text NOT NULL CHECK (role IN ('contractor', 'supplier', 'admin')),
  city_id       int NOT NULL REFERENCES cities,
  phone         text,
  created_at    timestamptz NOT NULL DEFAULT now(),
  blocked_at    timestamptz,
  blocked_by    int REFERENCES users
);
CREATE UNIQUE INDEX users_email_idx ON users (lower(email));

CREATE TABLE suppliers (
  id          serial PRIMARY KEY,
  user_id     int NOT NULL UNIQUE REFERENCES users ON DELETE RESTRICT,
  name        text NOT NULL,
  city_id     int NOT NULL REFERENCES cities,
  locality_id int NOT NULL REFERENCES localities,
  address     text NOT NULL,
  lat         double precision NOT NULL,
  lng         double precision NOT NULL,
  gstin       text NOT NULL UNIQUE CHECK (gstin ~ '^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$'),
  phone       text NOT NULL,
  email       text NOT NULL,
  categories  text[] NOT NULL DEFAULT '{}',
  since       int NOT NULL,
  about       text NOT NULL DEFAULT '',
  hours       text NOT NULL DEFAULT '',
  verified_at timestamptz,
  verified_by int REFERENCES users,
  is_demo     boolean NOT NULL DEFAULT false
);

CREATE TABLE materials (
  id             serial PRIMARY KEY,
  slug           text NOT NULL UNIQUE,
  name           text NOT NULL,
  spec           text NOT NULL,
  category       text NOT NULL CHECK (category IN ('cement', 'steel', 'sand', 'aggregate', 'bricks', 'blocks')),
  unit           text NOT NULL CHECK (unit IN ('bag', 'kg', 'tonne', 'piece')),
  gst_percent    numeric(4, 2) NOT NULL CHECK (gst_percent BETWEEN 0 AND 28),
  unit_weight_kg numeric(8, 2) NOT NULL CHECK (unit_weight_kg > 0),
  min_plausible  numeric(10, 2) NOT NULL,
  max_plausible  numeric(10, 2) NOT NULL,
  CHECK (min_plausible < max_plausible)
);

-- Prices are events: a quote is a new row; the current price is the newest approved row.
CREATE TABLE prices (
  id            bigserial PRIMARY KEY,
  supplier_id   int NOT NULL REFERENCES suppliers ON DELETE RESTRICT,
  material_id   int NOT NULL REFERENCES materials ON DELETE RESTRICT,
  price         numeric(10, 2) NOT NULL CHECK (price > 0),          -- ex-GST per unit
  price_date    timestamptz NOT NULL DEFAULT now(),
  source        text NOT NULL CHECK (source IN ('supplier-entered', 'unchanged', 'seed')),
  review_status text NOT NULL DEFAULT 'ok' CHECK (review_status IN ('ok', 'flagged', 'rejected')),
  active        boolean NOT NULL DEFAULT true,
  stock         text NOT NULL DEFAULT 'in_stock' CHECK (stock IN ('in_stock', 'limited', 'out_of_stock'))
);
CREATE INDEX prices_supplier_idx ON prices (supplier_id, material_id, price_date DESC, id DESC);
CREATE INDEX prices_material_idx ON prices (material_id, price_date DESC);

-- Outbox for live updates; NOTIFY alone is not stored, these rows make replay possible.
CREATE TABLE price_events (
  id          bigserial PRIMARY KEY,
  price_id    bigint REFERENCES prices,
  supplier_id int NOT NULL REFERENCES suppliers,
  material_id int NOT NULL REFERENCES materials,
  city_id     int NOT NULL REFERENCES cities,
  created_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX price_events_key_idx ON price_events (material_id, city_id, id);

CREATE TABLE reviews (
  id          serial PRIMARY KEY,
  user_id     int NOT NULL REFERENCES users,
  supplier_id int NOT NULL REFERENCES suppliers,
  stars       smallint NOT NULL CHECK (stars BETWEEN 1 AND 5),
  comment     text NOT NULL DEFAULT '' CHECK (length(comment) <= 300),
  created_at  timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, supplier_id)
);

CREATE TABLE inquiries (
  id            serial PRIMARY KEY,
  contractor_id int NOT NULL REFERENCES users,
  supplier_id   int NOT NULL REFERENCES suppliers,
  material_id   int NOT NULL REFERENCES materials,
  quantity      int NOT NULL CHECK (quantity > 0),
  locality_id   int REFERENCES localities,
  note          text NOT NULL DEFAULT '' CHECK (length(note) <= 500),
  status        text NOT NULL DEFAULT 'sent' CHECK (status IN ('sent', 'replied', 'closed')),
  reply         text CHECK (length(reply) <= 800),
  quoted_price  numeric(10, 2) CHECK (quoted_price > 0),
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now(),
  CHECK (status <> 'replied' OR reply IS NOT NULL),
  CHECK (status <> 'sent' OR reply IS NULL)
);
CREATE INDEX inquiries_supplier_idx ON inquiries (supplier_id, updated_at DESC);
-- One open inquiry per buyer, supplier and material; stops inbox flooding.
CREATE UNIQUE INDEX inquiries_open_once ON inquiries (contractor_id, supplier_id, material_id) WHERE status = 'sent';
CREATE INDEX inquiries_contractor_idx ON inquiries (contractor_id, updated_at DESC);

CREATE TABLE saved_suppliers (
  user_id     int NOT NULL REFERENCES users,
  supplier_id int NOT NULL REFERENCES suppliers,
  created_at  timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, supplier_id)
);
CREATE INDEX saved_supplier_idx ON saved_suppliers (supplier_id);

CREATE TABLE comparison_logs (
  id          bigserial PRIMARY KEY,
  material_id int NOT NULL REFERENCES materials,
  city_id     int NOT NULL REFERENCES cities,
  user_id     int REFERENCES users,
  at          timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX comparison_logs_at_idx ON comparison_logs (at);

CREATE TABLE settings (
  key   text PRIMARY KEY,
  value jsonb NOT NULL
);

-- Reads -----------------------------------------------------------------

-- Newest approved row per listing (any supplier). Callers filter for public suppliers and active.
CREATE VIEW current_prices AS
SELECT DISTINCT ON (supplier_id, material_id) *
FROM prices
WHERE review_status = 'ok'
ORDER BY supplier_id, material_id, price_date DESC, id DESC;

CREATE VIEW public_suppliers AS
SELECT s.* FROM suppliers s JOIN users u ON u.id = s.user_id
WHERE s.verified_at IS NOT NULL AND u.blocked_at IS NULL;

-- Unrated suppliers get avg NULL so they sort last, not worst.
CREATE VIEW supplier_ratings AS
SELECT s.id AS supplier_id, round(avg(r.stars)::numeric, 1) AS avg, count(r.id)::int AS count
FROM suppliers s LEFT JOIN reviews r ON r.supplier_id = s.id
GROUP BY s.id;

-- Triggers --------------------------------------------------------------

-- Price history is insert-only: no deletes; only review_status and active may change.
CREATE FUNCTION prices_guard() RETURNS trigger AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN RAISE EXCEPTION 'prices are insert-only'; END IF;
  IF (NEW.supplier_id, NEW.material_id, NEW.price, NEW.price_date, NEW.source)
     IS DISTINCT FROM (OLD.supplier_id, OLD.material_id, OLD.price, OLD.price_date, OLD.source)
  THEN RAISE EXCEPTION 'prices are insert-only'; END IF;
  RETURN NEW;
END $$ LANGUAGE plpgsql;
CREATE TRIGGER prices_guard BEFORE UPDATE ON prices FOR EACH ROW EXECUTE FUNCTION prices_guard();
CREATE TRIGGER prices_no_delete BEFORE DELETE ON prices FOR EACH ROW EXECUTE FUNCTION prices_guard();

-- Writes one outbox row and wakes the listener. Also called by the API for
-- verification and listing on/off, which change what buyers see without a new price.
CREATE FUNCTION emit_price_event(p_price bigint, p_supplier int, p_material int) RETURNS void AS $$
DECLARE ev bigint;
BEGIN
  INSERT INTO price_events (price_id, supplier_id, material_id, city_id)
  SELECT p_price, s.id, p_material, s.city_id FROM suppliers s WHERE s.id = p_supplier
  RETURNING id INTO ev;
  PERFORM pg_notify('price_events', ev::text);
END $$ LANGUAGE plpgsql;

-- Only publishable rows reach buyers' screens: verified, unblocked, approved, active.
CREATE FUNCTION notify_price() RETURNS trigger AS $$
BEGIN
  IF NEW.review_status <> 'ok' OR NOT NEW.active THEN RETURN NEW; END IF;
  IF NOT EXISTS (SELECT 1 FROM public_suppliers WHERE id = NEW.supplier_id) THEN RETURN NEW; END IF;
  PERFORM emit_price_event(NEW.id, NEW.supplier_id, NEW.material_id);
  RETURN NEW;
END $$ LANGUAGE plpgsql;
CREATE TRIGGER prices_notify_ins AFTER INSERT ON prices FOR EACH ROW EXECUTE FUNCTION notify_price();
CREATE TRIGGER prices_notify_upd AFTER UPDATE OF review_status ON prices FOR EACH ROW
  WHEN (OLD.review_status = 'flagged' AND NEW.review_status = 'ok') EXECUTE FUNCTION notify_price();
