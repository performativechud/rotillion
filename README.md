# Rotillion

Daily brainrot rarity game. 7 prompts a day, 25 s each, typed answers. Rarer answers = deeper cave = more points.

**Live:** https://rotillion.vercel.app — past days: `https://rotillion.vercel.app/?day=10`

## How it works

- `data/entities.ts` — 326 curated brainrot entities with rarity tier (10/15/30/60/85/100).
- `scripts/build-bank.ts` — combinatorial generator expands entities into prompts. Each prompt stores its accepted-answer map (canonical + aliases → tier). Output: `data/bank.json` (1,926 prompts ≈ 275 days of unique daily sets).
- `api/daily.ts` — returns a day's 7 prompts, deterministic from date. `?day=N` replays any past day (1..today); missing or junk falls back to today.
- `api/answer.ts` — scores a submitted answer against that prompt's own names only, but forgivingly: exact, whole-word partial (`tralalero` for `tralalero tralala`), reordered words, and one-letter typos (`crocadilo`, `wugy`). Different words still fail (`huggy duggy`, `siren hand`). It returns up to 3 sample answers so the reveal can show the range. Unknown answers score 0 and the player may guess again until the clock runs out.
- `src/App.tsx` — React UI: title, timer, reveal with ladder character, dive log, share card, streak. Depth drives the descent: rock strata drift upward, a right-edge gauge fills, and each new prompt rises out of the floor.
- Daily sets are a per-day seeded shuffle of the whole bank (`api/daily.ts`). Prompts that share an answer are skipped, so no name scores twice in one run and a day mixes prompt families instead of repeating one template.

**Note:** this repo is public and the functions read `data/bank.json` from its raw URL, so the answer bank is public too. The answers are not a secret; do not treat the score as an anti-cheat measure.

Streak, best depth and dive count live in `localStorage` (`rotillion:stats`). Archive runs do not count toward the streak. The share button renders a 1080×1080 PNG card in the browser (no image service) and falls back to a download plus copied text where the Web Share API is missing.

## Rarity ladder

| Points | Character |
|---|---|
| 10 | NPC |
| 15 | Skibidi Toilet |
| 30 | Brr Brr Patapim |
| 60 | Bombardiro Crocodilo |
| 85 | Tralalero Tralala |
| 100 | Tung Tung Tung Sahur |

## Dev

```sh
bun run bank     # regenerate data/bank.json
bun run dev      # vite dev server with API middleware
bun run build    # bank + tsc + vite build
bun test         # scoring rules (tests/scoring.test.ts)
```

## Deploy notes

The current production deployment was created by uploading the API/package files and cloning this repo at build time (`github.com/performativechud/rotillion`). GitHub pushes do **not** auto-deploy yet. To ship changes, either link the Vercel project to the repo (Settings → Git) or re-run the file deploy with a fresh build.

Character images: `public/chars/` and served from the site itself (`dist/chars/`). Sourced from Wikimedia Commons (Tung Tung Sahur, Tralalero Tralala, Skibidi Toilet, NPC face) and cropped from the Commons *Italian brainrot characters* image (Patapim, Bombardiro). These are third-party meme images — check licensing/takedown exposure before promotion.
