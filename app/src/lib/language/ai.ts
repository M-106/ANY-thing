// This Source Code Form is subject to the terms of the Mozilla Public License, v. 2.0. If a copy of the MPL was not distributed with this file, You can obtain one at https://mozilla.org/MPL/2.0/.
// Optional AI helper (F-LANG-05): "Explain in context" with the user's own key.
//
// Off until the user sets it up. Uses any OpenAI-compatible chat API (OpenRouter, Google
// Gemini, a local server, …). The key stays in this browser only: it is never written to
// project files, backups or exports. Only the word and its sentence are sent.

import { locale, messages } from '../i18n/i18n.svelte';

export interface AiSettings {
  provider: 'openrouter' | 'gemini' | 'custom';
  baseUrl: string;
  model: string;
  key: string;
}

const errors = messages({
  en: {
    other: 'Other (OpenAI-compatible)',
    setup: 'Set up the AI helper in Settings first.',
    status: (s: number) => `The AI service answered ${s}.`,
    key: 'Check the API key.',
    limit: 'The free limit is used up for now; try again later.',
    empty: 'The AI service sent an empty answer.',
  },
  de: {
    other: 'Andere (OpenAI-kompatibel)',
    setup: 'Richte zuerst den KI-Helfer in den Einstellungen ein.',
    status: (s) => `Der KI-Dienst hat mit ${s} geantwortet.`,
    key: 'Prüf den API-Schlüssel.',
    limit: 'Das kostenlose Kontingent ist gerade aufgebraucht. Versuch es später noch einmal.',
    empty: 'Der KI-Dienst hat eine leere Antwort geschickt.',
  },
  zh: {
    other: '其他（兼容 OpenAI）',
    setup: '请先在设置中配置 AI 助手。',
    status: (s) => `AI 服务返回了 ${s}。`,
    key: '请检查 API 密钥。',
    limit: '免费额度暂时用完了，请稍后再试。',
    empty: 'AI 服务返回了空回答。',
  },
});

export const AI_PROVIDERS: Record<AiSettings['provider'], { label: string; baseUrl: string; model: string; keyUrl: string }> = {
  gemini: {
    label: 'Google Gemini',
    baseUrl: 'https://generativelanguage.googleapis.com/v1beta/openai',
    model: 'gemini-flash-latest',
    keyUrl: 'https://aistudio.google.com/apikey',
  },
  openrouter: {
    label: 'OpenRouter',
    baseUrl: 'https://openrouter.ai/api/v1',
    model: '',
    keyUrl: 'https://openrouter.ai/settings/keys',
  },
  custom: {
    get label() {
      return errors.t.other;
    },
    baseUrl: '',
    model: '',
    keyUrl: '',
  },
};

const KEY = 'anything.ai';

export function loadAi(): AiSettings {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Partial<AiSettings> | null;
    if (s && typeof s === 'object') {
      return { provider: s.provider ?? 'gemini', baseUrl: s.baseUrl ?? '', model: s.model ?? '', key: s.key ?? '' };
    }
  } catch {
    /* ignore */
  }
  return { provider: 'gemini', baseUrl: AI_PROVIDERS.gemini.baseUrl, model: AI_PROVIDERS.gemini.model, key: '' };
}

export function saveAi(s: AiSettings): void {
  if (!s.key.trim()) localStorage.removeItem(KEY);
  else localStorage.setItem(KEY, JSON.stringify({ ...s, key: s.key.trim(), baseUrl: s.baseUrl.trim(), model: s.model.trim() }));
}

export const aiReady = (s: AiSettings): boolean => !!(s.key.trim() && s.baseUrl.trim() && s.model.trim());

export interface Explanation {
  /** Short explanation in the user's language. */
  explanation: string;
  /** Meaning of the word in this sentence. */
  meaning: string;
  /** Word type, e.g. "Verb". */
  pos: string;
  /** Translation of the whole sentence. */
  translation: string;
  /** New example sentences, each "sentence — translation". */
  examples: string[];
}

const LANG_NAMES: Record<string, string> = { zh: 'Chinese (Mandarin)', de: 'German', en: 'English' };
/** English language name, for the prompt sent to the model. */
const promptLangName = (lang: string): string => LANG_NAMES[lang.split('-')[0]!.toLowerCase()] ?? lang;

