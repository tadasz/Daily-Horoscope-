# GATO 2027 yearly readings: editorial review

Scope: I read the prompts (`api/src/prompts/yearly.js`, `rules.js`, `style-lt.js`), the job builder (`api/src/services/yearly.js`), the fixtures, and every output in run `2026-12-14T06-47-23`. That covers personal pages for Gintarė (58), Tomas (61), Ona (75), Matas (15), Rūta and Lukas in LT, Emily, James and Rūta in EN, plus `group_table:seima4:lt`, `pair_connections:seima4:lt` and `superlatives:draugai7:lt`, each from all three models. Models are called X, Y and Z only.

Numbers measured across the 11 personal pages per model:

| | Model X | Model Y | Model Z |
|---|---|---|---|
| Day numbers inside the 12 month texts (avg per reading) | 55 | 29 | 36 |
| Most dates in a single month | 9 | 4 | 6 |
| Planet, aspect and astro terms per reading (~400 words) | 24 | 33 | 34 |
| Pages that mention other group members inside the months | 4 / 11 | 0 / 11 | 2 / 11 |
| Pages that mention other group members in the `people` field | 11 / 11 | 11 / 11 | 11 / 11 |

The automated checks flagged almost none of this. Nearly every output came back with `violations: []`.

---

## 1. Top 10 problems, ranked by impact

**1. Astrology jargon in nearly every sentence, because the prompt asks for it.** The LT rules say "Planetų, ženklų, aspektų ir namų pavadinimus imk iš duomenų" (rule 7 and TONE_LT), the plan asks for "main planets" in the overview, and the style example opens with "Jupiteris stoja į tavo pusę". The models do exactly that.
- `personal:emily:en` Y: "Pluto trine your natal Sun runs January 23 – September 12 … Uranus trine your natal Sun adds a jolt … Neptune opposition your natal Sun brings summer fog"
- `personal:gintare:lt` X: "gruodžio 7 d. Jupiteris kulminuoja su tavo Ascendentu."
- `group_table:seima4:lt` X: "Spalio 25 d. – lapkričio 17 d. Jupiteris kvadratūra tavo Marsui, kulminacija lapkričio 5 d."

**2. Too many dates: months turn into lists.** The input gives 8 dates per month (4 "laimingiausios" and 4 "sunkesnės"), which is 96 per year, plus every transit window and peak. The prompt also requires "bent viena tikra data" per month, and the style example contains 4 dates. The models copy the lists.
- `personal:ruta:en` X: "Lucky days February 11, 15, 23 and 28; tricky February 13, 19, 22 and 25 need patience."
- `personal:matas:lt` X: "Mokslai ryškūs vasario 2, 12, 20 d.; 10–16 d. neskubėk."

**3. There is no real month-by-month reading.** The schema caps each month at 15–22 words, so a month is a verdict, a date and an imperative. Nothing says what the month is about.
- `personal:james:en` X: "April is favorable for work: Saturn trine peaks April 25. Lucky April 4, 7, 10 and 30; tricky April 13 and 18."
- `personal:emily:en` X: "May is favorable, and work moves with ease. Push on May 7 or 13, then rest. Watch May 3 and 10."

**4. Group and relationship content inside the personal reading.** This is your feedback item 1. `personalJob()` feeds "RYŠIAI SU KITAIS GRUPĖS NARIAIS" into every personal prompt, and the schema has a required `people` field. Worse, it takes the person's *largest* group, so mother Gintarė's personal page talks about Emily and James instead of her family. It also leaks into the months.
- `personal:ona:lt` X, months 11–12: "Lapkričio 14 d. pradėk bendrą darbą su Emily." / "Gruodžio 17 d. baik bendrą projektą su Emily."
- `personal:lukas:lt` Z, month 11: "o 18–23 d. su Tomu verčiau patylėk."

**5. Lithuanian quality: astrology calques, case errors, nonsense lines.** Details are in section 2.
- `group_table:seima4:lt` X: "Sėk pomėgius, pjausi draugus." ("pjausi draugus" reads as "you will slaughter your friends")
- `personal:ruta:lt` Z: "Uranas birželio 22 d. siūlo netikėtą duris." ("durys" is plural only, so it must be "netikėtas duris")

