// This Source Code Form is subject to the terms of the Mozilla Public License, v. 2.0. If a copy of the MPL was not distributed with this file, You can obtain one at https://mozilla.org/MPL/2.0/.
import { expect, type Page, test } from '@playwright/test';
import { createProject, projectId, trackErrors } from './helpers';

async function addCard(page: Page, front: string, back: string) {
  const fields = page.locator('form textarea');
  await fields.nth(0).fill(front);
  await fields.nth(1).fill(back);
  await page.getByRole('button', { name: /^Add/ }).click();
  // After adding, a dialog asks whether to add another one or go back.
  await page.getByRole('button', { name: 'Add another card' }).click();
  await expect(fields.nth(0)).toHaveValue('');
}

async function createDeck(page: Page, name: string) {
  await page.getByRole('button', { name: 'Create a deck' }).first().click();
  await page.getByRole('textbox', { name: 'Name of the new deck' }).fill(name);
  await page.getByRole('button', { name: 'Add', exact: true }).click();
  await expect(page.getByText(`Deck "${name}" created`)).toBeVisible();
}

test('decks: create, add cards into one, study it alone, delete it', async ({ page }) => {
  const errors = trackErrors(page);
  await createProject(page, 'Vokabeln', 'general');
  const id = projectId(page);
  await addCard(page, 'Haus', 'house');

  await page.goto(`./#/p/${id}`);
  await createDeck(page, 'Lektion 1');
  // Manage mode is open after creating from the empty bar? Make sure the chips show.
  const chips = page.getByRole('group', { name: 'Decks' });
  await expect(chips.getByRole('button', { name: /^All/ })).toBeVisible();
  await expect(chips.getByRole('button', { name: /^No deck/ })).toBeVisible();

  // Choosing the deck makes it the default for new cards.
  await chips.getByRole('button', { name: /^Lektion 1/ }).click();
  await expect(page.getByText('Studying: Lektion 1')).toBeVisible();
  await page.goto(`./#/p/${id}/add`);
  await expect(page.locator('#deck')).toHaveValue(/.+/);
  await addCard(page, 'Hund', 'dog');
  await addCard(page, 'Katze', 'cat');

  // A deck can also be created right on the add page; it is selected at once.
  await page.getByRole('button', { name: 'New deck' }).click();
  await page.getByRole('textbox', { name: 'Name of the new deck' }).fill('Lektion 2');
  await page.getByRole('button', { name: 'Create', exact: true }).click();
  await expect(page.locator('#deck option:checked')).toHaveText('Lektion 2');

  // "Done" in the dialog goes back to the overview (Maus goes into Lektion 2).
  await page.locator('form textarea').nth(0).fill('Maus');
  await page.locator('form textarea').nth(1).fill('mouse');
  await page.getByRole('button', { name: /^Add/ }).click();
  await page.getByRole('button', { name: 'Done, back to the overview' }).click();
  await expect(page).toHaveURL(new RegExp(`#/p/${id}$`));

  // Two cards in the deck: studying it shows only those (1 + 1 new, the other card stays).
  await page.goto(`./#/p/${id}`);
  await expect(chips.getByRole('button', { name: /^Lektion 1/ })).toContainText('2');
  await expect(page.getByRole('button', { name: /^All/ })).toContainText('4');
  await expect(page.locator('.notes li')).toHaveCount(2);
  await page.goto(`./#/p/${id}/review`);
  for (let i = 0; i < 2; i++) {
    await expect(page.locator('main')).not.toContainText('Haus');
    await page.getByRole('button', { name: 'Show answer' }).click();
    await page.getByRole('button', { name: /^Easy,/ }).click();
  }
  await expect(page.getByRole('button', { name: 'Show answer' })).toHaveCount(0);

  // Sort an existing card into the deck.
  await page.goto(`./#/p/${id}`);
  await page.getByRole('group', { name: 'Decks' }).getByRole('button', { name: /^All/ }).click();
  await page.getByRole('button', { name: 'Move to a deck' }).click();
  await page.getByRole('checkbox', { name: 'Select "Haus"' }).check();
  await page.locator('#move-to').selectOption({ label: 'Lektion 1' });
  await page.getByRole('button', { name: 'Move', exact: true }).click();
  await expect(page.getByText('1 note moved to "Lektion 1"')).toBeVisible();
  await expect(page.getByRole('group', { name: 'Decks' }).getByRole('button', { name: /^No deck/ })).toHaveCount(0);

  // Delete the deck but keep its cards: they go to "No deck"; the choice resets to All.
  await page.goto(`./#/p/${id}`);
  await page.getByRole('button', { name: 'Manage decks' }).click();
  await page.getByRole('button', { name: 'Delete "Lektion 1"' }).click();
  await page.getByRole('button', { name: /Keep its cards/ }).click();
  await expect(page.getByText('Deck "Lektion 1" deleted')).toBeVisible();
  await expect(page.getByText('4 cards')).toBeVisible();
  await expect(page.getByRole('group', { name: 'Decks' }).getByRole('button', { name: /^Lektion 1/ })).toHaveCount(0);
  expect(errors).toEqual([]);
});
