# Review round 2: Tadas 2027 and the family January/February pieces

Scope: I read `tadas-2027-full.md`, `family-january-2027.md` and `family-february-2027.md`, and checked every date, period, verdict and superlative claim against `family-astro.json` (Tadas, Rasa, Marius and the three pairs). I also used the gold Gintarė v2, `lt-style-notes.md` and both research files. I checked weekdays and calendar facts with code. Nothing else was edited.

**Verdict.** The new format works. The "rūkas" through-line, the jūs register, the future tense, the Ilgesnis fonas lines and the action-tied dates make this the best reading so far. About 85% of the claims trace cleanly to the data, and the appendix table matches the data exactly.

It is not yet gold. The problems are:
- **Claim errors:** three superlative or season claims contradict the data, one "first" claim about the baby is false, and the "Kodėl" lines have two fact problems.
- **Weekend dates:** three of the dates tied to work or finance actions fall on a weekend.
- **Grammar:** a handful of grammar slips.
- **Repetition:** some lines repeat across the family bundle.
- **Length:** about 1,400 words, against the research target of about 700–1,000.

All of these can be fixed. Most of them should become code-computed inputs and checks, so the pipeline does not depend on the writer getting them right.

---

## 1. Accuracy against the data

### Correct (verified)

- **Long periods:**
  - Neptune square Sun runs 2026-08-16 → 03-22, peaking 02-08. The text has "fog until late March, thickest around Feb 8" ✓.
  - Saturn trine Venus ends 02-18 ("iki vasario 18 d.") ✓.
  - Mars retrograde runs 01-10 → 04-01 ✓.
  - Saturn square Mars runs 04-24 → 05-27 (exact 05-10) and again 10-28 → 2028-02-16 ✓.
  - Saturn square Mercury runs 06-20 → 09-29 (exact 08-20) ✓.
  - Uranus sextile Venus runs 07-17 → 11-15 ✓.
  - Jupiter sextile Sun peaks 08-07, matching "first half of August good" ✓.
  - Jupiter trine Mars peaks 11-09 ✓.
  - Neptune returns 11-21 → 2028-01-08 ✓.
  - The three Mercury retrograde windows are correct ✓.
- **Verdicts:** all 12 match the data.
- **Strongest areas:** January–March, June and October are work, April money, July–September health, November–December money ✓.
- **Dates:** every "apie X d., venkite…" date is a difficult day, and every *Geriausia diena* is a lucky day of its month ✓. Nothing is inverted.
- **Superlatives:** best day 10-03, best love and money day 10-30, best health day 09-06, hardest day 11-29 are all quoted correctly ✓.
- **Numbers and age:** Personal Year 5, Life Path 9, lucky numbers 5, 9, 14, 24 ✓. The age "sulauksite keturiasdešimt vienerių" ✓.
- **Calendar:** Užgavėnės falls on 2027-02-09 (Easter is 03-28) ✓.
- **Eclipse:** 08-02 is a total solar eclipse at Leo 9.9°, on natal Venus with orb 0.09° ✓.
- **Appendix:** the table matches the data in all 12 rows ✓.

### Wrong or unsupported in the Tadas reading (must fix)

