# How popular Lithuanian yearly horoscopes are written: research for GATO 2027 (v2, measured)

**v2, 2026-12-14.** In v1 the sites were blocked, so it was built from search snippets. This version is based on full texts downloaded and measured with a script.

Markers used below:
- **[CHANGED]**: corrects a v1 claim.
- **[NEW]**: was not in v1.
- Unmarked: confirmed against the full texts.

**Main corrections to v1:**
- Palmira's yearly sign readings are **much shorter** than v1 estimated: **259–416 words**, not 600–900. Her month entries average about **25 words**, not 30–70.
- Her **format changes from year to year**:
  - 2026: month by month;
  - 2025: an intro, then three life-area blocks;
  - 2018: a narrative per sign;
  - 2020: TV quotes.
- She does **not** always end on a positive note.
- I tested our gold example against these measurements. Section 9 lists concrete fixes.

---

## 0. Corpus

All texts below were read in full. Counts come from a script: whitespace word count, regex for dates, and a fixed list of astro terms. Shop and promo lines are excluded.

| # | Reading | Source | Words | Exact dates | Astro terms | Avg sentence (words) | Structure |
|---|---|---|---|---|---|---|---|
| 1 | Palmira 2026 **Liūtas** | palmiroshoroskopai.lt | 280 | 0 | 1 ("planetų padėtis") | 11.7 | Month by month |
| 2 | Palmira 2026 **Avinas** | palmiroshoroskopai.lt | 259 | 0 | 1 (Saturnas) | 12.3 | Month by month (no April; Oct+Nov merged) |
| 3 | Palmira 2026 **Ožiaragis** | palmiroshoroskopai.lt | 330 | 0 | 2 (Lilit, užtemimai) | 12.2 | Month by month |
| 4 | Palmira 2026 **Vandenis** | palmiroshoroskopai.lt | 329 | 0 | 2 (Saulės užtemimas, užtemimai) | 11.8 | Month by month |
| 5 | Palmira 2025 **Liūtas** | palmiroshoroskopai.lt | 344 | 4 date expressions (3 ranges + 1 single) | 4 (Jupiteris, Baltasis Mėnulis ×2, karminis) | 10.4 | Intro + DARBAS / SVEIKATA / SANTYKIAI |
| 6 | Palmira 2025 **Ožiaragis** | palmiroshoroskopai.lt | 582 | 1 range (birželio 10–23 d.) | 0 | 10.2 | Intro + DARBAS / SVEIKATA / SANTYKIAI |
| 7 | Palmira 2018 **Avinas** | lrytas.lt via dzukijostv.lt | 265 | 0 | 0 | 13.2 | Narrative + lists of hard and good periods |
| 8 | Palmira 2018 **Liūtas** | same | 291 | 1 | 2 | 13.2 | Narrative |
| 9 | Palmira 2018 **Ožiaragis** | same | 267 | 0 | 1 (Saturnas) | 13.3 | Narrative |
| 10 | Palmira 2018 **Vandenis** | same | 416 | 1 | 6 (Juodasis Mėnulis ×3, užtemimų, karminis ×2) | 16.6 | Narrative |
| 11 | Palmira 2018 general intro | same | 67 | 0 | 0 | 11.2 | Year verdict |
| 12 | Palmira 2020, all 12 signs (TV-show quotes) | 15min.lt | 1,029 total (about 86 per sign) | 1 | 1 | 16.0 | One-liner hook headline + quote |
| 13 | Palmira 2021 "trumpai" + best and worst days | palmiroshoroskopai.lt | 693 | Day lists | – | – | Universal good/bad days + 2–4 sentences per sign |
| 14 | **Vaiva Budraitytė** 2026 Avinas | tv3.lt | 209 (body) | 0 | 0 | 13.0 | Interview Q&A: darbai → meilė → sveikata |
| 15 | **Vaiva Budraitytė** 2026 Avinas | respublika.lt | 157 | 0 | 0 | 19.0 | Darbas. / Meilė. / Sveikata. blocks |
| 16 | **Lolita Žukienė** 2026 Avinas | lolitazukiene.eu | 234 | 6 | 9 | 18.0 | Chronological transit list |
| 17 | **Lolita Žukienė** 2026 Jautis | lolitazukiene.eu | 232 | 8 | 15 | 21.1 | Chronological transit list |

**Could not access, even with the network open:**
- horoskopai.lt (Cloudflare "Just a moment…" challenge);
- kauno.diena.lt (also a challenge page);
- web.archive.org (not needed, since the 2018 and 2020 texts were live).

