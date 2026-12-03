import { PRODUCT, priceOf } from '../../../src/ui/data/catalog';
import { CUSTOMER } from '../../../src/ui/data/users';
import { expect, test } from '../../../src/ui/fixtures';

test(
  'TC-02 Скасування замовлення на кроці Overview',
  { tag: '@generated' },
  async ({ inventoryPage, header, cartPage, checkoutInfoPage, checkoutOverviewPage }) => {
    await inventoryPage.goto();
    await expect(inventoryPage.title).toHaveText('Products');
    await expect(header.cartBadge).toBeHidden();

    // 1. Add the Fleece Jacket to the cart.
    await inventoryPage.addToCart(PRODUCT.fleeceJacket);
    await expect(header.cartBadge).toHaveText('1');

    // 2. Open the cart and start the checkout.
    await header.openCart();
    await expect(cartPage.title).toHaveText('Your Cart');
    await cartPage.checkout();

    // 3. Fill in the customer info and continue.
    await expect(checkoutInfoPage.title).toHaveText('Checkout: Your Information');
    await checkoutInfoPage.submit(CUSTOMER);

    // 4. Cancel on the overview step.
    await expect(checkoutOverviewPage.title).toHaveText('Checkout: Overview');
    await expect(checkoutOverviewPage.itemNames).toHaveText([PRODUCT.fleeceJacket]);
    await checkoutOverviewPage.cancelButton.click();

    // The catalog is shown.
    await expect(inventoryPage.title).toHaveText('Products');

    // The product is still in the cart.
    await expect(header.cartBadge).toHaveText('1');
    await expect(inventoryPage.itemButton(PRODUCT.fleeceJacket)).toHaveText('Remove');

    await header.openCart();
    await expect(cartPage.title).toHaveText('Your Cart');
    await expect(cartPage.itemNames).toHaveText([PRODUCT.fleeceJacket]);
    await expect(cartPage.itemPrices).toHaveText([priceOf(PRODUCT.fleeceJacket)]);
    await expect(cartPage.itemQuantities).toHaveText(['1']);
  },
);