| # | Where | Text | Data | Fix |
|---|---|---|---|---|
| 1 | Spalis | "**Spalis** bus geriausias jūsų metų mėnuo." | `best_month: 1`. January mean is 3.69, October 2.13. October is only the most *balanced* month (all four areas positive). | "Spalis bus vienas geriausių jūsų metų mėnesių – vienintelis, kai viskas palanku vienu metu." |
| 2 | Trumpai | "Geriausi mėnesiai: spalis, sausis, kovas" | Ranking: January 3.69 > October 2.13 > (February 1.44, but fateful) > March 0.81 | "sausis, spalis, kovas" |
| 3 | Jūsų 2027-ieji | "Ruduo – geriausias metų laikas" | Autumn (September 0.01, October 2.13, November −1.25) averages 0.3. January–February averages 2.6. | "Geriausi – sausis ir spalis". Never let the model invent season claims. |
| 4 | Meilė | "Pirmoji metų pusė santykiuose bus stabili" | The stabilising Saturn trine to Venus ends 02-18. Love is negative in March (−0.71) and June (−0.72). | "Metų pradžia – iki vasario vidurio – santykiuose bus stabili" |
| 5 | Vasaris, fonas | "tai jau paskutinė jo banga" | The same Neptune square returns 11-21 → 2028-01-08, and the November fonas says so. | "paskutinė šios žiemos banga" |
| 6 | Gegužė, Kodėl | "toks išbandymas kartojasi maždaug kas septynerius metus" | Saturn makes a hard aspect to any natal point roughly every 7.4 years (a quarter of 29.5). The *square* itself recurs about every 14–15 years. This very square also returns in November, so a reader who meets it again in six months will doubt the "7 years". The verb is also present tense, which breaks the approved future-tense rule. | "Saturnas, kantrybės ir ribų planeta, šiemet stabdys jūsų veržlumą du kartus – gegužę ir metų pabaigoje. Panašus išbandymas grįžta maždaug kas septynerius metus." |
| 7 | Rugpjūtis, Kodėl | "tą dieną Ispanijoje ir Šiaurės Afrikoje vidurdienį sutems" | Totality crosses only **southern** Spain (around Cádiz and Gibraltar), and there it happens in the **late morning**, about 10:45 local time. It falls around midday only further east (Egypt, about 13:00). | "…pietų Ispanijoje, Šiaurės Afrikoje ir Egipte dieną kelioms minutėms sutems". If you mention visibility from Lithuania (a partial eclipse), verify the percentage first, from a source such as NASA or timeanddate. |
| 8 | Rugsėjis | "**Rugsėjis** bus palankus" | Mean 0.01: the "favorable" verdict comes from a threshold. | Use "ramus, lygus". Rule: a mean between −0.3 and 0.3 is written as neutral whatever the verdict enum says. |
| 9 | Several months | Dates tied to work or finance actions fall on weekends. Feb 20 (Sat) "darbo pokalbiui"; **Oct 3 (Sun) "svarbiausiam darbo žingsniui"**; Nov 7 (Sun) "finansiniams reikalams"; Dec 12 (Sun) "finansiniams sprendimams". | Correct day scores, but a useless action | Code passes the weekday and public-holiday flags. The action type must fit the day: work and office on weekdays, leisure on weekends. For example: "Spalio 3 d. (sekmadienis) – susidėliokite savaitės planą; svarbiausią darbo žingsnį žengkite pirmadienį." |
| 10 | Birželis | The birthday is **06-24, Joninės**, a public holiday. | Calendar | This hook is missed, and it is the best one in the whole reading: "jūsų gimtadienis sutaps su Joninėmis". |
| 11 | Gruodis | Kūčios (12-24) is one of Tadas's **lucky days**, and December love (1.18) and money (1.35) are positive. | Data | December reads as only illness and fatigue. Add a warm Kūčios line. Consider using 12-24 as the Geriausia diena. |
| 12 | Metų kryptys, Gruodis, Gegužė, Lapkritis | "skubėjimas gali baigtis trauma"; "Saugokitės peršalimo"; "jei to nepaisysite, privers sustoti pats"; "būkite atsargus kelyje" (next to "sunkiausia metų diena"); "nesėskite pavargęs prie vairo" | Content rule 5 allows health only as energy and rest, and `traum*` is a **banned word in `rules.js`**, so the pipeline would block this text. | Decide on a policy (section 5). Generic safety advice is fine. Do not tie an accident hint to "the hardest day of the year". Rename the section heading "Sveikata" to "Savijauta ir jėgos". The gold Gintarė v2 has the same "trauma" line. |
| 13 | Vasaris | "Nuo Užgavėnių iki kovo pradžios…" | Correct, but Mercury retrograde is the same for everyone (section 4). | Fine in one personal reading. Do not repeat it in every family member's reading. |

**Smaller points:**
- *Kovas*: "Pirmoje pusėje dar teks taisyti" — Mars is retrograde all March (to 04-01), so write "visą mėnesį, o ypač pirmoje pusėje".
- *Birželis*: "Visą mėnesį lengva būti nesuprastam" — Mercury retrograde starts 06-10, so write "nuo antros dekados".
- *Rugpjūtis, Kodėl*: "kris tiksliai" is acceptable. Without a birth time, natal Venus is uncertain by about ±0.6°, which is still within 1°.

---

## 2. Insight and usefulness

**Strengths:**
- There is one coherent story: fog, then clarity, then a summer test, then October payoff, then strength saved for the end. Readers will remember it.
- The months contain concrete actions: negotiate pay, write ideas down, plan holidays in July, start a routine in September.
- Warnings come with a way out, and the tone is adult and calm.

