import { CATALOG } from '../../src/ui/data/catalog';
import { expect, test } from '../../src/ui/fixtures';
import type { SortOption } from '../../src/ui/pages/InventoryPage';
import { toCents } from '../../src/ui/utils/money';

type Product = (typeof CATALOG)[number];

const byName = (a: Product, b: Product) => a.name.localeCompare(b.name);
const byPrice = (a: Product, b: Product) => toCents(a.price) - toCents(b.price);

// Z→A goes first on purpose: A→Z is also the default order, so a page that ignores sorting would pass an A→Z
// check made right after opening the catalog. Checked right after Z→A, A→Z proves the list really re-orders.
// Ties ($15.99 twice) keep A→Z order in both price directions on the live site, so the full order is defined.
const sortCases: { option: SortOption; label: string; compare: (a: Product, b: Product) => number }[] = [
  { option: 'za', label: 'Name (Z to A)', compare: (a, b) => byName(b, a) },
  { option: 'az', label: 'Name (A to Z)', compare: byName },
  { option: 'lohi', label: 'Price (low to high)', compare: (a, b) => byPrice(a, b) || byName(a, b) },
  { option: 'hilo', label: 'Price (high to low)', compare: (a, b) => byPrice(b, a) || byName(a, b) },
];

test.describe('Sorting', () => {
  test('every sort option orders names and prices like the reference catalog', async ({ inventoryPage }) => {
    await inventoryPage.goto();

    for (const { option, label, compare } of sortCases) {
      await test.step(`sort by ${label}`, async () => {
        // Expected order comes from the reference catalog, not from the page itself.
        const expected = [...CATALOG].sort(compare);
        await inventoryPage.sortBy(option);

        await expect(inventoryPage.activeSortOption).toHaveText(label);
        // Names and prices are checked together, so a name/price mismatch after sorting is caught too.
        await expect(inventoryPage.itemNames).toHaveText(expected.map((p) => p.name));
        await expect(inventoryPage.itemPrices).toHaveText(expected.map((p) => p.price));
      });
    }
  });
});
