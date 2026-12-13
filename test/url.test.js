const test = require('node:test');
const assert = require('node:assert');
const { toAddress, toSearch } = require('../src/shared/url');

test('barre d’adresse', () => {
  assert.strictEqual(toAddress('example.com'), 'https://example.com/');
  assert.strictEqual(toAddress('localhost:3000'), 'http://localhost:3000/');
  assert.strictEqual(toAddress('des chats'), null);
  assert.strictEqual(toAddress('file:///etc/passwd'), null);
});
test('requête envoyée à VEYRO Search sans moteur externe', () => {
  assert.strictEqual(toSearch('  chats et chiens  '), 'chats et chiens');
  assert.strictEqual(toSearch('  '), null);
});
