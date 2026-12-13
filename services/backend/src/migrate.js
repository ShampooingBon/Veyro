const fs = require('node:fs');
const path = require('node:path');
const db = require('./db');

async function migrate() {
  const sql = fs.readFileSync(path.join(__dirname, '../migrations/001_initial.sql'), 'utf8');
  await db.query(sql);
  console.log('Migrations VEYRO appliquées.');
}

migrate().catch((error) => {
  console.error('Échec des migrations VEYRO :', error);
  process.exitCode = 1;
}).finally(() => db.end());
