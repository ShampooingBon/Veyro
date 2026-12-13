const test = require('node:test');
const assert = require('node:assert/strict');
const { normalize, isPrivate } = require('../src/safe');

test('normalisation only accepts HTTP(S) and removes fragments', () => {
  assert.equal(normalize('/page#section', 'https://example.org/'), 'https://example.org/page');
  assert.equal(normalize('javascript:alert(1)', 'https://example.org/'), null);
  assert.equal(normalize('https://user:pass@example.org/'), null);
});

test('private and loopback addresses are rejected by classifier', () => {
  for (const ip of ['127.0.0.1', '10.0.0.1', '192.168.1.1', '169.254.1.2', '::1', 'fc00::1']) {
    assert.equal(isPrivate(ip), true, ip);
  }
  assert.equal(isPrivate('8.8.8.8'), false);
});
