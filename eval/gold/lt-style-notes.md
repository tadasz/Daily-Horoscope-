# Yearly reading rulebook (LT first, EN mirrors it)

This collects everything learned from the founder's reviews, the native-editor reviews, the advisor reviews and the market research (`eval/research/`). Each rule says where it is enforced:
- **[code]**: computed in `api/src/services/yearly-brief.js`; the model never decides it.
- **[prompt]**: an instruction in `api/src/prompts/yearly.js`.
- **[check]**: an automated check in `api/src/prompts/rules.js` or `checkOutput()`.

## 1. What a personal reading looks like (founder-approved format)

| Block | Length | Notes |
|---|---|---|
| Headline | ≤ 14 words | Starts with the vocative name ("Tadai, …"); a promise or turning point, no planets |
| Trumpai | 4 lines | Metų žodis (model) · stipriausia sritis · atsargiau · geriausi mėnesiai. The best months come from **[code]** data. |
| Jūsų 2027-ieji | 90–130 words | Opens with a question or image. The arc by season; one numerology line ("Pagal numerologiją…") |
| Metų kryptys | 3 × 40–60 words | Areas depend on the age band **[code]**. Each gives its best and hardest season. |
| 12 months | 30–90 words each, **uneven** | `fonas` (optional) + `text` + optional `why` + `best_day` |
| Svarbiausios dienos | 6–8 lines | Grouped: darbui / širdžiai / sau / atsargiau |
| Į 2028-uosius | 50–80 words | A bridge to next year plus one question to think about |
| Metų devizas | ≤ 6 words | |
| Priedas | – | A table of all good and difficult days plus numbers. **[code]**, never written by the model. |

Total prose is about 1,000–1,300 words.

## 2. Months

- **Platesnis kontekstas** (label decided 2026-12-15; was "Ilgesnis fonas") (`fonas`): use only when a period of 4+ weeks **starts** that month. The ongoing fog also counts in January. At most about 6 a year **[code]** marks the candidates. Describe a long-running theme fully once, then refer back in a few words. Never repeat it near-verbatim.
- **Text:**
  - Open with the month and a verdict folded into the sentence ("**Sausis** bus…"), not a label.
  - 1–2 exact dates, each tied to an action. Use timing phrases for everything else: "pirmoje pusėje", "antroje dekadoje", "mėnesio gale".
  - Vary the verdict wording. Do not write "įtemptas" four times; use "pareikalaus ištvermės", "bus nelengvas" and similar.
  - Write "lemtingas" only for genuinely heavy months.
  - Name the calendar hook whenever a date falls on a holiday **[code]**: Užgavėnės, Valentino diena, Vasario 16-oji, Joninės, Kūčios…
- **Caution dates:** in about half the months, not every month **[code]** offers at most one. Not every month needs "Apie X d. venkite…".
- **Kodėl** (`why`): in at most 3 pivotal months a year. One plain sentence that names a planet together with its role ("Saturnas, kantrybės ir ribų planeta, …") and a cycle fact **[code]** ("panašūs išbandymai grįžta maždaug kas 7 metus"). Use no other astrology anywhere.
- **Geriausia diena:** one date taken from **[code]** `best_day`. Its use must fit the weekday **[code]**: work and money on weekdays; rest, love and planning on weekends.

## 3. Facts the model must never compute [code]

- **Age and birthdays:** the age reached in the year, round birthdays, and the first birthday. A 41st birthday is not a jubilee. A child's "first" anything is not assumed: Užgavėnės 2027 are not the first for a baby born in January 2026.
- **Weekdays, holidays and Easter-based dates.**
- **Best and worst months, seasons, and days of the year.** "Ruduo – geriausias" is allowed only if the season means say so.
- **Period starts, peaks, ends and returns.** If a theme returns later in the year, do not call its earlier pass the "last" one.
- **No birth time:** no Moon sign, Ascendant or houses. The Moon changes sign during the birth day for many people.

## 4. Lithuanian language

- **"jūs"** throughout, with gender agreement (pavargęs / pavargusi, atsargus / atsargi, žinodamas / žinodama). **[check]** Any "tu / tavo / tau / tave" is an error. **[check]** `checkGenderLT`: a half-participle, a participle right after a "jūs" verb, or an adjective after "būkite / būsite / jausitės" in the wrong gender is an error; with unknown gender, any such form is a warning (rephrase neutrally). Not applied to baby readings (they speak to the parents).
- **Future tense** about the year, including explanatory lines ("Saturnas … stabdys", not "stabdo").
- **Age:** "sulauksite keturiasdešimties / keturiasdešimt vienerių", never "sukaksite" **[check]**. For a baby (addressed to the parents): "Mariui sueis vieneri" / "sulauks vienerių".
- **Dates:** "sausio 22 d.", "per Jonines", "Vasario 16-ąją". Use „lietuviškas“ quotation marks and spaced en dashes ( – ).
- **Calque blacklist [check]**, with the replacement for each:

