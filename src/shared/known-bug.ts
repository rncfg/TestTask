import { inspect, isDeepStrictEqual } from 'node:util';
import { test } from '@playwright/test';

/**
 * Pins a known product bug with plain values instead of an "expected failure".
 *
 * A test that hits a bug observes ONE value — a status code, a URL path — and compares it with the two values
 * written in the bug report:
 *
 *   observed equals `buggy`    → the bug still reproduces: the check passes and the test gets a `known-bug` annotation;
 *   observed equals `correct`  → the bug is fixed: the test FAILS with "no longer reproduces";
 *   anything else              → the test FAILS: a 503 from the demo server, a wrong path, a half-done fix.
 *
 * Why not `test.fail()`: it accepts ANY failure as "expected" — a broken locator or a typo in a URL included.
 * Matching the text of Playwright's error messages would fix that, but ties the tests to the message format.
 * This helper uses only value comparison and a thrown Error, so a Playwright upgrade cannot change what it accepts.
 */
export interface KnownBug<T> {
  /** Bug id and short title, as in README.md ("Знайдені баги"). */
  id: string;
  /** What the product should do (the "expected result" of the bug report). */
  correct: T;
  /** What the product does because of the bug (the "actual result"). */
  buggy: T;
}

const show = (value: unknown): string => inspect(value, { breakLength: Infinity });

export function expectKnownBug<T>(bug: KnownBug<T>, observed: T): void {
  if (isDeepStrictEqual(observed, bug.buggy)) {
    test.info().annotations.push({ type: 'known-bug', description: `${bug.id} — still reproduces: ${show(observed)}` });
    return;
  }
  if (isDeepStrictEqual(observed, bug.correct)) {
    throw new Error(
      `${bug.id} no longer reproduces: observed ${show(observed)}, which is the correct behaviour. ` +
        'Re-check the bug, update README.md and turn this check into a regular assertion.',
    );
  }
  throw new Error(
    `${bug.id}: observed ${show(observed)} — neither the known bug (${show(bug.buggy)}) nor the correct behaviour ` +
      `(${show(bug.correct)}). The product changed (a partial fix, a new failure) or the test/environment is broken.`,
  );
}