**Weak points:**
- **One caution date in all 12 months.** Every month follows "Apie X d. venkite/nepriimkite/tausokite", so the template is visible by April. The research measured warnings in about half of the months. Drop the caution date in 4–5 good or quiet months (January, March, July, September, October) and vary the form: a decade instead of a date, or "pirmomis dienomis".
- **The Geriausia diena lines are repetitive.** "Finansiniams…" appears three times (April, November, December) and "darbo pokalbiui" twice. Code should pass the area each lucky day is best for, and the prompt should require a different action type across months.
- **Generic lines that could fit anyone:**
  - "Darbe ramiau nei kovą" (April)
  - "Šis laikotarpis išmokys vieno – ne viskas turi vykti iš karto" (May)
  - "nauji žmonės, nauji pomėgiai, naujas skonis" (July)
  - "Mėnesio pabaiga bus šilta ir širdžiai" (October)

  Each of these should carry one concrete scene, the way the gold does ("sodo darbams", "pakviesti visus prie vieno stalo").
- **Balance.** The year score is −6.7, so a harder year, but the whole of November and December reads as negative. Add the positive December data (Kūčios, love, money) and a note on November's strong start. The overall tone otherwise looks right.
- **Missed hooks:** Joninės/birthday, Kūčios, and the fact that the year's best day falls on a Sunday ("ideal for a decision made calmly at home").
- **Repetition:** "rūkas/migla" appears about 10 times. It is a motif, so keep it, but cap it at about 6 and drop it from the March month text, where the fonas already says it.

---

## 3. Structure and length

| | Tadas | Research LT (§8) | Research EN (§7) | Gold Gintarė v2 |
|---|---|---|---|---|
| Total words (without appendix) | **≈1,400** | 700–1,000 | 800–1,300 | ≈1,020 |
| Month text (without fonas, Kodėl or Best day) | 42–81, fairly uniform | 15–70, uneven by design | 70–100 | 25–80 |
| Fonas lines | 6, 12–37 words each | – | – | – |
| Exact dates in prose | ≈20 plus 12 best days plus 8 key days | Palmira ≈1–3 per reading | 12–16 in prose, at most 1–2 per month | 0 plus 12 |
| Kodėl | 2 | – | at most 4–5 per year | 3 |

**What to cut, to about 1,050–1,150 words:**
1. **Metų kryptys** (144 words) to about 90. Each area gets one sentence plus one season.
2. **Duplicate fonas.** January and February both explain the same Neptune fog. The May fonas (12 words) restates the month text: delete it. The April fonas describes an *ending*, which belongs in the month text ("balandžio pradžioje pagaliau pajudės…").
3. **Quiet months** (March, July, September) to 30–40 words, so the pivotal months (February, May, August, October) stand out.
4. **Date budget.** February has 4 dates (8, Užgavėnės, 18, plus the best day) and October and November have 3 plus the best day. Hard cap: 2 dates in the month text plus the Geriausia diena line. Named holidays count as dates.

**Fonas rule.** Usage today is inconsistent:
- January and February both carry the same Neptune period.
- July and August carry none, even though the summer-negotiations period continues.
- April carries an ending.

A clear rule (computed by code):
- Show fonas in the month a period **starts** (with its end date). Optionally show it once at its **peak** month.
- Never show fonas for a period shorter than about 4 weeks, or one that lies entirely inside the month.
- Endings go in the month text ("mėnesio pabaigoje baigsis…").
- At most 6 fonas lines a year, and each period appears at most twice.

**Add:**
- **Kodėl.** A third "Kodėl" line for February/March (the fog), so the year's main thread also has its "why".
- **Grammar fixes:**
  - "tai, ką norite įtvirtinti, susitarkite iki vasario 18 d." → "**dėl to**, ką norite įtvirtinti, susitarkite iki vasario 18 d."
  - "Metų pabaigoje **pinigai seksis** geriau nei darbai" → "**su pinigais seksis** geriau nei su darbais" (*sektis* takes the person in the dative and the thing with *su*)
  - "dabar galės būti pradėta iš naujo" → "dabar galėsite pradėti iš naujo" (a kanceliarizmas)
  - "Šį mėnesį stipriausia bus pastovumas" → "Šį mėnesį jūsų stiprybė – pastovumas"
  - "viskas priešinasi" → "viskas priešinsis" (future tense)
  - "išsportuokite" → "išbėgiokite"
  - "tam tikras rūkas" → "savotiškas rūkas" (or just "rūkas")
  - "Jėgos bus išbandytos" → "Metai du kartus išbandys jūsų jėgas"
  - "kai sukaks penkiasdešimt" → "kai sulauksite penkiasdešimties", following the style note

---

## 4. Family and baby pieces

