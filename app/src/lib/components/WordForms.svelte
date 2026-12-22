<!-- This Source Code Form is subject to the terms of the Mozilla Public License, v. 2.0. If a copy of the MPL was not distributed with this file, You can obtain one at https://mozilla.org/MPL/2.0/. -->
<!-- Word details (F-NOTE-16) as a small overview: word type, tiles for the main forms, the
     tenses behind tabs. Reads the plain lines stored on the card (parseDetails). -->
<script lang="ts" module>
  const KEY = 'anything.tensesOpen';
  const wasOpen = () => {
    try { return localStorage.getItem(KEY) === '1'; } catch { return false; }
  };
  // Remembered: who studies with the tenses open wants them open on the next card, too.
  let open = $state(wasOpen());
</script>

<script lang="ts">
  import { messages } from '../i18n/i18n.svelte';
  import { detailLabel, personForms, type Details, type Label } from '../language/wordforms';
  import { posText } from '../language/wordtype';

  let { details }: { details: Details } = $props();

  const m = messages({
    en: { label: 'Word details', tenses: 'All tenses' },
    de: { label: 'Wortinfos', tenses: 'Alle Zeitformen' },
    zh: { label: '词语信息', tenses: '所有时态' },
  });

  const TENSES: Label[] = ['present', 'past', 'perfect', 'pastPerfect', 'future', 'command'];
  const text = (key: Label) => details.rows.find((r) => r.key === key)?.text ?? '';
  /** A German verb: three main forms as tiles, everything else behind the tabs. */
  const verb = $derived(!!text('base') && !!text('present'));
  /** "ich ging, du gingst, er/sie/es ging" → "ging" */
  const third = (key: Label) => {
    const f = personForms(text(key));
    return (f?.find((x) => /^(er|es)\b/.test(x.person)) ?? f?.[0])?.form ?? text(key);
  };
  const tiles = $derived(
    verb
      ? [{ key: 'base' as Label, text: text('base') }, ...(['past', 'perfect'] as Label[]).filter(text).map((key) => ({ key, text: third(key) })), ...details.rows.filter((r) => r.key !== 'base' && !TENSES.includes(r.key))]
      : details.rows,
  );
  const tabs = $derived(verb ? details.rows.filter((r) => TENSES.includes(r.key)) : []);
  let picked = $state<Label>('present');
  const tab = $derived(tabs.find((r) => r.key === picked) ?? tabs[0]);
  const persons = $derived(tab ? personForms(tab.text) : null);

  const article = (key: Label, t: string) => (key === 'singular' ? /^(der|die|das) (.+)$/.exec(t) : null);
  const GENDER: Record<string, string> = { der: 'm', die: 'f', das: 'n' };

  // Space and Enter belong to the focused tab, not to the review screen's shortcuts.
  function onkeydown(e: KeyboardEvent) {
    if (e.key === ' ' || e.key === 'Enter') e.stopPropagation();
  }
  // After a click the shortcuts (Space = Good) work again at once.
  function release(e: MouseEvent) {
    if (e.detail > 0) (e.currentTarget as HTMLElement).blur();
  }
  function ontoggle(e: Event) {
    open = (e.currentTarget as HTMLDetailsElement).open;
    try { localStorage.setItem(KEY, open ? '1' : '0'); } catch { /* private mode */ }
  }
</script>