**6. Noisy, templated input that the models echo verbatim.**
- The same transit appears twice. "Jupiterio opozicija tavo gimimo Merkurijui" shows up in January and again in July, and the same happens with Saturn and Mars.
- Events that run 2026–2027 are included ("2026 m. spalio 31 d. – 2027 m. sausio 24 d.").
- Mars and Mercury retrogrades are the same for everyone, so all four family members hear about them.
- Each event carries a contradictory template: "Pobūdis — pusiausvyros išbandymas … Jupiteris neša sėkmę".
- "Gyvenimo sritis — dvyliktieji namai" sits next to "Tema — tavo jausmai, namai ir šeima". In LT, "namai" means both "houses" and "home".

The models parrot these templates:
- `personal:gintare:lt` X: "Sausio 5 d. pusiausvyros kulminacija: prieš pasirašydama, pagalvok dukart."
- `personal:matas:lt` X: "Saturno trigonas tavo Saulei duoda lengvo srauto." (a word-for-word copy of the template "harmoningas, lengvas srautas")

**7. Topics that do not fit the person's age.** Matas is 15, but the data's "pinigai" area still produces contracts and earnings. Ona is 75 and gets career pushes and dating-style romance. One reading even states her age wrong: she turns 76 in May 2027.
- `personal:matas:lt` X: "Lapkričio 2, 12, 15 ir 25 d. geros progos. Sunkesnės dienos — pasitikrink viską prieš pasirašant."
- `personal:ona:lt` X: "Gruodis — darbui ir karjerai." Z headline: "Ona, tavo 75-eri prasideda naujo ciklo pirmąja diena".

**8. Clichés repeated across fields and across people.** The numerology line "ką pasėsi dabar, pjausi devynerius metus" comes straight from the data. Gintarė, Ona and Matas all have Personal Year 1, so the family hears it three times. Model X uses it in Gintarė's headline, overview, numbers and motto.
- `personal:gintare:lt` X, headline: "Metai, kai pasėta dabar, pjaunama devynerius metus, ir tu tai pajusi." Motto: "Pasėk dabar, pjausi devynerius metus."
- `group_table:seima4:lt`: all three models open several members with "naujų pradžių metai" and mention Mars retrograde in Mergelė for nearly everyone.

**9. Group extras: too much conflict, people left out, wrong tense.**
- In `pair_connections:seima4`, 4 of the 5 candidate pairs are "trintis". Three of them share the identical window "liepos 13–31 d.", all involving Matas, which is likely one transit of his rather than real pair dynamics.
- In superlatives, the 7-person table gets 4 titles, so 3 people get nothing. Each model drops someone different: Y drops grandmother Ona.
- `superlatives:draugai7:lt` X uses the past tense for a future year: "Rugpjūtis buvo tavo stipriausias mėnuo, o rugpjūčio 7 ir 12 dienos sužibo".

**10. The checks give false confidence.**
- Date validation only checks month-day pairs against the allowed list, so dates without a month name escape it. `personal:lukas:lt` Z: "Pinigus saugok 6 ir 15 d., o 17–22 d. su Jamesu…"
- The same text contains "nuo rugsėjo 31 d." (September 31, which does not exist) and was not flagged.
- There are no checks for jargon density, dates per month, other members' names in a personal page, or contact-tone problems.

---

## 2. Lithuanian language: patterns and rewrites

**A. Astrology syntax calqued from English ("Jupiter square your Mars").** An aspect noun sits in the nominative or instrumental with no verb, or a verb is invented. This is the most frequent error.
- "Jupiteris kvadratūra tavo Marsui" (`group_table:seima4` X) → "Jupiteris spaudžia tavo jėgas", or plain: "lapkritį norėsis visko iš karto"
- "Saturnas trigonuoja tavo Venerą / Saulę" (`group_table:seima4` X) → "Saturnas palaiko…", or plain: "pinigų reikalai nusistovi"
- "Plutonas kvadratu su tavo Merkurijumi" (`group_table:seima4` Z) → "metų pradžioje žodžiai sveria daugiau nei įprastai"
- "Jupiteris kulminuoja su tavo Ascendentu" (`personal:gintare:lt` X) → "gruodžio pradžioje visi žvilgsniai krypsta į tave"
- "Merkurijaus retrogradas", "Marsas baigia atgalinį ėjimą" (Z, Y) → "kol kas nepasirašinėk skubotai"

