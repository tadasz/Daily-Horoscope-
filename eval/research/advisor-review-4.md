# Review round 4: Y vs Z on the iteration-3 pipeline (run 2026-12-14T15-16-55)

**Scope.**
- **Read in full**, both models: Ona LT (76), Matas LT (16), family_month seima4 LT, group_table seima4 LT, pair_connections seima4 LT, superlatives draugai7 LT.
- **Holiday sentences checked**, both models: Emily EN (GB) and James EN (IE).
- **Checked by script** on all 22 personal pages:
  - copied lines;
  - driving tics;
  - "why" counts and planets per "why";
  - dates per month;
  - internal ID or data-talk leaks;
  - known grammar patterns;
  - every flagged violation.
- **Blind rule.** Same mapping as rounds 1–3; key.json was not opened.

## 0. Headline

**Model Y is production-ready with an editor pass.**
- Its pages read like the gold: concrete, age-aware, correctly localised.
- The only check that blocked it was a false positive.
- It needs a light LT edit of about 5 minutes per reading.

**Model Z improved but still breaks the rules.**
- "Why" budget broken on 6 of 11 pages (now an error, so 6 pages blocked).
- Recurring grammar errors (conditional mood, typos, a tu-form motto).
- Dates over budget.

**The checker now has the opposite problem.** It misses little, but 3 of its 3 superlative flags and all 3 "minor love" flags are wrong.

## 1. Did the 10 changes take effect?

| # | Change | Verdict | Evidence |
|---|---|---|---|
| 1 | Holidays by country, solemn days | **Yes** | Emily (GB) and James (IE) now get GB/IE holidays. Z `emily:en`: "Mothering Sunday on March 7…", "Father's Day on June 20…". Y `emily:en`: "Around Father's Day, a phone call will mean more than a long text." No LT state days for GB/IE readers. Rūta EN correctly keeps LT holidays, since she lives in Klaipėda. Solemn days handled: Y `ona`: "Per Vėlines kapus lankykite neskubėdama, šiltai apsirengusi"; Z `matas`: "Visų šventųjų dieną ir Vėlines skirkite rimčiai". |
| 2 | Themes of 21+ days, max 6, merged | **Yes** (small residue) | Ona 6→2 themes, Matas 19→6. Residue: Ona's August lists the same theme as both "tęsiasi" and "GRĮŽTA". |
| 3 | No IDs or numbers in the brief | **Yes** | 0 "T3"-style IDs, 0 "vidurkis/average" on all 22 pages. |
| 4 | No copied gold lines; bundle overlap check | **Partly** | Gone: "Rūkas praeina…", "prastas patarėjas", "atvertas langas". But the prompt itself now *recommends* "pinigai mėgsta tylą" and "apsišarvuoti kantrybe" (once per reading), so Y uses "pinigai mėgsta tylą" in **6 of 8** LT readings, plus Tomas again in the group table. Y also repeats mottos across one group (draugai7): "Statykite lėtai, statykite ilgam" (Tomas), "Statykite lėtai, bet ilgam." (James), "Pradėkite lėtai, statykite ilgam" (Gintarė). Mottos are too short for the 6-gram overlap check. |
| 5 | Age-band warning pool | **Yes** | Warnings are now concrete and age-right. Y `ona`: "galite sulaukti skambučio … „skubiai padėti giminaičiui“. Padėkite ragelį ir perskambinkite artimiesiems patys"; "nelipkite ant kopėčių … užuolaidas tegul pakabina kas nors kitas". Y `matas`: "ekrano nuotraukos gyvena ilgiau už pyktį"; "prieš treniruotę … gerai apšilkite raumenis". Y's driving mentions fell from 22 to 6 in total (max 2 per page); none for Matas. |
| 6 | "Why" rules (>3 is an error, one planet, future tense) | **Y yes; Z no** | Y: 2–3 "why" lines on every page, one planet, future tense. Z: 4–5 on 6/11 pages, all blocked by the check. Z fragment with no finite verb: "Plutonas, gilių pokyčių planeta, tuo metu spausdamas jus keistis…" (`ona`). |
| 7 | Date budget per field | **Y yes; Z partly** | Y: never more than 2 dates in a month text. Z: 3–5 dates in several months (e.g. `emily:en` June, 5) and 3–4 per person in group tables (max 1). The fonas budget (max 2) fires on Y in January, when 2–3 periods start at once; that is a rule tension, not a writing fault. |
| 8 | Age-band purposes and superlatives | **Yes** (one residue) | Matas's best days are "pomėgiams", "mokslams ir atsiskaitymams"; Ona's are "artimiesiems ir svečiams", "namų darbams". Ona's superlative fact is now "daugiausia artimųjų šilumos ir svečių" (Y: "Metų svetingumo karalienė"). Residue: "geriausia darbo diena" is still listed for 65+ in "Metų dienos", and Z used it: Ona key day "Geriausia darbo diena – tvarkykite reikalus". |
| 9 | Clean pair and family briefs | **Mostly** | "Astrologinis pagrindas" and "Kampas" are gone; "teks taisyti iš naujo" replaces the calque. Not done: windows are not clipped to 2027 ("Gintarė ir Matas: kelionė kartu, 2026 m. gruodžio 31 d. – …"), and double periods remain ("liepos 13–31 d.."). |
| 10 | New checks | **Partly** | Name-typo, ID, data-talk and why-budget checks work; no "Mantai"-type error this run. New false positives are in section 4. |

