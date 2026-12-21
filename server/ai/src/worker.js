// This Source Code Form is subject to the terms of the Mozilla Public License, v. 2.0. If a copy of the MPL was not distributed with this file, You can obtain one at https://mozilla.org/MPL/2.0/.
// ANY-thing AI: answers the app's chat and dictionary questions with Workers AI.
//
// It speaks a small part of the OpenAI chat API (POST /v1/chat/completions, with or
// without streaming), so the app uses it like any other AI service. Nothing is stored or
// logged here. Protection: only allowed websites, size limits, a per-address rate limit,
// and Cloudflare's free daily allocation as a hard cap (no costs on the free plan).

const LIMITS = { messages: 24, chars: 4000, total: 16000, maxTokens: 1024, imageMaxTokens: 2048, image: 1_500_000 };

/**
 * A message's content: text, or text plus one picture (OpenAI style:
 * [{ type: 'text', text }, { type: 'image_url', image_url: { url: 'data:image/…;base64,…' } }]).
 * Returns { text, image } or null when it is not allowed.
 */
function readContent(content) {
  if (typeof content === 'string') return { text: content, image: null };
  if (!Array.isArray(content) || content.length > 4) return null;
  let text = '';
  let image = null;
  for (const part of content) {
    if (part?.type === 'text' && typeof part.text === 'string') text += part.text;
    else if (part?.type === 'image_url' && typeof part.image_url?.url === 'string' && !image) {
      const url = part.image_url.url;
      if (!/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(url) || url.length > LIMITS.image) return null;
      image = url;
    } else return null;
  }
  return { text, image };
}

/** Keeps "<think>…</think>" parts (a model thinking aloud) out of the answer, also across pieces. */
export class ThinkFilter {
  constructor() {
    this.inside = false;
    this.held = '';
  }
  push(text) {
    let s = this.held + text;
    this.held = '';
    let out = '';
    for (;;) {
      const tag = this.inside ? '</think>' : '<think>';
      const at = s.indexOf(tag);
      if (at >= 0) {
        if (!this.inside) out += s.slice(0, at);
        s = s.slice(at + tag.length);
        this.inside = !this.inside;
        continue;
      }
      // A tag may be cut in half at the end: hold back what could be its start.
      let keep = 0;
      for (let n = Math.min(tag.length - 1, s.length); n > 0; n--) {
        if (tag.startsWith(s.slice(-n))) {
          keep = n;
          break;
        }
      }
      if (!this.inside) out += s.slice(0, s.length - keep);
      this.held = s.slice(s.length - keep);
      return out;
    }
  }
  end() {
    const rest = this.inside ? '' : this.held;
    this.held = '';
    return rest;
  }
}

/** The text in one event of a Workers AI stream (its own shape or the OpenAI shape). */
export function eventText(data) {
  try {
    const j = JSON.parse(data);
    if (typeof j.response === 'string') return j.response;
    const c = j.choices?.[0];
    return c?.delta?.content ?? c?.message?.content ?? c?.text ?? '';
  } catch {
    return '';
  }
}

/** The answer text of a non-streamed Workers AI result. */
export function resultText(r) {
  if (typeof r === 'string') return r;
  if (typeof r?.response === 'string') return r.response;
  const c = r?.choices?.[0];
  return c?.message?.content ?? c?.text ?? '';
}

/** Checks and trims the request; returns an error text or the input for the model. */
export function checkBody(body, model = '') {
  if (!body || !Array.isArray(body.messages) || body.messages.length === 0) return { error: 'messages missing' };
  if (body.messages.length > LIMITS.messages) return { error: 'too many messages' };
  let total = 0;
  let images = 0;
  const messages = [];
  for (const m of body.messages) {
    const c = m && ['system', 'user', 'assistant'].includes(m.role) ? readContent(m.content) : null;
    if (!c || (c.image && m.role !== 'user')) return { error: 'bad message' };
    if (c.text.length > LIMITS.chars) return { error: 'message too long' };
    total += c.text.length;
    if (c.image) {
      if (++images > 1) return { error: 'one picture per question' };
      messages.push({ role: m.role, content: [{ type: 'text', text: c.text }, { type: 'image_url', image_url: { url: c.image } }] });
    } else messages.push({ role: m.role, content: c.text });
  }
  if (total > LIMITS.total) return { error: 'request too long' };
  // Short, direct answers: Qwen3 models think aloud unless told "/no_think".
  if (/qwen3/i.test(model)) {
    const sys = messages.findIndex((m) => m.role === 'system');
    if (sys >= 0) messages[sys] = { role: 'system', content: `${messages[sys].content}\n/no_think` };
    else messages.unshift({ role: 'system', content: '/no_think' });
  }
  const maxTokens = Math.min(images ? LIMITS.imageMaxTokens : LIMITS.maxTokens, Math.max(16, Number(body.max_tokens) || 700));
  const temperature = Math.min(1.5, Math.max(0, Number.isFinite(body.temperature) ? body.temperature : 0.4));
  return { input: { messages, max_tokens: maxTokens, temperature }, stream: body.stream === true, image: images > 0 };
}

