# TC-01 Remove a product from the cart

Preconditions: the user is logged in as standard_user, the cart is empty.

Steps:
1. Open the catalog.
2. Add "Sauce Labs Backpack" and "Sauce Labs Bike Light" to the cart.
3. Open the cart.
4. Click "Remove" next to "Sauce Labs Backpack".

Expected result:
- The cart contains only "Sauce Labs Bike Light" with price $9.99 and quantity 1.
- The cart badge in the header shows 1.
