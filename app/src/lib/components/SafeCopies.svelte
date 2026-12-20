<!-- This Source Code Form is subject to the terms of the Mozilla Public License, v. 2.0. If a copy of the MPL was not distributed with this file, You can obtain one at https://mozilla.org/MPL/2.0/. -->
<!-- Settings → Backups → "On your device": copies outside the browser (stores/safecopy.svelte.ts).
     Pick the folder, back up now, see where and when each project was backed up (and whether
     the file is still there), restore one, or load any backup file. -->
<script lang="ts">
  import FolderOpen from '@lucide/svelte/icons/folder-open';
  import ShieldCheck from '@lucide/svelte/icons/shield-check';
  import Upload from '@lucide/svelte/icons/upload';
  import Button from '../design/Button.svelte';
  import { library, sortedEntries } from '../stores/library.svelte';
  import { copyProjects, inspectBackupFile, restoreBytes, useBackupFile, type BackupFile } from '../stores/project.svelte';
  import {
    allowFolder, chooseFolder, copyState, folder, KEEP, prefs, readCopy, setRemind, stillThere, supportsFolder, type CopyRecord, type CopyState,
  } from '../stores/safecopy.svelte';
  import { pickOpenFiles } from '../storage/files';
  import { errorMessage, toast } from '../stores/toast.svelte';
  import { localeTag, messages } from '../i18n/i18n.svelte';
  import { ago } from '../util/ago';

  const m = messages({
    en: {
      title: 'On your device',
      intro: 'Copies of your projects as files. They stay even if the browser clears its data — the safest kind of backup.',
      folder: (f: string) => `Backup folder: “${f}”`,
      noFolder: 'No backup folder chosen yet.',
      choose: 'Choose folder', change: 'Change folder',
      folderHint: 'Browsers cannot open folders themselves: you find it in your file manager where you chose it.',
      downloads: 'Backups are saved to your download folder (this browser cannot write to a folder).',
      remind: 'Remind me to back up (at most once a week, only after changes)',
      all: 'Back up all now', load: 'Load a backup …',
      never: 'Never backed up', last: (when: string, rel: string) => `Last backup: ${when} (${rel})`,
      inFolder: (f: string) => `folder “${f}”`, inDownloads: 'downloads',
      file: (n: string) => `file “${n}”`,
      changes: (n: number) => (n === 0 ? 'no changes since' : n === 1 ? '1 change since' : `${n} changes since`),
      cards: (a: number, b: number) => (a === b ? `${b} cards` : `cards ${a} → ${b}`),
      there: 'still there', missing: 'not found any more',
      now: 'Back up', older: (n: number) => `All backups (${n})`, restore: 'Restore', sure: 'Restore — sure?',
      restored: 'Restored. The version it replaced is kept among the automatic backups.',
      done: (n: number) => (n === 1 ? '1 project backed up.' : `${n} projects backed up.`),
      fileInfo: (name: string, when: string, cards: number) => `“${name}” from ${when} · ${cards} cards`,
      replaces: 'Replaces the project in your library (its current version is kept as an automatic backup).',
      adds: 'Is added to your library in this browser.',
      apply: 'Use this backup', cancel: 'Cancel',
      loaded: (n: string) => `“${n}” loaded from the backup.`,
      failed: (e: string) => `That did not work: ${e}`,
    },
    de: {
      title: 'Auf deinem Gerät',
      intro: 'Kopien deiner Projekte als Dateien. Sie bleiben, auch wenn der Browser seine Daten löscht – die sicherste Art von Sicherung.',
      folder: (f) => `Sicherungsordner: „${f}“`,
      noFolder: 'Noch kein Sicherungsordner gewählt.',
      choose: 'Ordner wählen', change: 'Ordner ändern',
      folderHint: 'Browser können Ordner nicht selbst öffnen: Du findest ihn im Datei-Explorer dort, wo du ihn ausgewählt hast.',
      downloads: 'Sicherungen werden in deinen Download-Ordner gespeichert (dieser Browser kann nicht in einen Ordner schreiben).',
      remind: 'Ans Sichern erinnern (höchstens einmal pro Woche, nur nach Änderungen)',
      all: 'Alle jetzt sichern', load: 'Sicherung laden …',
      never: 'Noch nie gesichert', last: (when, rel) => `Letzte Sicherung: ${when} (${rel})`,
      inFolder: (f) => `Ordner „${f}“`, inDownloads: 'Downloads',
      file: (n) => `Datei „${n}“`,
      changes: (n) => (n === 0 ? 'seitdem keine Änderungen' : n === 1 ? '1 Änderung seitdem' : `${n} Änderungen seitdem`),
      cards: (a, b) => (a === b ? `${b} Karten` : `Karten ${a} → ${b}`),
      there: 'noch vorhanden', missing: 'nicht mehr gefunden',
      now: 'Sichern', older: (n) => `Alle Sicherungen (${n})`, restore: 'Wiederherstellen', sure: 'Wirklich wiederherstellen?',
      restored: 'Wiederhergestellt. Die ersetzte Version liegt bei den automatischen Sicherungen.',
      done: (n) => (n === 1 ? '1 Projekt gesichert.' : `${n} Projekte gesichert.`),
      fileInfo: (name, when, cards) => `„${name}“ vom ${when} · ${cards} Karten`,
      replaces: 'Ersetzt das Projekt in deiner Bibliothek (die aktuelle Version bleibt als automatische Sicherung).',
      adds: 'Wird in diesem Browser zu deiner Bibliothek hinzugefügt.',
      apply: 'Diese Sicherung verwenden', cancel: 'Abbrechen',
      loaded: (n) => `„${n}“ aus der Sicherung geladen.`,
      failed: (e) => `Das hat nicht geklappt: ${e}`,
    },
    zh: {
      title: '在你的设备上',
      intro: '以文件形式保存的项目副本。即使浏览器清除数据，它们也会保留——这是最安全的备份方式。',
      folder: (f) => `备份文件夹：“${f}”`,
      noFolder: '尚未选择备份文件夹。',
      choose: '选择文件夹', change: '更改文件夹',
      folderHint: '浏览器无法自行打开文件夹：请在文件管理器中你选择它的位置找到它。',
      downloads: '备份会保存到你的下载文件夹（此浏览器无法写入文件夹）。',
      remind: '提醒我备份（每周最多一次，且仅在有更改后）',
      all: '立即全部备份', load: '加载备份…',
      never: '从未备份', last: (when, rel) => `上次备份：${when}（${rel}）`,
      inFolder: (f) => `文件夹“${f}”`, inDownloads: '下载文件夹',
      file: (n) => `文件“${n}”`,
      changes: (n) => (n === 0 ? '此后没有更改' : `此后有 ${n} 处更改`),
      cards: (a, b) => (a === b ? `${b} 张卡片` : `卡片 ${a} → ${b}`),
      there: '仍然存在', missing: '已找不到',
      now: '备份', older: (n) => `全部备份（${n}）`, restore: '恢复', sure: '确定恢复？',
      restored: '已恢复。被替换的版本保存在自动备份中。',
      done: (n) => `已备份 ${n} 个项目。`,
      fileInfo: (name, when, cards) => `“${name}”，${when} · ${cards} 张卡片`,
      replaces: '将替换资料库中的该项目（当前版本会保留为自动备份）。',
      adds: '将添加到此浏览器的资料库中。',
      apply: '使用此备份', cancel: '取消',
      loaded: (n) => `已从备份加载“${n}”。`,
      failed: (e) => `操作失败：${e}`,
    },
  });

  let dir = $state<FileSystemDirectoryHandle | null>(null);
  let remind = $state(true);
  let states = $state<Record<string, CopyState>>({});
  let present = $state<Record<string, Record<string, boolean> | null>>({});
  let busy = $state(false);
  let confirming = $state<string | null>(null);
  let picked = $state<BackupFile | null>(null);
  const entries = $derived(sortedEntries());
  const fmt = $derived(new Intl.DateTimeFormat(localeTag(), { dateStyle: 'medium', timeStyle: 'short' }));

  async function refresh() {
    dir = supportsFolder ? await folder() : null;
    remind = (await prefs()).remind;
    const s: Record<string, CopyState> = {};
    const there: Record<string, Record<string, boolean> | null> = {};
    for (const e of library.entries) {
      s[e.projectId] = await copyState(e.projectId);
      there[e.projectId] = await stillThere(s[e.projectId]!).catch(() => null);
    }
    states = s;
    present = there;
  }
  $effect(() => {
    void library.entries.length;
    void refresh();
  });

  async function run(fn: () => Promise<void>) {
    busy = true;
    try {
      await fn();
    } catch (e) {
      if ((e as DOMException)?.name !== 'AbortError') toast(m.t.failed(errorMessage(e)), { kind: 'error' });
    } finally {
      busy = false;
      void refresh();
    }
  }

  const pick = () => run(async () => { dir = (await chooseFolder()) ?? dir; });

  function backUp(ids: string[]) {
    void run(async () => {
      if (supportsFolder && !dir) dir = await chooseFolder();
      if (supportsFolder && !dir) return;
      if (dir && !(await allowFolder(dir))) throw new Error('permission');
      toast(m.t.done(await copyProjects(ids, { dir })), { kind: 'success' });
    });
  }

  function restore(projectId: string, c: CopyRecord) {
    const key = projectId + c.fileName;
    if (confirming !== key) {
      confirming = key;
      return;
    }
    confirming = null;
    void run(async () => {
      await restoreBytes(projectId, await readCopy(c.fileName));
      toast(m.t.restored, { kind: 'success' });
    });
  }

  function load() {
    void run(async () => {
      const [first] = await pickOpenFiles();
      if (first) picked = await inspectBackupFile(first.file);
    });
  }

  function usePicked() {
    const b = picked;
    if (!b) return;
    picked = null;
    void run(async () => {
      await useBackupFile(b);
      toast(m.t.loaded(b.name), { kind: 'success' });
    });
  }

  async function toggleRemind(e: Event) {
    remind = (e.currentTarget as HTMLInputElement).checked;
    await setRemind(remind);
  }
