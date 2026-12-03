import { PASSWORD, USERS } from '../../src/ui/data/users';
import { expect, test } from '../../src/ui/fixtures';

// These tests are about authentication itself, so they start without the saved session.
test.use({ storageState: { cookies: [], origins: [] } });

test.describe('Login', () => {
  test('standard user logs in, lands on the catalog and can log out', async ({ page, loginPage, inventoryPage, header }) => {
    await loginPage.goto();
    await loginPage.login(USERS.standard, PASSWORD);

    await expect(page).toHaveURL(/\/inventory\.html$/);
    await expect(inventoryPage.title).toHaveText('Products');

    await header.logout();

    await expect(loginPage.loginButton).toBeVisible();
    await test.step('the catalog is closed again after logout', async () => {
      await inventoryPage.goto();
      await expect(loginPage.error).toHaveText(
        "Epic sadface: You can only access '/inventory.html' when you are logged in.",
      );
    });
  });
});

test.describe('Login — negative', () => {
  const invalidLogins = [
    { title: 'empty username', username: '', password: PASSWORD, error: 'Epic sadface: Username is required' },
    { title: 'empty password', username: USERS.standard, password: '', error: 'Epic sadface: Password is required' },
    {
      title: 'wrong password',
      username: USERS.standard,
      password: 'wrong_password',
      error: 'Epic sadface: Username and password do not match any user in this service',
    },
    {
      title: 'locked out user',
      username: USERS.lockedOut,
      password: PASSWORD,
      error: 'Epic sadface: Sorry, this user has been locked out.',
    },
  ];

  test('login is rejected with an exact error for invalid credentials', async ({ page, loginPage }) => {
    for (const { title, username, password, error } of invalidLogins) {
      await test.step(title, async () => {
        await loginPage.goto();
        await loginPage.login(username, password);

        await expect(loginPage.error).toHaveText(error);
        await expect(page).not.toHaveURL(/inventory\.html/);
      });
    }
  });

  test('protected pages redirect an anonymous visitor to login', async ({ page, loginPage, cartPage }) => {
    await cartPage.goto();

    await expect(loginPage.loginButton).toBeVisible();
    await expect(loginPage.error).toHaveText("Epic sadface: You can only access '/cart.html' when you are logged in.");
    await expect(page).not.toHaveURL(/cart\.html/);
  });
});
