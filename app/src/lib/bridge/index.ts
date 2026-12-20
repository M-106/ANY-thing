// This Source Code Form is subject to the terms of the Mozilla Public License, v. 2.0. If a copy of the MPL was not distributed with this file, You can obtain one at https://mozilla.org/MPL/2.0/.
// Picks the bridge implementation. The web build always uses the WebAssembly worker.

import * as Comlink from 'comlink';
import type { CoreBridge } from './CoreBridge';

function createWasmBridge(): CoreBridge {
  const worker = new Worker(new URL('./core.worker.ts', import.meta.url), { type: 'module', name: 'anything-core' });
  worker.addEventListener('error', (e) => {
    // Loading the worker or the WebAssembly module failed (very old browser, blocked file).
    console.error('Core worker failed', e);
    window.dispatchEvent(new ErrorEvent('error', { message: 'The learning engine could not start. Please update your browser or reload the page.' }));
  });
  return Comlink.wrap<CoreBridge>(worker) as unknown as CoreBridge;
}

export const core: CoreBridge = createWasmBridge();
export type { CoreBridge, Handle } from './CoreBridge';
