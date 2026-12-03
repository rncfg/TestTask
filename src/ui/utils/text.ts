import type { Locator, Page } from '@playwright/test';

/** Regex that matches the whole text exactly (for `filter({ hasText })`, which is substring-based). */
export function exactText(text: string): RegExp {
  return new RegExp(`^${text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`);
}

/**
 * The product row/card among `rows` whose `inventory-item-name` is exactly `name`.
 * Catalog cards, cart rows and checkout rows all share these data-test names.
 */
export function rowByProductName(page: Page, rows: Locator, name: string): Locator {
  return rows.filter({ has: page.getByTestId('inventory-item-name').filter({ hasText: exactText(name) }) });
}
