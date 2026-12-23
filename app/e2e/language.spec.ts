// This Source Code Form is subject to the terms of the Mozilla Public License, v. 2.0. If a copy of the MPL was not distributed with this file, You can obtain one at https://mozilla.org/MPL/2.0/.
// Works with or without the dictionary in the build (CI builds without it): words are
// still split and clickable, marks and notes are stored in the project.
import { expect, test } from './fixtures';
import { createProject, projectId, trackErrors } from './helpers';

const TEXT = '我每天早上七点起床，然后去图书馆学习汉语。我的朋友也喜欢学习。';

test('language project: read, mark a word, keep it after reload, copy it', async ({ page, context }) => {
  const errors = trackErrors(page);
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await createProject(page, 'Chinesisch', 'language');
  const id = projectId(page);

  await page.locator('#body').fill(TEXT);
  await expect(page.getByText(/detected: Chinese/)).toBeVisible();
  await page.getByRole('button', { name: 'Read it' }).click();
  await expect(page).toHaveURL(/\/read\/\w+$/);

  const words = page.locator('article .w');
  await expect(words.first()).toBeVisible();
  expect(await words.count()).toBeGreaterThan(8);

  // Click the word that holds 学习 (the dictionary keeps it whole; without it ICU does too).
  const target = words.filter({ hasText: /^学习$/ }).first();
  await target.click();
  const panel = page.locator('aside');
  await expect(panel.getByRole('heading', { name: '学习' })).toBeVisible();
  await panel.getByRole('button', { name: 'To learn' }).click();
  // Every occurrence is highlighted.
  await expect(page.locator('article .w.s-learn')).toHaveCount(2);

  // The note is optional and folded away until opened.
  await panel.getByText('Your own note (optional)').click();
  await panel.locator('textarea').fill('lernen, studieren');
  await panel.locator('textarea').blur();

  await page.reload();
  await expect(page.locator('article .w.s-learn')).toHaveCount(2);

  await page.goto(`./#/p/${id}/words`);
  // The entry shows the meaning too once the dictionary is loaded ("学习 xué xí lernen …").
  await expect(page.getByRole('button', { name: /^学习(\s|$)/ })).toBeVisible();
  await page.getByRole('button', { name: /^学习(\s|$)/ }).click();
  await expect
    .poll(() => page.locator('textarea').evaluateAll((els) => els.map((e) => (e as HTMLTextAreaElement).value).join('|')))
    .toContain('lernen, studieren');
  await page.getByRole('button', { name: 'Copy 学习' }).click();
  const copied = await page.evaluate(() => navigator.clipboard.readText());
  expect(copied).toContain('学习');
  expect(errors).toEqual([]);
});

test('very long and odd texts do not break the reader', async ({ page }) => {
  const errors = trackErrors(page);
  await createProject(page, 'Lang', 'language');
  // Emoji (surrogate pairs), combining marks, mixed scripts and many lines.
  const odd = 'Café 👩‍👩‍👧 naïve 𠀀𠀁 中文😀测试\n\n'.repeat(200) + '学习'.repeat(5000);
  await page.locator('#body').fill(odd);
  await page.getByRole('button', { name: 'Read it' }).click();
  await expect(page).toHaveURL(/\/read\/\w+$/);
  const words = page.locator('article .w');
  await expect(words.first()).toBeVisible();
  await words.filter({ hasText: /^naïve$/ }).first().click();
  await expect(page.locator('aside').getByRole('heading', { name: 'naïve' })).toBeVisible();
  expect(errors).toEqual([]);
});

test('empty text cannot be saved', async ({ page }) => {
  await createProject(page, 'Leer', 'language');
  await page.locator('#body').fill('   \n  ');
  await expect(page.getByRole('button', { name: 'Read it' })).toBeDisabled();
});

test('cards get word details, also cards that exist already', async ({ page, request }) => {
  const dict = await request.get('./dict/zh-de-1.json');
  test.skip(!(dict.headers()['content-type'] ?? '').includes('json'), 'needs the dictionary (pnpm dict)');
  const errors = trackErrors(page);
  await createProject(page, 'Details', 'language');
  const id = projectId(page);
  await page.goto(`./#/p/${id}/add`);
  await page.locator('#f-f_term').fill('Kind');
  // Shown as an overview, in the form and on the card; the text behind it can be edited.
  await expect(page.locator('form').getByRole('region', { name: 'Word details' })).toContainText('die Kinder', { timeout: 30_000 });
  await expect(page.locator('aside').getByRole('region', { name: 'Word details' }).first()).toContainText('das Kind');
  await page.getByRole('button', { name: 'Edit text' }).click();
  await expect(page.locator('#f-f_expl')).toHaveValue(/Noun\nSingular: das Kind\nPlural: die Kinder/, { timeout: 30_000 });
  await expect(page.locator('#f-f_trans')).toHaveValue('孩子');
  // A card without details (as made by earlier versions) with a note of the user.
  await page.locator('#f-f_expl').fill('my hook');
  await page.getByRole('button', { name: /^Add\b/ }).last().click();
  await page.getByRole('button', { name: 'Done, back to the overview' }).click();
  await page.getByRole('button', { name: 'Add word details' }).click();
  await expect(page.getByText('Word details added to 1 word')).toBeVisible({ timeout: 30_000 });
  await page.getByRole('link', { name: /Kind/ }).first().click();
  await expect(page.locator('form').getByText('my hook')).toBeVisible();
  await page.getByRole('button', { name: 'Edit text' }).click();
  await expect(page.locator('#f-f_expl')).toHaveValue(/Plural: die Kinder[\s\S]*my hook$/);
  expect(errors).toEqual([]);
});

