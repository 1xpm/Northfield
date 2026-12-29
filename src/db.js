const { Pool } = require('pg');
const config = require('./config');

const pool = new Pool({
  connectionString: config.databaseUrl,
  ssl: config.pgSsl ? { rejectUnauthorized: false } : undefined,
});
pool.on('error', (e) => console.error('Database error:', e.message));

const query = async (text, params) => (await pool.query(text, params)).rows;

const init = () => pool.query(`
  CREATE TABLE IF NOT EXISTS panels (
    name TEXT PRIMARY KEY, channel_id TEXT NOT NULL, message_id TEXT NOT NULL,
    posted_at TIMESTAMPTZ NOT NULL DEFAULT now()
  );
  ALTER TABLE panels ADD COLUMN IF NOT EXISTS posted_at TIMESTAMPTZ NOT NULL DEFAULT now();
  CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS counting (
    channel_id TEXT PRIMARY KEY, current INT NOT NULL DEFAULT 0, last_user TEXT,
    high INT NOT NULL DEFAULT 0, status_id TEXT
  );
  CREATE TABLE IF NOT EXISTS rank_changes (
    id SERIAL PRIMARY KEY, guild_id TEXT NOT NULL, user_id TEXT NOT NULL, kind TEXT NOT NULL,
    gained TEXT, lost TEXT, reason TEXT NOT NULL, by_id TEXT NOT NULL, created_at TIMESTAMPTZ NOT NULL DEFAULT now()
  );
  CREATE TABLE IF NOT EXISTS verify_config (key TEXT PRIMARY KEY, value TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS verify_roles (role_id TEXT PRIMARY KEY);
  CREATE TABLE IF NOT EXISTS sessions (
    id SERIAL PRIMARY KEY, host_id TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'active',
    started_at TIMESTAMPTZ NOT NULL DEFAULT now(), ended_at TIMESTAMPTZ, join_code TEXT, peacetime TEXT,
    note TEXT, end_note TEXT, peak_players INT NOT NULL DEFAULT 0, restarts INT NOT NULL DEFAULT 0,
    channel_id TEXT, message_id TEXT
  );
  CREATE TABLE IF NOT EXISTS roblox_links (
    discord_id TEXT PRIMARY KEY, roblox_id TEXT NOT NULL UNIQUE, roblox_name TEXT NOT NULL,
    linked_at TIMESTAMPTZ NOT NULL DEFAULT now()
  );
  CREATE TABLE IF NOT EXISTS roblox_pending (
    discord_id TEXT PRIMARY KEY, roblox_id TEXT NOT NULL, roblox_name TEXT NOT NULL, phrase TEXT NOT NULL,
    expires_at TIMESTAMPTZ NOT NULL
  );
  CREATE TABLE IF NOT EXISTS roblox_oauth (
    state TEXT PRIMARY KEY, discord_id TEXT NOT NULL, verifier TEXT NOT NULL, expires_at TIMESTAMPTZ NOT NULL
  );
  CREATE TABLE IF NOT EXISTS join_logs (
    player TEXT NOT NULL, joined BOOLEAN NOT NULL, ts BIGINT NOT NULL,
    PRIMARY KEY (player, joined, ts)
  );
  CREATE TABLE IF NOT EXISTS kill_logs (
    killer TEXT NOT NULL, killed TEXT NOT NULL, ts BIGINT NOT NULL,
    PRIMARY KEY (killer, killed, ts)
  );
  CREATE TABLE IF NOT EXISTS ssu_polls (
    id SERIAL PRIMARY KEY, host_id TEXT NOT NULL, needed INT NOT NULL,
    status TEXT NOT NULL DEFAULT 'open', created_at TIMESTAMPTZ NOT NULL DEFAULT now()
  );
  CREATE TABLE IF NOT EXISTS ssu_votes (
    poll_id INT NOT NULL REFERENCES ssu_polls(id) ON DELETE CASCADE,
    user_id TEXT NOT NULL, attending BOOLEAN NOT NULL,
    PRIMARY KEY (poll_id, user_id)
  );
  CREATE TABLE IF NOT EXISTS tickets (
    id SERIAL PRIMARY KEY, user_id TEXT NOT NULL, username TEXT NOT NULL,
    channel_id TEXT, reason TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'open',
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(), closed_at TIMESTAMPTZ
  );
  ALTER TABLE tickets ADD COLUMN IF NOT EXISTS claimed_by TEXT;
  ALTER TABLE tickets ADD COLUMN IF NOT EXISTS claimed_name TEXT;
  ALTER TABLE tickets ADD COLUMN IF NOT EXISTS first_response_at TIMESTAMPTZ;
  ALTER TABLE tickets ADD COLUMN IF NOT EXISTS type TEXT NOT NULL DEFAULT 'general';
  DROP INDEX IF EXISTS one_open_ticket;
  CREATE UNIQUE INDEX IF NOT EXISTS one_open_ticket_per_type ON tickets (user_id, type) WHERE status = 'open';
`);

module.exports = { query, init, pool };
