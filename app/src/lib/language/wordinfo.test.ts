// This Source Code Form is subject to the terms of the Mozilla Public License, v. 2.0. If a copy of the MPL was not distributed with this file, You can obtain one at https://mozilla.org/MPL/2.0/.
import { describe, expect, it } from 'vitest';
import { parseWordInfos, wordPrompt } from './wordinfo';
import worker, { checkBody, eventText, ThinkFilter } from '../../../../server/ai/src/worker.js';

describe('AI word details', () => {
  it('reads the model reply, with or without code fences', () => {
    const r = parseWordInfos('```json\n[{"word":"Mariposa","meaning":"der Schmetterling","pron":"","pos":"noun","examples":["La mariposa vuela. — Der Schmetterling fliegt."]}]\n```');
    expect(r.mariposa).toEqual({ meaning: 'der Schmetterling', pron: '', pos: 'noun', examples: ['La mariposa vuela. — Der Schmetterling fliegt.'], forms: [] });
    expect(parseWordInfos('{"word":"chat","meaning":"Katze"}').chat?.meaning).toBe('Katze');
    expect(parseWordInfos('no json here')).toEqual({});
  });

  it('asks for the right languages', () => {
    const p = wordPrompt(['猫'], 'zh-CN', 'de');
    expect(p).toContain('pinyin with tone marks');
    expect(p).toContain('simplified Chinese');
    expect(wordPrompt(['gato'], 'es', 'de')).toContain('learner of Spanish whose language is German');
    // Plural, tenses … come from the AI only where the app has no rules of its own.
    expect(wordPrompt(['gato'], 'es', 'de')).toContain('"forms"');
    expect(wordPrompt(['Katze'], 'de', 'zh-CN')).not.toContain('"forms" (list');
  });
});

describe('ANY-thing AI server', () => {
  it('drops thinking parts, even when a tag is split between pieces', () => {
    const f = new ThinkFilter();
    const out = ['Hal', 'lo <thi', 'nk>secret</th', 'ink> Welt', '!'].map((p) => f.push(p)).join('') + f.end();
    expect(out).toBe('Hallo  Welt!');
  });

  it('reads both stream shapes', () => {
    expect(eventText('{"response":"Hi"}')).toBe('Hi');
    expect(eventText('{"choices":[{"delta":{"content":"Ho"}}]}')).toBe('Ho');
    expect(eventText('broken')).toBe('');
  });

  it('limits what is sent to the model', () => {
    expect(checkBody({ messages: [] }).error).toBeTruthy();
    expect(checkBody({ messages: [{ role: 'user', content: 'x'.repeat(5000) }] }).error).toBeTruthy();
    expect(checkBody({ messages: [{ role: 'tool', content: 'x' }] }).error).toBeTruthy();
    const ok = checkBody({ messages: [{ role: 'user', content: 'Hallo' }], max_tokens: 99999, stream: true });
    expect(ok.input?.max_tokens).toBe(1024);
    expect(ok.stream).toBe(true);
    expect(ok.input?.messages).toEqual([{ role: 'user', content: 'Hallo' }]);
    // One picture per question, as a data URL, only from the user.
    const pic = { type: 'image_url', image_url: { url: 'data:image/jpeg;base64,AAAA' } };
    const seen = checkBody({ messages: [{ role: 'user', content: [{ type: 'text', text: 'Read' }, pic] }] });
    expect(seen.image).toBe(true);
    expect(seen.input?.messages[0]?.content).toEqual([{ type: 'text', text: 'Read' }, pic]);
    expect(checkBody({ messages: [{ role: 'user', content: [pic, pic] }] }).error).toBeTruthy();
    expect(checkBody({ messages: [{ role: 'user', content: [{ type: 'image_url', image_url: { url: 'https://evil.example/x.png' } }] }] }).error).toBeTruthy();
    expect(checkBody({ messages: [{ role: 'assistant', content: [pic] }] }).error).toBeTruthy();
    expect(checkBody({ messages: [{ role: 'user', content: 'Hallo' }] }, '@cf/qwen/qwen3-x').input?.messages[0]).toEqual({ role: 'system', content: '/no_think' });
  });

  it('answers only allowed websites and reports a used-up day', async () => {
    const env = {
      ALLOWED_ORIGINS: 'https://example.org',
      MODEL: 'm',
      AI: {
        run: async () => {
          throw new Error('4006: you have used up your daily free allocation of 10,000 neurons');
        },
      },
    };
    const body = JSON.stringify({ messages: [{ role: 'user', content: 'Hi' }] });
    const post = (origin: string) => worker.fetch(new Request('https://ai.test/v1/chat/completions', { method: 'POST', headers: { origin, 'content-type': 'application/json' }, body }), env);
    expect((await post('https://evil.example')).status).toBe(403);
    const r = await post('https://example.org');
    expect(r.status).toBe(429);
    expect(((await r.json()) as { error: { code: string } }).error.code).toBe('daily');
    expect(r.headers.get('access-control-allow-origin')).toBe('https://example.org');
  });

  it('turns a Workers AI stream into an OpenAI stream', async () => {
    const enc = new TextEncoder();
    const env = {
      ALLOWED_ORIGINS: 'https://example.org',
      MODEL: 'm',
      AI: {
        run: async () =>
          new ReadableStream({
            start(c) {
              c.enqueue(enc.encode('data: {"response":"<think>hm</think>Gu"}\n\ndata: {"respo'));
              c.enqueue(enc.encode('nse":"ten Tag"}\n\ndata: [DONE]\n\n'));
              c.close();
            },
          }),
      },
    };
    const r = await worker.fetch(
      new Request('https://ai.test/v1/chat/completions', { method: 'POST', headers: { origin: 'https://example.org' }, body: JSON.stringify({ stream: true, messages: [{ role: 'user', content: 'Hi' }] }) }),
      env,
    );
    const text = await r.text();
    const pieces = [...text.matchAll(/"content":"([^"]*)"/g)].map((x) => x[1]).join('');
    expect(pieces).toBe('Guten Tag');
    expect(text.trim().endsWith('data: [DONE]')).toBe(true);
  });
});

describe('filling in a card', () => {
  it('tells words from sentences', async () => {
    const { isSingleWord } = await import('./autofill');
    expect(isSingleWord('Hund', 'de')).toBe(true);
    expect(isSingleWord('der Hund', 'de')).toBe(true);
    expect(isSingleWord('Ich lerne jeden Tag.', 'de')).toBe(false);
    expect(isSingleWord('学习', 'zh-CN')).toBe(true);
    expect(isSingleWord('我每天学习中文。', 'zh-CN')).toBe(false);
  });

  it('asks for a sentence translation with pinyin', async () => {
    const { translatePrompt } = await import('./wordinfo');
    const p = translatePrompt('Ich lerne jeden Tag.', 'de', 'zh-CN');
    expect(p).toContain('into Chinese');
    expect(p).toContain('pinyin');
  });
});