Palmira's 2019 and 2022 yearly texts were not found, and her 2027 sign texts are not published yet.

---

## 1. Structure (measured)

### Palmira's 2026 format: the closest model for a month-by-month product

**[CHANGED]** v1 said "600–900 words, 30–70 words per month". The measurements are below.

- **Total:** 259–330 words per sign. That is 12 months in about 300 words.
- **No headings inside the text.** It is plain paragraphs, and each opens with a month form: "Vasarį…", "Kovas…", "Birželis – …", "Gruodį…". The verdict is in the first clause, not in a label.
- **Words per month** (assigning each sentence to the month it mentions):

| Sign | Sau | Vas | Kov | Bal | Geg | Bir | Lie | Rgp | Rgs | Spa | Lap | Gru |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Liūtas | 22 | 33 | 28 | 27 | 5* | 24 | 26 | 24 | 29 | 8 | 17 | 31 |
| Avinas | 27 | 25 | 18 | **0** | 33 | 23 | 7 | 39 | 15 | 18 | 13 | 37 |
| Ožiaragis | 13 | 25 | 21 | 26 | 32 | 33 | 22 | 31 | 32 | 16 | 41 | 34 |
| Vandenis | 22 | 28 | 29 | 32 | 19 | 33 | 29 | 19 | 40 | 32 | 25 | 21 |

  \* May is only a tail clause inside April: "Palankus bus ir gegužės vidurys."

- **What the table shows:**
  - The range is 0–41 words per month, the median about 26 and the mean about 25. Each month has 1–3 sentences.
  - **Months are uneven on purpose.** A quiet month gets one sentence, sometimes half of one. Palmira merges months ("Spalis ir lapkritis džiugins partneriais") or skips one entirely (Avinas 2026 has no April).
  - The pivotal or dangerous months (Rugpjūtis, Rugsėjis, Gruodis) get the most words.
- **Opening:** a single sentence that names how the year starts. Examples:
  - "2026-ieji Avinams prasidės pavojingai."
  - "2026-ųjų pradžioje Liūtams vertėtų pristabdyti tempą."

  There is no separate overview paragraph.
- **[CHANGED] Ending:** the last line is not always positive.
  - Liūtas ends on a pay-off ("Gruodį tapsite tikrais Zodiako karaliais").
  - Avinas ends on a warning ("padidėja nelaimingų atsitikimų, avarijų ir traumų tikimybė").
  - Vandenis ends mixed ("planų griūtį… Vis dėlto tikra laimės oaze… taps antroji dekada").

### [NEW] Palmira's 2025 format: life-area blocks

- **Intro (about 70–80 words):** the year's verdict and arc ("Naudingų postūmių metai.").
- **Then three labelled blocks, each written in date order:**
  - **DARBAS (VEIKLA, KARJERA)**, which is the longest block;
  - **SVEIKATA**;
  - **SANTYKIAI (MEILĖ)**.
- Total 344–582 words. Every block runs through the months again, so each month is mentioned up to three times.
- **Health is far more concrete here than in 2026:**
  - body parts: "žarnyno veiklai", "inkstams, kasai", "jautresnis skrandis";
  - activities: "pasivaikščiojimai prie vandens ar miške", "užsiėmimai sporto salėse", "plaukiojimas".

### Palmira's 2018 format: a narrative

- **General intro:** 67 words. It sets the year's verdict: "Tai metai, paženklinti praradimų – bus nukirsta viskas, kas mūsų gyvenime nereikalinga".
- **Per sign:** 265–416 words.
  - The sign's date range comes first: "Avinas (03 21–04 20)".
  - Then a narrative paragraph and **lists of periods**: "Sudėtingiausi laikotarpiai bus sausio pirma pusė, kovo antra, rugsėjo pirma pusės, spalis…".
  - Most signs end by looking ahead to 2019.

### Budraitytė (tv3.lt and respublika.lt)

- **tv3:** an interview with Q&A headings ("Astrologe Vaiva, kas 2026-aisiais laukia Avino ženklo atstovų darbuose?" / "O kas Avinų laukia meilėje?" / "O kaip dėl sveikatos?"). Body 209 words.
- **Respublika:** compact blocks "Darbas. / Meilė. / Sveikata." and a closing tag "Sunkesni mėnesiai – sausis, rugsėjis." 157 words.
- Neither version has month-by-month entries, exact dates or astro terms.

### Žukienė (lolitazukiene.eu)

- About 230 words per sign. The text is a chronological list of planetary ingresses, each with its date and effect.
- It ends with a **formula wish**: "Ugningų jausmų Jums 2026-aisiais!", "Gilių jausmų jums 2026-aisiais!", "Gerų permainų jums 2026-ais!".

