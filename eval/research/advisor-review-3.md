# Review round 3: blind test of the rebuilt pipeline (run 2026-12-14T14-19-00)

**Scope.**
- **Read in full**, for all three models:
  - LT personal pages: Ona (76, no birth time), Matas (16, teen), Gintarė, Tomas (no birth time).
  - Model Y's Lukas page.
  - The EN Emily page.
  - The family_month, group_table and pair_connections pieces for seima4, plus pair_connections and superlatives for draugai7.
- **Checked by script** on every personal page:
  - jargon and planet names outside the "why" line;
  - tu-forms;
  - best_day against the brief;
  - "best/worst month or day" claims against the brief;
  - month-length spread;
  - copied rulebook lines;
  - weekday and holiday handling, including all 270 weekdays in the briefs (all correct).
- **Blind rule.** Models appear only as X, Y and Z, the same mapping as in rounds 1–2. key.json was not opened.

## 0. Headline

The rebuild worked. Compared with the first run:

| | Run 1 (old prompts) | This run |
|---|---|---|
| Jargon outside "why" | 24–34 terms per page | **0** on all 30 pages |
| Group content in personal pages | 11/11 per model | **0** |
| best_day matches the brief | n/a | **100%** |
| Best/worst month claims match the brief | frequent errors | almost all correct |
| Length | ~400 words | 900–1,250 words (target 1,000–1,300) |
| Register | tu | jūs everywhere, no tu leaks |

**Model Y's LT pages are now close to the gold.** The remaining problems are mostly:
- **Brief bugs:** UK and Irish readers get Lithuanian holiday dates; too many short themes; internal theme IDs.
- **Copied style lines:** lines from the rulebook and gold readings are reused across readings.
- **Repeated safety tics:** the same warnings ("don't drive tired") recur across months and readings.
- **The other two models' Lithuanian.**

---

## 1. How close the LT personal pages get to the gold

| | Model X | Model Y | Model Z |
|---|---|---|---|
| **Completed** | **6/8 LT** (2 hit max_tokens even after a low-effort retry) | 8/8 | 8/8 |
| **Structure** (headline, glance, overview, areas, 12 months, key days, closing, motto) | ✓ | ✓ | ✓ |
| **Overview opens with a question or image; arc by season; one numerology line** | ✓ but flat. It even exposes data: "Žiemos vidurkis palankiausias, rudens lėčiausias" (`tomas`), which is also wrong, since spring 0.89 > winter 0.71. | ✓ vivid: "Ar pamenate jausmą, kai atsiverčiate naują sąsiuvinį…" (`gintare`) | ✓ adequate: "Ar prisimenate, kaip atrodo ledas, kai pro jį pirmąkart prasimuša pavasario vanduo?" (`ona`) |
| **Month length spread** (min–max words, standard deviation) | 17–98, sd 11–19 | 25–112, sd 16–27, closest to gold | 29–91, sd 10–14, fairly uniform (`ona` flagged 38–50) |
| **Fonas** | 3–7, sometimes for periods under 4 weeks | 1–7, a little over budget (7 on 3 pages); long multi-period fonas in January (`ona` 60 words) | 4–8, regularly for periods under 4 weeks ("Rugsėjo viduryje… Jis tęsis iki 27 d.", `ona`); Mercury retrograde as fonas (`matas` June) |
| **"Why" budget (≤3)** | 3 ✓, but present tense: "šiuo metu verčia", "atneša" (`ona`), "tiesiog pridengia" (`matas`) | 3 on every page ✓, future tense ✓ | **4–5 on 7 of 11 pages**, often two planets in one line (`ona` January, `matas` July) |
| **Date budget** (dates in month text) | Heavy: up to 7 per month (`matas` February, March, July) | Mostly 1–3 | Heavy, with holidays listed mechanically: "Valstybės dieną, liepos 6 d., pabūkite su šeima" (`ona`); 8 dates in `matas` July |
| **best_day correct** | ✓ | ✓ | ✓ |
| **jūs / future tense** | jūs ✓; tense slips in "why" | ✓ | ✓, one "Darbe sektųsi" (conditional) |
| **Grammar and calques** | Many (below) | Few | Several (below) |
| **Insight** | Generic, data-recital ("Liepos 7 d. yra stipriausia augimo diena", `tomas`) | Concrete and age-aware (below) | Competent but formulaic |

