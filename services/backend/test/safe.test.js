const test = require('node:test');
const assert = require('node:assert/strict');
const { normalize, isPrivate } = require('../src/safe');

test('normalisation only accepts HTTP(S), removes fragments and rejects credentials', () => {
  assert.equal(normalize('/page#section', 'https://example.org/'), 'https://example.org/page');
  assert.equal(normalize('javascript:alert(1)', 'https://example.org/'), null);
  assert.equal(normalize('https://user:pass@example.org/'), null);
  assert.equal(normalize('ftp://example.org/file'), null);
});

test('rejects loopback, private, link-local, reserved and multicast IP ranges', () => {
  for (const ip of [
    '0.0.0.0','127.0.0.1','10.0.0.1','192.168.1.1','169.254.1.2',
    '172.16.0.1','100.64.0.1','192.0.2.1','198.51.100.1','203.0.113.1',
    '224.0.0.1','::','::1','fc00::1','fd00::1','fe80::1','2001:db8::1','2001:0::1','2001:20::1','2002:7f00:1::','::ffff:127.0.0.1'
  ]) assert.equal(isPrivate(ip), true, ip);
});

test('accepts public IPv4 and global IPv6 addresses', () => {
  assert.equal(isPrivate('8.8.8.8'), false);
  assert.equal(isPrivate('1.1.1.1'), false);
  assert.equal(isPrivate('2606:4700:4700::1111'), false);
});
