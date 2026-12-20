// This Source Code Form is subject to the terms of the Mozilla Public License, v. 2.0. If a copy of the MPL was not distributed with this file, You can obtain one at https://mozilla.org/MPL/2.0/.
// Toasts: bottom-centre, auto-dismiss after 4 s, optional action such as Undo (docs/design.md).

export interface Toast {
  id: number;
  message: string;
  kind: 'info' | 'success' | 'error';
  action?: { label: string; run: () => void };
}

export const toasts = $state<Toast[]>([]);
let nextId = 1;

export function toast(message: string, opts: { kind?: Toast['kind']; action?: Toast['action']; ms?: number } = {}): void {
  const t: Toast = { id: nextId++, message, kind: opts.kind ?? 'info', action: opts.action };
  toasts.push(t);
  setTimeout(() => dismiss(t.id), opts.ms ?? (opts.kind === 'error' ? 7000 : 4000));
}

export function dismiss(id: number): void {
  const i = toasts.findIndex((t) => t.id === id);
  if (i >= 0) toasts.splice(i, 1);
}

export function errorMessage(e: unknown): string {
  if (e instanceof Error) return e.message;
  return String(e);
}
