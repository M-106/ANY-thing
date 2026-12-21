// This Source Code Form is subject to the terms of the Mozilla Public License, v. 2.0. If a copy of the MPL was not distributed with this file, You can obtain one at https://mozilla.org/MPL/2.0/.
import { spawn } from 'node:child_process';
import { expect, test } from '@playwright/test';
import { createProject, projectId, trackErrors } from './helpers';

test.describe.configure({ mode: 'parallel' });

test('general project: add cards, review, keep progress after reload', async ({ page }) => {
  const errors = trackErrors(page);
  await createProject(page, 'Anatomie', 'general');
  const id = projectId(page);

  // The general preset offers only front/back note types, no Language type.
  const types = page.getByRole('radiogroup', { name: 'Note type' });
  await expect(types.getByRole('radio')).toHaveText(['Basic', 'Basic + reverse', 'Type the answer']);

  for (const [front, back] of [['Herz', 'heart'], ['Lunge', 'lung']]) {
    const fields = page.locator('form textarea');
    await fields.nth(0).fill(front);
    await fields.nth(1).fill(back);
    await page.getByRole('button', { name: /^Add/ }).click();
    await page.getByRole('button', { name: 'Add another card' }).click();
    await expect(fields.nth(0)).toHaveValue('');
  }

  await page.goto(`./#/p/${id}`);
  await expect(page.getByText('2 cards')).toBeVisible();
  // A general project has no reader.
  await expect(page.getByRole('link', { name: /^Read/ })).toHaveCount(0);

  await page.goto(`./#/p/${id}/review`);
  for (let i = 0; i < 2; i++) {
    await page.getByRole('button', { name: 'Show answer' }).click();
    await page.getByRole('button', { name: /^Good,/ }).click();
  }
  // The next card shows once the answer is stored (learning cards come back soon).
  await expect(page.getByRole('button', { name: 'Show answer' })).toBeVisible();

  // Reviews survive a reload (autosave or crash journal).
  await page.reload();
  await page.goto(`./#/p/${id}`);
  await expect(page.getByText('2 reviews')).toBeVisible();
  expect(errors).toEqual([]);
});

test('the app opens offline after the first visit', async ({ browser }) => {
  test.setTimeout(120_000);
  // A server of its own that the test can switch off: Playwright's network emulation
  // bypasses service workers, so only a real outage shows whether the cache works.
  const port = 4175;
  const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--host', '127.0.0.1', '--port', String(port), '--strictPort', '--bypass-lock'], { stdio: 'ignore', cwd: process.cwd() });
  try {
    const url = `http://127.0.0.1:${port}/`;
    // Starting a server takes longer while the other tests run in parallel.
    await expect.poll(() => fetch(url).then((r) => r.ok, () => false), { timeout: 60_000 }).toBe(true);
    const context = await browser.newContext();
    const page = await context.newPage();
    await page.goto(url);
    await expect(page.getByRole('navigation', { name: 'Main' })).toBeVisible();
    // Installed and active (the cache is complete then) and in control of the page.
    // (waitForFunction would take the returned promise itself as "true": poll instead.)
    await expect
      .poll(
        () =>
          page.evaluate(async () => {
            const reg = await navigator.serviceWorker.getRegistration();
            return reg?.active?.state === 'activated' && !!navigator.serviceWorker.controller;
          }),
        { timeout: 30_000 },
      )
      .toBe(true);
    server.kill();
    await expect.poll(() => fetch(url).then(() => true, () => false)).toBe(false);
    // Open the app again, as after closing the tab (a reload may skip the service worker).
    await page.goto(url);
    await expect(page.getByRole('navigation', { name: 'Main' })).toBeVisible();
    await expect(page.getByRole('link', { name: /New project/ }).first()).toBeVisible();
    await context.close();
  } finally {
    server.kill();
  }
});

