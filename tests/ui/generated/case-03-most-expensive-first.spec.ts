import { PRODUCT, priceOf } from '../../../src/ui/data/catalog';
import { expect, test } from '../../../src/ui/fixtures';

test('TC-03 Найдорожчий товар після сортування', { tag: '@generated' }, async ({ inventoryPage, header, cartPage }) => {
  await inventoryPage.goto();
  await expect(inventoryPage.title).toHaveText('Products');
  await expect(header.cartBadge).toBeHidden();

  await inventoryPage.sortBy('hilo');
  await expect(inventoryPage.activeSortOption).toHaveText('Price (high to low)');

  await expect(inventoryPage.itemNames.first()).toHaveText(PRODUCT.fleeceJacket);
  await expect(inventoryPage.itemPrices.first()).toHaveText(priceOf(PRODUCT.fleeceJacket));
  await expect(inventoryPage.itemNames.last()).toHaveText(PRODUCT.onesie);
  await expect(inventoryPage.itemPrices.last()).toHaveText(priceOf(PRODUCT.onesie));

  // The case asks for "the first product in the list", so click by position rather than by name.
  await inventoryPage.items.first().getByRole('button', { name: 'Add to cart' }).click();
  await expect(header.cartBadge).toHaveText('1');
  await expect(inventoryPage.itemButton(PRODUCT.fleeceJacket)).toHaveText('Remove');

  await header.openCart();
  await expect(cartPage.title).toHaveText('Your Cart');
  await expect(cartPage.itemNames).toHaveText([PRODUCT.fleeceJacket]);
  await expect(cartPage.itemPrices).toHaveText([priceOf(PRODUCT.fleeceJacket)]);
  await expect(cartPage.itemQuantities).toHaveText(['1']);
});
