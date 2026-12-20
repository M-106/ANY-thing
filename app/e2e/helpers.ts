// This Source Code Form is subject to the terms of the Mozilla Public License, v. 2.0. If a copy of the MPL was not distributed with this file, You can obtain one at https://mozilla.org/MPL/2.0/.
import { expect, type Page } from '@playwright/test';

/** Creates a project from the New project page and waits for its first screen. */
export async function createProject(page: Page, name: string, preset: 'language' | 'general'): Promise<void> {
  await page.goto('./#/new');
  await page.locator(`input[value=${preset}]`).check({ force: true });
  await page.locator('#pname').fill(name);
  await page.getByRole('button', { name: 'Create project' }).click();
  await expect(page).toHaveURL(preset === 'language' ? /#\/p\/\w+\/read$/ : /#\/p\/\w+\/add$/);
}

/** The project id from the current URL. */
export function projectId(page: Page): string {
  const m = /#\/p\/(\w+)/.exec(page.url());
  if (!m) throw new Error(`no project in ${page.url()}`);
  return m[1];
}

/** Fails the test on uncaught page errors (collected per page). */
export function trackErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => {
    if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push(m.text());
  });
  return errors;
}
