const { Pool } = require('pg');

if (!process.env.DATABASE_URL) {
  throw new Error('DATABASE_URL est obligatoire pour VEYRO Backend.');
}

const db = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.PGSSLMODE === 'require' ? { rejectUnauthorized: true } : undefined,
  max: Number(process.env.PGPOOL_MAX || 10),
  connectionTimeoutMillis: 10000,
  idleTimeoutMillis: 30000
});

db.on('error', (error) => {
  console.error('[VEYRO DB] Erreur sur une connexion inactive :', error.message);
});

module.exports = db;
