const test = require('node:test');
const assert = require('node:assert/strict');
const enabled = Boolean(process.env.DATABASE_URL);

test('PostgreSQL migration and index store integration', { skip: !enabled }, async () => {
  const db = require('../src/db');
  const store = require('../src/index-store');
  const marker = 'veyro-test-' + Date.now();
  try {
    for (let i = 0; i < 21; i++) {
      await store.save({ url: 'https://' + marker + '.example/' + i, title: marker, description: '', body: '', hash: 'test' });
    }
    const p1 = await store.search(marker, 1);
    const p2 = await store.search(marker, 2);
    const p3 = await store.search(marker, 3);
    assert.deepEqual([p1.length, p2.length, p3.length], [11, 11, 1]);
    const visible = [...p1.slice(0, 10), ...p2.slice(0, 10), ...p3.slice(0, 10)];
    assert.equal(new Set(visible.map((row) => row.url)).size, 21);
  } finally {
    await db.query('DELETE FROM pages WHERE url LIKE $1', ['https://' + marker + '.example/%']);
    await db.end();
  }
});