**The family piece without pair events is the right approach.** It uses shared periods, shared lucky days (Feb 14 for Tadas and Marius), contrasting moods (Rasa's ideas against Tadas's pondering) and calendar hooks. Make it the standard rule, and keep it even when pair events exist, because the pair events are weak:
- Every pair event in January is a transiting **Sun** hitting a synastry point.
- These are 2–3-day windows that recur every year.
- The pair code turns one solar pass into up to 10 "conflict" events: Tadas and Marius have 10 events between 01-11 and 01-19.

Dedupe them into one event per window and weight them low.

**Parent and infant "conflict".**
- The reframe is right, but the explanation is not from the data. "Tadas ir Marius gimę po priešingais ženklais… tėtis gali jaustis draskomas tarp darbo ir namų": the actual trigger is Tadas's Mars contacting Marius's Sun, Mercury and Mars, activated by the Sun around the birthday. That fact is not about work against home at all.
- It also brings sign astrology into a family text.
- Rule: for any pair where one person is under 12, **never** output conflict. Turn the event into a "kaip pabūti kartu" tip with no cause given: "Gimtadienio savaitę Mariui labiausiai reikės tėčio – valanda tik dviese, be telefono, bus geriausia dovana abiem."
- Keep the "valanda dviese be telefono" idea itself; it is good.

**Baby reading (Marius).** The format (to the parents; mood, sleep, routine, play; no work, money or love) is right. Problems:
- **Factual: "Užgavėnės bus jo pirmosios" / "pirmosioms Užgavėnėms" is wrong.** Marius was born 2026-01-16 and Užgavėnės 2026 was 02-17, so he was one month old. Write "pirmosios, kurias jis jau pastebės". Code must compute "first X" flags; the model must never infer them.
- **Fonas misuse.** "Pagal numerologiją sausio 16 d. Mariui prasidės pirmieji asmeniniai metai" is three things wrong at once:
  - it is not a period of weeks;
  - "pirmieji asmeniniai metai" reads as "his first year of life";
  - it starts the personal year on the birthday, while the adults' personal year runs from 01-01.

  For a child under 3, drop numerology and replace fonas with a developmental stage written as a range, not a prediction: "Šiuo metu Marius mokosi daugiausia per judesį ir garsus."
- **Milestone predictions** ("nustebins nauju žodžiu ar drąsesniu žingsniu") can worry parents of a late walker. Use "gali" and keep it invitational ("pasiūlykite jam…"), never "turėtų".
- **Infant data is noise.** Marius's "strongest area: money", `best_money_day`, worst month and year score −8 must never reach the text. Only lucky and difficult days survive, mapped to "ramesnės" and "judresnės/irzlesnės" days. The writer ignored these fields correctly here, but code should strip them.
- **The best day of Marius's year** (01-03, best in every area) went unused. It is fine to skip, but code should offer it.

**Repetition across the bundle.** In one family email, "Nuo Užgavėnių iki kovo pradžios…" appears three times (Tadas, Rasa, family), and "Nuo antros dekados kai kurie darbai sulėtės" appears verbatim in both Tadas's and Rasa's January. Rules:
- Events common to everyone (retrogrades) are mentioned **once per bundle**, in the family piece.
- Add a cross-member overlap check (section 5).

**Rasa:**
- "daugiau jėgų ir drąsos nei per visą rudenį" — the same Jupiter sextile Mars was also exact on 2026-11-23, so autumn was not weaker. Write "nei pastaruoju metu".
- Otherwise accurate. The Pluto ending 01-11, Jupiter square Mercury peaking 02-15 (a lucky day), money weak in February and the gender agreement are all correct.

---

## 5. Before this becomes the gold reference

### Edits to the Tadas text

1. Fix items 1–13 in the table in section 1: October "best", the month order, the autumn claim, "first half stable", "paskutinė banga", the two "Kodėl" lines, the September verdict, the weekend dates, Joninės, Kūčios and the health wording.
2. Apply the grammar fixes in section 3.
3. Bring the length to about 1,100 words: shorten Metų kryptys, deduplicate fonas, make quiet months short, cap dates.
4. Vary the cautions (none in 4–5 months) and the Geriausia diena actions.
5. Add a February "Kodėl" line. Make every "Kodėl" future tense and plain-worded.
6. Family: fix "pirmosios Užgavėnės", the Marius fonas, the conflict explanation, the repeated Mercury and Mars lines, and "nei per visą rudenį".
7. Update `lt-style-notes.md` with: "sektis su kuo", "susitarti dėl ko", no passive "galės būti pradėta", "sulaukti + kilmininkas" (including the closing question), and no present tense in Kodėl.

