// ==========================================================================
// THE HEGEMONY — Database Layer
// Mirrors rank state into Postgres (Neon) so the website Dashboard can query
// citizen ranks directly, without needing the bot online. Discord roles
// remain the source of truth *in Discord*; this table is the source of
// truth for anything reading from outside Discord.
// ==========================================================================

require('dotenv').config();
const { Pool } = require('pg');

if (!process.env.DATABASE_URL) {
  console.warn('[db] DATABASE_URL is not set — database features will fail until you add it to .env');
}

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false }, // required by Neon
});

async function initDb() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS members (
      discord_id   TEXT PRIMARY KEY,
      username     TEXT NOT NULL,
      rank         TEXT NOT NULL,
      division     TEXT,
      updated_at   TIMESTAMPTZ NOT NULL DEFAULT now()
    );
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS rank_history (
      id            SERIAL PRIMARY KEY,
      discord_id    TEXT NOT NULL,
      old_rank      TEXT,
      new_rank      TEXT,
      old_division  TEXT,
      new_division  TEXT,
      changed_by    TEXT NOT NULL,
      changed_at    TIMESTAMPTZ NOT NULL DEFAULT now()
    );
  `);
}

async function getMember(discordId) {
  const { rows } = await pool.query('SELECT * FROM members WHERE discord_id = $1', [discordId]);
  return rows[0] || null;
}

async function upsertMember({ discordId, username, rank, division }) {
  await pool.query(
    `INSERT INTO members (discord_id, username, rank, division, updated_at)
     VALUES ($1, $2, $3, $4, now())
     ON CONFLICT (discord_id)
     DO UPDATE SET username = $2, rank = $3, division = $4, updated_at = now()`,
    [discordId, username, rank, division]
  );
}

async function removeMember(discordId) {
  await pool.query('DELETE FROM members WHERE discord_id = $1', [discordId]);
}

async function logRankChange({ discordId, oldRank, newRank, oldDivision, newDivision, changedBy }) {
  await pool.query(
    `INSERT INTO rank_history (discord_id, old_rank, new_rank, old_division, new_division, changed_by)
     VALUES ($1, $2, $3, $4, $5, $6)`,
    [discordId, oldRank || null, newRank || null, oldDivision || null, newDivision || null, changedBy]
  );
}

async function listRoster(divisionFilter) {
  if (divisionFilter) {
    const { rows } = await pool.query(
      'SELECT * FROM members WHERE division = $1 ORDER BY rank',
      [divisionFilter]
    );
    return rows;
  }
  const { rows } = await pool.query('SELECT * FROM members ORDER BY division NULLS FIRST, rank');
  return rows;
}

module.exports = {
  pool,
  initDb,
  getMember,
  upsertMember,
  removeMember,
  logRankChange,
  listRoster,
};
