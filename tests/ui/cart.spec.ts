import { PRODUCT, priceOf } from '../../src/ui/data/catalog';
import { expect, test } from '../../src/ui/fixtures';

test.describe('Cart', () => {
  test('adding and removing products updates the badge, the buttons and the cart', async ({
    inventoryPage,
    header,
    cartPage,
  }) => {
    await inventoryPage.goto();
    await expect(header.cartBadge).toBeHidden();

    await inventoryPage.addToCart(PRODUCT.backpack);
    await inventoryPage.addToCart(PRODUCT.bikeLight);

    await expect(header.cartBadge).toHaveText('2');
    await expect(inventoryPage.itemButton(PRODUCT.backpack)).toHaveText('Remove');
    await expect(inventoryPage.itemButton(PRODUCT.bikeLight)).toHaveText('Remove');

    await header.openCart();
    await expect(cartPage.title).toHaveText('Your Cart');
    await expect(cartPage.itemNames).toHaveText([PRODUCT.backpack, PRODUCT.bikeLight]);
    await expect(cartPage.itemPrices).toHaveText([priceOf(PRODUCT.backpack), priceOf(PRODUCT.bikeLight)]);
    await expect(cartPage.itemQuantities).toHaveText(['1', '1']);

    await cartPage.remove(PRODUCT.bikeLight);
    await expect(cartPage.itemNames).toHaveText([PRODUCT.backpack]);
    await expect(header.cartBadge).toHaveText('1');

    await cartPage.continueShoppingButton.click();
    // Cart rows reuse the catalog's data-test names, so first make sure the catalog is really shown.
    await expect(inventoryPage.title).toHaveText('Products');
    await expect(inventoryPage.itemButton(PRODUCT.backpack)).toHaveText('Remove');
    await expect(inventoryPage.itemButton(PRODUCT.bikeLight)).toHaveText('Add to cart');
  });

  test('cart contents survive a page reload and navigation', async ({ page, inventoryPage, productPage, header, cartPage }) => {
    await inventoryPage.goto();
    await inventoryPage.openProduct(PRODUCT.onesie);
    await productPage.addToCartButton.click();
    await expect(productPage.removeButton).toBeVisible();
    await expect(header.cartBadge).toHaveText('1');

    await page.reload();
    await expect(header.cartBadge).toHaveText('1');
    await expect(productPage.removeButton).toBeVisible();

    await header.openCart();
    // The product page also shows "Sauce Labs Onesie" under the same data-test, so wait for the cart first.
    await expect(cartPage.title).toHaveText('Your Cart');
    await expect(cartPage.itemNames).toHaveText([PRODUCT.onesie]);
  });
});
