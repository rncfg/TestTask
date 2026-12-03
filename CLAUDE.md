# CLAUDE.md — instructions for the AI agent working in this repo

Test-automation project: UI tests for https://www.saucedemo.com and API tests for
https://restful-booker.herokuapp.com, written with Playwright + TypeScript and run in GitHub Actions.

## Commands

```bash
npm ci && npx playwright install --with-deps chromium   # first run
npm test                    # all projects (ui-setup → ui, api)
npm run test:ui             # UI only
npm run test:api            # API only
npm run typecheck           # tsc --noEmit, must be clean before you report "done"
npx playwright test <file> --repeat-each=5   # flake check for any test you add or change
npx playwright show-report  # HTML report
```

## Layout

- `src/ui/pages/` — Page Objects. One class per page; locators are readonly fields, actions are methods.
  Page Objects never assert business rules; tests do.
- `src/ui/fixtures.ts` — `test` extended with page-object fixtures. Specs import `test`/`expect` from here, not from `@playwright/test`.
- `src/api/` — `BookingClient` (the only place that knows URLs, headers and auth), zod schemas, data builders, fixtures.
- `tests/ui/`, `tests/api/` — specs. `tests/ui/auth.setup.ts` logs in once and saves `storageState`.
- `src/shared/known-bug.ts` — `expectKnownBug` for a check that hits a known product bug.
- `bonus/tc2pw/` — text test case → Playwright test generator (bonus task).

## Rules for writing tests

1. **Locators:** `getByTestId` (the site uses `data-test`, configured as `testIdAttribute`) or `getByRole` with a name.
   No CSS chains, no XPath, no `nth()` unless order is the thing under test.
2. **Waiting:** web-first assertions only (`await expect(locator).toHaveText(...)`). Never `page.waitForTimeout`,
   never `{ force: true }`, never sleep in API tests.
3. **Assertions check behaviour, not presence.** Sorting tests compare against an independently sorted copy;
   price tests recompute totals from item prices; API tests re-read the resource after every write
   (exception: a negative test that hits a known bug checks only the status code, because the wrong status is the bug).
4. **API responses are validated with zod schemas** from `src/api/schemas.ts` (shape), then by value.
5. **Test data is unique per test** (`buildBooking()` adds a random suffix) and every created booking is deleted
   by the `booker` fixture teardown, even when the test fails.
6. **Known product bugs:** every bug gets a bug report in README.md. A test gets added only if it is a negative or
   boundary scenario that hits the bug anyway and fits the scope (rule 10). Such a test keeps the *correct*
   expectation and gets `{ tag: '@known-bug' }`.
   It brings the product to a settled outcome with web-first assertions, then observes ONE value and calls
   `expectKnownBug({ id, correct, buggy }, observed)` from `src/shared/known-bug.ts`. `buggy` is the actual result
   from the bug report, `correct` the expected one; the ID matches README.md. The check passes only on the buggy value
   and fails on the correct value (bug fixed) or anything else (503, wrong path, broken locator).
   Never use plain `test.fail()`: it accepts *any* failure as "expected". Never parse Playwright's error messages or
   change `testInfo.expectedStatus`: that ties the tests to runner internals. After adding or changing such a
   test, confirm with `npx playwright test --grep @known-bug --reporter=json` that `unexpected` is 0, and that
   breaking something unrelated (e.g. the request path) turns it red.
7. **Isolation:** each test gets a fresh browser context from the saved storage state; no test depends on another
   test's order or leftovers. Login/negative-auth specs reset storage state with `test.use({ storageState: { cookies: [], origins: [] } })`.
8. **Credentials:** only the public demo credentials (`standard_user/secret_sauce`, `admin/password123`); read them from
   `process.env` with these defaults. Never commit tokens, `.env`, `.auth/`, reports or traces.
9. Keep specs readable: a test name states the expected behaviour; use `test.step` for multi-stage flows.
10. **Scope is set by the task:** 5–7 main UI tests and 2–3 negative/boundary UI tests, one API flow and 2–3 negative
    API cases, 2–3 generated examples for the bonus — 17 tests at the upper bounds. The whole suite may exceed that
    total by at most 25 %, i.e. 21 tests (the setup login is not counted). It is at 21 now: a new test replaces an
    existing one. One scenario is one test: its variants (sort options, invalid logins, empty fields) are
    `test.step`s, not separate tests. Anything else goes to "Що свідомо не покрито" in README.md with the task's
    limits as the reason.

## Definition of done for any change

- `npm run typecheck` is clean.
- The changed spec passes 5 times in a row (`--repeat-each=5`) and the full suite passes once.
- If you claim a product bug, reproduce it outside the test (curl or a fresh browser) and record it in README.md
  in the bug-report format: steps, expected, actual (the observed status code / text, verbatim), test reference.
  If the expected result is not backed by a spec, say it is an assumption.
- For any new check, prove it can fail: break the thing it guards (a no-op page-object method, an ignored filter)
  and see the test go red. A check that cannot fail is not a check.
- Tell the human what you changed and what you could not verify. Do not say "all green" without the run output.
