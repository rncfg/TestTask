import { buildBooking } from '../../src/api/data';
import { expect, test } from '../../src/api/fixtures';
import {
  AuthTokenSchema,
  BookingIdListSchema,
  BookingSchema,
  CreatedBookingSchema,
  expectSchema,
} from '../../src/api/schemas';

test.describe('Booking lifecycle', () => {
  test('auth → create → update → delete → booking is gone', async ({ booker }) => {
    // The client is used directly here (not the createBooking fixture): creation is the step under test.
    // The booker fixture still deletes the booking if the test fails half-way.
    const booking = buildBooking();
    let token = '';
    let id = 0;

    await test.step('POST /auth issues a token', async () => {
      const response = await booker.auth();
      expect(response.status()).toBe(200);
      token = expectSchema(AuthTokenSchema, await response.json()).token;
    });

    await test.step('POST /booking creates the booking and returns it with an id', async () => {
      const response = await booker.create(booking);
      expect(response.status()).toBe(200);
      expect(response.headers()['content-type']).toContain('application/json');
      const created = expectSchema(CreatedBookingSchema, await response.json());
      expect(created.booking).toEqual(booking);
      id = created.bookingid;
    });

    await test.step('GET /booking/{id} returns exactly what was created', async () => {
      const response = await booker.get(id);
      expect(response.status()).toBe(200);
      expect(response.headers()['content-type']).toContain('application/json');
      expect(expectSchema(BookingSchema, await response.json())).toEqual(booking);
    });

    const updated = buildBooking({
      firstname: 'Updated',
      lastname: booking.lastname,
      totalprice: 420,
      depositpaid: false,
      bookingdates: { checkin: '2027-02-01', checkout: '2027-02-07' },
      additionalneeds: 'Late checkout',
    });

    await test.step('PUT /booking/{id} with the token replaces the booking', async () => {
      const response = await booker.update(id, updated, token);
      expect(response.status()).toBe(200);
      expect(response.headers()['content-type']).toContain('application/json');
      expect(expectSchema(BookingSchema, await response.json())).toEqual(updated);
    });

    await test.step('GET /booking/{id} reflects the update', async () => {
      const response = await booker.get(id);
      expect(response.status()).toBe(200);
      expect(expectSchema(BookingSchema, await response.json())).toEqual(updated);
    });

    // Positive control for the final "search no longer finds it" check: the same query finds it now.
    const searchIds = async (): Promise<number[]> => {
      const search = await booker.list({ firstname: updated.firstname, lastname: updated.lastname });
      expect(search.status()).toBe(200);
      return expectSchema(BookingIdListSchema, await search.json()).map((b) => b.bookingid);
    };
    await test.step('search by name finds the booking before deletion', async () => {
      expect(await searchIds()).toContain(id);
    });

    await test.step('DELETE /booking/{id} with the token succeeds', async () => {
      const response = await booker.delete(id, token);
      // Success is any 2xx; the exact code (201 instead of 200/204) is reported as BUG-API-06.
      expect(response.ok(), `DELETE returned ${response.status()}`).toBe(true);
    });

    await test.step('the booking is gone: GET returns 404 and search no longer finds it', async () => {
      const response = await booker.get(id);
      expect(response.status()).toBe(404);
      expect(await searchIds()).not.toContain(id);
    });
  });

  test('PATCH changes only the fields that were sent', async ({ booker, token, createBooking }) => {
    const { bookingid, booking } = await createBooking();
    const changes = { totalprice: 999, additionalneeds: 'Airport transfer' };

    const response = await booker.patch(bookingid, changes, token);

    expect(response.status()).toBe(200);
    expect(expectSchema(BookingSchema, await response.json())).toEqual({ ...booking, ...changes });
    const reread = await booker.get(bookingid);
    expect(reread.status()).toBe(200);
    expect(expectSchema(BookingSchema, await reread.json())).toEqual({ ...booking, ...changes });
  });
});
