import { PASSWORD, STORAGE_STATE, USERS } from '../../src/ui/data/users';
import { expect, test as setup } from '../../src/ui/fixtures';

setup('log in as standard_user and save the session', async ({ page, loginPage, inventoryPage }) => {
  await loginPage.goto();
  await loginPage.login(USERS.standard, PASSWORD);

  await expect(page).toHaveURL(/\/inventory\.html$/);
  await expect(inventoryPage.title).toHaveText('Products');

  await page.context().storageState({ path: STORAGE_STATE });
});
