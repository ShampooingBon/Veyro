const test = require('node:test');
const assert = require('node:assert/strict');
const { parseDirectives, combine } = require('../src/directives');

test('robots directives detect noindex and nofollow', () => {
  assert.deepEqual(parseDirectives('noindex, nofollow'), { noindex: true, nofollow: true });
  assert.deepEqual(parseDirectives('index,follow'), { noindex: false, nofollow: false });
  assert.deepEqual(parseDirectives('none'), { noindex: true, nofollow: true });
});

test('directives combine meta and header policies', () => {
  assert.deepEqual(combine('index', 'nofollow'), { noindex: false, nofollow: true });
});