</script>

<section class="safe" id="safe-copies" aria-busy={busy}>
  <h3><ShieldCheck size={18} aria-hidden="true" /> {m.t.title}</h3>
  <p class="muted small">{m.t.intro}</p>

  <div class="folder">
    {#if supportsFolder}
      <span><FolderOpen size={16} aria-hidden="true" /> {dir ? m.t.folder(dir.name) : m.t.noFolder}</span>
      <Button size="s" disabled={busy} onclick={pick}>{dir ? m.t.change : m.t.choose}</Button>
    {:else}
      <span class="small">{m.t.downloads}</span>
    {/if}
  </div>
  {#if dir}<p class="muted small">{m.t.folderHint}</p>{/if}

  <label class="small remind"><input type="checkbox" checked={remind} onchange={toggleRemind} /> {m.t.remind}</label>

  <div class="row">
    <Button size="s" variant="primary" disabled={busy || !entries.length} onclick={() => backUp(entries.map((e) => e.projectId))}><ShieldCheck size={16} /> {m.t.all}</Button>
    <Button size="s" disabled={busy} onclick={load}><Upload size={16} /> {m.t.load}</Button>
  </div>

  {#if picked}
    <div class="picked">
      <strong class="small">{m.t.fileInfo(picked.name, fmt.format(picked.modifiedAt), picked.cards)}</strong>
      <p class="muted small">{picked.inLibrary ? m.t.replaces : m.t.adds}</p>
      <div class="row">
        <Button size="s" variant="primary" disabled={busy} onclick={usePicked}>{m.t.apply}</Button>
        <Button size="s" variant="ghost" onclick={() => (picked = null)}>{m.t.cancel}</Button>
      </div>
    </div>
  {/if}

  <ul class="list">
    {#each entries as e (e.projectId)}
      {@const s = states[e.projectId]}
      {@const last = s?.copies[0]}
      {@const there = present[e.projectId]}
      <li>
        <div class="head">
          <span class="pi" style:--tint={e.color} aria-hidden="true">{e.icon}</span>
          <div class="txt">
            <strong>{e.name}</strong>
            {#if last}
              <span class="small">{m.t.last(fmt.format(last.time), ago(last.time))}</span>
              <span class="muted small">
                {last.where === 'folder' ? m.t.inFolder(last.folder ?? '') : m.t.inDownloads} · {m.t.file(last.fileName)}
                {#if there && last.fileName in there}· <span class={there[last.fileName] ? 'ok' : 'bad'}>{there[last.fileName] ? m.t.there : m.t.missing}</span>{/if}
              </span>
              <span class="muted small">{m.t.changes(s.changes)} · {m.t.cards(last.cards, e.cards)}</span>
            {:else}
              <span class="muted small">{m.t.never}{s?.changes ? ' · ' + m.t.changes(s.changes) : ''}</span>
            {/if}
          </div>
          <Button size="s" disabled={busy} onclick={() => backUp([e.projectId])}>{m.t.now}</Button>
        </div>
        {#if s && s.copies.some((c) => c.where === 'folder')}
          <details>
            <summary class="small">{m.t.older(s.copies.length)} <span class="muted">(max. {KEEP})</span></summary>
            <ul class="copies">
              {#each s.copies as c (c.fileName + c.time)}
                <li class="small">
                  <span>{fmt.format(c.time)} · {c.where === 'folder' ? m.t.inFolder(c.folder ?? '') : m.t.inDownloads}</span>
                  {#if c.where === 'folder' && c.folder === dir?.name && !(there && there[c.fileName] === false)}
                    <Button size="s" variant={confirming === e.projectId + c.fileName ? 'danger' : 'ghost'} disabled={busy} onclick={() => restore(e.projectId, c)}>
                      {confirming === e.projectId + c.fileName ? m.t.sure : m.t.restore}
                    </Button>
                  {/if}
                </li>
              {/each}
            </ul>
          </details>
        {/if}
      </li>
    {/each}
  </ul>
</section>

<style>
  .safe { display: flex; flex-direction: column; gap: var(--space-2); padding-bottom: var(--space-4); margin-bottom: var(--space-3); border-bottom: 1px solid var(--border); }
  .safe[aria-busy='true'] { opacity: .7; }
  h3 { margin: 0; display: flex; align-items: center; gap: 6px; font-size: 1rem; }
  .small { font-size: .8125rem; }
  .folder { display: flex; align-items: center; justify-content: space-between; gap: var(--space-2); flex-wrap: wrap; }
  .folder span { display: inline-flex; align-items: center; gap: 6px; }
  .remind { display: flex; gap: 6px; align-items: flex-start; }
  .row { display: flex; flex-wrap: wrap; gap: var(--space-2); }
  .picked { padding: var(--space-3); border: 1px solid var(--accent-500); border-radius: var(--radius-m); display: flex; flex-direction: column; gap: var(--space-2); }
  .picked p { margin: 0; }
  .list { list-style: none; margin: var(--space-2) 0 0; padding: 0; display: flex; flex-direction: column; gap: var(--space-2); }
  .list > li { padding: var(--space-3); border: 1px solid var(--border); border-radius: var(--radius-m); display: flex; flex-direction: column; gap: var(--space-2); }
  .head { display: flex; gap: var(--space-3); align-items: center; }
  .txt { display: flex; flex-direction: column; flex: 1; min-width: 0; overflow-wrap: anywhere; }
  .pi { width: 32px; height: 32px; border-radius: 10px; display: grid; place-items: center; font-size: 1.125rem; background: color-mix(in srgb, var(--tint) 20%, transparent); flex: none; }
  .ok { color: var(--good); }
  .bad { color: var(--again, #c0392b); font-weight: 600; }
  .copies { list-style: none; margin: var(--space-2) 0 0; padding: 0; display: flex; flex-direction: column; gap: 4px; }
  .copies li { display: flex; justify-content: space-between; align-items: center; gap: var(--space-2); flex-wrap: wrap; }
</style>