**B. Case, number and agreement errors.**
- "Su Gintarė — ta pati trintis" (`personal:matas:lt` X) → "Su Gintare…"
- "siūlo netikėtą duris" (`personal:ruta:lt` Z) → "atveria netikėtas duris"
- "daugiau švelnumo nei per visą metą" (`group_table:seima4` Y) → "…nei per visus metus"
- "kas nors nusileiskite" (`personal:gintare:lt` Z) → "vienam iš jūsų teks nusileisti"
- "Septynetą ir dvidešimt vienetą" (`personal:ona:lt` Z) → "septynetą ir dvidešimt vieną"
- "rūpintis namais ir artimais" (`group_table:seima4` X) → "…ir artimaisiais"
- "ir tu pirma pajudėsi" (`personal:ona:lt` X) → "ir tu pajudėsi pirmoji"
- "Ginčas dėl smulkmenos gali išpūsti" (`pair_connections:seima4` Z) → "…gali įsiplieksti"
- "šįmet" (`group_table:seima4` Z) → "šiemet"
- "Su James" (X, Z) → "Su Jamesu". The policy is also inconsistent: X writes "Džeimsu" while Y writes "Jamesu". Pick one: keep the original spelling and add the LT ending.

**C. English calques and anglicisms.**
- "laimėti argumentą" (`personal:ruta:lt` X) → "laimėti ginčą"
- "nepilk alyvos į ugnį" (`personal:ruta:lt` Y) → "nepilk žibalo į ugnį"
- "pasakyk didelį „taip“ naujai idėjai" (`group_table:seima4` Y) → "drąsiai sutik su nauja idėja"
- "nervai trumpi" / "kantrybė trumpa" (Z, Y) → "kantrybės pritrūks greičiau nei įprastai"
- "Lapkričio 5 d. tai pasieks piką" (`group_table:seima4` Z) → "…pasieks įkarštį"
- "Saturnas balandį pristato brandos egzaminą" (`personal:gintare:lt` Z) → "balandį laukia brandos egzaminas"
- "Jupiteris pasitinka tavo įvaizdį" (`personal:gintare:lt` Z) → "gruodį kiti tave pamato naujai"
- "sausio 16 d. gali vykti pinigų … sėkmė" (`group_table:seima4` Z) → "sausio 16 d. gali pasisekti su kišenpinigiais"
- "pajusi trauką į dvi puses" (`personal:ruta:lt` Z) → "blaškysiesi tarp dviejų norų"
- "Pradedu iš naujo ir darau tai garsiai" (`personal:ona:lt` Z) → "Pradedu iš naujo — ir nesislepiu"

The prompt itself contains a calque. The pair data says "Kampas: kas kam turėtų nusileisti…", which copies the English "angle". Use "Kryptis:", or better, drop the line.

**D. Lines that mean nothing or the wrong thing.**
- "Sėk pomėgius, pjausi draugus." (X)
- "kartais patylėti yra geriausias humoras" (X)
- "Skaičiai 1, 6, 7 ir 21 yra tavo sėkmės stalas" (X)
- "Tavo metai prasideda nuo pradžių" (X)
- "Skaičius 14 pasirink svarbiems pasirinkimams" (Z)
- "Gintarei išsinuomok geresnę kėdę prie stalo, bet pinigų neprašyk" (X)

All of these should be caught by the editor pass described in section 4.

**E. Template phrases echoed from the data.** "pusiausvyros išbandymas", "viskas susiburia į vieną tašką", "tempia į dvi puses", "brandos egzaminas", "ką pasėsi dabar, pjausi devynerius metus". The fix belongs in the data (section 4), not in the prose.

**F. Date style.**
- Day numbers without a month: "Darbe kelk balsą 15 ir 23 d., o 22 d. verčiau patylėk" (`personal:ruta:lt` Z).
- "d." repeated after every day: "sausio 16 d. ir 19 d."
- Rule: at most two dates per month, always written in full ("kovo 24 d."), and never more than one date in a sentence.