| Avoid | Use |
|---|---|
| tam tikras rūkas | lyg rūkas |
| atsakinga už (meilę) | susijusi su (meile) |
| kris ant | palies, įvyks tiksliai… |
| po du kartus | dukart, du kartus |
| iš emocijų | pasidavę akimirkos nuotaikai |
| duos (aiškų) rezultatą | duos vaisių |
| nebus abstraktus | taps labai konkretus |
| momentas / momentų | akimirka |
| naujas skonis | nauji potyriai |
| skaičiuojasi (dvigubai) | ypač svarbus |
| visomis prasmėmis | visais atžvilgiais |
| priimti asmeniškai | imti į širdį |
| be kaltės jausmo | ramia sąžine, nesigraužkite |
| paimti vairą | paimti reikalus į savo rankas |
| skaičiai sako | pagal numerologiją |
| visata kviečia / siunčia | (drop it) |
| grįš pataisyti | teks taisyti iš naujo |
| stabdę darbai | užstrigę darbai |
| (įtampa) pasijus | pajusite |
| tai, ką…, susitarkite | dėl to, ką…, susitarkite |
| pinigai seksis | su pinigais seksis |
| bus klausiamasi | įsiklausys |
| burbės (about a baby) | vapės, čiauškės |
| sukaksite (age) | sulauksite + genitive |

- **Tics:** use "ne X, o Y" at most once a reading **[check]**. Avoid the bureaucratic reflexive passive ("derinamasi", "bus klausiamasi").
- **Repetition budget [check]:**
  - no 6-word sequence repeated inside a reading;
  - no single content word more than about 6 times, including "pabaig-", "darbe", "pagaliau" and "kantryb-";
  - no identical sentences between family members in the same month.
- **Lines worth keeping as style examples:** „Rūkas praeina – kelias lieka.“ · „Pasijusite lengviau, lyg kambaryje būtų atvertas langas.“ · „Pyktis būtų prastas patarėjas.“ · „apsišarvuoti kantrybe“ · „geriausias vaistas – valanda tik dviese su sūnumi, be telefono“.

## 5. Content and safety

- **Jargon [check]:** no aspect names, houses, degrees, "tranzitas", "retrogradinis", "Ascendentas" or similar outside `why`. Planet names may appear only in `why`.
- **Health:** only energy, tiredness, rest, colds and overexertion. Never "trauma", illness or diagnosis **[check, existing]**. Use "skubėjimas gali brangiai kainuoti", not "baigsis trauma".
- **Warnings are real and concrete** (back and joints, spending, arguments, driving tired), and every one comes with a way through.
- **Personal readings contain no other people's names and no group content [check].**

## 6. Family and group

- **Bundle rule:** an event that is the same for everyone (generic retrogrades, ingresses) is mentioned **once, in the family piece**, never in each person's reading **[code + check]**.
- **The family piece is built from overlaps:**
  - shared good days (the same date is good for two or more people);
  - shared periods and holidays;
  - contrasting moods ("Rasai netrūks idėjų, Tadas linkęs pasverti");
  - pair events if they exist.

  Pair events are weak data: each is a 2–3-day Sun trigger that repeats every year.
- **Children:** under 12, no conflict words between a parent and the child. Reframe as time together, based on what the data actually shows (e.g. the father's energy is high in the son's birthday week).
- **Babies** (under 3, written to the parents; the headline talks *about* the baby and never addresses it, „Mariau, …“ is an error **[check]**): mood, sleep, play, discoveries and routine. No numerology, money, work or love. No predictions of first words or steps. The longer background is a developmental stage described as a range.
- **Pair "travel" windows are not trips** **[code]**: they are 2–3-day signals that two people enjoy new things together, labelled „nauji įspūdiai kartu (… ne kelionė)“. A window touching Kūčios, Christmas, New Year or Easter is „laikas kartu namuose“. A trip or departure suggested on those days (±1) is an error **[check]** (`holidayTrips`; seen: „Gruodžio 22–24 d. jiedu kartu išvyks“).
- **12 family months** are written in order and must not repeat each other's phrases or ideas **[code + check]** (`withEarlierMonths`, `monthRepetition`); each pair + topic window once a year, at most 2 per month **[code]**.
- **Group / table:** every person gets a title, at most one "friction" pair per group, titles written in future tense, and no planets.

## 7. Process

- Each new example goes through a native-editor pass and an advisor data check before it becomes a prompt example.
- Founder corrections are added here first and then turned into prompt rules or checks.
