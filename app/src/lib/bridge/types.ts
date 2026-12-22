// This Source Code Form is subject to the terms of the Mozilla Public License, v. 2.0. If a copy of the MPL was not distributed with this file, You can obtain one at https://mozilla.org/MPL/2.0/.
// DTOs exchanged with anything-core. Hand-written for phase 1, mirroring the serde
// shapes in crates/anything-core (see ADR-011); to be generated with specta later.

export type CardState = 'new' | 'learning' | 'review' | 'relearning';
export type Rating = 1 | 2 | 3 | 4;

export interface Manifest {
  format: 'anything';
  formatVersion: number;
  minReaderVersion: number;
  projectId: string;
  name: string;
  description: string;
  icon: string;
  color: string;
  /** `general` or `language`; missing in files from 0.1–0.2 (see `isLanguageProject`). */
  preset?: Preset;
  language?: { front?: string; back?: string } | null;
  createdAt: number;
  modifiedAt: number;
  modifiedBy: { deviceId: string; app: string };
  counts: { notes: number; cards: number; reviews: number; media: number };
  hasReviewHistory: boolean;
  template: boolean;
  license: string | null;
  author: string | null;
}

export interface Field { id: string; name: string; lang?: string; rtl?: boolean }
export interface Template { id: string; name: string; front: string; back: string }
export interface NoteType {
  id: string;
  name: string;
  kind: string;
  fields: Field[];
  templates: Template[];
  css: string;
  sortField?: string;
}

export interface Note {
  id: string;
  type: string;
  fields: Record<string, string>;
  tags: string[];
  /** Deck id; missing = in no deck. */
  deck?: string;
  created: number;
}

export interface Settings {
  desiredRetention: number;
  newPerDay: number;
  reviewsPerDay: number;
  learningSteps: string[];
  relearningSteps: string[];
  maximumIntervalDays: number;
  dayStartsAtHour: number;
}

export interface Queue {
  counts: { new: number; learning: number; review: number };
  next: string | null;
  nextLearningDue: number | null;
  reviewedToday: number;
}

export interface Overview {
  queue: Queue;
  notes: number;
  cards: number;
  newCards: number;
  learningCards: number;
  reviewCards: number;
  suspendedCards: number;
  reviewsTotal: number;
  forecast: number[];
  streak: number;
  /** One row per deck, plus id "" for notes in no deck (if any). Empty without decks. */
  decks: DeckRow[];
}

export interface Deck {
  id: string;
  name: string;
  created: number;
}

export interface DeckRow {
  /** "" = notes in no deck. */
  id: string;
  name: string;
  notes: number;
  cards: number;
  queue: Queue['counts'];
}

export interface Outcome {
  rating: Rating;
  kind: string;
  intervalMs: number;
  lapsed: boolean;
  schedule: { state: CardState; due: number };
}

export interface TtsDirective { lang: string; text: string }

export interface RenderedCard {
  cardId: string;
  templateName: string;
  front: string;
  back: string;
  ttsFront: TtsDirective[];
  ttsBack: TtsDirective[];
  /** The field the user can type as answer, if the card has one. */
  typeAnswer: TypeSpec | null;
}

export interface TypeSpec {
  field: string;
  lang: string | null;
  /** The template has {{type:Field}}: typing is always on for this card. */
  explicit: boolean;
  acceptsPinyin: boolean;
}

export type Verdict = 'correct' | 'almost' | 'wrong' | 'empty';
export interface DiffSeg { kind: 'ok' | 'extra' | 'missing'; text: string }
export interface AnswerCheck {
  verdict: Verdict;
  suggested: Rating | null;
  expected: string;
  comparedWith: string;
  viaAlternative: boolean;
  diff: DiffSeg[];
}

export interface NoteRow {
  id: string;
  /** Name of the note type, not its id. */
  noteType: string;
  sortText: string;
  secondText: string;
  tags: string[];
  cards: number;
  created: number;
  deck: string | null;
}

/** `created`: every id the command made, in order; journaled so a replay makes the same records. */
export interface Applied { ids: string[]; leech: boolean; created: string[] }

export interface ProjectMeta {
  name: string;
  description?: string;
  icon?: string;
  color?: string;
  frontLang?: string;
  backLang?: string;
  preset?: Preset;
}

export type Command =
  | { type: 'addNote'; noteType: string; fields: Record<string, string>; tags: string[]; deck?: string | null }
  | { type: 'addNotes'; notes: { noteType: string; fields: Record<string, string>; tags: string[] }[]; deck?: string | null }
  | { type: 'fillNotes'; notes: { id: string; fields: Record<string, string> }[] }
  | { type: 'updateNote'; id: string; fields: Record<string, string>; tags: string[] }
  | { type: 'deleteNote'; id: string }
  | { type: 'updateMeta'; name?: string; description?: string; icon?: string; color?: string }
  | { type: 'updateSettings'; desiredRetention?: number; newPerDay?: number; reviewsPerDay?: number }
  | { type: 'setSuspended'; card: string; suspended: boolean }
  | { type: 'addText'; title?: string; lang: string; body: string; deck?: string | null }
  | { type: 'updateText'; id: string; title?: string; body?: string }
  | { type: 'deleteText'; id: string }
  | ({ type: 'saveWord' } & WordInput)
  | { type: 'deleteWord'; word: string; lang: string }
  | { type: 'addDeck'; name: string }
  | { type: 'renameDeck'; id: string; name: string }
  | { type: 'deleteDeck'; id: string; deleteNotes?: boolean }
  | { type: 'moveNotes'; ids: string[]; deck: string | null }
  | { type: 'moveTexts'; ids: string[]; deck: string | null };

// ---------------------------------------------------------------- language extension

export type Preset = 'general' | 'language';

/** Language projects get the reader and word list. Files from 0.1–0.2 have no preset:
 *  they count as language projects when they have languages set. */
export function isLanguageProject(m: Pick<Manifest, 'preset' | 'language'> | null | undefined): boolean {
  if (!m) return false;
  return m.preset ? m.preset === 'language' : !!m.language;
}

export type WordStatus = '' | 'learn' | 'hard' | 'known';

export interface TextRow {
  id: string;
  title: string;
  lang: string;
  created: number;
  chars: number;
  preview: string;
  words: number;
  deck: string | null;
}

export interface ReaderText { id: string; title: string; lang: string; body: string; created: number; deck?: string }

export interface WordInput {
  word: string;
  lang: string;
  status: WordStatus;
  note: string;
  pron: string;
  pos: string;
  meaning: string;
  examples: string[];
  source?: string | null;
  noteId?: string | null;
}

export interface Word extends WordInput { id: string; created: number }