**Model Y, at its best (all LT):**
- `matas`: "balandžio 7 d. tinka kontroliniam, pristatymui ar olimpiadai" · "tikrinkite dukart: žinutes, bilietus, įkroviklį prieš išvykstant" · "nelipkite į rizikingas vietas"
- `ona`: "Spalio 4 d. nesiimkite remonto, nelipkite ant kopėčių" · "Vasario 15 d., Vasario 16-osios išvakarėse, nesiskolinkite, neskolinkite" · "Remontą ar didelę tvarką geriau atidėkite – iš pirmo karto vis tiek nepavyks"
- `gintare` (handles a solemn day): best day on Vėlinės written as "Vėlinėms ir artimiesiems"

**Model Y, weaknesses:**
- **It reuses the rulebook's "lines worth keeping" verbatim, even where they don't fit.**
  - "Rūkas praeina – kelias lieka." closes Ona's reading, though Ona has no fog theme.
  - "Pyktis būtų prastas patarėjas" appears 3 times.
  - "apsišarvuokite kantrybe" appears 7 times across readings.
  - "pinigai mėgsta tylą" (from the Gintarė gold) recurs in several readings.

  One family receiving four readings will notice.
- **The "don't drive tired" tic.** Variants of "nesėskite pavargęs prie vairo" appear 22 times across 7 of 8 LT pages, and 5 times inside `lukas` and inside `ruta`.
- **Minor slips:**
  - "Vasario 1-oji puikiai tiks" — only Vasario 16-oji is capitalised.
  - "šilčiau rėdykitės" — dialectal; use "renkitės".
  - Two facts in one "why" (`lukas` August: the eclipse plus Jupiter).

**Model Z, errors (all LT):**
- "Gegužė bus ramus ir lygus mėnuo" (`gintare`): gender.
- "Darbe sektųsi" (`gintare`): conditional where future is needed.
- "Artimieji vėl taps svarbiausiu jūsų atrama" (`ona`): gender.
- "nuo sausio gale" (`ona`): case.
- "Lėkite lėčiau, būkite pavargusi – ilsėkitės" (`ona`): nonsense ("be tired").
- "Nesiūlykite viso pasaulio" (`matas`): a calque with no meaning.
- "kovo 11-ąją – Kovo 11-oji ir geriausia pinigų diena" (`matas`): clumsy, and a **false superlative**, since the year's best money day is Nov 25.
- The headline "po rimtos pavasario sausros" (`gintare`) reads oddly.
- The motto copies the gold ("Rūkas praeina – kelias lieka.", `matas`).

**Model X, errors (all LT):**
- **Internal theme IDs leak into reader text:** "Ilgesnis tvirtumo laikotarpis, **T3**, prasideda…" (also T4 and T8, `tomas`).
- "būs lapkritis" (typo), "šešiasdešimt dviejų" (should be "dvejų"), "Per Joninės" (should be "Per Jonines").
- "pasidžiaukite mažu, bet mielu švente" (`ona`): gender.
- "Pikčiausia akimirka bus liepos 23 d." (`ona`): wrong word ("angriest").
- "nevarkite savęs": should be "nevarginkite".
- **Copies gold facts that are wrong for this person:** "rūkas, kuris lydėjo jus nuo praėjusios vasaros" (`matas`). In Matas's brief, T1 started in September and T2 in October.
- **Robotic weekday mentions:** 49 in the LT pages ("liepos 11 d., sekmadienis").
- **Age-band failures:**
  - key day "nevairuokite pavargę" for a 15-year-old;
  - "pasiūlymus pateikite" (work offers) for a 76-year-old (`ona` December).

**EN (Emily).**
- **Y** is fluent and specific ("Use Monday, January 11 to pitch the idea you sat on over the holidays"; "on September 30 you turn 40").
- **Z** is fine but has 5 "why" lines.
- **X** recites data ("January 11 is a Monday, good for steady work").
- **All three repeat a brief bug** (section 2).

---

## 2. Factual accuracy against the brief

**Correct across all models:**
- ages and round birthdays (Emily 40; Ona "sulauksite septyniasdešimt šešerių");
- best_day dates;
- the year's best and worst months and seasons. My script found almost no mismatches against `METŲ EIGA`, apart from the unsupported claims listed next.

