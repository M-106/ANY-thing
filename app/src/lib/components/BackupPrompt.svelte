<!-- This Source Code Form is subject to the terms of the Mozilla Public License, v. 2.0. If a copy of the MPL was not distributed with this file, You can obtain one at https://mozilla.org/MPL/2.0/. -->
<!-- "Time for a backup": asks at most once a week, only for projects that changed since their
     last copy (sooner after big changes), see stores/safecopy.svelte.ts. One click saves
     copies of all of them. -->
<script lang="ts">
  import ShieldCheck from '@lucide/svelte/icons/shield-check';
  import Button from '../design/Button.svelte';
  import { library } from '../stores/library.svelte';
  import { router } from '../stores/router.svelte';
  import { copyProjects } from '../stores/project.svelte';
  import {
    allowFolder, chooseFolder, dueProjects, folder, KEEP, markAsked, supportsFolder, type CopyState,
  } from '../stores/safecopy.svelte';
  import { errorMessage, toast } from '../stores/toast.svelte';
  import { localeTag, messages } from '../i18n/i18n.svelte';
  import { ago } from '../util/ago';

  const m = messages({
    en: {
      title: 'Time for a backup',
      text: 'Your projects changed since their last backup. A copy on your device keeps them safe — even if the browser clears its data.',
      never: 'never backed up',
      last: (when: string, rel: string) => `last backup ${when} (${rel})`,
      changes: (n: number) => (n === 1 ? '1 change since' : `${n} changes since`),
      inFolder: (f: string) => `in folder “${f}”`,
      inDownloads: 'in your downloads',
      target: (f: string) => `Saved to the folder “${f}”.`,
      change: 'Change',
      pickFirst: 'Choose a folder once (e.g. Documents) — ANY-thing remembers it.',
      downloads: 'The backup is saved to your download folder.',
      newCopy: (n: number) => `New backup (the ${n} newest are kept)`,
      replace: 'Replace the last backup',
      save: 'Back up now',
      pickAndSave: 'Choose folder and back up',
      later: 'Later',
      hint: 'Reminders can be turned off in Settings → Backups.',
      done: (n: number, f: string | null) => (n === 1 ? '1 project' : `${n} projects`) + (f ? ` backed up in “${f}”.` : ' backed up.'),
      failed: (e: string) => `The backup could not be saved: ${e}`,
    },
    de: {
      title: 'Zeit für eine Sicherung',
      text: 'Deine Projekte haben sich seit der letzten Sicherung geändert. Eine Kopie auf deinem Gerät schützt sie – auch wenn der Browser seine Daten löscht.',
      never: 'noch nie gesichert',
      last: (when, rel) => `letzte Sicherung ${when} (${rel})`,
      changes: (n) => (n === 1 ? '1 Änderung seitdem' : `${n} Änderungen seitdem`),
      inFolder: (f) => `im Ordner „${f}“`,
      inDownloads: 'in deinen Downloads',
      target: (f) => `Gespeichert wird im Ordner „${f}“.`,
      change: 'Ändern',
      pickFirst: 'Wähle einmal einen Ordner (z. B. Dokumente) – ANY-thing merkt ihn sich.',
      downloads: 'Die Sicherung wird in deinen Download-Ordner gespeichert.',
      newCopy: (n) => `Neue Sicherung (die ${n} neuesten bleiben)`,
      replace: 'Letzte Sicherung ersetzen',
      save: 'Jetzt sichern',
      pickAndSave: 'Ordner wählen und sichern',
      later: 'Später',
      hint: 'Die Erinnerung kannst du unter Einstellungen → Sicherungen abschalten.',
      done: (n, f) => (n === 1 ? '1 Projekt' : `${n} Projekte`) + (f ? ` gesichert in „${f}“.` : ' gesichert.'),
      failed: (e) => `Die Sicherung konnte nicht gespeichert werden: ${e}`,
    },
    zh: {
      title: '该备份了',
      text: '自上次备份以来，你的项目有了变化。在设备上保存一份副本可以保护它们——即使浏览器清除了数据。',
      never: '从未备份',
      last: (when, rel) => `上次备份 ${when}（${rel}）`,
      changes: (n) => `此后有 ${n} 处更改`,
      inFolder: (f) => `位于文件夹“${f}”`,
      inDownloads: '位于下载文件夹',
      target: (f) => `将保存到文件夹“${f}”。`,
      change: '更改',
      pickFirst: '请选择一次文件夹（例如“文档”），ANY-thing 会记住它。',
      downloads: '备份将保存到你的下载文件夹。',
      newCopy: (n) => `新建备份（保留最新的 ${n} 个）`,
      replace: '替换上一次的备份',
      save: '立即备份',
      pickAndSave: '选择文件夹并备份',
      later: '稍后',
      hint: '可在 设置 → 备份 中关闭提醒。',
      done: (n, f) => `已备份 ${n} 个项目` + (f ? `，位于“${f}”。` : '。'),
      failed: (e) => `无法保存备份：${e}`,
    },
  });

  let dialog = $state<HTMLDialogElement | null>(null);
  let due = $state<{ projectId: string; state: CopyState }[]>([]);
  let dir = $state<FileSystemDirectoryHandle | null>(null);
  let replaceLast = $state(false);
  let busy = $state(false);
  let checked = false;

  // Checked once per visit, a few seconds after the app settled — never while studying or adding.
  $effect(() => {
    const r = router.route.name;
    if (checked || !library.loaded || r === 'review' || r === 'add' || r === 'edit') return;
    checked = true;
    setTimeout(() => void check(), 4000);
  });

  async function check() {
    const list = await dueProjects(library.entries.map((e) => e.projectId)).catch(() => []);
    if (!list.length || router.route.name === 'review') return;
    due = list;
    dir = supportsFolder ? await folder() : null;
    dialog?.showModal();
  }

  const name = (id: string) => library.entries.find((e) => e.projectId === id)?.name ?? '';
  const fmt = $derived(new Intl.DateTimeFormat(localeTag(), { dateStyle: 'medium' }));
  const anyFolderCopy = $derived(!!dir && due.some((d) => d.state.copies[0]?.where === 'folder'));

  function close() {
    void markAsked();
    dialog?.close();
  }

  async function changeFolder() {
    const picked = await chooseFolder().catch(() => null);
    if (picked) dir = picked;
  }

  async function save() {
    busy = true;
    try {
      // Folder access is asked for first, while the click still counts as the user's.
      if (supportsFolder && !dir) dir = await chooseFolder();
      if (supportsFolder && !dir) return; // cancelled
      if (dir && !(await allowFolder(dir))) throw new Error('permission');
      const n = await copyProjects(due.map((d) => d.projectId), { replaceLast: replaceLast && anyFolderCopy, dir });
      toast(m.t.done(n, dir?.name ?? null), { kind: 'success' });
      close();
    } catch (e) {
      toast(m.t.failed(errorMessage(e)), { kind: 'error' });
    } finally {
      busy = false;
    }
  }
