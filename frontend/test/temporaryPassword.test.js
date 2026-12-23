import assert from 'node:assert/strict';
import test from 'node:test';
import { generateTemporaryPassword } from '../src/utils/temporaryPassword.js';

test('temporary passwords use the intended length and alphabet', () => {
  for (let i = 0; i < 50; i++) {
    assert.match(generateTemporaryPassword(), /^[A-Za-z0-9_-]{20}$/);
  }
});

test('each call creates a new password independently', () => {
  const values = Array.from({ length: 50 }, generateTemporaryPassword);
  assert.equal(new Set(values).size, values.length);
});
