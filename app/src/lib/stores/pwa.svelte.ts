// This Source Code Form is subject to the terms of the Mozilla Public License, v. 2.0. If a copy of the MPL was not distributed with this file, You can obtain one at https://mozilla.org/MPL/2.0/.
// Installing the web app and updating it (docs/publishing.md, F-APP-07).
//
// - Registers the service worker (production builds only), so the app works offline.
// - Keeps the browser's install prompt so the UI can offer an "Install app" button.
// - When a new version has been downloaded, offers "Reload" instead of switching
//   underneath the user in the middle of a review; at the next start it is used at once.

import { toast } from './toast.svelte';
import { saveNow } from './project.svelte';
import { isNative } from '../native';
import { messages } from '../i18n/i18n.svelte';

const m = messages({
  en: {
    updateReady: 'A new version of ANY-thing is ready.',
    reload: 'Reload',
    installed: 'ANY-thing is installed. You can start it like any other app.',
  },
  de: {
    updateReady: 'Eine neue Version von ANY-thing ist bereit.',
    reload: 'Neu laden',
    installed: 'ANY-thing ist installiert. Du kannst es wie jede andere App starten.',
  },
  zh: {
    updateReady: 'ANY-thing 有新版本可用。',
    reload: '重新加载',
    installed: 'ANY-thing 已安装，可以像其他应用一样打开。',
  },
});

interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

type Platform = 'ios' | 'android' | 'desktop';

function detectPlatform(): Platform {
  const ua = navigator.userAgent;
  if (/iPhone|iPad|iPod/.test(ua) || (ua.includes('Macintosh') && navigator.maxTouchPoints > 1)) return 'ios';
  if (/Android/.test(ua)) return 'android';
  return 'desktop';
}

const standalone = () =>
  matchMedia('(display-mode: standalone)').matches ||
  (navigator as Navigator & { standalone?: boolean }).standalone === true;

export const pwa = $state({
  /** The browser offers a native install dialog right now. */
  canPrompt: false,
  /** Running as an installed app. */
  installed: typeof window !== 'undefined' && (standalone() || isNative),
  /** A new version is ready; reloading activates it. */
  updateReady: false,
  /** Works offline (service worker active). */
  offlineReady: false,
  platform: (typeof navigator !== 'undefined' ? detectPlatform() : 'desktop') as Platform,
});

let deferred: BeforeInstallPromptEvent | null = null;
let registration: ServiceWorkerRegistration | null = null;

/** Show the browser's install dialog. Returns true if the user installed the app. */
export async function install(): Promise<boolean> {
  if (!deferred) return false;
  const ev = deferred;
  deferred = null;
  pwa.canPrompt = false;
  await ev.prompt();
  const { outcome } = await ev.userChoice;
  return outcome === 'accepted';
}

/** Activate the waiting version and reload. */
export async function applyUpdate(): Promise<void> {
  // Save the open project before the page goes away (the journal would cover it, but
  // a saved file is better).
  await saveNow().catch(() => undefined);
  const waiting = registration?.waiting;
  if (!waiting) {
    location.reload();
    return;
  }
  navigator.serviceWorker.addEventListener('controllerchange', () => location.reload(), { once: true });
  waiting.postMessage('skipWaiting');
}

function announceUpdate(): void {
  if (pwa.updateReady) return;
  pwa.updateReady = true;
  toast(m.t.updateReady, { action: { label: m.t.reload, run: () => void applyUpdate() }, ms: 15000 });
}

export function initPwa(): void {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferred = e as BeforeInstallPromptEvent;
    pwa.canPrompt = true;
  });
  window.addEventListener('appinstalled', () => {
    deferred = null;
    pwa.canPrompt = false;
    pwa.installed = true;
    toast(m.t.installed, { kind: 'success' });
  });
  matchMedia('(display-mode: standalone)').addEventListener('change', () => (pwa.installed = standalone()));

  // The native app has its files on the device already: no service worker there.
  if (!import.meta.env.PROD || !('serviceWorker' in navigator) || isNative) return;
  window.addEventListener('load', async () => {
    try {
      registration = await navigator.serviceWorker.register('./sw.js', { scope: './' });
      const hadController = !!navigator.serviceWorker.controller;
      // A version downloaded last time: switch to it now, at the start, before anything
      // is open (otherwise people can stay on an old version for a long time).
      if (registration.waiting && hadController) {
        void applyUpdate();
        return;
      }
      registration.addEventListener('updatefound', () => {
        const sw = registration?.installing;
        sw?.addEventListener('statechange', () => {
          if (sw.state !== 'installed') return;
          if (navigator.serviceWorker.controller) announceUpdate();
          else pwa.offlineReady = true;
        });
      });
      await navigator.serviceWorker.ready;
      pwa.offlineReady = true;
      // Look for new versions when the app comes back to the foreground, at most hourly.
      let lastCheck = Date.now();
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible' && Date.now() - lastCheck > 3_600_000) {
          lastCheck = Date.now();
          void registration?.update().catch(() => {});
        }
      });
    } catch (e) {
      console.warn('Service worker registration failed', e);
    }
  });
}
