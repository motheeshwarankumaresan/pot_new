export type DigitMatch = 'exact' | 'misplaced' | 'miss';

export interface PinEvaluation {
  guess: string;
  marks: DigitMatch[];
  exactCount: number;
  misplacedCount: number;
  isSolved: boolean;
}

export const PIN_LENGTH = 4;
export const MAX_ATTEMPTS = 6;

/**
 * Generates a 4-digit PIN string (digits 0-9, allowing repeats or distinct via random).
 */
export function generateSecretPin(rng: () => number = Math.random): string {
  let pin = '';
  for (let i = 0; i < PIN_LENGTH; i++) {
    pin += Math.floor(rng() * 10).toString();
  }
  return pin;
}

/**
 * Evaluates a 4-digit guess against the secret PIN using exact Mastermind/Wordle duplicate handling.
 */
export function evaluatePinGuess(guess: string, secret: string): PinEvaluation {
  if (!/^\d{4}$/.test(guess) || !/^\d{4}$/.test(secret)) {
    throw new Error('Both guess and secret must be 4-digit strings');
  }

  const marks: DigitMatch[] = Array(PIN_LENGTH).fill('miss');
  const remainingSecretCounts: Record<string, number> = {};

  let exactCount = 0;
  let misplacedCount = 0;

  // First pass: exact position matches
  for (let i = 0; i < PIN_LENGTH; i++) {
    if (guess[i] === secret[i]) {
      marks[i] = 'exact';
      exactCount++;
    } else {
      const ch = secret[i];
      remainingSecretCounts[ch] = (remainingSecretCounts[ch] || 0) + 1;
    }
  }

  // Second pass: misplaced digits respecting remaining frequencies
  for (let i = 0; i < PIN_LENGTH; i++) {
    if (marks[i] === 'exact') continue;
    const ch = guess[i];
    if ((remainingSecretCounts[ch] || 0) > 0) {
      marks[i] = 'misplaced';
      remainingSecretCounts[ch]--;
      misplacedCount++;
    }
  }

  return {
    guess,
    marks,
    exactCount,
    misplacedCount,
    isSolved: exactCount === PIN_LENGTH,
  };
}
