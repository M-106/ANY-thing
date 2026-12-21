// This Source Code Form is subject to the terms of the Mozilla Public License, v. 2.0. If a copy of the MPL was not distributed with this file, You can obtain one at https://mozilla.org/MPL/2.0/.
// The AI chat (F-AI-01): the conversation of this browser tab. It is kept in session storage
// (survives a reload, gone when the tab closes) and never in project files.

import type { ChatMessage } from '../language/ai';

const KEY = 'anything.chat';

function load(): ChatMessage[] {
  try {
    const v = JSON.parse(sessionStorage.getItem(KEY) ?? '[]') as unknown;
    return Array.isArray(v) ? (v as ChatMessage[]).filter((x) => x && (x.role === 'user' || x.role === 'assistant') && typeof x.content === 'string') : [];
  } catch {
    return [];
  }
}

export const chatState = $state<{ messages: ChatMessage[]; draft: string }>({ messages: load(), draft: '' });

export function saveChat(): void {
  try {
    sessionStorage.setItem(KEY, JSON.stringify(chatState.messages.slice(-60)));
  } catch {
    /* storage full: the chat still works */
  }
}

export function clearChat(): void {
  chatState.messages = [];
  saveChat();
}

/** Open the chat with a question ready to send (e.g. from the word panel). */
export function askInChat(question: string): void {
  chatState.draft = question;
  location.hash = '#/chat';
}
