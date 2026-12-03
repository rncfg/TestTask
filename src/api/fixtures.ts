import { test as base, expect } from '@playwright/test';
import { BookingClient } from './BookingClient';
import { buildBooking } from './data';
import { AuthTokenSchema, type Booking, type CreatedBooking, CreatedBookingSchema, expectSchema } from './schemas';

interface ApiFixtures {
  /** Client bound to this test's request context. Every booking it creates is deleted at teardown. */
  booker: BookingClient;
  /** Valid auth token for admin. */
  token: string;
  /** Creates a booking through the API (asserted 200 + schema) and returns it. */
  createBooking: (overrides?: Partial<Booking>) => Promise<CreatedBooking>;
}

async function requestToken(booker: BookingClient): Promise<string> {
  const response = await booker.auth();
  expect(response.status(), 'POST /auth').toBe(200);
  return expectSchema(AuthTokenSchema, await response.json()).token;
}

export const test = base.extend<ApiFixtures>({
  booker: async ({ request }, use) => {
    const booker = new BookingClient(request);
    await use(booker);
    // Teardown runs even when the test failed half-way, so the shared public API is left clean.
    if (booker.created.size > 0) {
      const token = await requestToken(booker);
      for (const id of [...booker.created]) {
        const response = await booker.delete(id, token);
        expect.soft(response.ok(), `cleanup: DELETE /booking/${id} answered ${response.status()}`).toBe(true);
      }
    }
  },

  token: async ({ booker }, use) => {
    await use(await requestToken(booker));
  },

  createBooking: async ({ booker }, use) => {
    await use(async (overrides = {}) => {
      const response = await booker.create(buildBooking(overrides));
      expect(response.status(), 'POST /booking').toBe(200);
      return expectSchema(CreatedBookingSchema, await response.json());
    });
  },
});

export { expect };
