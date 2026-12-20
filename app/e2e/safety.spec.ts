// This Source Code Form is subject to the terms of the Mozilla Public License, v. 2.0. If a copy of the MPL was not distributed with this file, You can obtain one at https://mozilla.org/MPL/2.0/.
// Data safety: projects must never get lost (docs/storage.md).
import { expect, test } from '@playwright/test';
import { createProject, trackErrors } from './helpers';

test('a deleted project can be brought back with its cards', async ({ page }) => {
  const errors = trackErrors(page);
  await createProject(page, 'Keep me', 'general');
  const fields = page.locator('form textarea');
  await fields.nth(0).fill('Herz');
  await fields.nth(1).fill('heart');
  await page.getByRole('button', { name: /^Add/ }).click();
  await page.getByRole('button', { name: 'Done, back to the overview' }).click();
  await expect(page.getByText('1 card', { exact: false }).first()).toBeVisible();

  page.on('dialog', (d) => void d.accept());
  await page.goto('./#/settings');
  const item = page.locator('#storage li', { hasText: 'Keep me' });
  await item.getByRole('button', { name: 'Delete' }).click();
  await expect(page.locator('#storage li', { hasText: 'Keep me' }).getByRole('button', { name: 'Bring back' })).toBeVisible();

  await page.locator('#storage li', { hasText: 'Keep me' }).getByRole('button', { name: 'Bring back' }).click();
  await expect(page.getByText('"Keep me" is back in your library.')).toBeVisible();
  await page.goto('./');
  await page.getByRole('link', { name: /Keep me/ }).first().click();
  await expect(page.locator('.notes li')).toHaveCount(1);
  expect(errors).toEqual([]);
});

test('two tabs never drop each other\'s projects from the library', async ({ page, context }) => {
  const errors = trackErrors(page);
  await page.goto('./');
  const other = await context.newPage();
  await createProject(other, 'From tab two', 'general');
  // The first tab learns about it without a reload …
  await expect(page.getByText('From tab two').first()).toBeVisible();
  // … and its own changes keep it in the list.
  await createProject(page, 'From tab one', 'general');
  await other.goto('./');
  await other.reload();
  await expect(other.getByText('From tab one').first()).toBeVisible();
  await expect(other.getByText('From tab two').first()).toBeVisible();
  expect(errors).toEqual([]);
});
