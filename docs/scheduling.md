# Scheduling

When a card comes back, and in which order cards are studied. Code: `crates/anything-core/src/scheduler.rs`, `queue.rs`, `answer.rs`.

## FSRS in one paragraph

ANY-thing uses **FSRS-6** through the official `fsrs` crate (21 parameters, defaults until optimisation exists). Every card has a **stability** S (days until the chance of remembering falls to 90 %) and a **difficulty** D (1–10). After each answer FSRS computes the new S and D from the rating, the time since the last review and the old state. The next interval is chosen so that the predicted chance of remembering on the due day equals the project's **desired retention** (default 0.90). Higher retention means more reviews.

## Card lifecycle

```
         Good/Easy after the last step              Again
new ──► learning ─────────────────────────► review ─────────► relearning
          ▲   │ Again → back to step 1         ▲                  │ Good after the last step
          └───┘ Hard → repeat the step         └──────────────────┘
```

- **Learning steps** `1m, 10m` and **relearning steps** `10m` (per project) are handled by ANY-thing; FSRS still updates S and D on every answer.
- **Easy** on a new or learning card graduates it at once.
- Review intervals are rounded to days, **fuzzed** (none below 2.5 days, then ±15 % / ±10 % / ±5 %), clamped to `[1, maximumIntervalDays]`, and kept strictly increasing Hard < Good < Easy. The fuzz is seeded by card and review, so replaying the same history gives the same result on every device.
- A **study day** starts at `dayStartsAtHour` (default 04:00, local time). Review cards are due at the start of their day, so they don't show up at odd hours.
- **Leeches:** a card forgotten `leechThreshold` (8) times is tagged `leech` (again every 4 more lapses), and suspended if `leechAction` is `suspend`.

## Today's queue

1. Learning and relearning cards due within the next 20 minutes, by due time.
2. Review cards due today, most overdue first (time since last review ÷ interval), ties broken by a per-day hash.
3. New cards up to `newPerDay` minus those already started today, in order added (or random).
4. At most `reviewsPerDay` reviews. New cards are mixed between reviews (`interleaveNew`: `mix`, `before`, `after`).
5. **Siblings** (other cards of the same note) wait until tomorrow once one of them was studied, if burying is on.

**Decks:** when decks are chosen, cards outside them are skipped. The daily limits still count for the whole project.

## Typed answers

`answer::check` compares what the user typed with the expected field:

- case, surrounding spaces and punctuation don't matter; several accepted answers can be separated by commas;
- for Chinese, pinyin counts in any form: tone marks (`nǐ hǎo`), tone numbers (`ni3 hao3`) or no tones;
- the result is a character diff (correct, wrong, missing) and a suggested rating; the user still picks the rating.

## Planned

- **Parameter optimisation** from the user's own reviews (≥ 1 000 reviews), with before/after error metrics. Needs a check that the optimiser builds for WebAssembly; otherwise it moves to the CLI or the native apps.
- **Cram / custom study** (logged as `cram`, ignored by the scheduler), review across several projects.
- **Anki history import:** Anki's review log maps to reviews (`ease` → rating, `type` → kind), then every card is replayed.
