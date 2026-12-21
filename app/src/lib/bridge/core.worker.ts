// This Source Code Form is subject to the terms of the Mozilla Public License, v. 2.0. If a copy of the MPL was not distributed with this file, You can obtain one at https://mozilla.org/MPL/2.0/.
// Runs anything-core (WebAssembly) off the UI thread and exposes it via Comlink.

import * as Comlink from 'comlink';
import init, { Session, coreVersion, readManifest } from '../core-wasm/anything_wasm.js';
import type { CoreBridge, Handle } from './CoreBridge';

const ready = init();
const sessions = new Map<Handle, Session>();
let nextHandle = 1;

function get(h: Handle): Session {
  const s = sessions.get(h);
  if (!s) throw new Error('Project is not open');
  return s;
}

function register(s: Session, utcOffset: number): Handle {
  s.setUtcOffset(utcOffset);
  const h = nextHandle++;
  sessions.set(h, s);
  return h;
}

const api: CoreBridge = {
  async version() { await ready; return coreVersion(); },
  async readManifest(bytes) { await ready; return readManifest(bytes); },
  async create(meta, deviceId, app, now, seed, utcOffset) {
    await ready;
    return register(Session.create(meta, deviceId, app, now, seed), utcOffset);
  },
  async open(bytes, deviceId, app, seed, utcOffset) {
    await ready;
    return register(Session.open(bytes, deviceId, app, seed), utcOffset);
  },
  async close(h) { sessions.get(h)?.free(); sessions.delete(h); },

  async manifest(h) { return get(h).manifest(); },
  async noteTypes(h) { return get(h).noteTypes(); },
  async settings(h) { return get(h).settings(); },
  async note(h, id) { return get(h).note(id); },
  async isReadOnly(h) { return get(h).isReadOnly(); },
  async keptLines(h) { return get(h).keptLines(); },
  async canUndo(h) { return get(h).canUndo(); },

  async apply(h, cmd, now) { return get(h).apply(cmd, now); },
  async answer(h, card, rating, elapsedMs, now) { return get(h).answer(card, rating, elapsedMs, now); },
  async undo(h, now) { return get(h).undo(now); },
  async reuseIds(h, ids) { get(h).reuseIds(ids); },

  async queue(h, now, decks = [], skipped = []) { return get(h).queue(now, decks, skipped); },
  async decks(h) { return get(h).decks(); },
  async overview(h, now) { return get(h).overview(now); },
  async previewAnswers(h, card, now) { return get(h).previewAnswers(card, now); },
  async render(h, card) { return get(h).render(card); },
  async checkAnswer(h, card, typed) { return get(h).checkAnswer(card, typed); },
  async previewNote(h, noteType, fields) { return get(h).previewNote(noteType, fields); },
  async notes(h, filter, limit, deck) { return get(h).notes(filter, limit, deck ?? undefined); },
  async texts(h) { return get(h).texts(); },
  async text(h, id) { return get(h).text(id); },
  async words(h) { return get(h).words(); },
  async save(h, now) {
    const bytes = get(h).save(now);
    return Comlink.transfer(bytes, [bytes.buffer]);
  },
};

Comlink.expose(api);
