-- 002: default transport rate (Rs per tonne-km) used for landed cost; admins change it on /admin.
INSERT INTO settings (key, value) VALUES ('transport_rate_per_tonne_km', '12') ON CONFLICT (key) DO NOTHING;
