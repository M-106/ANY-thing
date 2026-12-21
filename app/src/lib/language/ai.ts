// This Source Code Form is subject to the terms of the Mozilla Public License, v. 2.0. If a copy of the MPL was not distributed with this file, You can obtain one at https://mozilla.org/MPL/2.0/.
// AI helper (F-LANG-05, F-AI-01): "Explain in context", the chat and word details for
// languages without an offline dictionary.
//
// By default the free ANY-thing AI (server/ai, a Cloudflare Worker) answers, when the build
// knows its address (anything-ai.json). Users can switch it off or use their own key or a
// model on their own computer (Ollama, LM Studio): any OpenAI-compatible chat API works. A
// key stays in this browser only: it is never written to project files, backups or exports.
// Only what the user asks (a word, a sentence, a chat message) is sent.

import { locale, messages } from '../i18n/i18n.svelte';

export interface AiSettings {
  provider: 'anything' | 'off' | 'openrouter' | 'gemini' | 'local' | 'custom';
  baseUrl: string;
  model: string;
  key: string;
}

const errors = messages({
  en: {
    other: 'Other (OpenAI-compatible)',
    free: 'ANY-thing AI (free)',
    off: 'Off',
    daily: 'The free ANY-thing AI has answered enough questions for today. It works again tomorrow – or add your own key in Settings.',
    busy: 'Many questions in a short time: wait a minute, then try again.',
    down: 'The free ANY-thing AI did not answer. Try again in a moment.',
    local: 'On this computer (Ollama, LM Studio)',
    offline: 'No answer from the AI on this computer. Is Ollama or LM Studio running, and does it allow this website (see Settings)?',
    setup: 'Set up the AI helper in Settings first.',
    status: (s: number) => `The AI service answered ${s}.`,
    key: 'Check the API key.',
    limit: 'The free limit is used up for now; try again later.',
    empty: 'The AI service sent an empty answer.',
  },
  de: {
    other: 'Andere (OpenAI-kompatibel)',
    free: 'ANY-thing KI (kostenlos)',
    off: 'Aus',
    daily: 'Die kostenlose ANY-thing KI hat für heute genug Fragen beantwortet. Morgen geht es weiter – oder trag in den Einstellungen einen eigenen Schlüssel ein.',
    busy: 'Viele Fragen in kurzer Zeit: Warte eine Minute und versuch es dann noch einmal.',
    down: 'Die kostenlose ANY-thing KI hat nicht geantwortet. Versuch es gleich noch einmal.',
    local: 'Auf diesem Computer (Ollama, LM Studio)',
    offline: 'Keine Antwort von der KI auf diesem Computer. Läuft Ollama oder LM Studio, und ist diese Website dort erlaubt (siehe Einstellungen)?',
    setup: 'Richte zuerst den KI-Helfer in den Einstellungen ein.',
    status: (s) => `Der KI-Dienst hat mit ${s} geantwortet.`,
    key: 'Prüf den API-Schlüssel.',
    limit: 'Das kostenlose Kontingent ist gerade aufgebraucht. Versuch es später noch einmal.',
    empty: 'Der KI-Dienst hat eine leere Antwort geschickt.',
  },
  zh: {
    other: '其他（兼容 OpenAI）',
    free: 'ANY-thing AI（免费）',
    off: '关闭',
    daily: '免费的 ANY-thing AI 今天已经回答了足够多的问题，明天可以继续使用，或者在设置中填写你自己的密钥。',
    busy: '短时间内问题太多：请等一分钟再试。',
    down: '免费的 ANY-thing AI 没有回应，请稍后再试。',
    local: '本机（Ollama、LM Studio）',
    offline: '本机 AI 没有回应。Ollama 或 LM Studio 是否在运行，并且允许本网站访问（见设置）？',
    setup: '请先在设置中配置 AI 助手。',
    status: (s) => `AI 服务返回了 ${s}。`,
    key: '请检查 API 密钥。',
    limit: '免费额度暂时用完了，请稍后再试。',
    empty: 'AI 服务返回了空回答。',
  },
});

/** The build knows the free ANY-thing AI server. */
export const freeAi = !!__AI_URL__;

