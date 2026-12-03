import { CATALOG, PRODUCT, priceOf } from '../../src/ui/data/catalog';
import { expect, test } from '../../src/ui/fixtures';

test.describe('Catalog', () => {
  test('lists all 6 products with name, description, price, image and an Add to cart button', async ({ inventoryPage }) => {
    await inventoryPage.goto();

    await expect(inventoryPage.title).toHaveText('Products');
    // Default order is "Name (A to Z)", so the reference list is already in display order.
    await expect(inventoryPage.itemNames).toHaveText(CATALOG.map((p) => p.name));
    await expect(inventoryPage.itemPrices).toHaveText(CATALOG.map((p) => p.price));

    for (const { name } of CATALOG) {
      const card = inventoryPage.item(name);
      await expect(card.getByTestId('inventory-item-desc'), `${name}: description`).not.toBeEmpty();
      await expect(card.getByRole('img', { name, exact: true }), `${name}: image`).toBeVisible();
      await expect(inventoryPage.itemButton(name), `${name}: button`).toHaveText('Add to cart');
    }
  });

  test('product details page matches its catalog card', async ({ page, inventoryPage, productPage }) => {
    const name = PRODUCT.boltShirt;
    await inventoryPage.goto();
    const description = await inventoryPage.item(name).getByTestId('inventory-item-desc').innerText();

    await inventoryPage.openProduct(name);

    await expect(page).toHaveURL(/\/inventory-item\.html\?id=\d+$/);
    await expect(productPage.name).toHaveText(name);
    await expect(productPage.price).toHaveText(priceOf(name));
    await expect(productPage.description).toHaveText(description);
    await expect(productPage.image(name)).toBeVisible();

    await productPage.backButton.click();
    await expect(inventoryPage.title).toHaveText('Products');
  });
});