test('the licence notices open as text, also with the service worker active', async ({ page }) => {
  await page.goto('./');
  await expect
    .poll(() => page.evaluate(async () => !!navigator.serviceWorker.controller), { timeout: 30_000 })
    .toBe(true);
  await page.goto('./licenses.txt');
  await expect(page.locator('body')).toContainText('third-party notices');
  await expect(page.locator('body')).toContainText('svelte');
  await expect(page.locator('body')).toContainText('fsrs');
});

test('a broken link shows "not found" instead of crashing', async ({ page }) => {
  const errors = trackErrors(page);
  await page.goto('./#/p/%E0');
  await expect(page.getByRole('navigation', { name: 'Main' })).toBeVisible();
  expect(errors).toEqual([]);
});

test('a card can be skipped without a rating and shown again with ←', async ({ page }) => {
  const errors = trackErrors(page);
  await createProject(page, 'Skippen', 'general');
  const id = projectId(page);
  for (const [front, back] of [['Eins', 'one'], ['Zwei', 'two']]) {
    const fields = page.locator('form textarea');
    await fields.nth(0).fill(front);
    await fields.nth(1).fill(back);
    await page.getByRole('button', { name: /^Add/ }).click();
    await page.getByRole('button', { name: 'Add another card' }).click();
    await expect(fields.nth(0)).toHaveValue('');
  }
  await page.goto(`./#/p/${id}/review`);
  const front = page.locator('article.card');
  await expect(front).toContainText(/Eins|Zwei/);
  const first = (await front.textContent())!.includes('Eins') ? 'Eins' : 'Zwei';
  const second = first === 'Eins' ? 'Zwei' : 'Eins';

  await page.getByRole('button', { name: 'Skip for now (→)' }).click();
  await expect(front).toContainText(second);
  await page.keyboard.press('ArrowLeft');
  await expect(front).toContainText(first);

  // Skipping saved nothing.
  await page.goto(`./#/p/${id}`);
  await expect(page.getByText('0 reviews')).toBeVisible();
  expect(errors).toEqual([]);
});

test('many cards at once: a pasted list, doubles skipped, one undo', async ({ page }) => {
  const errors = trackErrors(page);
  await createProject(page, 'Hauptstädte', 'general');
  const id = projectId(page);
  await page.getByRole('link', { name: 'Add many at once' }).click();
  await expect(page).toHaveURL(/#\/p\/\w+\/add\/many$/);
  await page.getByRole('textbox', { name: 'Add many at once' }).fill('Frankreich – Paris\nItalien = Rom\n\nSpanien\tMadrid\nFrankreich – Paris');
  // The same line twice counts once.
  await expect(page.getByText('3 will be added · 1 already there')).toBeVisible();
  await page.getByRole('button', { name: 'Add 3' }).click();
  await expect(page).toHaveURL(new RegExp(`#/p/${id}$`));
  // "Basic" makes one card per line.
  await expect(page.getByText('3 cards')).toBeVisible();

  // A second paste: the lines already in the project are skipped.
  await page.goto(`./#/p/${id}/add/many`);
  await page.getByRole('textbox', { name: 'Add many at once' }).fill('Italien = Rom\nPortugal = Lissabon');
  await expect(page.getByText('1 will be added · 1 already there')).toBeVisible();
  await page.getByRole('button', { name: 'Add 1' }).click();
  await expect(page.getByText('4 cards')).toBeVisible();

  // Undo takes the whole list back.
  await page.goto(`./#/p/${id}/add/many`);
  await page.getByRole('textbox', { name: 'Add many at once' }).fill('Polen = Warschau\nÖsterreich = Wien');
  await page.getByRole('button', { name: 'Add 2' }).click();
  await expect(page.getByText('6 cards')).toBeVisible();
  await page.getByRole('button', { name: 'Undo' }).last().click();
  await expect(page.getByText('4 cards')).toBeVisible();
  expect(errors).toEqual([]);
});
