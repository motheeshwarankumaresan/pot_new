import test from 'node:test';
import assert from 'node:assert/strict';
import { evaluatePinGuess, generateSecretPin, PIN_LENGTH } from './pinGame';

test('generateSecretPin produces a 4-digit numeric string', () => {
  const pin = generateSecretPin(() => 0.42);
  assert.equal(pin.length, PIN_LENGTH);
  assert.match(pin, /^\d{4}$/);
  assert.equal(pin, '4444');
});

test('evaluatePinGuess marks exact, misplaced, and miss accurately without double-counting duplicates', () => {
  // Secret: 1123, Guess: 1211 -> index 0 exact (1), index 1 misplaced (2), index 2 misplaced (1), index 3 miss (second extra 1)
  const result = evaluatePinGuess('1211', '1123');
  assert.deepEqual(result.marks, ['exact', 'misplaced', 'misplaced', 'miss']);
  assert.equal(result.exactCount, 1);
  assert.equal(result.misplacedCount, 2);
  assert.equal(result.isSolved, false);
});

test('evaluatePinGuess detects solved PIN', () => {
  const result = evaluatePinGuess('4829', '4829');
  assert.deepEqual(result.marks, ['exact', 'exact', 'exact', 'exact']);
  assert.equal(result.exactCount, 4);
  assert.equal(result.misplacedCount, 0);
  assert.equal(result.isSolved, true);
});