export const AI_PROVIDERS: Record<AiSettings['provider'], { label: string; baseUrl: string; model: string; keyUrl: string }> = {
  anything: {
    get label() {
      return errors.t.free;
    },
    baseUrl: __AI_URL__ ? `${__AI_URL__}/v1` : '',
    model: 'default',
    keyUrl: '',
  },
  off: {
    get label() {
      return errors.t.off;
    },
    baseUrl: '',
    model: '',
    keyUrl: '',
  },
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
  local: {
    get label() {
      return errors.t.local;
    },
    baseUrl: 'http://localhost:11434/v1',
    model: 'qwen2.5:3b',
    keyUrl: 'https://ollama.com/download',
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

const preset = (provider: AiSettings['provider']): AiSettings => ({ provider, baseUrl: AI_PROVIDERS[provider].baseUrl, model: AI_PROVIDERS[provider].model, key: '' });

/** What a user who never changed the setting gets: the free AI, if this build has it. */
export const defaultAi = (): AiSettings => preset(freeAi ? 'anything' : 'gemini');

export function loadAi(): AiSettings {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Partial<AiSettings> | null;
    if (s && typeof s === 'object' && s.provider !== 'anything') {
      if (s.provider === 'off') return preset('off');
      return { provider: s.provider ?? 'gemini', baseUrl: s.baseUrl ?? '', model: s.model ?? '', key: s.key ?? '' };
    }
  } catch {
    /* ignore */
  }
  return defaultAi();
}

/** A model on this computer needs no key. */
const isLocal = (s: AiSettings): boolean => s.provider === 'local' || /^http:\/\/(localhost|127\.0\.0\.1)(:|\/|$)/.test(s.baseUrl.trim());

export function saveAi(s: AiSettings): void {
  if (s.provider === 'off') localStorage.setItem(KEY, JSON.stringify({ provider: 'off' }));
  else if (s.provider === 'anything' || (!s.key.trim() && !(s.provider === 'local' && s.baseUrl.trim()))) localStorage.removeItem(KEY);
  else localStorage.setItem(KEY, JSON.stringify({ ...s, key: s.key.trim(), baseUrl: s.baseUrl.trim(), model: s.model.trim() }));
}

export const aiReady = (s: AiSettings): boolean =>
  s.provider === 'off' ? false : s.provider === 'anything' ? freeAi : !!((s.key.trim() || isLocal(s)) && s.baseUrl.trim() && s.model.trim());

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
export function langName(lang: string): string {
  const code = lang.split('-')[0]!.toLowerCase();
  const known = names.t[code];
  if (known) return known;
  try {
    const n = new Intl.DisplayNames([locale()], { type: 'language' }).of(code);
    return n ? n.charAt(0).toLocaleUpperCase(locale()) + n.slice(1) : lang;
  } catch {
    return lang;
  }
}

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

export interface ChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

/** POST to the chat API; turns HTTP and network errors into readable messages. */
/** True for an error that means "too many questions right now" (try again in a moment). */
export const isBusy = (err: unknown) => !!(err as { busy?: boolean } | null)?.busy;

export async function request(settings: AiSettings, body: Record<string, unknown>, signal?: AbortSignal): Promise<Response> {
  if (!aiReady(settings)) throw new Error(errors.t.setup);
  const url = `${settings.baseUrl.trim().replace(/\/+$/, '')}/chat/completions`;
  const headers: Record<string, string> = { 'content-type': 'application/json' };
  if (settings.key.trim()) headers.authorization = `Bearer ${settings.key.trim()}`;
  let res: Response;
  try {
    res = await fetch(url, { method: 'POST', signal, headers, body: JSON.stringify({ model: settings.model.trim(), ...body }) });
  } catch (e) {
    if (signal?.aborted) throw e;
    if (settings.provider === 'anything') throw new Error(errors.t.down);
    throw new Error(isLocal(settings) ? errors.t.offline : (e instanceof Error ? e.message : String(e)));
  }
  if (!res.ok) {
    let detail = '';
    let code = '';
    try {
      const j = (await res.json()) as { error?: { message?: string; code?: string } | string };
      detail = typeof j.error === 'string' ? j.error : (j.error?.message ?? '');
      code = typeof j.error === 'object' ? (j.error?.code ?? '') : '';
    } catch {
      /* no JSON body */
    }
    const e = errors.t;
    if (settings.provider === 'anything') {
      const err = new Error(code === 'daily' ? e.daily : code === 'busy' || res.status === 429 ? e.busy : e.down);
      // Busy for a moment (not used up for today): callers may wait and try again.
      if (code !== 'daily' && (code === 'busy' || res.status === 429)) (err as Error & { busy?: boolean }).busy = true;
      throw err;
    }
    const hint = res.status === 401 || res.status === 403 ? ` ${e.key}` : res.status === 429 ? ` ${e.limit}` : '';
    throw new Error(`${e.status(res.status)}${hint}${detail ? ` (${detail.slice(0, 200)})` : ''}`);
  }
  return res;
}

export async function explain(
  settings: AiSettings,
  o: { word?: string; sentence: string; lang: string; userLang: string },
  signal?: AbortSignal,
): Promise<Explanation> {
  const res = await request(settings, { temperature: 0.2, messages: [{ role: 'user', content: buildPrompt(o) }] }, signal);
  const j = (await res.json()) as { choices?: { message?: { content?: string } }[] };
  const content = j.choices?.[0]?.message?.content;
  if (!content) throw new Error(errors.t.empty);
  return parseExplanation(content);
}

/** Pieces of text in an OpenAI-style stream ("data: {...}" lines). */
export function streamDeltas(chunk: string): string[] {
  const out: string[] = [];
  for (const line of chunk.split('\n')) {
    const l = line.trim();
    if (!l.startsWith('data:')) continue;
    const data = l.slice(5).trim();
    if (!data || data === '[DONE]') continue;
    try {
      const j = JSON.parse(data) as { choices?: { delta?: { content?: string }; message?: { content?: string } }[] };
      const t = j.choices?.[0]?.delta?.content ?? j.choices?.[0]?.message?.content;
      if (t) out.push(t);
    } catch {
      /* incomplete line: ignored */
    }
  }
  return out;
}

/** A chat answer, streamed: `onText` gets the whole answer so far after each piece. */
export async function chat(settings: AiSettings, messages: ChatMessage[], onText: (text: string) => void, signal?: AbortSignal): Promise<string> {
  const res = await request(settings, { temperature: 0.4, stream: true, messages }, signal);
  let text = '';
  if (!res.body || !(res.headers.get('content-type') ?? '').includes('event-stream')) {
    // A service that ignores "stream": one JSON answer.
    const j = (await res.json()) as { choices?: { message?: { content?: string } }[] };
    text = j.choices?.[0]?.message?.content ?? '';
    onText(text);
  } else {
    const reader = res.body.getReader();
    const dec = new TextDecoder();
    let buf = '';
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      buf += dec.decode(value, { stream: true });
      const cut = buf.lastIndexOf('\n');
      if (cut < 0) continue;
      for (const t of streamDeltas(buf.slice(0, cut))) text += t;
      buf = buf.slice(cut + 1);
      onText(text);
    }
    for (const t of streamDeltas(buf)) text += t;
    onText(text);
  }
  if (!text.trim()) throw new Error(errors.t.empty);
  return text;
}

