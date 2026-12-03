import { ADMIN, buildBooking } from '../../src/api/data';
import { expect, test } from '../../src/api/fixtures';
import { BookingSchema, expectSchema } from '../../src/api/schemas';
import { expectKnownBug } from '../../src/shared/known-bug';

/**
 * Three of these negative cases hit product bugs (BUG-API-01, BUG-API-02, BUG-API-03 in README.md). Their status
 * checks pass only while the API answers with exactly the reported wrong status, and turn red once it is fixed or
 * anything else happens (src/shared/known-bug.ts). They check the status code only: the wrong status IS the bug.
 */
test.describe('Booking — negative', () => {
  test('wrong credentials do not issue a token and are answered with 401', { tag: '@known-bug' }, async ({ booker }) => {
    const response = await booker.auth({ username: ADMIN.username, password: 'wrong-password' });

    expectKnownBug({ id: 'BUG-API-01 — POST /auth answers 200 to bad credentials', correct: 401, buggy: 200 }, response.status());
    expect(await response.json(), 'no token for wrong credentials').not.toHaveProperty('token');
  });

  test('update without a token is rejected with 403 and changes nothing', async ({ booker, createBooking }) => {
    const { bookingid, booking } = await createBooking();

    const response = await booker.update(bookingid, buildBooking({ firstname: 'Hacker' }));

    expect(response.status()).toBe(403);
    const reread = await booker.get(bookingid);
    expect(expectSchema(BookingSchema, await reread.json())).toEqual(booking);
  });

  test('delete with an invalid token is rejected with 403 and the booking stays', async ({ booker, createBooking }) => {
    const { bookingid, booking } = await createBooking();

    const response = await booker.delete(bookingid, 'invalid-token');

    expect(response.status()).toBe(403);
    const reread = await booker.get(bookingid);
    expect(reread.status()).toBe(200);
    expect(expectSchema(BookingSchema, await reread.json())).toEqual(booking);
  });

  test('a booking without required fields is rejected with 400', { tag: '@known-bug' }, async ({ booker }) => {
    const response = await booker.createRaw({ firstname: 'OnlyFirstName' });

    expectKnownBug(
      { id: 'BUG-API-02 — POST /booking without required fields answers 500', correct: 400, buggy: 500 },
      response.status(),
    );
  });

  test('a booking whose checkout is before checkin is rejected with 400', { tag: '@known-bug' }, async ({ booker }) => {
    // If the API accepts it (the bug), the booker fixture deletes the created booking at teardown.
    const response = await booker.create(buildBooking({ bookingdates: { checkin: '2027-03-10', checkout: '2027-03-01' } }));

    expectKnownBug(
      { id: 'BUG-API-03 — POST /booking accepts checkout earlier than checkin', correct: 400, buggy: 200 },
      response.status(),
    );
  });
});