**Unsupported or invented claims:**
- X `matas`: "Liepos 22 d. – didžiausia jūsų metų sėkmės akimirka." The year's best day is May 14.
- X `matas`: "Kovo 7 d. sėkmės bangos pasijus stipriausiai." Mar 7 is the peak of the Uranus "malonūs netikėtumai" theme; the luck wave (T9) starts Mar 9. It also uses the blacklisted calque "pasijus".
- X `ona` July turns the "visko per daug" (over-promising) theme into "pajusite drąsą pradėti naujus darbus", which inverts its meaning.
- X `pair_connections:draugai7:en` returned 6 pairs instead of 4 (correctly blocked). Its "Midsummer (June 24)" hook is **correct** (Joninės) and nicely localised. The earlier `date_not_in_data` flag on it was a checker false positive, since fixed to always allow public holidays.
- Z `group_table:seima4:lt` intro: **"Mieli Gintare, Tomai, Ona ir Mantai"**. That is a wrong name for Matas, read aloud at the table, and no check caught it.
- X `group_table:seima4:lt`: "Pakelkime taures" at Kūčios, a traditionally alcohol-free meal. Y found the right cultural touch: "pakelkite šaukštą kūčiukų".

**Brief bugs (code, not models):**
1. **English readers get Lithuanian holidays and dates.**
   - Emily (London) and James (Dublin) briefs list "Mother's Day (LT) (May 2)", "Father's Day (LT) (June 6)", "Statehood Day (Jul 6)" and "Assumption Day".
   - All three models used them, e.g. Z `emily:en`: "Call your mother on Mother's Day, May 2." and "Statehood Day, July 6, is a day for rest."
   - In 2027 the UK and Ireland mark Mother's Day on **Mar 7** and Father's Day on **Jun 20**.
   - Holidays must follow the person's country, not the reading language.
2. **Too many themes.** Matas's brief has **19 themes**, several of them 5–19-day Jupiter windows (T11: Apr 10–15) labelled "ilgesni laikotarpiai". It also includes the shared Mars and Mercury retrogrades (T4, T12), although shared events are supposed to be excluded. This drives the date dumping and the fonas for periods under 4 weeks.
3. **Return passes are not marked as starts.** In Ona's brief, T1 returns on Aug 1, but August lists it as "tęsiasi" and the first pass's end on Feb 18 is never shown. Model Y handled it anyway ("rugpjūtį grįš dar kartą"); the others could not.
4. **Purposes ignore the age band.**
   - best_day purposes for a 65+ reader ("gruodžio 2 d. – darbui", Ona) and a teen ("pinigų reikalams", "darbui", Matas).
   - Superlative "daugiausia meilės ženklų" for Ona at the family table (Y: "Metų meilės magnetas"; Z: "meilės gyvenime").
5. **Solemn days offered as celebration days.** Vėlinės is given as "GERIAUSIA DIENA … širdžiai" (Gintarė, Nov 2). Tomas's birthday falls on Vėlinės.
6. **Pair briefs still carry the old text.** They contain "Astrologinis pagrindas: Merkurijaus ir Saulės kvadratūra" and "Kampas:", and pair windows start on 2026-12-31.
7. **Calques in the briefs.**
   - Wording such as "grįžta taisyti" is a blacklisted calque, and the models copy it: Y and Z wrote "grįš taisyti" in `family_month:seima4:lt`.
   - Group brief typos: "kovo 14 d.." (double period).

---

## 3. Family month, group table, pairs, superlatives

**family_month:seima4:lt (January).**
- **Y is best.** It merges the three "trintis" pairs into one light line ("gali kibirkščiuoti su visais. Neimkite į širdį: ginčas dėl lagamino – dar ne ginčas dėl gyvenimo"), uses the shared good days (Jan 1, 12, 16), and mentions the shared retrograde exactly once. But it generalises the Gintarė–Matas "kelionė" to the whole family ("prasidės kelionėje").
- **X** says "Šis sausis jūsų šeimai bus ramus ir lygus", but Gintarė is "įtemptas" and Matas "lemtingas".
- **Z** writes "nesiims į širdį" (should be "neimkite"), and carries a 2026 date into the text ("gruodžio 31 d. – sausio 6 d.").
- **The overlap-based design works.** Every model used the shared days, contrasts and holiday hooks.

**group_table:seima4:lt.**
- **Y is publishable.** Role headlines ("Šeimos inžinierius, kurio žodis tvirtas kaip ąžuolas"), warm cross-member tips ("leiskite Matui išmokyti jus naujos gudrybės telefone, o mainais išmokykite jį savo garsiojo recepto").
- **Z:**
  - the "Mantai" name error;
  - 4 dates per person (max 1);
  - lowercase headlines;
  - the garbled "Balandžio 24 d. atsakomybės pritrūks tik tiems, kurie jos bijo".
