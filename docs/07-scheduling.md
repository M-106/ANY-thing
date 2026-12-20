# 07 — Scheduling (FSRS)

## 1. Choice

ANY-thing uses **FSRS** (Free Spaced Repetition Scheduler) by the Open Spaced Repetition project, through the official Rust crate [`fsrs`](https://docs.rs/crate/fsrs/latest) (current major version 6, "FSRS-6"). It is the default scheduler in Anki since 23.10 and outperforms SM-2 in published benchmarks on large real-world datasets. We do not implement SM-2.

Pin the crate version in `Cargo.toml` and keep an upgrade note in `CHANGELOG.md`; parameter vectors are version-specific (FSRS-6 uses 21 parameters; when the crate migrates parameters between versions, use its provided conversion or fall back to defaults).

## 2. Model in one paragraph

Each card has a memory state of **stability S** (days until recall probability drops to 90 %) and **difficulty D** (1–10). Recall probability after `t` days is the **retrievability** `R(t, S)` given by FSRS's forgetting curve. After each review the crate computes new S and D from the rating (Again/Hard/Good/Easy), the elapsed time and the current state. The next interval is chosen so that predicted retrievability at due time equals the user's **desired retention** (default 0.90).

## 3. Card lifecycle

```
           Good/Easy (after last step)          Again
 new ──► learning ──────────────────────► review ─────► relearning
            ▲  │ Again → step 0                ▲            │ Good (after last step)
            └──┘ Hard → repeat step            └────────────┘
```

- **Learning steps** (default `1m, 10m`) and **relearning steps** (default `10m`) are short, minute-scale intervals handled by ANY-thing itself, not FSRS. During steps FSRS still updates S/D for each answer (short-term reviews are included in the memory model as the crate supports).
- **Easy** on a new/learning card graduates immediately.
- When a card graduates or is in review, the interval is `fsrs.next_interval(S, desired_retention)` days, rounded, clamped to `[1, maximumIntervalDays]`, with **fuzz** applied (deterministic per card+review: seeded by `hash(cardId, reps)` so all devices compute the same result during replay).
- Hard ≤ Good ≤ Easy intervals are enforced to be strictly increasing by at least 1 day.

## 4. Implementation in `anything-core::scheduler`

```rust
pub struct Scheduler { fsrs: fsrs::FSRS, settings: SchedulerSettings }

impl Scheduler {
    pub fn new(params: Option<&[f32]>, settings: SchedulerSettings) -> Self;
    /// Preview the 4 possible outcomes (used for button labels).
    pub fn preview(&self, card: &CardState, now: Timestamp) -> [NextState; 4];
    /// Apply an answer; returns new state and the ReviewLog to append.
    pub fn answer(&self, card: &CardState, rating: Rating, now: Timestamp, elapsed_ms: u32) -> (CardState, ReviewLog);
    /// Rebuild a card's state from its full history (used after merge/import).
    pub fn replay(&self, history: &[ReviewLog]) -> CardState;
    /// Optimize parameters from all reviews in a project (runs in worker/background thread).
    pub fn optimize(&self, reviews: &ReviewHistory, progress: impl FnMut(f32)) -> Result<Vec<f32>, OptimizeError>;
    pub fn evaluate(&self, params: &[f32], reviews: &ReviewHistory) -> Metrics; // log loss, RMSE(bins)
}
```

Notes:
- **Determinism**: `replay` must produce bit-identical results on every platform (same crate version, f32 math). Tests compare native vs WASM outputs on fixture histories.
- **Optimizer** in WASM: the `fsrs` crate's training uses the `burn` framework; verify it compiles to `wasm32-unknown-unknown` with the ndarray backend. If it doesn't, the web app hides "Optimize" and native apps provide it (phase 4 spike task S-4.1).
- **Day boundary**: a "study day" starts at `dayStartsAtHour` (default 04:00) local time. Due timestamps for review cards are stored as the start of the due study day so cards don't appear at odd hours.

## 5. Queue building (`anything-core::queue`)

1. Collect cards with `state ∈ {learning, relearning}` and `due ≤ now + learnAheadLimit (20 min)` → sorted by due.
2. Review cards with `due ≤ end of today` → sorted by **relative overdueness** (`elapsed / interval` descending) then random tie-break (seeded by day).
3. New cards up to `newPerDay − newStudiedToday` in `newCardOrder` (`added` or `random`).
4. Respect `reviewsPerDay`.
5. Interleave: learning cards first when due; new cards mixed every N reviews (`mix`), or `before`/`after` reviews.
6. **Sibling burying**: when a card is answered, other cards of the same note are skipped for the rest of the day (if enabled).
7. Multi-project study ("Study all due"): each project builds its queue with its own limits; merged round-robin weighted by remaining counts.

## 6. Leeches

On a lapse (Again on a review card), if `lapses ≥ leechThreshold` and `lapses − leechThreshold` is divisible by `leechThreshold/2`, tag note `leech`, and if `leechAction = suspend`, suspend the card; show a toast with "Edit card".

## 7. Cram / custom study

Cram reviews are logged with `kind: "cram"` and **ignored** by the scheduler and replay, so practising never distorts the memory model.

## 8. Anki history import

Anki revlog entries map to our `ReviewLog`: `ease 1–4 → rating`, `type 0/1/2/3 → learn/review/relearn/cram (filtered)`, `id (ms) → t`. After import, `replay` computes FSRS state for every card. Manual reschedules in Anki (type 4) map to `kind: manual`.

## 9. Test vectors

`fixtures/scheduling/*.json` contain histories with expected states produced by the reference `fsrs` crate version. CI runs them for native and WASM builds (see [08-testing.md](08-testing.md)).
