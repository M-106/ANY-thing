// This Source Code Form is subject to the terms of the Mozilla Public License, v. 2.0. If a copy of the MPL was not distributed with this file, You can obtain one at https://mozilla.org/MPL/2.0/.
// The single interface between UI and core (docs/architecture.md).
// Implementations: WasmBridge (web, this phase) and TauriBridge (optional apps, track A1).

import type {
  Deck,
  AnswerCheck, Applied, Command, Manifest, Note, NoteRow, NoteType, Outcome, Overview, ProjectMeta, Queue,
  Rating, ReaderText, RenderedCard, Settings, TextRow, Word,
} from './types';

/** Opaque id of an open project session inside the core. */
export type Handle = number;

export interface CoreBridge {
  version(): Promise<string>;
  readManifest(bytes: Uint8Array): Promise<Manifest>;
  create(meta: ProjectMeta, deviceId: string, app: string, now: number, seed: number, utcOffset: number): Promise<Handle>;
  open(bytes: Uint8Array, deviceId: string, app: string, seed: number, utcOffset: number): Promise<Handle>;
  close(h: Handle): Promise<void>;

  manifest(h: Handle): Promise<Manifest>;
  noteTypes(h: Handle): Promise<NoteType[]>;
  settings(h: Handle): Promise<Settings>;
  note(h: Handle, id: string): Promise<Note>;
  isReadOnly(h: Handle): Promise<boolean>;
  /** Lines of the file this version could not read (kept and saved unchanged). */
  keptLines(h: Handle): Promise<number>;
  canUndo(h: Handle): Promise<boolean>;

  apply(h: Handle, cmd: Command, now: number): Promise<Applied>;
  answer(h: Handle, card: string, rating: Rating, elapsedMs: number, now: number): Promise<Applied>;
  undo(h: Handle, now: number): Promise<boolean>;
  /** Ids for the records the next apply/answer creates (crash-journal replay). */
  reuseIds(h: Handle, ids: string[]): Promise<void>;

  /** `decks`: deck ids to study ("" = notes in no deck); empty or missing = all. */
  /** Today's queue; `skipped` cards (shown, not answered) are passed over until nothing else is left. */
  queue(h: Handle, now: number, decks?: string[], skipped?: string[]): Promise<Queue>;
  decks(h: Handle): Promise<Deck[]>;
  overview(h: Handle, now: number): Promise<Overview>;
  previewAnswers(h: Handle, card: string, now: number): Promise<Outcome[]>;
  render(h: Handle, card: string): Promise<RenderedCard>;
  checkAnswer(h: Handle, card: string, typed: string): Promise<AnswerCheck>;
  previewNote(h: Handle, noteType: string, fields: Record<string, string>): Promise<RenderedCard[]>;
  /** `deck`: only notes in this deck ("" = in no deck). */
  notes(h: Handle, filter: string, limit: number, deck?: string | null): Promise<NoteRow[]>;
  texts(h: Handle): Promise<TextRow[]>;
  text(h: Handle, id: string): Promise<ReaderText>;
  words(h: Handle): Promise<Word[]>;
  save(h: Handle, now: number): Promise<Uint8Array>;
}
