import { expect } from '@playwright/test';
import { z } from 'zod';

/** Booking as documented in https://restful-booker.herokuapp.com/apidoc (dates are YYYY-MM-DD). */
export const BookingSchema = z.strictObject({
  firstname: z.string(),
  lastname: z.string(),
  totalprice: z.number(),
  depositpaid: z.boolean(),
  bookingdates: z.strictObject({
    checkin: z.iso.date(),
    checkout: z.iso.date(),
  }),
  additionalneeds: z.string().optional(),
});

export const CreatedBookingSchema = z.strictObject({
  bookingid: z.number().int().positive(),
  booking: BookingSchema,
});

export const AuthTokenSchema = z.strictObject({ token: z.string().min(1) });

export const BookingIdListSchema = z.array(z.strictObject({ bookingid: z.number().int().positive() }));

export type Booking = z.infer<typeof BookingSchema>;
export type CreatedBooking = z.infer<typeof CreatedBookingSchema>;

/** Validates `data` against `schema` with a readable diff on failure and returns it typed. */
export function expectSchema<T extends z.ZodType>(schema: T, data: unknown): z.infer<T> {
  const result = schema.safeParse(data);
  expect(result.success, result.success ? '' : `Response does not match schema:\n${z.prettifyError(result.error)}`).toBe(true);
  return result.data as z.infer<T>;
}
