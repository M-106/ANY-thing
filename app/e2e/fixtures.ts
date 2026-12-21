// This Source Code Form is subject to the terms of the Mozilla Public License, v. 2.0. If a copy of the MPL was not distributed with this file, You can obtain one at https://mozilla.org/MPL/2.0/.
// Every test gets a fake AI server: tests never call the real ANY-thing AI (it only answers
// the published website, and its daily allowance belongs to the users).
import { test as base } from '@playwright/test';

export { expect, type Page } from '@playwright/test';

/** What the fake AI answers: a word list for dictionary questions, a short text otherwise. */
function answer(body: string): string {
  const words = /Words: (.*)$/m.exec(body)?.[1];
  if (words) {
    const list = words.split(', ').map((w) => JSON.parse(w) as string);
    return JSON.stringify(list.map((word) => ({ word, meaning: `meaning of ${word}`, pron: '', pos: 'noun', examples: [] })));
  }
  return 'Test answer.';
}

export const test = base.extend<{ fakeAi: void }>({
  fakeAi: [
    async ({ context }, use) => {
      await context.route(/^https:\/\/[^/]+\.workers\.dev\//, async (route) => {
        const headers = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'content-type': 'application/json' };
        if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers });
        const req = JSON.parse(route.request().postData() ?? '{}') as { messages?: { content: string }[] };
        const content = answer(req.messages?.at(-1)?.content ?? '');
        await route.fulfill({ status: 200, headers, body: JSON.stringify({ choices: [{ index: 0, message: { role: 'assistant', content } }] }) });
      });
      await use();
    },
    { auto: true },
  ],
});
