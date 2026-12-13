# Yearly 2027 model blind test

Blind side-by-side test of Claude models on the yearly content (PLAN-2027 §11–12):
personal pages, group table, pair connections, superlatives. LT first, some EN.

## What gets generated (per model)

- Personal page for each of the 8 fixture people in LT, plus EN for Rūta, Emily and James (11 calls).
- Group table, pair connections and superlatives for both groups (Šeima: 4 people; Kūčių stalas: 7 people), in every language in `--lang` (12 calls for `lt,en`).

That is 23 calls per model and 69 for three models.

The fixtures are in `fixtures/people.json`. They cover LT and EN names, both genders, ages 15 to 75, and people with and without a birth time. All astro data is precomputed in `fixtures/astro.json`, so the eval does not need the astro service.

## Run it live (in a session that has the API key)

```bash
cd api && npm install && cd ..            # @anthropic-ai/sdk lives in api/node_modules
export ANTHROPIC_API_KEY=...              # or APIKEY (secure form / env); never paste it in chat

node eval/run.js --models claude-opus-5-5,claude-sonnet-5-5,claude-haiku-5-5 --lang lt,en             # cost estimate only
node eval/run.js --models claude-opus-5-5,claude-sonnet-5-5,claude-haiku-5-5 --lang lt,en --confirm   # real calls
node eval/report.js                       # newest run → review.html + key.json
```

The npm shortcuts are `npm run eval -- --confirm`, `npm run eval:dry` and `npm run eval:report`.

Options:
- `--effort medium`: the default. It is set explicitly so all models run at the same effort. Use `--effort default` to use each model's own default.
- `--concurrency 4`: retries on 429 and 5xx are handled by the SDK.
- `--only personal_page,group_table`: run a subset of the jobs.
- `--thinking-est 2500`: the number of thinking tokens per call that the cost estimate assumes.

Output goes to `eval/out/<timestamp>/results.json`. It holds the raw JSON outputs, usage, cost, the violations from the automated checks, and the prompts.

Estimated cost of a full run (3 models, lt+en, 69 calls): about $3 ($1.9 Opus, $1.0 Sonnet, $0.05 Haiku). If thinking runs long, it can be up to about $5.5. `run.js` prints the estimate before it makes any calls.

## Dry run (no network, no key)

```bash
node eval/run.js --dry-run && node eval/report.js
```

The dry run builds every prompt from the fixtures, fills the schemas with mock text, and runs all the automated checks. It also self-tests the checker on a deliberately bad sample.

## Review

1. Open `eval/out/<timestamp>/review.html`. It is one self-contained file and works on a phone. Send it to the reviewer **without** `key.json`.
2. Models are shown as A/B/C, and the order is randomized for each item. For each candidate the reviewer sees the input summary, the full model input (collapsible), the text, the automated-check violations and the word count.
3. The reviewer rates each candidate 1–5, picks a favourite per item, and ticks "Bloga lietuvių kalba" with a note where the Lithuanian is bad. Ratings are saved in the browser (localStorage). "Eksportuoti JSON" downloads them and also shows them as copyable text.
4. **Reveal:** put `key.json` next to `review.html` (served over http), or press "Atskleisti modelius" and pick the file. The page then shows each model's average rating, favourites, bad-LT flags, check errors, word count and cost per item, overall and by content type.

## Refresh the astro fixtures (only if the astro code changes)

`pyswisseph` does not build on Python 3.13, so use 3.12:

```bash
python3.12 -m venv /tmp/astro-venv && /tmp/astro-venv/bin/pip install -r astro/requirements.txt
(cd astro && /tmp/astro-venv/bin/uvicorn app:app --port 5055 &)
ASTRO_SERVICE_URL=http://127.0.0.1:5055 node eval/fixtures/build-astro.js
```
