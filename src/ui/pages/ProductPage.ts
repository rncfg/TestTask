import type { Locator, Page } from '@playwright/test';

export class ProductPage {
  readonly name: Locator;
  readonly description: Locator;
  readonly price: Locator;
  readonly addToCartButton: Locator;
  readonly removeButton: Locator;
  readonly backButton: Locator;
  private readonly details: Locator;

  constructor(page: Page) {
    // saucedemo is an SPA: right after a click the URL already points here while the catalog DOM is
    // still rendered, and the catalog reuses the same data-test names. The details buttons have exact
    // ids "add-to-cart"/"remove" (catalog ones carry a product suffix), so everything is scoped to the
    // details card that contains them — locators then wait for this page instead of hitting 6 catalog cards.
    this.addToCartButton = page.getByTestId('add-to-cart');
    this.removeButton = page.getByTestId('remove');
    this.details = page.getByTestId('inventory-item').filter({ has: this.addToCartButton.or(this.removeButton) });
    this.name = this.details.getByTestId('inventory-item-name');
    this.description = this.details.getByTestId('inventory-item-desc');
    this.price = this.details.getByTestId('inventory-item-price');
    this.backButton = page.getByTestId('back-to-products');
  }

  /** Product photo inside the details card; its alt text is the product name. */
  image(productName: string): Locator {
    return this.details.getByRole('img', { name: productName, exact: true });
  }
}