## 2. Y vs Z on LT personal pages, against the gold

| | Y | Z |
|---|---|---|
| Length | 1,072–1,258 words ✓ | 825–1,054 (Ona 825, below target) |
| Month spread (min–max words, sd) | 21–107, sd 17–24 ✓ uneven | 20–81, sd 9–17; `ruta` 36–44 flagged |
| Fonas per page | 2–6 ✓ | 2–8 (`james:lt` 8) |
| "Why" lines | 2–3 ✓ | 3–5 ✗ |
| Max dates in a month text | 2 ✓ | up to 4–5 (LT and EN) |
| Holidays | Natural, culturally precise ("Per Jonines ieškokite ne paparčio žiedo, o jaukaus vakaro prie laužo"; "Laužkite plotkelę") | Correct but listy ("Užgavėnės vasario 9 d. gali pralinksminti prie blynų") |
| Insight | Specific scenes per age | Correct but generic ("Artimieji bus šalia, tad susitikimus planuokite dažniau") |

**Remaining language errors.**
- **Y** has few, all in `matas`:
  - "sprendimai **brės** lėtai", twice → "bręs";
  - "nuovargis **kaups** greičiau" → "kaupsis";
  - "lyg svajotojas, kurio ne visada **perprasi**" — a tu-form slipping in → "perpranta";
  - first-person motto: "Pirmas žingsnis – mano paties".
- **Z** has more:
  - conditional instead of future, three times: "pinigų klausimai **sektųsi**" (`tomas`), "**sektųsi** mokslai" (`matas`), "Ypač **sektųsi** su pinigais" (`james`);
  - typo: "nieko svarbaus **nesprskite**";
  - gender: "**naujam pradžiai**", "Balandis ir gegužė bus **pačios šviesiausios**";
  - number with singular jūs: "būkite **atsargūs**" → "atsargus";
  - **tu-form motto:** "Neskubėk, rinkis savo kelią." (`matas`);
  - first-person motto: "Keisiuos tada, kai pati noriu" (group);
  - the "spausdamas" fragment;
  - "nesiduokite paskubinama" (`ona`);
  - in the group table: "**Iki** kovo 14 d. sulauksite…" and "tilps ir svajonė, ir **rūko**".

**Age-appropriateness.**
- **Y is excellent for both.**
  - Matas: "kontroliniai ir atsiskaitymai eis lengviau"; "Per Užgavėnes … kišenpinigiai gali išgaruoti per vieną dieną"; no driving, romance or contracts.
  - Ona: phone scams, ladders, Vėlinės, a cake for guests; no career.
- **Z is appropriate**, apart from the 65+ "best work day" key-day residue.

**EN readers' holidays.**
- Fixed in both models (quotes in section 1).
- Small tic: Z writes "is a good moment to slow down with family" for Mothering Sunday (Emily) and for Easter (James).

## 3. Family month, group table, pairs, superlatives

- **family_month seima4 LT.**
  - Both models use the shared good days (Jan 1, 12, 16), mention the shared slowdown once ("kai ką teks taisyti iš naujo"), and merge the three friction pairs.
  - Y is livelier ("Gintarės sąrašai bus ilgesni už kitų kantrybę"; "čiuožyklą, receptą ar stalo žaidimą").
  - Z is serviceable but stiff ("Tomas džiugins ramiu augimu", "nedalyti žodžių į visas puses").
- **group_table seima4 LT.**
  - Y is publishable. Its intro is very Kūčios: "kol ant stalo garuoja kūčiukai … Laužkite plotkelę". Its cross-member tips are warm ("Tomas ir Gintarė mielai perims parduotuvės ir pašto reikalus").
  - Y repeats "Pinigai mėgsta tylą" from Tomas's personal reading.
  - Z: good "Trijų Karalių" hook, but 4 dates per person and the grammar slips listed above. Names are correct this time.