<section class="forms" aria-label={m.t.label}>
  {#if details.types.length}
    <div class="types">{#each details.types as t (t)}<span class="type">{posText(t)}</span>{/each}</div>
  {/if}
  {#if tiles.length}
    <dl>
      {#each tiles as r (r.key)}
        {@const a = article(r.key, r.text)}
        <div class:wide={r.key === 'compare' || r.key === 'measure'}>
          <dt>{detailLabel(r.key === 'noPlural' ? 'plural' : r.key)}</dt>
          {#if r.key === 'noPlural'}
            <dd class="none">{detailLabel('noPlural')}</dd>
          {:else if a}
            <dd><span class="art {GENDER[a[1]!]}">{a[1]}</span> {a[2]}</dd>
          {:else if r.key === 'compare'}
            <dd class="steps">{#each r.text.split(/,\s*/) as s, i (i)}{#if i}<span class="arrow" aria-hidden="true">→</span>{/if}<span>{s}</span>{/each}</dd>
          {:else if r.key === 'measure'}
            <dd class="steps">{#each r.text.split(/,\s*/) as s, i (i)}<span class="mw"><b lang="zh-CN">{s.split(' ')[0]}</b> {s.split(' ').slice(1).join(' ')}</span>{/each}</dd>
          {:else}
            <dd>{r.text}</dd>
          {/if}
        </div>
      {/each}
    </dl>
  {/if}
  {#if tab}
    <!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
    <details {open} {ontoggle} {onkeydown}>
      <!-- svelte-ignore a11y_no_noninteractive_element_interactions, a11y_click_events_have_key_events -->
      <summary onclick={release}>{m.t.tenses}</summary>
      <div class="tabs" role="group" aria-label={m.t.tenses}>
        {#each tabs as r (r.key)}
          <button type="button" class:on={r === tab} aria-pressed={r === tab} onclick={(e) => { picked = r.key; release(e); }}>{detailLabel(r.key)}</button>
        {/each}
      </div>
      {#if persons}
        <ul class="list persons" style:--rows={Math.ceil(persons.length / 2)}>
          {#each persons as p (p.person)}<li><span>{p.person}</span> <b>{p.form}</b></li>{/each}
        </ul>
      {:else if tab.key === 'command'}
        <ul class="list commands">{#each tab.text.match(/[^!]+!/g) ?? [tab.text] as c, i (i)}<li><b>{c.trim()}</b></li>{/each}</ul>
      {:else}
        <p class="plain">{tab.text}</p>
      {/if}
    </details>
  {/if}
</section>

<style>
  .forms { display: flex; flex-direction: column; gap: var(--space-2); width: 100%; max-width: 34rem; margin: var(--space-3) auto 0; font-family: var(--font-ui, inherit); font-size: .9375rem; line-height: 1.4; text-align: start; }
  .types { display: flex; flex-wrap: wrap; gap: 6px; justify-content: center; }
  .type { font-size: .75rem; padding: 2px 10px; border-radius: 999px; background: color-mix(in srgb, var(--accent-500) 14%, transparent); font-weight: 600; }
  dl { display: flex; flex-wrap: wrap; gap: 6px; margin: 0; }
  dl > div { flex: 1 1 7rem; padding: 8px 12px; border-radius: var(--radius-m); background: var(--surface-2); min-width: 0; }
  dl > .wide { flex-basis: 100%; }
  dt { font-size: .75rem; color: var(--text-muted); }
  dd { margin: 0; font-weight: 600; overflow-wrap: break-word; line-break: auto; }
  dd.none { font-weight: 400; color: var(--text-muted); }
  .art.m { color: color-mix(in srgb, #2f6fd6 75%, var(--text)); }
  .art.f { color: color-mix(in srgb, #c92f60 75%, var(--text)); }
  .art.n { color: color-mix(in srgb, #23804a 75%, var(--text)); }
  .steps { display: flex; flex-wrap: wrap; align-items: baseline; gap: 4px 8px; }
  .arrow { color: var(--text-muted); font-weight: 400; }
  .mw { font-weight: 400; color: var(--text-muted); }
  .mw b { color: var(--text); font-weight: 600; font-size: 1.0625rem; }
  .mw + .mw { padding-inline-start: 8px; border-inline-start: 1px solid var(--border); }
  details { border-radius: var(--radius-m); background: var(--surface-2); padding: 0 12px; }
  summary { cursor: pointer; font-size: .8125rem; font-weight: 550; color: var(--text-muted); padding: 10px 0; }
  .tabs { display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 10px; }
  .tabs button { font: inherit; font-size: .8125rem; min-height: 32px; padding: 0 10px; border-radius: 999px; border: 1px solid var(--border); background: var(--surface); color: inherit; cursor: pointer; }
  .tabs button.on { background: color-mix(in srgb, var(--accent-500) 18%, var(--surface)); border-color: var(--accent-500); font-weight: 600; }
  /* Two classes: stronger than the general list and paragraph styles of a card. */
  .forms ul.list { list-style: none; margin: 0; padding: 0 0 12px; display: grid; gap: 4px 16px; }
  .persons { grid-auto-flow: column; grid-template-rows: repeat(var(--rows), auto); grid-auto-columns: minmax(0, 1fr); }
  .persons span { color: var(--text-muted); }
  .commands { grid-template-columns: repeat(auto-fit, minmax(7rem, 1fr)); }
  b { font-weight: 600; }
  .forms p.plain { margin: 0; padding-bottom: 12px; font-size: inherit; }
</style>
