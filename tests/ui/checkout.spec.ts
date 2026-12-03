import { expectKnownBug } from '../../src/shared/known-bug';
import { PRODUCT, TAX_RATE, priceOf } from '../../src/ui/data/catalog';
import { CUSTOMER } from '../../src/ui/data/users';
import { expect, test } from '../../src/ui/fixtures';
import { formatUsd, toCents } from '../../src/ui/utils/money';

test.describe('Checkout', () => {
  test('user buys three products and the overview totals are calculated correctly', async ({
    inventoryPage,
    header,
    cartPage,
    checkoutInfoPage,
    checkoutOverviewPage,
    checkoutCompletePage,
  }) => {
    const products = [PRODUCT.backpack, PRODUCT.fleeceJacket, PRODUCT.onesie];
    // Expected money values are computed from the reference catalog, independently of the page.
    const subtotal = products.reduce((sum, p) => sum + toCents(priceOf(p)), 0);
    const tax = Math.round(subtotal * TAX_RATE);

    await inventoryPage.goto();
    for (const product of products) await inventoryPage.addToCart(product);
    await expect(header.cartBadge).toHaveText(String(products.length));

    await header.openCart();
    await cartPage.checkout();
    await expect(checkoutInfoPage.title).toHaveText('Checkout: Your Information');
    await checkoutInfoPage.submit(CUSTOMER);

    await test.step('overview lists the products and correct totals', async () => {
      await expect(checkoutOverviewPage.title).toHaveText('Checkout: Overview');
      await expect(checkoutOverviewPage.itemNames).toHaveText(products);
      await expect(checkoutOverviewPage.itemPrices).toHaveText(products.map(priceOf));
      await expect(checkoutOverviewPage.subtotal).toHaveText(`Item total: ${formatUsd(subtotal)}`);
      await expect(checkoutOverviewPage.tax).toHaveText(`Tax: ${formatUsd(tax)}`);
      await expect(checkoutOverviewPage.total).toHaveText(`Total: ${formatUsd(subtotal + tax)}`);
    });

    await checkoutOverviewPage.finish();

    await expect(checkoutCompletePage.title).toHaveText('Checkout: Complete!');
    await expect(checkoutCompletePage.header).toHaveText('Thank you for your order!');
    await expect(header.cartBadge).toBeHidden();

    await checkoutCompletePage.backHomeButton.click();
    await expect(inventoryPage.title).toHaveText('Products');
    await expect(inventoryPage.itemButton(PRODUCT.backpack)).toHaveText('Add to cart');
  });
});

test.describe('Checkout — negative and boundary', () => {
  const missingFieldCases = [
    { title: 'without first name', info: { ...CUSTOMER, firstName: '' }, error: 'Error: First Name is required' },
    { title: 'without last name', info: { ...CUSTOMER, lastName: '' }, error: 'Error: Last Name is required' },
    { title: 'without postal code', info: { ...CUSTOMER, postalCode: '' }, error: 'Error: Postal Code is required' },
  ];

  test('checkout does not continue while a required field is empty', async ({
    page,
    inventoryPage,
    header,
    cartPage,
    checkoutInfoPage,
  }) => {
    await inventoryPage.goto();
    await inventoryPage.addToCart(PRODUCT.boltShirt);
    await header.openCart();
    await cartPage.checkout();

    // submit() fills all three fields every time, so each step leaves exactly one of them empty.
    for (const { title, info, error } of missingFieldCases) {
      await test.step(title, async () => {
        await checkoutInfoPage.submit(info);

        await expect(checkoutInfoPage.error).toHaveText(error);
        await expect(page).toHaveURL(/\/checkout-step-one\.html$/);
      });
    }
  });

  // Boundary case that hits BUG-UI-01 (README.md): passes only while the product shows exactly the reported
  // behaviour, and turns red once it is fixed or anything else happens (src/shared/known-bug.ts).
  test('an order cannot be placed with an empty cart', { tag: '@known-bug' }, async ({
    page,
    cartPage,
    checkoutInfoPage,
    checkoutOverviewPage,
  }) => {
    await cartPage.goto();
    await expect(cartPage.items).toHaveCount(0);

    // If a fix disables the Checkout button, this click times out and the test turns red — re-check the bug then.
    await cartPage.checkout();
    await checkoutInfoPage.submit(CUSTOMER);

    // Wait until the submit has visibly been handled — the overview (bug) or an error on step one (fix) —
    // so the URL below is the outcome, not a page that is still loading.
    await expect(checkoutOverviewPage.title.filter({ hasText: 'Checkout: Overview' }).or(checkoutInfoPage.error)).toBeVisible();
    expectKnownBug(
      { id: 'BUG-UI-01 — checkout completes with an empty cart', correct: '/checkout-step-one.html', buggy: '/checkout-step-two.html' },
      new URL(page.url()).pathname,
    );
  });
});
