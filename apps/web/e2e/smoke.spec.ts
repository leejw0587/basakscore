import { expect, test } from '@playwright/test';

test('헤더에 바삭점수가 보인다', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByText('바삭점수', { exact: true })).toBeVisible();
  await expect(page.getByText('CRISP v1.0')).toBeVisible();
});
