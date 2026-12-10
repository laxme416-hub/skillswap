import assert from 'node:assert/strict';
import test from 'node:test';
import { getInitials } from '../src/utils/stringUtils.js';

test('getInitials handles non-string and empty profile values', () => {
  for (const value of [undefined, null, 42, '', '   ']) {
    assert.equal(getInitials(value), 'U');
  }
});

test('getInitials trims names and uses up to two word initials', () => {
  assert.equal(getInitials('  ada   lovelace  '), 'AL');
  assert.equal(getInitials('grace hopper extra'), 'GH');
  assert.equal(getInitials('maria'), 'M');
});
