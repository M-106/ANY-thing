// This Source Code Form is subject to the terms of the Mozilla Public License, v. 2.0. If a copy of the MPL was not distributed with this file, You can obtain one at https://mozilla.org/MPL/2.0/.
import { mount } from 'svelte';
import './app.css';
import App from './App.svelte';
import { initPwa } from './lib/stores/pwa.svelte';
import { errorMessage, toast } from './lib/stores/toast.svelte';
import { tr } from './lib/i18n/i18n.svelte';

const target = document.getElementById('app');
if (!target) throw new Error('#app missing');

// Never fail silently: unexpected errors are shown (and logged for the diagnostic report).
let lastShown = '';
function report(e: unknown): void {
  const msg = errorMessage(e);
  console.error(e);
  if (!msg || msg === lastShown) return;
  lastShown = msg;
  setTimeout(() => (lastShown = ''), 5000);
  toast(`${tr('Something went wrong:', 'Etwas ist schiefgelaufen:', '出错了：')} ${msg}`, { kind: 'error' });
}
window.addEventListener('error', (e) => report(e.error ?? e.message));
window.addEventListener('unhandledrejection', (e) => report(e.reason));

initPwa();

export default mount(App, { target });
