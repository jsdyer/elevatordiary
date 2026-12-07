import test from 'node:test';
import assert from 'node:assert/strict';
import { total, buildings, matches } from '../web/model.mjs';
test('merge time only on the same lift and omit reversed intervals', () => {
  const row = (installation, a, b) => ({
    installation,
    start: '2024-01-0' + a + 'T00:00',
    end: '2024-01-0' + b + 'T00:00',
  });
  assert.deepEqual(
    total([row(1, 1, 4), row(1, 3, 5), row(2, 1, 4), row(2, 6, 4)]),
    { days: 7, overlap: 1, invalid: 1 },
  );
});
test('postal and installation search', () =>
  assert.ok(
    matches(
      buildings([
        { street: 'A', city: 'B', postal: 'M5V 1A1', installation: '00123' },
      ])[0],
      'M5V1A1 00123',
    ),
  ));