/** What the chat assistant knows about the app and the open project. */
export function chatSystemPrompt(o: { projectName?: string; lang?: string; userLang?: string; language: boolean }): string {
  const app = promptLangName(locale());
  return [
    'You are the friendly helper inside ANY-thing, a free flashcard and language-learning app that runs in the browser and keeps all data on the device.',
    `Answer in ${app} unless the user writes in another language; be short, clear and encouraging. Use simple Markdown (bold, lists) only when it helps.`,
    'How ANY-thing works: a project holds cards about one topic and is saved as one .anything file (in this browser or as a file). Projects can be split into decks.',
    'Cards are added one by one ("Add word" / "Add card") or many at once (a pasted list, one per line). Studying shows cards when they are due (FSRS scheduling); the buttons Again, Hard, Good, Easy decide when a card comes back; → skips a card, U undoes.',
    'Language projects also have Reading: paste a text, tap words to see pinyin, meaning, word type, German articles and verb forms, mark them and make cards from them; the Words page lists saved words and copies them (text, Markdown, tab-separated for Anki/Excel).',
    'Settings: app language (English, German, Chinese), storage (move projects between browser and file, export, share), backups (automatic copies in the browser plus copies on the device with a weekly reminder), and this AI helper.',
    'To move a project to another device: export the .anything file and open it there.',
    o.projectName ? `The user has the project "${o.projectName}" open${o.language && o.lang ? `; they learn ${promptLangName(o.lang)} and speak ${promptLangName(o.userLang ?? '')}` : ''}.` : '',
    'For Chinese words give pinyin with tone marks and use simplified characters only. When asked about words, give meaning, word type and one or two short example sentences with translation.',
    'If you are not sure about something in the app, say so instead of inventing features.',
  ]
    .filter(Boolean)
    .join('\n');
}