- **Pairs.** One conflict per group ✓, light and concrete in both. Y: "kas pirmas nusileis, tas išsirinks kitą žaidimą". Z's `draugai7:en` returned 6 pairs instead of 4 (a real error, correctly blocked).
- **Superlatives.**
  - Everyone titled ✓, future tense ✓.
  - Both models produced the same two titles ("Metų sėkmės magnetas", "Šeimos kelionių kapitonas"), which suggests they come straight from prompt examples. Rotate the examples.
  - Z "Metų šilto namų židinio sergėtoja" is clumsy.

## 4. Automated checks

**False positives (6), including the only things that blocked Y:**
1. `minor_love_topic` on "**aistra** – muzika, piešimas ar programavimas" (Y `matas`). This is "a passion" for a hobby, fine for a 16-year-old, so it is a **false positive, and it blocked the page**. Fix: drop `aistr*` from the under-18 list, or allow it when a hobby noun or a dative "aistra *kam*" follows within 5 words. Keep it for romance-between-members.
2. `minor_love_topic` on "plan something **you will love**, like a game, a trip or a creative project" (Z `group_table:seima4:en`). The verb sense "to enjoy" is a **false positive that blocked the page**. Fix: exclude "you('ll| will)? love (it|to|this|that|something)", "will love", "love it".
3. `superlative_claim`, all three flags wrong:
   - Y `ona` "Ruduo prasidės geriausiu metų mėnesiu – rugsėjumi" — September *is* the best month.
   - Y `ruta` "lapkritis taps geriausiu metų mėnesiu" — November is the best month.
   - Y `emily:lt` "rugpjūtis taps geriausiu metų mėnesiu" — August is the best month.

   The parser misses instrumental case ("geriausiu … mėnesiu", "rugsėjumi") and the "taps X-u" construction.
4. `banned_topic` (breakup) on "jūsų nuomonės kartais **išsiskirs**" (Z pairs). Opinions differing is fine; it is only a warning, but whitelist "nuomonės išsiskirs".
5. `date_budget` on fonas in January, when the brief itself starts 2–3 periods at once. Allow 2 dates *per period*, or cap fonas at 2 periods.
6. `bundle_overlap` and `repetition` fire mostly on the code-supplied "why" template ("Jupiteris, sėkmės ir augimo planeta…") and the numerology line. Whitelist the brief's own template text.

**False negatives (missed):**
- tu-forms other than pronouns: "perprasi" (Y); the imperatives "Neskubėk, rinkis" (Z motto).
- Conditional mood in future-tense text: "sektųsi" ×3 (Z).
- Spelling: "brės", "kaups" (Y); "nesprskite" (Z).
- Gender and number: "naujam pradžiai", "pačios šviesiausios", "būkite atsargūs".
- Participle fragments: "tuo metu spausdamas jus keistis".
- First-person mottos.
- Near-identical mottos within one group ("Statykite lėtai…" ×3).
- The recommended idioms repeated across a bundle ("pinigai mėgsta tylą" in 6/8 Y readings).

## 5. Recommendation

**Model and settings.**
- **Model Y**, effort **medium**, max_tokens 32k, streaming.
- **Speed and cost:** about 120 s and $0.28 per LT personal page; group pieces 6–116 s. This is fine for asynchronous email.
- **Effort experiment:** optionally A/B "low" effort on 10 readings to halve latency.
- **Model Z as fallback only,** with one automatic "repair" retry when the why or date budget fails. It is about 43 s and $0.07 per page, but 6 of its 11 personal pages were blocked.

**Editor pass:** yes, run the existing LT editor prompt on every reading, and feed it the check findings.
- **Y:** about **5 minutes** of native-speaker time per reading at launch (spot-check), falling to sampling once the editor pass is trusted.
- **Z:** about **15 minutes** per reading.

**Next 5 changes before production:**
1. **Fix the checker false positives:** the "aistra"/hobby and "you will love" rules, the superlative parser (instrumental case and "taps … -iu"), the "nuomonės išsiskirs" whitelist, the template whitelist, and fonas dates counted per period. Only false positives currently block Y.
2. **Add LT grammar checks:**
   - a Hunspell-lt spelling pass (would catch "brės", "kaups", "nesprskite");
   - second-person-singular verb forms and imperatives ("-k", "-ki", "perprasi");
   - conditional "-tų(si)" outside "jei" clauses;
   - first-person or tu-form mottos;
   - gender agreement after month names.
3. **Stop recommending fixed idioms.** Let code assign each reading one idiom from a pool, different within a bundle. Add a motto-similarity check across a group (shared 3-word stem).
4. **Brief residue:** clip pair and family windows to 2027; drop "geriausia darbo diena" for 65+ and under-18; resolve "tęsiasi" + "GRĮŽTA" in the same month; remove the "d.." typos; rotate the superlative title examples.
5. **Run the editor pass in the next eval** and measure what it changes (edit distance, residual violations). Then do the plan's §11 step: a native-speaker review of about 10 full Y-plus-editor readings (LT and EN, including a teen, 65+ and a group) before launch.
