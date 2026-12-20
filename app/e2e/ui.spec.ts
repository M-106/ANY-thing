// This Source Code Form is subject to the terms of the Mozilla Public License, v. 2.0. If a copy of the MPL was not distributed with this file, You can obtain one at https://mozilla.org/MPL/2.0/.
import { expect, test } from '@playwright/test';
import { createProject, trackErrors } from './helpers';

test('app language can be switched and is remembered', async ({ page }) => {
  const errors = trackErrors(page);
  await page.goto('./#/settings');
  await expect(page.getByRole('heading', { name: 'Settings', level: 1 })).toBeVisible();
  await page.getByRole('radio', { name: 'Deutsch' }).click();
  await expect(page.getByRole('heading', { name: 'Einstellungen', level: 1 })).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('lang', 'de');
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Einstellungen', level: 1 })).toBeVisible();
  await page.getByRole('radio', { name: '中文' }).click();
  await expect(page.getByRole('heading', { name: '设置', level: 1 })).toBeVisible();
  await page.getByRole('radio', { name: '自动' }).click();
  await expect(page.getByRole('heading', { name: 'Settings', level: 1 })).toBeVisible();
  expect(errors).toEqual([]);
});

test('storage overview lists projects with their place and size', async ({ page }) => {
  const errors = trackErrors(page);
  await createProject(page, 'Storage test', 'general');
  await page.goto('./#/settings');
  const item = page.locator('#storage li', { hasText: 'Storage test' });
  await expect(item).toContainText('In this browser');
  await expect(item).toContainText(/Project \d/);
  await expect(item.getByRole('button', { name: 'Export' })).toBeVisible();
  expect(errors).toEqual([]);
});

test('guide opens at a topic and new projects recommend the browser', async ({ page }) => {
  const errors = trackErrors(page);
  await page.goto('./#/help/devices');
  await expect(page.getByRole('heading', { name: 'Moving to another device or sharing' })).toBeVisible();
  await page.goto('./#/new');
  await expect(page.locator('label.loc', { hasText: 'In this browser' })).toContainText('Recommended');
  expect(errors).toEqual([]);
});
