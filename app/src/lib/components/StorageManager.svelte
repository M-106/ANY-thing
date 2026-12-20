<!-- This Source Code Form is subject to the terms of the Mozilla Public License, v. 2.0. If a copy of the MPL was not distributed with this file, You can obtain one at https://mozilla.org/MPL/2.0/. -->
<!-- Settings → Storage: where every project lives, how much space it uses, and the actions
     to move it (browser ⇄ file), export or share it, free space, or remove it. -->
<script lang="ts">
  import Globe from '@lucide/svelte/icons/globe';
  import HardDrive from '@lucide/svelte/icons/hard-drive';
  import Button from '../design/Button.svelte';
  import { library, sortedEntries, type LibraryEntry } from '../stores/library.svelte';
  import { deleteProjectBackups, exportProject, forget, moveProject, projectBytes, purgeDeleted, recentlyDeleted, restoreDeleted } from '../stores/project.svelte';
  import { errorMessage, toast } from '../stores/toast.svelte';
  import {
    askPersistence, backupsSize, canShareFiles, formatBytes, projectSize, shareFile, storageInfo, supportsFilePicker,
    type StorageInfo,
  } from '../storage/files';
  import { fileName } from '../util/format';
  import { isNative } from '../native';
  import { localeTag, messages } from '../i18n/i18n.svelte';

  const m = messages({
    en: {
      title: 'Storage',
      intro: 'Where your projects are saved and how much space they use. You can move a project between this browser and a file at any time.',
      used: (u: string, q: string) => `ANY-thing uses ${u} in this browser (${q} available).`,
      usedOnly: (u: string) => `ANY-thing uses ${u} in this browser.`,
      protected: '✓ Protected: the browser will not delete this data on its own.',
      unprotected: 'Not protected yet: if the disk gets very full, the browser may delete data of websites. Export files regularly, or ask the browser to keep it.',
      protect: 'Keep my data',
      protectNo: 'The browser did not agree (it often does once the app is installed or used regularly).',
      inBrowser: 'In this browser', inApp: 'In the app', inFile: (n: string) => `File: ${n}`,
      size: (s: string) => `Project ${s}`, sizeUnknown: 'Size shown after opening',
      backups: (s: string) => `Backups ${s}`,
      toFile: 'Move to a file', toBrowser: 'Move to the browser', export: 'Export', share: 'Share',
      delBackups: 'Delete backups', delete: 'Delete', remove: 'Remove',
      confirmToBrowser: (n: string) => `Move "${n}" into this browser? The file on your device stays where it is (you can delete it yourself afterwards); ANY-thing then uses the copy in the browser.`,
      confirmDelBackups: (n: string) => `Delete all automatic backups of "${n}" in this browser? The project itself is kept.`,
      confirmDelete: (n: string) => `Delete "${n}" from this browser? For 30 days you can bring it back under Settings → Your data → Recently deleted.`,
      deletedTitle: 'Recently deleted', deletedHint: 'Deleted projects are kept here for 30 days.', deletedOn: (d: string) => `deleted ${d}`,
      bringBack: 'Bring back', purge: 'Delete for good', confirmPurge: (n: string) => `Delete "${n}" for good? This cannot be undone.`,
      confirmRemove: (n: string) => `Remove "${n}" from ANY-thing? The file on your device is not deleted.`,
      backupsDeleted: 'Backups deleted', deleted: 'Project deleted', removed: 'Removed from ANY-thing',
      none: 'No projects yet.',
      cloudTitle: 'Google Drive, OneDrive, Dropbox …',
      cloud: 'Export the file into a folder that your cloud app syncs — or move the project to a file in that folder, then every save is synced. On phones, "Share" sends the file to Drive, mail or chat.',
      fileOnly: 'Files on your device need Chrome or Edge.',
    },
    de: {
      title: 'Speicher',
      intro: 'Wo deine Projekte gespeichert sind und wie viel Platz sie brauchen. Du kannst ein Projekt jederzeit zwischen diesem Browser und einer Datei verschieben.',
      used: (u, q) => `ANY-thing belegt ${u} in diesem Browser (${q} verfügbar).`,
      usedOnly: (u) => `ANY-thing belegt ${u} in diesem Browser.`,
      protected: '✓ Geschützt: Der Browser löscht diese Daten nicht von selbst.',
      unprotected: 'Noch nicht geschützt: Wird die Festplatte sehr voll, kann der Browser Daten von Websites löschen. Exportiere regelmäßig Dateien oder bitte den Browser, sie zu behalten.',
      protect: 'Daten behalten',
      protectNo: 'Der Browser hat nicht zugestimmt (meist klappt es, sobald die App installiert ist oder regelmäßig benutzt wird).',
      inBrowser: 'In diesem Browser', inApp: 'In der App', inFile: (n) => `Datei: ${n}`,
      size: (s) => `Projekt ${s}`, sizeUnknown: 'Größe nach dem Öffnen sichtbar',
      backups: (s) => `Sicherungen ${s}`,
      toFile: 'In eine Datei verschieben', toBrowser: 'In den Browser verschieben', export: 'Exportieren', share: 'Teilen',
      delBackups: 'Sicherungen löschen', delete: 'Löschen', remove: 'Entfernen',
      confirmToBrowser: (n) => `„${n}“ in diesen Browser verschieben? Die Datei auf deinem Gerät bleibt, wo sie ist (du kannst sie danach selbst löschen); ANY-thing nutzt dann die Kopie im Browser.`,
      confirmDelBackups: (n) => `Alle automatischen Sicherungen von „${n}“ in diesem Browser löschen? Das Projekt selbst bleibt erhalten.`,
      confirmDelete: (n) => `„${n}“ aus diesem Browser löschen? 30 Tage lang kannst du es unter Einstellungen → Deine Daten → Zuletzt gelöscht zurückholen.`,
      deletedTitle: 'Zuletzt gelöscht', deletedHint: 'Gelöschte Projekte bleiben hier 30 Tage lang.', deletedOn: (d) => `gelöscht am ${d}`,
      bringBack: 'Zurückholen', purge: 'Endgültig löschen', confirmPurge: (n) => `„${n}“ endgültig löschen? Das lässt sich nicht rückgängig machen.`,
      confirmRemove: (n) => `„${n}“ aus ANY-thing entfernen? Die Datei auf deinem Gerät wird nicht gelöscht.`,
      backupsDeleted: 'Sicherungen gelöscht', deleted: 'Projekt gelöscht', removed: 'Aus ANY-thing entfernt',
      none: 'Noch keine Projekte.',
      cloudTitle: 'Google Drive, OneDrive, Dropbox …',
      cloud: 'Exportiere die Datei in einen Ordner, den deine Cloud-App synchronisiert – oder verschiebe das Projekt in eine Datei in diesem Ordner, dann wird jedes Speichern synchronisiert. Am Handy schickt „Teilen“ die Datei an Drive, Mail oder Chat.',
      fileOnly: 'Dateien auf dem Gerät gehen nur mit Chrome oder Edge.',
    },
    zh: {
      title: '存储',
      intro: '你的项目保存在哪里、占用多少空间。你可以随时把项目在此浏览器和文件之间移动。',
      used: (u, q) => `ANY-thing 在此浏览器中占用 ${u}（可用 ${q}）。`,
      usedOnly: (u) => `ANY-thing 在此浏览器中占用 ${u}。`,
      protected: '✓ 已受保护：浏览器不会自行删除这些数据。',
      unprotected: '尚未受保护：磁盘空间严重不足时，浏览器可能会删除网站数据。请定期导出文件，或请求浏览器保留数据。',
      protect: '保留我的数据',
      protectNo: '浏览器未同意（安装应用或经常使用后通常就会同意）。',
      inBrowser: '在此浏览器中', inApp: '在应用中', inFile: (n) => `文件：${n}`,
      size: (s) => `项目 ${s}`, sizeUnknown: '打开后显示大小',
      backups: (s) => `备份 ${s}`,
      toFile: '移到文件', toBrowser: '移到浏览器', export: '导出', share: '分享',
      delBackups: '删除备份', delete: '删除', remove: '移除',
      confirmToBrowser: (n) => `把“${n}”移到此浏览器？设备上的文件会保留在原处（之后你可以自行删除），ANY-thing 将使用浏览器中的副本。`,
      confirmDelBackups: (n) => `删除此浏览器中“${n}”的所有自动备份？项目本身会保留。`,
      confirmDelete: (n) => `从此浏览器中删除“${n}”？30 天内可在 设置 → 你的数据 → 最近删除 中恢复。`,
      deletedTitle: '最近删除', deletedHint: '已删除的项目会在这里保留 30 天。', deletedOn: (d) => `删除于 ${d}`,
      bringBack: '恢复', purge: '永久删除', confirmPurge: (n) => `要永久删除“${n}”吗？此操作无法撤销。`,
      confirmRemove: (n) => `从 ANY-thing 中移除“${n}”？设备上的文件不会被删除。`,
      backupsDeleted: '备份已删除', deleted: '项目已删除', removed: '已从 ANY-thing 中移除',
      none: '还没有项目。',
      cloudTitle: 'Google Drive、OneDrive、Dropbox……',
      cloud: '把文件导出到云盘应用同步的文件夹中——或者把项目移到该文件夹中的文件，这样每次保存都会同步。在手机上，“分享”可以把文件发送到云盘、邮件或聊天应用。',
      fileOnly: '设备上的文件需要使用 Chrome 或 Edge。',
    },
  });

  interface Sizes { project: number | null; backups: number }

  let info = $state<StorageInfo | null>(null);
  let sizes = $state<Record<string, Sizes>>({});
  let busy = $state<string | null>(null);
  let deleted = $state<{ projectId: string; name: string; time: number }[]>([]);
  const canShare = canShareFiles();
  const entries = $derived(sortedEntries());

  async function refresh() {
    info = await storageInfo();
    const next: Record<string, Sizes> = {};
    for (const e of library.entries) {
      next[e.projectId] = { project: await projectSize(e.projectId, e.location), backups: await backupsSize(e.projectId) };
    }
    sizes = next;
    deleted = await recentlyDeleted().catch(() => []);
  }

  $effect(() => {
    void library.entries.length;
    void refresh();
  });

  const fmt = (n: number) => formatBytes(n, localeTag());

  async function run(id: string, fn: () => Promise<unknown>) {
    busy = id;
    try {
      await fn();
    } catch (err) {
      if ((err as DOMException)?.name !== 'AbortError') toast(errorMessage(err), { kind: 'error' });
    } finally {
      busy = null;
      void refresh();
    }
  }

  function move(e: LibraryEntry) {
    if (e.location.type === 'browser') {
      // No await before this: the file picker needs the click's user activation.
      void run(e.projectId, () => moveProject(e.projectId, 'file'));
    } else if (confirm(m.t.confirmToBrowser(e.name))) {
      void run(e.projectId, () => moveProject(e.projectId, 'browser'));
    }
  }

  function share(e: LibraryEntry) {
    void run(e.projectId, async () => shareFile(await projectBytes(e.projectId), fileName(e.name)));
  }

  function clearBackups(e: LibraryEntry) {
    if (!confirm(m.t.confirmDelBackups(e.name))) return;
    void run(e.projectId, async () => {
      await deleteProjectBackups(e.projectId);
      toast(m.t.backupsDeleted);
    });
  }

  function remove(e: LibraryEntry) {
    const inBrowser = e.location.type === 'browser';
    if (!confirm(inBrowser ? m.t.confirmDelete(e.name) : m.t.confirmRemove(e.name))) return;
    void run(e.projectId, async () => {
      await forget(e.projectId);
      toast(inBrowser ? m.t.deleted : m.t.removed);
    });
  }

  function purge(d: { projectId: string; name: string }) {
    if (!confirm(m.t.confirmPurge(d.name))) return;
    void run(d.projectId, () => purgeDeleted(d.projectId));
  }

  async function protect() {
    if (!(await askPersistence())) toast(m.t.protectNo);
    info = await storageInfo();
  }