### Pipeline: input fields computed by code (the model never computes them)

- **Person:**
  - `age_reached`, `birthday`, `birthday_weekday`, `birthday_holiday` (Joninės);
  - `round_birthday`, `gender`;
  - `age_band`: infant <3, child <12, teen <18, adult, 65+;
  - for under-3: `firsts` (which holidays are the first the child will be aware of).
- **Moon sign and Ascendant:** omitted when there is no birth time. The family doc showed the Moon changes sign during all three birth days.
- **Month ranking:** ranked months with mean scores, `best_month`, `worst_month`, and up to 3 best months excluding fateful ones.
  - Season summary is precomputed: best and worst *season* by mean.
  - An `area_rank` per month.
  - A `neutral` flag when |mean| < 0.3.
- **Periods:**
  - `id`, plain-language theme, `start` and `end` written as LT phrases ("2026 m. rugpjūčio vidurys → kovo 22 d."), peak dates;
  - `started_before_year`, `continues_after_year`, `returns_later` (link to the same aspect's later pass);
  - `applies_to_everyone` (retrogrades);
  - a `cycle_fact` from a fixed table, e.g. "Saturno kietas aspektas ≈ kas 7 m.; Saturno jungtis ≈ kas 29 m.; Jupiteris ≈ kas 12 m.; užtemimas ant asmeninio taško – retai";
  - `fonas_month` chosen by the rule in section 3.
- **Days:**
  - For each month, `best_day` (one lucky day, with its strongest area and the action types allowed by weekday and holiday) and `caution_day` (one difficult day, optional).
  - The superlative days are tagged.
- **Calendar hooks for the year:**
  - Kūčios, Kalėdos, Naujieji;
  - Užgavėnės (from Easter), Vasario 16-oji, Kovo 11-oji, Velykos;
  - Motinos and Tėvo dienos (first Sunday of May and of June), Joninės, Žolinė, Vėlinės, Rugsėjo 1-oji;
  - each with its weekday, and flagged when it coincides with the person's birthday or a lucky or difficult day.
- **Global facts as fixed text strings:** the 08-02 eclipse path and local times, and visibility from Lithuania.
- **Pairs:**
  - one event per window;
  - Sun-transit triggers weighted low;
  - no conflict output when either person is under 12;
  - family pieces generated from overlaps (shared lucky days, shared periods, contrasts) plus hooks, even without pair events.

### Pipeline: automated checks

1. **Date whitelist per field.** Month text dates must be that month's `best_day`, `caution_day`, a period start, end or peak, or a hook date. The Geriausia diena date must be in `lucky_days`. A caution date must be in `difficult_days`. Error when a best date is a difficult day or the reverse.
2. **Date budget.** At most 2 dates in a month text, counting named holidays, plus 1 Geriausia diena. At most about 16 dates in the prose per year.
3. **Superlative and season claims.** Regex for "geriausias … mėnuo/metų laikas", "sunkiausia … diena", "sėkmingiausia" must agree with `best_month`, `hardest_day`, `best_day` and the season summary.
4. **Period end consistency.** Phrases like "paskutinė banga" or "baigsis" for a period flagged `returns_later` trigger a warning.
5. **Weekday fit.** Work or finance actions on a weekend or public holiday trigger a warning.
6. **Health wording.** Decide whether "trauma" and "peršalimas" are soft warnings (allowed with advice) or must be removed. Today `traum*` is a hard error in `rules.js` while the gold uses it. Treat "kelyje" or "prie vairo" within the same sentence as "sunkiausia diena" as a warning.
7. **Infant and child.** For age under 3: no money, work or love words, no numerology, no "pirm*" claims unless flagged in `firsts`, no "turėtų" with a milestone. For age under 12: no conflict words in pair or family text.
8. **Bundle overlap.** Flag 6-word n-gram overlap between members' same-month texts and the family piece. A shared event mentioned in more than one piece of a bundle is an error.
9. **Repetition within a reading.** Flag the same Geriausia diena action type more than twice, a caution date in more than 8 of 12 months, and a motif word more than about 6 times.
10. **Tense.** A cheap check for present-tense verbs in Kodėl and month text (*-a/-ia/-i* third-person present after "dabar/šiuo metu"); escalate to the editor pass.
11. **Length.** Total 900–1,150 words. The month text standard deviation must be at least about 12 words (enforcing uneven months). Fonas count at most 6.