**G. Register and consistency.**
- Mottos switch to the first person (Z: "Pasėsiu dabar…", "Užbaigiu seną…") while the rest of the page uses "tu". Pick one; I recommend imperative "tu".
- Headlines use the vocative inconsistently ("Gintare," in Y and Z, absent in X). The vocative is good: make it a rule.
- Model Y's tone is the target: "Vasarį energijos daugiau nei sniego.", "Tegul Ona laimi ginčą dėl televizoriaus pultelio", "Ne pokštas, nors data juokinga!" (April 1).

---

## 3. Structure

### What a reader experiences now

1. A headline, which is often a generic "naujos pradžios metai".
2. A 60-word overview that is a list of planets.
3. Twelve two-line telegrams, each a date list plus an order.
4. A "key dates" block that repeats the same transits.
5. Numerology.
6. Lines about Emily or Tomas, which do not belong on a personal page.
7. A motto.

The whole thing is about 400 words, but it feels longer than it is because there is no narrative: no month says what it is *about*, and the reader cannot tell whether they should be happy. Love, work, money and health are never treated as their own topics.

### Target: personal yearly reading (email and web), LT and EN

| # | Section | Length | Rules |
|---|---|---|---|
| 1 | **Antraštė**: a hook addressed to the reader by name in the vocative ("Gintare, …") | ≤12 words | Promise or warning. No planets, no numbers. |
| 2 | **Tavo 2027-ieji**: the year in brief | 90–120 words | 2–3 plain-language themes and when they peak (by season or month, not dates). One sentence on the Personal Year number, worded freshly. |
| 3 | **Metų kryptys**: Meilė ir artimieji / Darbas ir pinigai / Savijauta. For under-18: Draugai / Mokslai / Savijauta. For 65+: Artimieji / Namai ir sumanymai / Savijauta. | 3 × 40–55 words | Best and hardest season for each area. No dates. |
| 4 | **Mėnuo po mėnesio**: 12 entries | 60–85 words each | (a) A label line: "Kovas — įtemptas mėnuo" (palankus / įtemptas / lemtingas). (b) A one-line gist in bold, ≤10 words. (c) Body: what the month is about in plain words, one or two focus areas, one concrete thing to do. **At most 2 dates:** one best day and, optionally, one careful day or turning point. No planets, at most one plain mention per month. |
| 5 | **Svarbiausios metų dienos** | 3–5 × ≤15 words | Exactly the year's turning points. No duplicates of the month dates beyond these. |
| 6 | **Skaičiai ir šūkis** | ≤40 words | Personal Year in one line, lucky numbers, motto ≤8 words in the imperative. |
| 7 | **Appendix, generated by code (not the LLM)**: "Visos 2027 m. palankios ir atsargesnės dienos" | Table, 12 rows | This is where the full lucky and difficult day lists go. Optionally add a small grey "Dangaus fonas" list for enthusiasts, also from templates: "Saturnas ir tavo gimimo Marsas — bal. 8–geg. 10". That keeps jargon out of the prose for people who don't want it. |

Total prose is about 1,100–1,400 words, a 6–7 minute read. In the email, show sections 1–2 plus the current and next month, and link to the web page for the rest. Alternatively, send each month as its own email on the 1st: the structure supports that later.

Hard rules: no other people's names; no group content; at most 24 dates in all 12 months together plus the 3–5 key dates; tone "tu", short sentences, one image per month, every tense period ends with a way through.

### Target: group reading (read aloud at the table, ≤8 minutes)

1. **Title and intro**, 50–60 words, no dates. Greet the table and name a shared mood in plain words.
2. **Each person**, 110–150 words by the §5 formula:
   - a headline, which may be a playful "role" ("šeimos inžinierius");
   - the year's theme in one sentence;
   - two standout months, named by month, with at most one date per person;
   - one playful tip that may reference another member, always positively;
   - a motto.
   - No planets. Never repeat the same opening or theme across members: give the model the list of openings already used, or generate members in one call with an explicit "no two members start the same way" rule.
3. **Ryšiai**: up to N−1 pairs, 30–40 words each, month-level timing. **At most one "trintis" per group.** Never a minor paired against a grandparent in conflict. Never two pairs with the same window.
4. **Metų titulai**: one per person, everyone included, future tense, about 15 words.
5. **Closing toast** (optional): one line, about 20 words.