**Takeaway [CHANGED].** No popular Lithuanian yearly reading runs past 600 words per sign. The leading voice packs a whole year into about 300 words. A month is a sentence or two, and its length follows how much is happening.

Our product can be longer, because it is personal and paid. But it should keep two things:
- **uneven month lengths**;
- **verdict-first sentences without sub-labels.**

---

## 2. Dates (measured)

- **Palmira 2026: 0 exact dates** in all four readings. All timing is done with month parts:
  - "Sausio pradžioje ir viduryje", "antroje mėnesio pusėje", "nuo antros balandžio dekados", "trečią mėnesio dekadą";
  - "Gegužės pirmąją pusę", "Nuo birželio vidurio", "Mėnesiui baigiantis", "Metams baigiantis".
  - **Decades ("dekada") are her signature:** 7 uses across the four 2026 readings (1,159 words in total).
- **Palmira 2025:**
  - Liūtas has 4 date expressions, e.g. "nuo balandžio 18 d. iki birželio 10 d.", "Rugpjūčio 26 d. – rugsėjo 17 d. – palankus laikas finansiniams reikalams ir investicijoms".
  - Ožiaragis has 1: "Didesnė traumų tikimybė birželio 10-23d."
  - Every date marks a **window** tied to an action or a risk, never a single "lucky day".
- **Palmira 2018:** 0–1 exact dates per sign, e.g. "Nuo rugpjūčio 5 d. … Baltasis Mėnulis apsistos jūsų ženkle". She makes heavy use of **period lists** instead, e.g. "sausis, vasaris, kovas, gegužės pradžia, birželis, liepos pabaiga…".
- **Palmira 2021 "Geriausios ir blogiausios metų dienos" [NEW]:**
  - These are **the same days for all signs**. Each month lists "Blogos dienos" and then "Geros dienos", and bad days outnumber good days (e.g. Lapkritis: 15 bad, 4 good).
  - She states the logic openly: "blogų datų galima rasti daugiau nei gerų".
  - She adds practical don'ts for bad days, e.g. "neinvestuoti pinigų, nesituokti, nesiaiškinti santykių…".
  - She hedges the good days: "Išskirtos palankios dienos tikrai nėra absoliučiai tobulos…".
- **Budraitytė:** 0 dates. She names whole months only.
- **Žukienė:** 6–8 dates per sign, all of them planetary ingress days.

**Budget:** use 0–6 exact dates per year in the prose, as windows tied to actions. Put day lists only in a separate block, never inside the monthly prose. This matches what the market does.

---

## 3. Jargon (measured)

- **Palmira 2026:** 1–2 astro terms per reading (the mean is 1.5 over 4 readings).
  - The terms used: "Saturnas", "užtemimai", "Saulės užtemimas jūsų ženkle", "Lilit įžengus į jūsų ženklą", "Itin palanki planetų padėtis".
  - Each one carries its human effect in the same sentence: "Užtemimai privers rimtai susimąstyti apie santuoką", "…tam didelės įtakos turės Saulės užtemimas jūsų ženkle. Kuo mažiau planų… tuo ramiau jis praeis."
- **Palmira 2025:** 0–4 terms. **Palmira 2018:** 0–6 terms. The Black Moon and White Moon (Globa-school concepts) are her personal brand, and she glosses them in plain language:
  - "Baltasis Mėnulis (gerasis karminis atpildas, angelų apsauga)";
  - "Juodasis Mėnulis (siejamas su bloga karma)";
  - "Jupiteris, tradiciškai astrologų vadinamas 'Didžiąja Laime'".