test('adding a word fills in the translation by itself', async ({ page }) => {
  const errors = trackErrors(page);
  await createProject(page, 'Wörter', 'language');
  const id = projectId(page);
  await page.goto(`./#/p/${id}/add`);
  // With the dictionary (local builds) the translation comes from it, without (CI) from the AI.
  await page.locator('#f-f_term').fill('dog');
  await expect(page.getByText(/Filled in from the dictionary|Filled in by the AI/)).toBeVisible({ timeout: 30_000 });
  await expect(page.locator('#f-f_trans')).not.toHaveValue('');
  // A field the user changed is theirs: a new word does not overwrite it.
  await page.locator('#f-f_trans').fill('my own');
  await page.locator('#f-f_term').fill('cat');
  await page.waitForTimeout(1500);
  await expect(page.locator('#f-f_trans')).toHaveValue('my own');
  expect(errors).toEqual([]);
});

test('several words, single characters and whole sentences can be saved from a text', async ({ page }) => {
  await createProject(page, 'Auswahl', 'language');
  const id = projectId(page);
  await page.locator('#body').fill(TEXT);
  await page.getByRole('button', { name: 'Read it' }).click();
  await expect(page).toHaveURL(/\/read\/\w+$/);
  const words = page.locator('article .w');
  const heading = page.locator('aside h2');
  await words.filter({ hasText: /^学习$/ }).first().click();
  await expect(heading).toHaveText('学习');

  // One word more, back again, then one character less.
  await page.getByRole('button', { name: 'Add the word after' }).click();
  await expect(heading).toHaveText('学习汉语');
  await page.getByRole('button', { name: 'One less' }).click();
  await page.getByRole('button', { name: 'One less' }).click();
  await expect(heading).toHaveText('学');
  await expect(page.locator('article .part')).toHaveText('学');
  await page.getByRole('button', { name: 'Add the word after' }).click();
  await page.keyboard.press('Shift+ArrowRight');
  await expect(heading).toHaveText('学习汉语');
  await page.locator('aside').getByRole('button', { name: 'To learn' }).click();
  await expect(page.locator('article .w.s-learn')).toHaveCount(2);

  // The whole sentence becomes a card.
  await page.getByRole('button', { name: 'Whole sentence' }).click();
  await expect(heading).toHaveText('我每天早上七点起床，然后去图书馆学习汉语。');
  await page.locator('aside').getByRole('button', { name: 'Make card' }).click();
  await expect(page.locator('aside').getByRole('link', { name: /Card made/ })).toBeVisible();

  // Tapping a word inside offers what was saved with it.
  await words.filter({ hasText: /^汉语$/ }).first().click();
  await expect(heading).toHaveText('汉语');
  await page.locator('.around').getByRole('button', { name: '学习汉语', exact: true }).click();
  await expect(heading).toHaveText('学习汉语');

  // Dragging across the text with the mouse.
  const a = (await words.filter({ hasText: /^朋友$/ }).first().boundingBox())!;
  const b = (await words.filter({ hasText: /^喜欢$/ }).first().boundingBox())!;
  await page.mouse.move(a.x + 1, a.y + a.height / 2);
  await page.mouse.down();
  await page.mouse.move(b.x + b.width - 1, b.y + b.height / 2, { steps: 8 });
  await page.mouse.up();
  await expect(heading).toHaveText('朋友也喜欢');

  await page.goto(`./#/p/${id}/words`);
  await expect(page.getByRole('button', { name: /^学习汉语/ })).toBeVisible();
  await expect(page.getByRole('button', { name: /^我每天早上七点起床，然后去图书馆学习汉语。/ })).toBeVisible();
});

test('both sides of a language card can be read aloud', async ({ page }) => {
  // Records what would be spoken instead of making a sound.
  await page.addInitScript(() => {
    const said: string[] = [];
    (window as unknown as { said: string[] }).said = said;
    SpeechSynthesis.prototype.getVoices = () => [];
    SpeechSynthesis.prototype.speak = (u) => {
      said.push(`${u.lang} ${u.text}`);
      setTimeout(() => u.onend?.(new Event('end') as SpeechSynthesisEvent), 50);
    };
  });
  const said = () => page.evaluate(() => (window as unknown as { said: string[] }).said.splice(0));
  await createProject(page, 'Hören', 'language');
  const id = projectId(page);
  await page.goto(`./#/p/${id}/add/many`);
  await page.getByRole('textbox', { name: 'Add many at once' }).fill('Fenster = 窗户 = chuāng hu');
  await page.getByRole('button', { name: 'Add 1' }).click();
  // Adding leads back to the project page.
  await expect(page).toHaveURL(/#\/p\/\w+$/);
  await page.goto(`./#/p/${id}/review`);
  const front = page.getByRole('button', { name: /Read the question aloud/ });
  const back = page.getByRole('button', { name: 'Read the answer aloud (R)' });
  await expect(front).toBeVisible();
  await expect(back).toHaveCount(0);
  await front.click();
  const question = (await said())[0]!;
  // The speaker does not turn the card over.
  await expect(back).toHaveCount(0);
  await page.getByRole('button', { name: /Show answer/ }).click();
  await back.click();
  const answer = (await said())[0]!;
  expect([question, answer].sort()).toEqual(['de Fenster', 'zh-CN 窗户']);
  // Keys: R the answer, Shift+R the question.
  await expect.poll(() => back.locator('rect').count()).toBe(0);
  await page.keyboard.press('r');
  expect(await said()).toEqual([answer]);
  await page.keyboard.press('Shift+R');
  expect(await said()).toEqual([question]);
});
