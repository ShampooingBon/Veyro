const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const db = require('../src/db');
const account = require('../src/account');

test('account registration, login, password change, recovery and logout', async (t) => {
  const email = 'veyro-test-' + crypto.randomUUID() + '@example.invalid';
  let userId;
  let sessionToken;
  try {
    const created = await account.register({ email, username: 'Testeur', password: 'mot-de-passe-test-123' });
    userId = created.user.id;
    assert.equal(created.user.email, email);
    assert.ok(created.recoveryCode);

    const loggedIn = await account.login(email, 'mot-de-passe-test-123');
    sessionToken = loggedIn.token;
    assert.equal((await account.authenticate(sessionToken)).id, userId);

    const changed = await account.changePassword(userId, 'mot-de-passe-test-123', 'nouveau-mot-de-passe-456');
    assert.ok(changed.recoveryCode);
    assert.equal(await account.authenticate(sessionToken), null);

    const recovered = await account.recover(email, changed.recoveryCode, 'mot-de-passe-final-789');
    assert.ok(recovered.recoveryCode);
    const nextLogin = await account.login(email, 'mot-de-passe-final-789');
    assert.ok(nextLogin.token);
    await account.logout(nextLogin.token);
    assert.equal(await account.authenticate(nextLogin.token), null);
  } finally {
    if (userId) await db.query('DELETE FROM users WHERE id=$1', [userId]);
  }
});