</script>

<div class="panel" id="storage">
  <h2>{m.t.title}</h2>
  <p class="muted">{m.t.intro}</p>

  {#if info?.usage != null}
    <p>{info.quota ? m.t.used(fmt(info.usage), fmt(info.quota)) : m.t.usedOnly(fmt(info.usage))}</p>
  {/if}
  {#if info?.persisted === true}
    <p class="ok small">{m.t.protected}</p>
  {:else if info?.persisted === false}
    <div class="warn">
      <p class="small">{m.t.unprotected}</p>
      <div><Button size="s" onclick={protect}>{m.t.protect}</Button></div>
    </div>
  {/if}

  <ul class="list">
    {#each entries as e (e.projectId)}
      {@const s = sizes[e.projectId]}
      <li class="item" aria-busy={busy === e.projectId}>
        <div class="head">
          <span class="pi" style:--tint={e.color} aria-hidden="true">{e.icon}</span>
          <div class="txt">
            <strong>{e.name}</strong>
            <span class="where muted small">
              {#if e.location.type === 'file'}
                <HardDrive size={13} aria-hidden="true" /> {m.t.inFile(e.location.fileName)}
              {:else}
                <Globe size={13} aria-hidden="true" /> {isNative ? m.t.inApp : m.t.inBrowser}
              {/if}
              · {s?.project != null ? m.t.size(fmt(s.project)) : m.t.sizeUnknown}{#if s?.backups}{" · " + m.t.backups(fmt(s.backups))}{/if}
            </span>
          </div>
        </div>
        <div class="actions">
          {#if !isNative && (supportsFilePicker || e.location.type === 'file')}
            <Button size="s" disabled={busy !== null} onclick={() => move(e)}>{e.location.type === 'browser' ? m.t.toFile : m.t.toBrowser}</Button>
          {/if}
          <Button size="s" disabled={busy !== null} onclick={() => void run(e.projectId, () => exportProject(e.projectId))}>{m.t.export}</Button>
          {#if canShare}<Button size="s" disabled={busy !== null} onclick={() => share(e)}>{m.t.share}</Button>{/if}
          {#if s?.backups}<Button size="s" variant="ghost" disabled={busy !== null} onclick={() => clearBackups(e)}>{m.t.delBackups}</Button>{/if}
          <Button size="s" variant="ghost" disabled={busy !== null} onclick={() => remove(e)}>{e.location.type === 'browser' ? m.t.delete : m.t.remove}</Button>
        </div>
      </li>
    {:else}
      <li class="muted">{m.t.none}</li>
    {/each}
  </ul>

  {#if deleted.length}
    <div class="deleted">
      <strong class="small">{m.t.deletedTitle}</strong>
      <p class="muted small">{m.t.deletedHint}</p>
      <ul class="list">
        {#each deleted as d (d.projectId)}
          <li class="item row" aria-busy={busy === d.projectId}>
            <div class="txt"><strong>{d.name}</strong><span class="muted small">{m.t.deletedOn(new Date(d.time).toLocaleDateString(localeTag()))}</span></div>
            <div class="actions">
              <Button size="s" disabled={busy !== null} onclick={() => void run(d.projectId, () => restoreDeleted(d.projectId))}>{m.t.bringBack}</Button>
              <Button size="s" variant="ghost" disabled={busy !== null} onclick={() => purge(d)}>{m.t.purge}</Button>
            </div>
          </li>
        {/each}
      </ul>
    </div>
  {/if}

  {#if !isNative}
    <div class="cloud">
      <strong class="small">{m.t.cloudTitle}</strong>
      <p class="muted small">{m.t.cloud}{supportsFilePicker ? '' : ' ' + m.t.fileOnly}</p>
    </div>
  {/if}
</div>

<style>
  .panel { background: var(--surface); border: 1px solid var(--border); border-radius: var(--radius-l); padding: var(--space-5); display: flex; flex-direction: column; gap: var(--space-3); box-shadow: var(--shadow-1); }
  .small { font-size: .8125rem; }
  .ok { color: var(--good); }
  .warn { display: flex; flex-direction: column; gap: var(--space-2); padding: var(--space-3); border-radius: var(--radius-m); background: color-mix(in srgb, var(--hard) 10%, transparent); }
  .list { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: var(--space-2); }
  .item { display: flex; flex-direction: column; gap: var(--space-2); padding: var(--space-3); border: 1px solid var(--border); border-radius: var(--radius-m); }
  .item[aria-busy='true'] { opacity: .6; }
  .head { display: flex; align-items: center; gap: var(--space-3); min-width: 0; }
  .txt { display: flex; flex-direction: column; min-width: 0; }
  .txt strong { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .where { display: inline-flex; align-items: center; gap: 4px; flex-wrap: wrap; }
  .pi { width: 32px; height: 32px; border-radius: 10px; display: grid; place-items: center; font-size: 1.125rem; background: color-mix(in srgb, var(--tint) 20%, transparent); flex: none; }
  .actions { display: flex; flex-wrap: wrap; gap: var(--space-2); }
  .cloud { display: flex; flex-direction: column; gap: 2px; }
  .deleted { display: flex; flex-direction: column; gap: var(--space-2); }
  .row { flex-direction: row; align-items: center; justify-content: space-between; flex-wrap: wrap; }
</style>