The group reading is the only place for "Tu ir tavo žmonės" content. Remove §6 item 6 from PLAN-2027.

---

## 4. Inputs and prompt

### Size and noise today

- The personal prompt is about 4.3k characters of system text plus about 5.5–6.6k of user text (about 7k input tokens). Roughly half of it is the 96 lucky and difficult dates and the repeated event templates.
- The 7-person group table user prompt is 27k characters.
- Most of it either cannot be used well (date lists) or pushes the writing toward jargon (aspect names, houses, "Astrologinis pagrindas").

### Cut

- Moon sign, Ascendant, sign lines and birth date (the date is only needed for the age band).
- Aspect names, "gimimo X", house numbers and the "Gyvenimo sritis — N-ieji namai" lines. The houses also collide with "namai" meaning home.
- "Astrologinis pagrindas" and "Kampas" in pair data.
- The "Pobūdis" and "X neša…" templates. They contradict each other, for example an opposition described as a test while Jupiter "brings luck".
- Events that peak outside 2027, and duplicate passes of the same transit (merge them into one theme with several windows).
- Generic retrogrades. Keep at most one "practical" Mercury note per year, worded as advice.
- 6 of the 8 day-dates per month.
- Life Path, unless it is used for the numbers line.
- Connections on personal pages.

### Keep, translated into plain-language themes in code before the LLM sees them

**Year themes** (max 4, ranked by weight). Example:

```
TEMA 1 — „Atsakomybė ir jėgos išbandymas“
  kada: balandžio 8 d. – gegužės 10 d.; svarbiausia diena: balandžio 24 d.
  pobūdis: išbandymas, kuris užgrūdina (ne nelaimė)
  sritis: energija, sprendimai, darbai namie ir darbe
  kryptis: imtis vieno didelio darbo, nesiblaškyti, dalytis našta
  [astro: Saturnas × gimimo Marsas — tik priedui, ne tekstui]
```

Build these from a small lookup table of transiting planet × natal point × aspect family:

| Aspect family | Plain-language meaning |
|---|---|
| harmonious | "lengvas vėjas" |
| tense | "išbandymas" |
| conjunction | "lūžio taškas" |

The "kryptis" lines are written by a native speaker once (about 60 combinations), not generated per reading.

**Months.** For each month send:
- the verdict word;
- a focus area mapped by age band: love → draugai for under-18, love → artimieji for 65+, work → mokslai for under-18, work → sumanymai for 65+;
- which year themes are active that month;
- **1 best day** (with its area);
- **0–1 careful day**.

The remaining days go to the code-generated appendix.

**Numbers.** Send the Personal Year number with 3 alternative meaning phrasings (rotate them), not one fixed sentence.

**Age band** (under 18, 18–64, 65+) with explicit allowed and banned topics. For 65+: no career climbing, no dating clichés. For under 18: no contracts, salary or signing.

**Group table.** Send the same per-person theme cards (maximum 2 themes and 2 months each) plus a "shared" line computed across members. One example: "visiems spalis — šeimos mėnuo".

Expected effect: the personal input drops to about 1.5–2k characters of user text, there is less to copy, and the jargon has nowhere to come from.

### Prompt rule changes

1. **Jargon ban (LT):**
   jungtis, opozicija, kvadratūra, trigonas, sekstilis, aspektas, kulminacija, tranzitas, retrogradinis/retrogradas, atgalinis ėjimas, Ascendentas, kylantysis ženklas, Dangaus vidurys, „N-ieji namai“, „gimimo [planeta]“, užtemimas (say "lūžio taškas").
   Planet names: at most 1 in the whole overview, 0 in months. Zodiac signs: only the reader's Sun sign, at most once.

   **Jargon ban (EN):** trine, square, sextile, opposition, conjunct(ion), aspect, transit, retrograde, natal, house(s), Ascendant, rising, Midheaven, eclipse, "peaks".

   Add this as a `jargon` check in `checkContent`: error above 2 hits per page.
