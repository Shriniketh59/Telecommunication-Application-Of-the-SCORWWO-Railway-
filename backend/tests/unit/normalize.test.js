const { test } = require('node:test');
const assert = require('node:assert/strict');
const { normalizeLandline, isValidLandline, normalizeMobile, cleanText } = require('../../src/utils/normalize');

test('normalizeLandline strips separators', () => {
  assert.equal(normalizeLandline('044-2536 1234'), '04425361234');
  assert.equal(normalizeLandline('(044) 2536.1234'), '04425361234');
  assert.equal(normalizeLandline('+91 44 25361234'), '914425361234');
  assert.equal(normalizeLandline('12ab'), null);
  assert.equal(normalizeLandline(''), null);
});

test('isValidLandline enforces 6-15 digits', () => {
  assert.ok(isValidLandline('044253'));
  assert.ok(!isValidLandline('04425'));
  assert.ok(!isValidLandline('1234567890123456'));
});

test('normalizeMobile accepts Indian formats', () => {
  assert.equal(normalizeMobile('9876543210'), '9876543210');
  assert.equal(normalizeMobile('+91 98765-43210'), '9876543210');
  assert.equal(normalizeMobile('09876543210'), '9876543210');
  assert.equal(normalizeMobile('919876543210'), '9876543210');
  assert.equal(normalizeMobile('1234567890'), null);
  assert.equal(normalizeMobile('98765'), null);
});

test('cleanText removes control characters', () => {
  assert.equal(cleanText('  hi\u0000 there\n '), 'hi there');
});