const names = messages<Record<string, string>>({
  en: { zh: 'Chinese', de: 'German', en: 'English' },
  de: { zh: 'Chinesisch', de: 'Deutsch', en: 'Englisch' },
  zh: { zh: '中文', de: '德语', en: '英语' },
});

/** Language name in the app language ("zh-CN" → "Chinese" / "Chinesisch" / "中文"); other codes as they are. */
export const langName = (lang: string): string => names.t[lang.split('-')[0]!.toLowerCase()] ?? lang;

/**
 * The language the model answers in: the app language, so explanations read like the rest
 * of the app. If the app is in the language being learned, the learner's own language.
 */
function answerLang(o: { lang: string; userLang: string; answerLang?: string }): string {
  if (o.answerLang) return o.answerLang;
  const app = locale();
  return app === o.lang.split('-')[0]!.toLowerCase() ? o.userLang : app;
}

export function buildPrompt(o: { word?: string; sentence: string; lang: string; userLang: string; answerLang?: string }): string {
  const target = promptLangName(o.lang);
  const user = promptLangName(answerLang(o));
  const task = o.word
    ? `Explain the ${target} word "${o.word}" as it is used in this sentence.`
    : `Explain this ${target} sentence: its meaning, structure and the important words.`;
  return [
    `You help a learner whose language is ${user}. ${task}`,
    `Sentence: ${o.sentence}`,
    `Answer in ${user}, briefly and simply. ${target === 'Chinese (Mandarin)' ? 'Give pinyin with tone marks for Chinese words. ' : ''}`,
    'Reply with JSON only, no code fences: {"explanation": string, "meaning": string, "pos": string, "translation": string, "examples": [string, string]}',
    `"meaning" is the meaning of the word in this sentence ("" when explaining a sentence), "pos" its word type in English ("" for a sentence), "translation" the sentence in ${user}, "examples" two new short ${target} example sentences, each written as "sentence — translation".`,
  ].join('\n');
}

/** Parse the model's reply; tolerates code fences and stray text around the JSON. */
export function parseExplanation(text: string): Explanation {
  const empty: Explanation = { explanation: '', meaning: '', pos: '', translation: '', examples: [] };
  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  if (start >= 0 && end > start) {
    try {
      const j = JSON.parse(text.slice(start, end + 1)) as Partial<Record<keyof Explanation, unknown>>;
      const str = (v: unknown) => (typeof v === 'string' ? v.trim() : '');
      return {
        explanation: str(j.explanation),
        meaning: str(j.meaning),
        pos: str(j.pos),
        translation: str(j.translation),
        examples: Array.isArray(j.examples) ? j.examples.map(str).filter(Boolean).slice(0, 3) : [],
      };
    } catch {
      /* not JSON: show the text */
    }
  }
  return { ...empty, explanation: text.trim() };
}

export async function explain(
  settings: AiSettings,
  o: { word?: string; sentence: string; lang: string; userLang: string },
  signal?: AbortSignal,
): Promise<Explanation> {
  if (!aiReady(settings)) throw new Error(errors.t.setup);
  const url = `${settings.baseUrl.trim().replace(/\/+$/, '')}/chat/completions`;
  const res = await fetch(url, {
    method: 'POST',
    signal,
    headers: { 'content-type': 'application/json', authorization: `Bearer ${settings.key.trim()}` },
    body: JSON.stringify({
      model: settings.model.trim(),
      temperature: 0.2,
      messages: [{ role: 'user', content: buildPrompt(o) }],
    }),
  });
  if (!res.ok) {
    let detail = '';
    try {
      const j = (await res.json()) as { error?: { message?: string } | string };
      detail = typeof j.error === 'string' ? j.error : (j.error?.message ?? '');
    } catch {
      /* no JSON body */
    }
    const e = errors.t;
    const hint = res.status === 401 || res.status === 403 ? ` ${e.key}` : res.status === 429 ? ` ${e.limit}` : '';
    throw new Error(`${e.status(res.status)}${hint}${detail ? ` (${detail.slice(0, 200)})` : ''}`);
  }
  const j = (await res.json()) as { choices?: { message?: { content?: string } }[] };
  const content = j.choices?.[0]?.message?.content;
  if (!content) throw new Error(errors.t.empty);
  return parseExplanation(content);
}