- **Budraitytė:** 0 terms. The Eastern-calendar animal sits only in the general intro.
- **Žukienė:** 9–15 terms per sign. Hers is the niche, technical voice.
- **Retrograde wording** (from Palmira's weekly columns; there is no retrograde in her yearlies): "Merkurijus pajudės atatupstas", "juda atatupstos, taip pristabdydamos įvykių eigą".
- **Not found in any yearly reading:** aspect names (kvadratas, trinas, opozicija), houses, degrees. The only exception is Žukienė's "jums opoziciniu Skorpiono ženklu", which refers to the opposite sign, not to an aspect.

**Rule:** use 1–3 astro anchors per year, each glossed or followed by its effect. Zero terms (as in our gold example) is acceptable, but it loses a little authority. A single "Saturnas pavasarį išbandys jūsų atsakomybę" is on-genre.

---

## 4. Language and tone (verified)

- **Register:** **jūs** in 17 of 17 readings, including Palmira's spoken TV quotes ("Patarčiau labai susitelkti…", "Drąsiai įsimylėkite").
- **Tense [NEW]:** Palmira writes almost everything in the **future tense**: bus, ims, teks, galite sulaukti, atneš, taps. She uses present tense only for timeless verdict lines ("Sausis – gimtadienio mėnuo").
- **Sentence length:** Palmira averages 10–13 words per sentence in 2025/2026 and 13–17 in 2018. Budraitytė averages 13–19, Žukienė 18–21.
- **Verdict-first openers** (hand check of the four 2026 readings): most month paragraphs open with the pattern "[Mėnuo] + bus / taps / atneš / pareikalaus / žada / – noun phrase". Examples:
  - "Rugpjūtis bus nelengvas."
  - "Birželis – netikėtumų mėnuo"
  - "Lapkritis – pats metas imtis to, ką ilgai atidėliojote"
- **Real warnings are frequent.** Hand-coded across the four 2026 readings, **about half of the months (24–28 of 48) contain a warning**. A keyword count finds 42 warning words in 1,159 words. The wording is concrete:
  - "galimos netikėtos kliūtys, traumos, avarijos";
  - "slapto priešų keršto, pavojingų intrigų";
  - "nenumatytos išlaidos";
  - "bandančių pasisavinti jūsų nuopelnus";
  - "planų griūtį ir nemalonių staigmenų".
- **Imagery** is sparse but vivid:
  - "savotiškame savo gyvenimo filmo 'stop kadre'";
  - "inkubacinis laikotarpis";
  - "Būsite tarsi karaliai, kurie nekaraliauja";
  - "tikra laimės oaze";
  - "nenukirstumėte šakos, ant kurios sėdite" (2018);
  - "viltis ne kvailių, o išminčių motina" (2018, a twist on a proverb).

### 25 phrases and constructions worth copying

All are verbatim from the texts read in full.

1. "[Mėnuo] pareikalaus ištvermės"
2. "vertėtų pristabdyti tempą"
3. "už tai atsigriebsite antroje mėnesio pusėje"
4. "Reikalai ims judėti"
5. "nuo antros [mėnesio] dekados"
6. "daug kas strigs, reikalai vilkinsis"
7. "Geriausia – stebėti ir laukti."
8. "elgtis švelniau, apdairiau, kantriau"
9. "mėnesio pabaiga gali padovanoti…"
10. "nepasiduoti pirmam įspūdžiui"
11. "Kovas – dvilypis laikotarpis. Viena vertus…, kita vertus…"
12. "budrumo prarasti nevalia"
13. "Liepą neskubinkite įvykių."
14. "Šiam laikui verta turėti atsarginį planą"
15. "teisybės ieškoti bus beprasmiška"
16. "Kuo mažiau planų… tuo ramiau jis praeis."
17. "Spalis tiesioginių pelnų neatneš, tačiau padės rasti raktus į būsimą naudą."
18. "Likimas gali netikėtai suvesti su žmogumi, kurį kadaise mylėjote."
19. "Lapkritis – pats metas imtis to, ką ilgai atidėliojote"
20. "Sulauksite gerojo atpildo"
21. "Nuo birželio vidurio situacija ims gerėti."
22. "Metams baigiantis svarbu atsiriboti nuo darbų ir rūpesčių"
23. "Gruodis – vidinio susikaupimo metas prieš gimtadienį."
24. "Jei susitelksite tik į svarbiausius uždavinius, mėnesio pabaigoje pergalė bus jūsų."
25. "Balansas tarp aktyvumo ir poilsio bus raktas į gerą savijautą" (Budraitytė)

### Patterns to avoid

This list is unchanged from v1. One new item has been added (the last bullet), found while editing the gold example.
- English-style openers ("Su Jupiteriu jūsų X namuose…").
- "visata", "energija kviečia", "manifestuoti", "transformacinė kelionė".
- Aspect and house jargon; clock times.
- Generic positivity in every month.
- **[NEW]** The **"ne X, o Y" contrast tic** and present-tense narration of future events. Both are typical of LLM text translated in the head from English.

---

## 5. Themes and balance (measured on the 2026 readings)

Approximate share of month entries that mention each life area (hand-coded). A month can mention more than one.

| Life area | Share of months |
|---|---|
| Work, career and business | about 60% |
| Love, spouse and partners | about 35% |
| Money | about 15% |
| Health and accidents | about 15% |
| Home, family and travel | about 20% |

- **Money in 2026** is a by-product of work ("pelningesnio darbo ar papildomo uždarbio", "veiklos finansavimo paieškai"). It is never a sum.
- **Health in 2026** means rest, accidents and recovery ("susitelkti į sveikatos stiprinimą ir jėgų atkūrimą").
- **In 2025** health got its own block, with organs and activities.
- **Hedging** is done with verb forms: gali, galimos, tikėtina, vertėtų, nederėtų. Palmira never uses "galbūt" (0 uses in the 1,159 words of 2026 text).

---

## 6. Hooks (verified)

- **Headline verdicts:** "…PAVERS JUS ZODIAKO KARALIAIS", "SAUGOKITĖS LEMTINGŲ KLAIDŲ", "GALIMYBIŲ PAKAKS".
- **The 2020 TV format.** A 3–5 word hook per sign, used as a subheading:
  - "Avinams – kontrastinis dušas"
  - "Dvyniai – ties praraja užmerktomis akimis"
  - "Galas Liūtų karaliavimui"
  - "Ožiaragiai – sėkmės kūdikiai"
  - "Vandenių sėkmės raktas – poilsis"

  These are excellent models for a one-line year headline.
- **Rankings:** "Fortūnos numylėtinių sąraše Ožiaragiai bus pirmieji" (2020).
- **Universal good and bad day lists** (2021).
- **Formula wishes:** "Ugningų jausmų Jums 2026-aisiais!" (Žukienė).
- **Memorable concrete advice:** "Vandeniams galiu palinkėti įsigyti gerą pagalvę." (2020).
- **No lucky colours or numbers** appear in any of the 17 readings (confirmed).

---

## 7. Short verbatim excerpts

1. "Liepą neskubinkite įvykių. Gali pasirodyti, kad atsidūrėte savotiškame savo gyvenimo filmo „stop kadre“." Palmira, 2026 Liūtas. https://palmiroshoroskopai.lt/2026-metu-palmiros-horoskopas-liutui-itin-palanki-planetu-kombinacija-pavers-jus-zodiako-karaliais/
2. "2026-ieji Avinams prasidės pavojingai." Palmira, 2026 Avinas. https://palmiroshoroskopai.lt/2026-metu-palmiros-horoskopas-avinui-saugokites-lemtingu-klaidu/
3. "Balandį daug kas strigs, reikalai vilkinsis… Geriausia – stebėti ir laukti." Palmira, 2026 Ožiaragis. https://palmiroshoroskopai.lt/2026-metu-palmiros-horoskopas-oziaragiui-pakaks-rupesciu-ir-itampos-taciau-netruks-ir-romantikos/
4. "Spalis tiesioginių pelnų neatneš, tačiau padės rasti raktus į būsimą naudą." Palmira, 2026 Vandenis. https://palmiroshoroskopai.lt/2026-metu-palmiros-horoskopas-vandeniui-galimybiu-pakaks/
5. "Rugpjūčio 26 d. – rugsėjo 17 d. – palankus laikas finansiniams reikalams ir investicijoms." Palmira, 2025 Liūtas. https://palmiroshoroskopai.lt/liutas-2025-metu-horoskopas/
6. "Tad būkite atidūs, kad siekdami savo tikslų nenukirstumėte šakos, ant kurios sėdite." Palmira, 2018 Jautis. https://www.dzukijostv.lt/gyvenimas/horoskopai/n/1263-palmiros-horoskopas-2018-iesiems-bus-nukirsta-kas-nereikalinga
7. "Vandeniams galiu palinkėti įsigyti gerą pagalvę." Palmira, 2020 (15min). https://www.15min.lt/gyvenimas/naujiena/horoskopai/astrologes-palmiros-kelertienes-prognozes-2020-iesiems-ka-lydes-romantika-ir-sekme-1100-1252598
8. "Sudėtingesni darbų mėnesiai bus sausis ir rugsėjis – tuomet verta neskubėti ir nesiveržti per jėgą." Budraitytė, 2026 Avinas, tv3.lt. https://www.tv3.lt/naujiena/gyvenimas/didysis-2026-metu-horoskopas-avinams-vaiva-budraityte-ragina-pasiruosti-1-dalykui-n1477021

---

## 8. Recommended template [CHANGED: tightened with the measurements]

- **Total length:** about 700–1,000 words in Lithuanian. That is 2–3 times Palmira's length, which suits a personal paid product. Our gold example (1,022 words) sits at the top of this range.
- **Headline:** `Gintare, …` plus a 4–8 word verdict in the style of the 2020 TV hooks.
- **Opening:** 40–80 words. The first sentence says how the year starts ("2027-ieji jums prasidės…"), then gives the year's arc in future tense.
- **Optional "Metų kryptys":** 3 short paragraphs (darbas ir pinigai / meilė ir artimieji / sveikata). Health should name concrete activities or body areas, in the 2025 style.
- **Month by month:**
  - **No sub-labels.** Each paragraph opens with a bold month name, followed by a verdict-first sentence ("**Kovas** bus dvilypis…").
  - **Length varies between 15 and 70 words**, and the variation is required. Use 2–4 short months (one sentence) and 3–4 long ones (the pivotal months).
  - Prefer timing within the month: pradžioje / viduryje / pabaigoje / pirmą pusę / antrą dekadą.
- **Dates in the prose:** at most 6 per year, each a window or a day tied to an action. The full lists of good and careful days go in a separate code-generated block, the same days for everyone or personal ones, with Palmira's "Blogos dienos" don'ts framing.
- **Astro anchors:** 0–3 per year, each glossed in the same sentence.
- **Warnings:** about 35–50% of months contain a real caution (conflict, unexpected costs, tiredness or overexertion, paperwork), and each comes with what to do about it.
- **Ending:** 1–2 sentences that look ahead to 2028 or close on a formula wish ("Ramybės ir drąsos jums 2027-aisiais!"). Skip lucky numbers, or move them to the appendix.

---

## 9. [NEW] Native-editor review of `eval/gold/personal-gintare-2027.md` (LT part)

### Measured against the market

| Metric | Gold example (LT) | Palmira 2026 | Verdict |
|---|---|---|---|
| Words, excluding the appendix | 1,022 | 259–330 | OK for a personal product, but at the upper limit |
| Words per month | 44–62 (mean 53). The header claims "60–85" | 0–41 (mean 25) | **Too uniform.** The header's word range is also wrong |
| Sentences per month | 5–7 | 1–3 | Too many short sentences, which makes the text choppy |
| Headings per month | 2 (verdict label + italic tagline) + prose | 0 | Redundant: verdict, tagline and first sentence often say the same thing |
| Exact dates in the prose | **16** in months + 4 repeated in "Svarbiausios dienos" = 20 | **0** | **Too many.** Palmira's signature timing (dekada, pusė) is missing entirely |
| Astro terms | 0 | 1–2 | Acceptable; one glossed anchor would add authority |
| Register | tu | jūs (17/17 readings) | See note 1 below |
| Tense | Mostly present ("Metai prasideda", "Gruodis spaudžia", "kasdienybė įgauna") | Future | Switch to future |
| Months with a real warning | About 4 of 12, all mild (arguments, paperwork, overspending) | About half of months; some severe (accidents, intrigue, losses) | Too soft. Five "palankus" months in a row (May–September) reads as generic |
| Lucky numbers | Present | Not in the genre | Move to the appendix or drop |
| Closing | Ends on December, then a list of days and numbers | A pay-off or warning sentence; wishes (Žukienė) | Add a closing line |

### Structural gaps (prioritised)

1. **Cut the dates from 16 to at most 6, and replace the rest with Palmira-style timing.** For example, "sausio 12 d. geriau patylėk" becomes "Sausio viduryje geriau patylėkite".
2. **Drop the label and tagline per month.** Fold the verdict into the first sentence: "**Sausis** bus įtemptas, bet ne dėl naujų planų – grįš seni reikalai." Or keep one element only, either the italic tagline or the verdict word, not both.
3. **Make month lengths uneven.** Quiet months (vasaris, rugsėjis) can be 15–25 words. Pivotal months (balandis, liepa, spalis) can be 60–80.
4. **Use future tense throughout.**
5. **Add 1–2 genuinely hard moments with concrete stakes.** Examples: an unexpected expense or repair in a given half-month; overexertion and the back in April; a family conflict at the end of November. Lithuanian readers trust a reading that dares to warn.
6. **Make health concrete,** as Palmira does in 2025. Instead of "saugokis persitempti", write "pavasarį saugokite nugarą ir sąnarius; vasarą jums tiks ilgi pasivaikščiojimai prie vandens".
7. **Add a closing line,** e.g. "2028-uosius pasitiksite tvirčiau stovėdama ant kojų, nei bet kada per pastaruosius kelerius metus." Or use a formula wish.
8. **Lucky numbers:** not part of the genre, so move them to the appendix. The "Asmeniniai metai: 1" line is fine, but say "Pagal numerologiją…" so it does not read as an unexplained "Skaičiai sako".
9. **Fix the header spec.** It says 60–85 words per month, but the text is 44–62 words.

**Note 1, tu or jūs.**
- All 17 market readings use jūs, including Palmira speaking to a TV audience.
- For a personal reading addressed to a 58-year-old woman, "jūs" is the respectful default in Lithuanian, and "tu" from a brand can feel overly familiar. With a first name in the vocative, jūs is still natural: "Gintare, 2027-ieji jums…".
- I recommend **jūs** for readers aged 35 and over, and making "tu" an opt-in or age-based setting.
- Either way, gendered agreement is needed (atidi / atidus, pavargusi / pavargęs) and is already handled.

### Wording fixes (bad → better)

| # | Current (gold) | Problem | Better |
|---|---|---|---|
| 1 | "šiemet ne tu prisitaikai – šiemet derinamasi prie tavęs" | "derinamasi" is a bureaucratic impersonal reflexive; present tense; "šiemet" repeated | "šiais metais ne jūs taikysitės prie kitų – kiti taikysis prie jūsų" |
| 2 | "Metai prasideda lėtai, bet ši ramybė apgaulinga." | Present tense | "2027-ieji jums prasidės lėtai, tačiau ši ramybė bus apgaulinga." |
| 3 | "teks paimti vairą" / motto "Paimk vairą – ir neatsiprašinėk." | Calque of "take the wheel" and "don't apologise" | "teks paimti reikalus į savo rankas" / "Vairas – jūsų rankose. Nesiteisinkite." |
| 4 | "Skaičiai sako tą patį: tau prasideda naujas devynerių metų ratas" | Calque of "the numbers agree"; unexplained | "Pagal numerologiją 2027-ieji jums – naujo devynerių metų ciklo pradžia" |
| 5 | "tai, ką šiemet pradėsi, turės ilgą tęsinį" | Unidiomatic | "tai, ko imsitės šiemet, duos vaisių ilgus metus" |
| 6 | "pasakyti tai, ką seniai norėjai" | Missing infinitive | "pasakyti tai, ką seniai norėjote pasakyti" / "išsakyti tai, kas seniai slėgė" |
| 7 | "kursi naujus, sveikesnius įpročius, ir jie išsilaikys" | Calque of "build habits" | "įsitvirtins nauji, sveikesni įpročiai – ir šįkart jie išliks" |
| 8 | "*Ne lenktynės, o tvarkymasis.*" | "tvarkymasis" is awkward; "ne X, o Y" tic | "*Metas ne skubėti, o susitvarkyti.*" Better still, drop the tagline (gap 2) |
| 9 | "ne X, o Y" five times (sausis ×2, vasaris, balandis, "Metų kryptys") | LLM rhetorical tic | Keep at most one per reading |
| 10 | "Pailsėk be kaltės jausmo" + "atsisakyk likusio be kaltės jausmo" | Calque of "guilt-free", and repeated | "Ilsėkitės ir nesigraužkite dėl to" / "ramia sąžine atsisakykite kitko" |
| 11 | "svarbius parašus geriau atidėk iki kovo" | Odd collocation | "svarbių dokumentų geriau nepasirašinėkite iki kovo" |
| 12 | "*Pinigai mėgsta ramią galvą.*" | Near-miss of a real proverb | "*Pinigai mėgsta tylą.*" (the established Lithuanian saying) |
| 13 | "Darbuose dar strigs" | Missing subject | "Darbe reikalai dar strigs" |
| 14 | "Gegužės 25 d. tinka pradėti naują įprotį" | Calque of "start a habit"; unnecessary date | "Gegužės pabaigoje imkitės to, ką seniai sau žadėjote" |
| 15 | "*Darbas, kuris pagaliau matomas.*" | Calque of "work that is finally seen" | "*Jūsų darbą pagaliau pastebės.*" |
| 16 | "palauk bent savaitę, ypač apie liepos 14 d." | Muddled logic (wait a week, especially around a date) | "Liepos viduryje didelių pirkinių nedarykite ir pinigų neskolinkite – palaukite bent savaitę." |
| 17 | "kasdienybė įgauna naują ritmą" | Present tense; calque of "takes on a new rhythm" | "kasdienybė įgis naują ritmą" or "gyvenimas įsivažiuos į naują vėžę" |
| 18 | "Gruodis spaudžia" | Present tense, abrupt | "Gruodis bus spaudžiantis: darbai, šventės, kitų lūkesčiai." |
| 19 | "Neleisk, kad metų pabaiga virstų lenktynėmis" | "lenktynės" repeated from January | "Neleiskite, kad metų pabaiga virstų skubėjimu" |
| 20 | "**Spalis – lemtingas mėnuo**" for the warmest family month | "lemtingas" sounds ominous in Lithuanian (Palmira uses it for danger: "lemtingų klaidų") | "**Spalis** – šilčiausias metų mėnuo" |
| 21 | Verdict labels "palankus / įtemptas / lemtingas" | Fine as data, but repetitive as visible labels | Fold them into the sentence: "Gegužė bus palanki…", "Lapkritis pareikalaus…" |
| 22 | "Liepa – ryškiausias tavo metų mėnuo" | Fine | Keep. This is the one place where a verdict label is worth it |

**Lines to keep** (natively good): "užbaigti, kas pradėta, sutaisyti, kas klibėjo"; "Vasara už tai atlygins"; "paruoš dirvą vasarai"; "geriau patylėk, net jei tiesa tavo pusėje"; "lyg nusimesi sunkią kuprinę"; "Tai, ką balandį nešei viena, ims duoti vaisių"; "kritikos neimk per daug į širdį"; "pakviesti visus prie vieno stalo"; "Prieš šventes pasilik bent vieną vakarą tik sau". The last one would be even better in jūs form.

### Example rewrite of one month in Palmira's style

Original text, jūs form, 0 dates. **Sausis**, 33 words:

> **Sausis** bus ne naujų planų, o senų reikalų metas – grįš tai, ką buvote atidėjusi. Pirmoje pusėje nesiginčykite dėl smulkmenų, net jei tiesa jūsų pusėje. Mėnesio pabaiga tiks nuoširdžiam pokalbiui su artimu žmogumi.

---

## Sources

All read in full in v2 unless noted.

**Palmira Kelertienė**
- 2026 Liūtas: https://palmiroshoroskopai.lt/2026-metu-palmiros-horoskopas-liutui-itin-palanki-planetu-kombinacija-pavers-jus-zodiako-karaliais/
- 2026 Avinas: https://palmiroshoroskopai.lt/2026-metu-palmiros-horoskopas-avinui-saugokites-lemtingu-klaidu/
- 2026 Ožiaragis: https://palmiroshoroskopai.lt/2026-metu-palmiros-horoskopas-oziaragiui-pakaks-rupesciu-ir-itampos-taciau-netruks-ir-romantikos/
- 2026 Vandenis: https://palmiroshoroskopai.lt/2026-metu-palmiros-horoskopas-vandeniui-galimybiu-pakaks/
- 2025 Liūtas: https://palmiroshoroskopai.lt/liutas-2025-metu-horoskopas/
- 2025 Ožiaragis: https://palmiroshoroskopai.lt/oziaragis-2025-metu-horoskopas/
- 2018, all signs (originally lrytas.lt, 2017-12-31): https://www.dzukijostv.lt/gyvenimas/horoskopai/n/1263-palmiros-horoskopas-2018-iesiems-bus-nukirsta-kas-nereikalinga
- 2020: https://www.15min.lt/gyvenimas/naujiena/horoskopai/astrologes-palmiros-kelertienes-prognozes-2020-iesiems-ka-lydes-romantika-ir-sekme-1100-1252598
- 2021 short version with best and worst days: https://palmiroshoroskopai.lt/2021-metai-visiems-zodiako-zenklams-trumpai/

**Vaiva Budraitytė**
- 2026 Avinas (tv3.lt): https://www.tv3.lt/naujiena/gyvenimas/didysis-2026-metu-horoskopas-avinams-vaiva-budraityte-ragina-pasiruosti-1-dalykui-n1477021
- 2026 all signs (Respublika.lt): https://www.respublika.lt/lt/naujienos/pramogos/horoskopai/astrologes-vaivos-budraitytes-2026-metu-horoskopas/

**Lolita Žukienė**
- 2026 all signs: https://lolitazukiene.eu/metu-horoskopas/ko-gali-tiketis-2026-metais-kiekvieno-zodiako-zenklo-atstovai-meiles-ir-finansu-srityse/

**Not accessible** (Cloudflare challenge):
- https://www.horoskopai.lt/metu-horoskopas/
- https://kauno.diena.lt/naujienos/ivairenybes/horoskopai/astrologes-p-kelertienes-prognozes-2020-iesiems-kas-bus-fortunos-numyletiniai-945831

**v1-only snippet sources, not re-read:** patarimai.lt 2021 (the translated-style counter-example), moteris.lt 2017, the aplinkpasauli.com summary.

**Method.** Raw downloads, extracted texts and the measuring scripts are in `/tmp/claude-0/s/221583315968/scratchpad/dl/` and `/tmp/claude-0/s/221583315968/scratchpad/scripts/` (`stats.py`, `permonth.py`). Per-month counts assign each sentence to the first month it names. Sentences that name no month carry over to the previous one.
