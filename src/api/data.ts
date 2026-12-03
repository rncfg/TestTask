import { randomUUID } from 'node:crypto';
import type { Booking } from './schemas';

// Public credentials from the API docs; overridable via env.
export const ADMIN = {
  username: process.env.BOOKER_USERNAME ?? 'admin',
  password: process.env.BOOKER_PASSWORD ?? 'password123',
} as const;

/** A valid booking with a unique last name, so parallel tests never read each other's data. */
export function buildBooking(overrides: Partial<Booking> = {}): Booking {
  return {
    firstname: 'Aqa',
    lastname: `Test-${randomUUID().slice(0, 8)}`,
    totalprice: 150,
    depositpaid: true,
    bookingdates: { checkin: '2027-01-10', checkout: '2027-01-15' },
    additionalneeds: 'Breakfast',
    ...overrides,
  };
}