function cors(origin) {
  return {
    'access-control-allow-origin': origin,
    'access-control-allow-methods': 'POST, OPTIONS',
    'access-control-allow-headers': 'content-type',
    'access-control-max-age': '86400',
    vary: 'Origin',
  };
}

function json(status, body, headers) {
  return new Response(JSON.stringify(body), { status, headers: { ...headers, 'content-type': 'application/json' } });
}

/** Errors that mean "the free allocation for today is used up". */
const isQuota = (e) => /4006|neuron|allocation|quota|daily/i.test(String(e?.message ?? e));

/** Turns a Workers AI stream into an OpenAI-style stream without thinking parts. */
function toOpenAiStream(source) {
  const enc = new TextEncoder();
  const dec = new TextDecoder();
  const filter = new ThinkFilter();
  let buf = '';
  const send = (controller, text) => {
    if (text) controller.enqueue(enc.encode(`data: ${JSON.stringify({ choices: [{ index: 0, delta: { content: text } }] })}\n\n`));
  };
  return source.pipeThrough(
    new TransformStream({
      transform(chunk, controller) {
        buf += dec.decode(chunk, { stream: true });
        const lines = buf.split('\n');
        buf = lines.pop() ?? '';
        for (const line of lines) {
          const l = line.trim();
          if (!l.startsWith('data:')) continue;
          const data = l.slice(5).trim();
          if (!data || data === '[DONE]') continue;
          send(controller, filter.push(eventText(data)));
        }
      },
      flush(controller) {
        const l = buf.trim();
        if (l.startsWith('data:') && l.slice(5).trim() !== '[DONE]') send(controller, filter.push(eventText(l.slice(5).trim())));
        send(controller, filter.end());
        controller.enqueue(enc.encode('data: [DONE]\n\n'));
      },
    }),
  );
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const origin = request.headers.get('origin') ?? '';
    const allowed = (env.ALLOWED_ORIGINS ?? '').split(',').map((s) => s.trim()).filter(Boolean);
    if (!allowed.includes(origin)) return json(403, { error: { message: 'This website may not use ANY-thing AI.', code: 'origin' } }, {});
    const headers = cors(origin);
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers });
    if (request.method !== 'POST' || url.pathname !== '/v1/chat/completions') return json(404, { error: { message: 'Not found' } }, headers);

    if (env.LIMITER) {
      const key = request.headers.get('cf-connecting-ip') ?? 'unknown';
      const { success } = await env.LIMITER.limit({ key });
      if (!success) return json(429, { error: { message: 'Too many questions in a short time.', code: 'busy' } }, headers);
    }

    let body;
    try {
      body = await request.json();
    } catch {
      return json(400, { error: { message: 'Invalid JSON' } }, headers);
    }
    const checked = checkBody(body, env.MODEL);
    if (checked.error) return json(400, { error: { message: checked.error } }, headers);

    try {
      // Pictures (the picture tool) go to VISION_MODEL when set, else to MODEL.
      const model = checked.image && env.VISION_MODEL ? env.VISION_MODEL : env.MODEL;
      if (checked.stream) {
        const stream = await env.AI.run(model, { ...checked.input, stream: true });
        return new Response(toOpenAiStream(stream), { headers: { ...headers, 'content-type': 'text/event-stream', 'cache-control': 'no-store' } });
      }
      const result = await env.AI.run(model, checked.input);
      const filter = new ThinkFilter();
      const content = (filter.push(resultText(result)) + filter.end()).trim();
      return json(200, { choices: [{ index: 0, message: { role: 'assistant', content } }] }, headers);
    } catch (e) {
      // Only the error itself is logged, never what the user asked.
      console.error(`Workers AI: ${String(e?.message ?? e).slice(0, 300)}`);
      if (isQuota(e)) return json(429, { error: { message: 'The free AI is used up for today.', code: 'daily' } }, headers);
      return json(502, { error: { message: 'The AI did not answer.', code: 'ai' } }, headers);
    }
  },
};