- **X:**
  - members about 90 words against a ~150 target;
  - the vocative mixed with the nominative ("Mieli Gintarė, Tomai");
  - "Vasaris bus ramus, bet reikalaus ištvermės";
  - "Pakelkime taures".

**Pairs.**
- **One conflict per group** ✓ everywhere, enforced by the input and the check.
- **Y** is the funniest and most concrete ("Trumpesnį degtuką ištraukusi nusileis ir ramia sąžine plaus indus").
- **X** has grammar slips ("įsivesdami bendrą piniginę") and nonsense ("kvitų archyvas ilgesnis nei Naujųjų vakaras").

**Superlatives (draugai7).**
- **Everyone titled** ✓ in all three.
- **Y** titles are proper titles in the vocative ("Metų taikdarys", "Luke, …").
- **X** "titles" are sentences ("Sėkmė lydės Gintarę", "Nauja pradžia ateis").
- **Grammar slips:**
  - Z: "Artimieji dažniausiai atsiremsite į jus" (person mismatch).
  - X: "kad į jus galima visiškai pasitikėti" (should be "jumis").

**Child rules.**
- No child under 12 in these groups, so the rule was not exercised.
- Teen rules held for Y and Z.
- X broke them: "nevairuokite pavargę" for Matas.

---

## 4. Did the automated checks catch the real problems?

**False positives / noise:**
- `date_not_in_data` flagged a real public holiday ("Midsummer (June 24)", X pairs EN). This is already fixed (holidays are always allowed) and results.json was re-checked.
- `minor_love_topic` **blocked Model Y's** `group_table:seima4:en` over "Grandma Ona would love to hear a few." The verb "love" is not a love topic. Exclude "would love to", "love to" and "loved by".
- `date_budget` counts fonas period dates. That produces 52/13/84 warnings (X/Y/Z), most of them legitimate period start and end dates. Count only `text` (max 2) plus the named holidays; give fonas its own budget (≤2 dates).
- `repetition` fires on the brief's own "why" template ("Jupiteris, sėkmės ir augimo planeta, tuo metu…") and on best_day text echoing the month text. Either vary the template in the brief or whitelist it.

**False negatives (missed):**

