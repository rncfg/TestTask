// Public demo credentials printed on the saucedemo login page; overridable via env.
export const PASSWORD = process.env.SAUCE_PASSWORD ?? 'secret_sauce';

export const USERS = {
  standard: process.env.SAUCE_USERNAME ?? 'standard_user',
  lockedOut: 'locked_out_user',
} as const;

/** Where `tests/ui/auth.setup.ts` saves the logged-in session reused by the `ui` project. */
export const STORAGE_STATE = '.auth/standard_user.json';

export const CUSTOMER = { firstName: 'Olena', lastName: 'Tester', postalCode: '01001' } as const;
