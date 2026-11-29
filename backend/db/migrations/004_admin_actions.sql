-- 004: admin audit log. One row per admin change: who did it, what, to which record, when.
-- Written in the same transaction as the change (routes/admin.js), and insert-only like price history.
CREATE TABLE admin_actions (
  id        bigserial PRIMARY KEY,
  admin_id  int NOT NULL REFERENCES users,
  action    text NOT NULL CHECK (action IN ('verify_supplier', 'unverify_supplier', 'block_user', 'unblock_user',
                                            'approve_price', 'reject_price', 'update_settings')),
  target_id bigint,
  detail    jsonb,
  at        timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX admin_actions_at_idx ON admin_actions (at DESC);

CREATE FUNCTION admin_actions_guard() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'admin_actions is insert-only';
END $$ LANGUAGE plpgsql;
CREATE TRIGGER admin_actions_no_change BEFORE UPDATE OR DELETE ON admin_actions FOR EACH ROW EXECUTE FUNCTION admin_actions_guard();
