import { test, expect } from '@playwright/test';
import { once } from 'node:events';
import { createApp } from '../src/server.js';

for (const width of [390, 1280]) {
  test('track an issue at ' + width + 'px', async ({ page }) => {
    const server = createApp().listen(0, '127.0.0.1');
    try {
      await once(server, 'listening');
      await page.setViewportSize({ width, height: 850 });
      await page.goto('http://127.0.0.1:' + server.address().port);
      await expect(page.getByText('0 of 0 done')).toBeVisible();
      await page.getByRole('button', { name: /New issue/ }).click();
      await page.getByLabel('Title').fill('Test mobile checkout');
      await page.getByLabel('Priority', { exact: true }).selectOption('High');
      await page.getByText('Save issue').click();
      const card = page.getByRole('button', { name: /Test mobile checkout/ });
      await expect(card).toContainText('High');
      await page.getByLabel('Filter by priority').selectOption('Low');
      await expect(card).toHaveCount(0);
      await page.getByLabel('Filter by priority').selectOption('High');
      await card.click();
      await page.getByLabel('Status').selectOption('Done');
      await page.getByText('Save issue').click();
      await expect(page.getByText('1 of 1 done')).toBeVisible();
      await page.reload();
      await expect(page.getByText('1 of 1 done')).toBeVisible();
      expect(await page.evaluate(() => document.body.scrollWidth)).toBeLessThanOrEqual(width);
      await card.click();
      page.once('dialog', dialog => dialog.accept());
      await page.getByText('Delete').click();
      await expect(page.getByText('0 of 0 done')).toBeVisible();
    } finally {
      server.close();
    }
  });
}
