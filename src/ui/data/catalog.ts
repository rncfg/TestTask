/**
 * Reference catalog of saucedemo (independent test oracle).
 * Sorting and price tests compare the UI against this list instead of against the UI itself,
 * so a page that does not sort at all cannot pass by "being equal to its own sorted copy".
 */
export const CATALOG = [
  { name: 'Sauce Labs Backpack', price: '$29.99' },
  { name: 'Sauce Labs Bike Light', price: '$9.99' },
  { name: 'Sauce Labs Bolt T-Shirt', price: '$15.99' },
  { name: 'Sauce Labs Fleece Jacket', price: '$49.99' },
  { name: 'Sauce Labs Onesie', price: '$7.99' },
  { name: 'Test.allTheThings() T-Shirt (Red)', price: '$15.99' },
] as const;

export type ProductName = (typeof CATALOG)[number]['name'];

export const PRODUCT = {
  backpack: 'Sauce Labs Backpack',
  bikeLight: 'Sauce Labs Bike Light',
  boltShirt: 'Sauce Labs Bolt T-Shirt',
  fleeceJacket: 'Sauce Labs Fleece Jacket',
  onesie: 'Sauce Labs Onesie',
} as const satisfies Record<string, ProductName>;

export function priceOf(name: ProductName): string {
  const product = CATALOG.find((p) => p.name === name);
  if (!product) throw new Error(`Unknown product: ${name}`);
  return product.price;
}

/** Sales tax applied on the checkout overview (observed rule of the demo shop: 8 %). */
export const TAX_RATE = 0.08;
