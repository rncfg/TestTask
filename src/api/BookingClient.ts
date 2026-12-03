import type { APIRequestContext, APIResponse } from '@playwright/test';
import { ADMIN } from './data';
import type { Booking } from './schemas';

type Credentials = { username: string; password: string };

/**
 * Thin client for restful-booker. Knows URLs, the auth cookie and which bookings it created;
 * it does not assert anything — tests do.
 */
export class BookingClient {
  /** Ids of bookings created through this client and not deleted yet (used for cleanup). */
  readonly created = new Set<number>();

  constructor(private readonly request: APIRequestContext) {}

  auth(credentials: Credentials = ADMIN): Promise<APIResponse> {
    return this.request.post('/auth', { data: credentials });
  }

  create(booking: Booking): Promise<APIResponse> {
    return this.createRaw(booking);
  }

  /** Sends any body as-is — for negative tests with missing fields or wrong types. */
  async createRaw(body: unknown): Promise<APIResponse> {
    const response = await this.request.post('/booking', { data: body });
    if (response.ok()) {
      // Remember the id for cleanup. A non-JSON 2xx body (e.g. an HTML page from a proxy) must not throw here:
      // the test should fail on its own status/schema assertion with a clear message instead.
      const body: unknown = await response.json().catch(() => undefined);
      const id = (body as { bookingid?: unknown } | undefined)?.bookingid;
      if (typeof id === 'number') this.created.add(id);
    }
    return response;
  }

  get(id: number): Promise<APIResponse> {
    return this.request.get(`/booking/${id}`);
  }

  list(filter: { firstname?: string; lastname?: string } = {}): Promise<APIResponse> {
    return this.request.get('/booking', { params: filter });
  }

  update(id: number, booking: Booking, token?: string): Promise<APIResponse> {
    return this.request.put(`/booking/${id}`, { data: booking, headers: this.authHeader(token) });
  }

  patch(id: number, changes: Partial<Booking>, token?: string): Promise<APIResponse> {
    return this.request.patch(`/booking/${id}`, { data: changes, headers: this.authHeader(token) });
  }

  async delete(id: number, token?: string): Promise<APIResponse> {
    const response = await this.request.delete(`/booking/${id}`, { headers: this.authHeader(token) });
    if (response.ok()) this.created.delete(id);
    return response;
  }

  private authHeader(token?: string): Record<string, string> {
    return token ? { Cookie: `token=${token}` } : {};
  }
}
