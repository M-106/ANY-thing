// This Source Code Form is subject to the terms of the Mozilla Public License, v. 2.0. If a copy of the MPL was not distributed with this file, You can obtain one at https://mozilla.org/MPL/2.0/.
// The picture tool and texts in decks.
import { expect, type Page, test } from './fixtures';
import { createProject, projectId, trackErrors } from './helpers';

/** Pastes a picture with the given lines (drawn on a canvas) like a screenshot. */
async function pastePicture(page: Page, lines: string[]) {
  await page.evaluate(async (rows) => {
    const c = document.createElement('canvas');
    c.width = 900;
    c.height = 90 + rows.length * 80;
    const g = c.getContext('2d')!;
    g.fillStyle = '#fff';
    g.fillRect(0, 0, c.width, c.height);
    g.fillStyle = '#111';
    g.font = '44px sans-serif';
    rows.forEach((t, i) => g.fillText(t, 40, 80 + i * 80));
    const blob = await new Promise<Blob>((r) => c.toBlob((b) => r(b!), 'image/png'));
    const dt = new DataTransfer();
    dt.items.add(new File([blob], 'list.png', { type: 'image/png' }));
    window.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt }));
  }, lines);
}

test('picture tool: files are read exactly (CSV, subtitles)', async ({ page }) => {
  const errors = trackErrors(page);
  await createProject(page, 'Dateien', 'language');
  await page.goto(`./#/p/${projectId(page)}/scan`);
  // The screen loads on demand: paste once it is there.
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(/Pictures & documents/);
  await page.evaluate(() => {
    const dt = new DataTransfer();
    dt.items.add(new File(['Hund;狗\nKatze;猫\n'], 'liste.csv', { type: 'text/csv' }));
    dt.items.add(new File(['1\n00:00:01,000 --> 00:00:02,000\n<i>你好！</i>\n'], 'film.srt', { type: '' }));
    window.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt }));
  });
  await expect(page.getByText('liste.csv').first()).toBeVisible();
  await page.getByRole('button', { name: 'Take the text' }).click();
  const lines = page.locator('.line input[type=text]');
  await expect(lines).toHaveCount(3);
  expect(await lines.evaluateAll((els) => els.map((e) => (e as HTMLInputElement).value))).toEqual(['Hund | 狗', 'Katze | 猫', '你好！']);
  expect(errors).toEqual([]);
});

test('picture tool: paste a screenshot, pick lines, make cards', async ({ page }) => {
  const errors = trackErrors(page);
  await createProject(page, 'Bilder', 'language');
  const id = projectId(page);
  await page.goto(`./#/p/${id}/scan`);
  await expect(page.getByRole('heading', { name: 'Pictures & documents' })).toBeVisible();

  await pastePicture(page, ['Hund - dog', 'Katze - cat', '~~']);
  await expect(page.getByRole('img', { name: 'Picture 1' })).toBeVisible();
  const read = page.getByRole('button', { name: 'Read on this device' });
  test.skip(!(await read.isVisible()), 'picture tool files not built (node scripts/build-ocr.mjs)');
  await read.click();

  // Lines come back editable and ticked; noise starts unticked.
  const lines = page.locator('.line input[type=text]');
  await expect(lines.first()).toBeVisible({ timeout: 60_000 });
  const texts = await lines.evaluateAll((els) => els.map((e) => (e as HTMLInputElement).value));
  expect(texts.join('\n')).toMatch(/Hund/);
  // Join the first two lines, then split them again with Enter.
  const before = await lines.count();
  await page.getByRole('button', { name: 'Join with the line above' }).first().click();
  await expect(lines).toHaveCount(before - 1);
  await lines.first().press('End');
  await lines.first().evaluate((el) => {
    const i = el as HTMLInputElement;
    const at = i.value.indexOf('Katze');
    i.setSelectionRange(at, at);
  });
  await lines.first().press('Enter');
  await expect(lines).toHaveCount(before);

  await page.getByRole('button', { name: /^Make \d+ cards?$/ }).click();
  await expect(page).toHaveURL(/\/add\/many$/);
  await expect(page.locator('#bulk')).toHaveValue(/Hund/);
  expect(errors).toEqual([]);
});

test('texts go into decks and can be moved', async ({ page }) => {
  const errors = trackErrors(page);
  await createProject(page, 'Texte', 'language');
  const id = projectId(page);
  await page.goto(`./#/p/${id}`);
  await page.getByRole('button', { name: 'Create a deck' }).first().click();
  await page.getByRole('textbox', { name: 'Name of the new deck' }).fill('Lektion 1');
  await page.getByRole('button', { name: 'Add', exact: true }).click();
  await expect(page.getByText('Deck "Lektion 1" created')).toBeVisible();

  await page.goto(`./#/p/${id}/read`);
  await page.getByRole('combobox', { name: 'Deck' }).selectOption({ label: 'Lektion 1' });
  await page.locator('#body').fill('我每天学习汉语。');
  await page.getByRole('button', { name: 'Read it' }).click();
  await expect(page).toHaveURL(/\/read\/\w+$/);

  // The text page shows its deck and can move it.
  const deck = page.getByRole('combobox', { name: 'Deck of this text' });
  await expect(deck).toHaveValue(/.+/);
  await deck.selectOption({ label: 'No deck' });
  await expect(page.getByText('Moved to “No deck”')).toBeVisible();
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(deck).toHaveValue(/.+/);

  // The list filters by deck.
  await page.goto(`./#/p/${id}/read`);
  const show = page.getByRole('combobox', { name: 'Show texts of' });
  await show.selectOption({ label: 'Lektion 1' });
  await expect(page.locator('.text')).toHaveCount(1);
  await show.selectOption({ label: 'No deck' });
  await expect(page.getByText('No texts in this deck yet.')).toBeVisible();
  expect(errors).toEqual([]);
});