| Missed | Example | Check to add |
|---|---|---|
| Wrong name / vocative | "Mantai" (Z) | Every name token in intro/vocative must match a member in some valid case form |
| Internal IDs, data talk | "T3", "vidurkis" (X) | `/\bT\d{1,2}\b/`, "vidurk", decimals |
| Gender/case agreement | "Gegužė bus ramus", "mielu švente", "Per Joninės", "dviejų" | Month-name + adjective gender regex; holiday case table ("per Jonines/Užgavėnes/Vėlines"); number words with *-erių/-ejų* |
| Present tense in "why" | "šiuo metu verčia", "pridengia" (X) | Third-person present verbs in `why` |
| Two planets in one "why" | Z | Count planets per `why` ≤ 1 |
| Calques | "grįš taisyti" (regex says "grįš **pa**taisyti"); "pasijus" (in the rulebook, not in `CALQUES_LT`) | Fix the regex; add the missing entries |
| Copied anchor lines across readings | "Rūkas praeina – kelias lieka", "apsišarvuokite kantrybe" ×7, "pinigai mėgsta tylą" | Verbatim blacklist of gold and rulebook lines; a bundle-level 6-gram check across a family's readings |
| Warning tics | "prie vairo / nevairuokite pavargę" up to 5× per page | Cap a stock warning at 1 per reading; never for under-18 |
| Fonas for periods under 4 weeks | Z `ona` Aug/Sep | Fonas must reference a theme flagged `fonas_ok` |
| Unsupported superlatives | "didžiausia metų sėkmės akimirka", "geriausia pinigų diena" (not the year's) | Extend the superlative regex beyond "metų geriausia/sunkiausia" |
| Holiday locale | UK/IE readers with LT dates | Code fix; check that holiday names come from the person's locale list |
| Age-band topics in key days and best_day text | "darbui" for 76; "pinigų reikalams", "nevairuokite" for 16 | Band-specific banned-word lists for every field, not just areas |
| Kūčios alcohol, solemn days | "Pakelkime taures"; Vėlinės as a "best day" | Small cultural blacklist; solemn-day flag in the brief |

---

## 5. Ranking, cost, latency, reliability and recommendation

**Ranking: Y > Z ≫ X.**
1. **Y** has the best Lithuanian by a wide margin. It is the only model that consistently follows the fonas, why, tense and age-band rules, and it gives real, concrete insight. Its problems (copied lines, warning tics) are prompt-fixable.
2. **Z** is reliable and fast, but its Lithuanian has recurring grammar errors, it over-uses "why" and dates, and it writes more generic months. It needs a real editor pass.
3. **X** is not usable for LT personal pages: 2/8 failed, there are ID leaks, a dense run of errors and robotic data recital. It is weak in the group pieces too.

**From results.json:**

| Model | LT personal: avg (max) time | LT personal: cost/page | LT personal: output tokens | Failures | Group pieces: time, cost |
|---|---|---|---|---|---|
| X | 63 s (78) | $0.017* | 29k (thinking-bound) | **2/8 even after a low-effort retry**; 6/8 needed a retry | 17 s, $0.002* |
| Y | 126 s (155) | $0.275 | 11.6k | 0 | 23 s, $0.047 |
| Z | 43 s (44) | $0.068 | 4.7k | 0 | 10 s, $0.014 |

\*One model's per-token price in `eval/run.js` looks implausibly low against the others, so verify the price table before using the costs in a decision.

Total run cost: Y $3.49, Z $0.90, X $0.19*.

**Recommendation:**
- **Writer:** Model Y for all LT and EN personal pages and the family/group pieces.
- **Effort and tokens:** keep effort "medium". Set **max_tokens 32k**; Y used up to 13k, and the headroom prevents truncation. Optionally A/B "low" effort on Y to halve latency (126 s is fine for email delivery, but not for a live "generate now" button).
- **Fallback:** Model Z on timeout or failure, always followed by the editor pass.
- **Model X:** do not use it for LT long-form. If cost ever matters, test it only for the short EN pieces.
- **Retries:** keep the automatic retry, and retry on the fallback model rather than at lower effort.

**Top 10 changes for the next iteration:**
1. **Holidays by the person's country** (UK and Irish Mother's and Father's Day; no LT state days for EN readers). Code fix.
2. **Theme filtering in the brief.**
   - Only periods of 21 days or more are themes, capped at about 6 a year.
   - Merge same-type windows.
   - Exclude shared retrogrades from personal briefs.
   - Mark return passes as "grįžta (prasideda)".
3. **No internal IDs or numbers the model can copy.** Replace "T3" with the theme's plain name; drop the numeric season means from the prompt and keep only the ranking words.
4. **Rotate the style anchors.** Tell the model that rulebook and gold lines are examples, not phrases to reuse, and blacklist them verbatim. Add a bundle check so one family's readings share no 6-gram.
5. **A warning pool per age band and area,** each used at most once per reading. Never driving for under-18. At most one "prie vairo" per reading.
6. **"Why" template.**
   - One planet per line, future tense.
   - Vary the cycle facts instead of "tokia proga būna ne kasmet" every time.
   - Make why_budget > 3 an error, not a warning.
7. **Redefine the date budget:** `text` ≤ 2 dates plus holiday names; fonas ≤ 2 period dates; holidays only if tied to an action. This stops the mechanical holiday lists.
8. **Age-band purposes for best_day and superlatives:**
   - teen: mokslams, kišenpinigiams, draugams;
   - 65+: namų darbams, artimiesiems;
   - for 65+, "love" becomes "artimųjų šiluma".

   Add a solemn-day flag (Vėlinės, Visų šventųjų) so these are never "celebrate" or "best for love" days.
9. **Clean the pair and family briefs:** remove "Astrologinis pagrindas" and "Kampas", clip windows to 2027, and replace "grįžta taisyti" with "teks taisyti iš naujo".
10. **Checks** (section 4):
    - fix the minor_love false positive and the calque regexes;
    - add name/vocative, ID-leak, gender-agreement, present-tense-in-why, superlative and age-band checks across all fields.
    - Then add an **LT editor pass** that receives the check findings as a fix list.

---

## 6. Verdict

- **Model Y:** **yes, publishable after an editor pass**, about 5–10 minutes per reading, once fixes 1 and 4 are in. The pass should:
  - remove the copied anchor lines;
  - thin out the driving warnings;
  - fix rare capitalisation and dialect slips.

  Its group table, pairs and superlatives are publishable almost as-is. One EN group output was blocked only by a check false positive.
- **Model Z:** publishable only after a heavier edit, about 15–20 minutes per reading: grammar, "why" lines, date lists. The group intro name error shows it needs a check gate as well.
- **Model X:** not publishable.
