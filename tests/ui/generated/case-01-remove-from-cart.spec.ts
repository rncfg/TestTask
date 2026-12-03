import { PRODUCT, priceOf } from '../../../src/ui/data/catalog';
import { expect, test } from '../../../src/ui/fixtures';

test('TC-01 Remove a product from the cart', { tag: '@generated' }, async ({ inventoryPage, header, cartPage }) => {
  await inventoryPage.goto();
  await expect(inventoryPage.title).toHaveText('Products');

  await inventoryPage.addToCart(PRODUCT.backpack);
  await inventoryPage.addToCart(PRODUCT.bikeLight);
  await expect(header.cartBadge).toHaveText('2');

  await header.openCart();
  // Cart rows reuse the catalog's data-test names, so first make sure the cart is really shown.
  await expect(cartPage.title).toHaveText('Your Cart');
  await expect(cartPage.itemNames).toHaveText([PRODUCT.backpack, PRODUCT.bikeLight]);

  await cartPage.remove(PRODUCT.backpack);

  await expect(cartPage.items).toHaveCount(1);
  await expect(cartPage.itemNames).toHaveText([PRODUCT.bikeLight]);
  await expect(cartPage.itemPrices).toHaveText([priceOf(PRODUCT.bikeLight)]);
  await expect(cartPage.itemQuantities).toHaveText(['1']);
  await expect(header.cartBadge).toHaveText('1');
});