</script>

<dialog class="ask" bind:this={dialog} aria-labelledby="backup-title" oncancel={(e) => { e.preventDefault(); close(); }}>
  <span class="ic" aria-hidden="true"><ShieldCheck size={26} /></span>
  <h2 id="backup-title">{m.t.title}</h2>
  <p class="muted">{m.t.text}</p>

  <ul class="projects">
    {#each due as d (d.projectId)}
      {@const last = d.state.copies[0]}
      <li>
        <strong>{name(d.projectId)}</strong>
        <span class="muted small">
          {#if last}
            {m.t.last(fmt.format(last.time), ago(last.time))} · {last.where === 'folder' ? m.t.inFolder(last.folder ?? '') : m.t.inDownloads}
          {:else}
            {m.t.never}
          {/if}
          · {m.t.changes(d.state.changes)}
        </span>
      </li>
    {/each}
  </ul>

  <div class="where small">
    {#if dir}
      <span>{m.t.target(dir.name)}</span> <button type="button" class="link" onclick={changeFolder}>{m.t.change}</button>
    {:else if supportsFolder}
      <span>{m.t.pickFirst}</span>
    {:else}
      <span>{m.t.downloads}</span>
    {/if}
  </div>

  {#if anyFolderCopy}
    <fieldset class="mode small">
      <label><input type="radio" name="copy-mode" checked={!replaceLast} onchange={() => (replaceLast = false)} /> {m.t.newCopy(KEEP)}</label>
      <label><input type="radio" name="copy-mode" checked={replaceLast} onchange={() => (replaceLast = true)} /> {m.t.replace}</label>
    </fieldset>
  {/if}

  <div class="actions">
    <!-- svelte-ignore a11y_autofocus -->
    <Button variant="primary" autofocus disabled={busy} onclick={save}>
      <ShieldCheck size={18} /> {supportsFolder && !dir ? m.t.pickAndSave : m.t.save}
    </Button>
    <Button variant="ghost" disabled={busy} onclick={close}>{m.t.later}</Button>
  </div>
  <p class="muted hint">{m.t.hint}</p>
</dialog>

<style>
  .ask {
    border: 1px solid var(--border); border-radius: var(--radius-xl); padding: var(--space-6) var(--space-5); width: min(460px, calc(100vw - 32px));
    background: var(--surface); color: var(--text); box-shadow: var(--shadow-card); text-align: center;
  }
  .ask::backdrop { background: rgb(0 0 0 / .35); backdrop-filter: blur(2px); }
  .ask h2 { margin: var(--space-3) 0 var(--space-2); font-size: 1.25rem; }
  .ask > p { margin: 0 0 var(--space-4); }
  .ic { width: 52px; height: 52px; border-radius: 50%; display: inline-grid; place-items: center; background: color-mix(in srgb, var(--accent-500) 16%, transparent); color: var(--accent-500); }
  .projects { list-style: none; margin: 0 0 var(--space-3); padding: 0; display: flex; flex-direction: column; gap: var(--space-2); text-align: left; }
  .projects li { display: flex; flex-direction: column; padding: var(--space-2) var(--space-3); border: 1px solid var(--border); border-radius: var(--radius-m); }
  .small { font-size: .8125rem; }
  .where { margin-bottom: var(--space-3); }
  .link { background: none; border: 0; padding: 0; color: var(--accent-600, var(--accent-500)); text-decoration: underline; cursor: pointer; font: inherit; }
  .mode { border: 0; margin: 0 0 var(--space-4); padding: 0; display: flex; flex-direction: column; gap: 4px; text-align: left; }
  .actions { display: flex; flex-direction: column; gap: var(--space-2); }
  .hint { font-size: .75rem; margin: var(--space-3) 0 0; }
</style>
