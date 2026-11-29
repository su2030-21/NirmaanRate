-- 003: password reset, dealer email confirmation, "log out everywhere".
ALTER TABLE users ADD COLUMN email_verified_at timestamptz;
UPDATE users SET email_verified_at = created_at; -- accounts that existed before this check count as confirmed
ALTER TABLE users ADD COLUMN session_version int NOT NULL DEFAULT 0; -- bump = every existing login stops working

-- One-time links sent by email. Only a SHA-256 of the token is stored, so a database leak can't be replayed.
CREATE TABLE auth_tokens (
  token_hash text PRIMARY KEY,
  user_id    int NOT NULL REFERENCES users,
  purpose    text NOT NULL CHECK (purpose IN ('reset', 'verify')),
  expires_at timestamptz NOT NULL,
  used_at    timestamptz
);
CREATE INDEX auth_tokens_user_idx ON auth_tokens (user_id);
