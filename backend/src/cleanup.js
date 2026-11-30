const { pool } = require("./db");

/**
 * Deletes rows nothing reads any more: expired one-time email links, and live-price events older than 7 days
 * (an open page that missed that much reloads its prices instead of replaying). Event ids never restart
 * (bigserial), so replay by Last-Event-ID stays correct. Safe to run any time, any number of times.
 */
async function cleanup() {
  const tokens = await pool.query("DELETE FROM auth_tokens WHERE expires_at < now()");
  const events = await pool.query("DELETE FROM price_events WHERE created_at < now() - interval '7 days'");
  return { tokens: tokens.rowCount, events: events.rowCount };
}

module.exports = { cleanup };
