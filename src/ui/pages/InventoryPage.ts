import type { Locator, Page } from '@playwright/test';
import { rowByProductName } from '../utils/text';

export type SortOption = 'az' | 'za' | 'lohi' | 'hilo';

export class InventoryPage {
  readonly title: Locator;
  readonly items: Locator;
  readonly itemNames: Locator;
  readonly itemPrices: Locator;
  readonly sortSelect: Locator;
  readonly activeSortOption: Locator;

  constructor(private readonly page: Page) {
    this.title = page.getByTestId('title');
    this.items = page.getByTestId('inventory-item');
    this.itemNames = page.getByTestId('inventory-item-name');
    this.itemPrices = page.getByTestId('inventory-item-price');
    this.sortSelect = page.getByTestId('product-sort-container');
    this.activeSortOption = page.getByTestId('active-option');
  }

  async goto(): Promise<void> {
    await this.page.goto('/inventory.html');
  }

  /** The catalog card of one product, matched by its exact name. */
  item(name: string): Locator {
    return rowByProductName(this.page, this.items, name);
  }

  /**
   * The Add to cart / Remove button of a product card.
   * Filtered by name on purpose: the card's image and title links also carry role="button".
   */
  itemButton(name: string): Locator {
    return this.item(name).getByRole('button', { name: /^(Add to cart|Remove)$/ });
  }

  async addToCart(name: string): Promise<void> {
    await this.item(name).getByRole('button', { name: 'Add to cart' }).click();
  }

  async openProduct(name: string): Promise<void> {
    await this.item(name).getByTestId('inventory-item-name').click();
  }

  async sortBy(option: SortOption): Promise<void> {
    await this.sortSelect.selectOption(option);
  }
}