2. **Date budget:** at most 2 dates per month text and at most 1 per sentence. Always write the month name. Never list days. Add a per-month count check and reject bare "15 ir 23 d."
3. **Personal page:** never name or allude to other people in the group. Remove the `people` field from `PERSONAL_PAGE_SCHEMA`, remove connections from `personalJob()`, and add a check that errors on any other `memberNames` in a personal page.
4. Delete rule 7 ("planet, sign, aspect and house names from the data") and the matching TONE_LT line. Rewrite the style examples without planets and with 2 dates.
5. **Schema:** month `text` 60–85 words, plus new fields `gist` (≤10 words) and `areas` (`love`, `work`, `wellbeing`, 40–55 words each). The reading total is 1,100–1,400 words.
6. **Superlatives:** `count = N` (one per person) and future tense.
7. **Pairs:** max one conflict, no identical windows, no minor-vs-elder conflict.
8. **Date validator:** check that dates exist in the calendar (no September 31) and catch bare day numbers.
9. **LT editor pass (§11):** a second call whose only job is to rewrite unnatural Lithuanian, with the calque list from section 2 as negative examples. It may rewrite whole sentences but must keep dates and verdicts. Have a native speaker approve 2–3 full target readings and put one month and one overview from them into the prompt as the style anchors.

---

## 5. Model comparison (blind)

- **Model X:** the weakest. It has the most dates (about 55 per reading, some months are pure lucky/tricky lists), the flattest prose and the most grammar errors ("Su Gintarė", "trigonuoja", "pjausi draugus"). It leaks group members into the months (4/11) and writes superlatives in the past tense. Its jargon count is the lowest, but only because it copies date lists instead.
- **Model Y:** clearly the best Lithuanian. It is idiomatic, funny and age-aware (pocket money for Matas, garlic-planting jokes for the family), inflects foreign names correctly, uses the fewest dates (about 29) and has no group leaks in the months. It is still very jargon-heavy, especially in EN, and has occasional calques ("nepilk alyvos į ugnį", "per visą metą") and one astrology slip ("Jupiter returns May 7").
- **Model Z:** in the middle. It is competent but plainer, has the highest jargon density, and makes several hard errors ("netikėtą duris", "dvidešimt vienetą", "rugsėjo 31 d.", "išpūsti"). It drops month names from dates, writes first-person mottos and leaks group members into the months (2/11).
- **Recommendation:** use Model Y as the writer. Use the LT editor pass regardless of model. Rerun the blind test after fixing the inputs, because the inputs cause most of the problems now.

---

## 6. Sample month entry (Gintarė, April 2027)

**Input the model would receive after the fix:**

```
Balandis — lemtingas. Sritis: artimieji (meilė).
Tema: „Atsakomybė ir jėgos išbandymas“, bal. 8 – geg. 10, svarbiausia diena bal. 24.
Geriausia diena: bal. 15 (meilė). Atsargiau: —.
```

**LT**

> **Balandis — lemtingas mėnuo**
> **Mėnuo, kai vairą teks paimti pačiai.**
> Pirmą balandžio pusę atrodys, kad visi sprendimai laukia būtent tavęs — namie, darbe, net šeimos pokalbiuose. Neišsigąsk: tai ne našta, o proga parodyti, ką iš tikrųjų gali. Svarbiausia — nesiimti visko iš karto. Išsirink vieną didelį darbą, pabaik jį iki galo, o likusius drąsiai patikėk kitiems. Apie balandžio 24 d. pajusi, kad tvirtai stovi ant kojų. Meilėje šį mėnesį šiluma svarbiau už žodžius: balandžio 15 d. skirk ramiam vakarui dviese — be telefonų ir be planų.

**EN**

> **April — a fateful month**
> **The month you take the wheel yourself.**
> In the first half of April it will feel as if every decision is waiting for you — at home, at work, even at the family table. Don't flinch: it isn't a burden, it's a chance to show what you can really do. The trick is not to carry it all at once. Pick one big job, finish it properly, and hand the rest to others without guilt. Around April 24 you'll feel solid ground under your feet. In love, warmth matters more than words this month: keep April 15 for a quiet evening for two — no phones, no plans.

Each version has two dates, no planets, one focus area, one concrete action and one image. The astrology behind it ("Saturnas × gimimo Marsas") appears only in the appendix.
