# English yearly horoscopes: what the popular ones do, and what that means for GATO 2027 (v2)

**How v2 differs from v1.** v1 was written with no page access, so it relied on search snippets and estimates marked (K). For v2 I downloaded **17 full pages** with curl and measured them with a script. The script counts words per section, exact dates (e.g. "May 16" or "the 5th"), month names, astrology terms (planets, houses, aspects, retrogrades, eclipses and so on; sign names are not counted), hedge words (can, could, may, might) and the word "will".
- Every (K) estimate is now replaced by a measured figure or removed.
- Sections marked **[NEW]** or **[CHANGED]** differ from v1.
- Section 8, the comparison with our gold example, is new.
- Quotes are kept short.

The measuring scripts are in `/tmp/claude-0/s/221583315968/scratchpad/tools/` and the extracted texts are in `/tmp/claude-0/s/221583315968/scratchpad/txt/`.

## 0. What was read

| # | Source (popularity) | Pages read in full | Signs |
|---|---|---|---|
| 1 | **Cafe Astrology** (Annie Heese; one of the most-visited free astrology sites) | 2023 Leo yearly, 2023 Taurus yearly, 2023 Leo preview, 2023 Leo love guide, Leo monthly Feb + Jul 2023 | Leo, Taurus |
| 2 | **The AstroTwins / Astrostyle** (best-selling yearly books; ELLE's former astrologers) | 2023 Leo, 2023 Taurus, 2024 Leo, 2024 Scorpio | Leo, Taurus, Scorpio |
| 3 | **YourTango** (Kate Rose; a large, month-by-month yearly format) | Complete 2024 Leo, month by month | Leo |
| 4 | **CHANI / Chani Nicholas** (the top astrology app) | Taurus season 2023 (all 12 sign-plus-rising entries), 2022 Astrology of the Year Ahead | Leo, all signs |
| 5 | **TODAY.com** (Lisa Stardust, astrologer for Teen Vogue and Oprah Magazine) | Horoscopes 2023, all signs | all |
| 6 | **Horoscope.com** | Leo 2023 yearly (overview and money/career tabs) | Leo |
| 7 | **Romper** (2023 Leo) and **LoveToKnow** (2024 Leo) | full | Leo |
| – | GaneshaSpeaks, AstroSage (large mainly Indian audiences) | checked only as a contrast | Leo |

**Could not access**
- **Susan Miller / Astrology Zone.** The site itself blocks scripted access (HTTP 403 from Cloudflare). web.archive.org dropped the connection on every try. So the claims about her format are still second-hand: the search snippets in v1, plus the fact that her monthly forecasts run 3,000+ words.
- **CHANI's actual yearly reading.** It sits behind the app paywall. Its structure is taken from CHANI's own app-store and help-page descriptions: a year at a glance, month-by-month entries since 2026, 4 life areas, 4 themes with rituals, and key dates.
- **Elle.** The old URL returned 404.
- **FreeWill Astrology.** The page was a stub.
- **The Cut, Allure, Vogue, The Guardian, Daily Mail, Russell Grant, Jonathan Cainer.** I did not retry these. Search showed no free yearly reading from them.

---

## 1. Structure [CHANGED: measured]

| Source | Skeleton | Measured length | Month by month? |
|---|---|---|---|
| **Cafe Astrology yearly** (Leo 2023) | A "Leo (All)" summary (**272 w**), then "Key Events" by transit (**1,103 w**), a chart of easy and hard planets with a one-word glossary ("Saturn=Restriction, Structure…"), an outer-planet overview (311 w), then **three decan sections** (birthdays split into thirds, about 1,870–2,550 w each) | **8,928 w** on the page; a reader reads about 3,000–3,500 (summary, key events and their own decan) | No. The monthly pages are separate. |
| Cafe Astrology yearly (Taurus 2023) | Same skeleton; summary 320 w | 2,367 w (the decans are on sub-pages) | No |
| **Cafe Astrology monthly** (Leo Feb 2023) | A month overview (**518 w**, 7 paragraphs), then three decan sections (about 1,370–1,800 w each) | 5,753 w | n/a |
| **AstroTwins** 2023 (Leo, Taurus) | A teaser (about 205 w) with a hook question, a **"lucky with / challenged with"** pair, key dates (Sun, New Moon, Full Moon in the sign, about 20–40 w each), **4 life-area sections with headline sentences** (love, money/career, health, family: **110–162 w each**), then a "by the planets" section (6 transits, 26–82 w each) | **1,315–1,330 w** | No |
| AstroTwins 2024 (Leo, Scorpio) | Overview with a 2-word title ("Rise up!", "Join forces"), **Top 5 themes** (about 490 w, each with an imperative headline), love (125–142 w), money & career (106–117 w), planets in your sign (176–244 w) | 1,238–1,293 w | No (the paid planner has it) |
| **YourTango** Leo 2024 | Title, one-line deck, intro (122 w), highlights (300 w, the big 2–3 transits), then **12 month sections of 147–235 w (mean 179 w)**. Each month opens with **"Best Day: Saturday, January 27"** | **2,622 w** | **Yes** |
| **CHANI** (seasonal; also models the yearly tone) | Per-sign entries for "Sign & Sign Rising", **203–278 w** each, about 4 short paragraphs ending in a small practice ("Start small and witness what happens") | 245 w (Leo) | n/a |
| **TODAY / Lisa Stardust** | Intro (117 w), then **one shared "key astrological dates" block (496 w)**, then **12 sign entries of 73–141 w with essentially no dates or jargon** | 1,736 w for all signs | No |
| Horoscope.com yearly | Tabs (overview, love, money & career, …), about 280–300 w each | about 300 w per tab | No |
| Romper | Hook deck ("Be prepared for a wild ride, you little lion."), intro (235 w), Love / Finances / Family / Career at 147–250 w, quoting named astrologers | 1,031 w | No |
| LoveToKnow | Intro, then **"Major Takeaways": 3 one-sentence bullets**, then Love / Family / Work / Finance at 87–142 w | 833 w | No |

**Patterns (measured)**
- **Full-text yearly readings for one sign are 800–2,600 words.** The outlier is Cafe Astrology, which runs to 9k because it stacks decans.
- **The only true month-by-month yearly reading among the free sources is YourTango, at about 180 w per month.** Cafe Astrology does months as separate monthly pages (a 518 w overview). CHANI moved its paid yearly reading to month by month for 2026. Susan Miller does months as long monthlies (not verified this time).
- **Life-area sections run 87–250 w each** in every source that has them.
- **Every strong source opens with a one-line thesis or hook before any astrology.** Examples:
  - Cafe Astrology: "Progress in the outer world and a special focus on expanding your mind and experiences are themes in 2023, dear Leo."
  - AstroTwins: "Give me shelter…or give me freedom?"
  - AstroTwins 2024: "From the boardroom to the bedroom, Leo, it's all about who you know in 2024."
  - YourTango deck: "Every experience in the 2024 Leo horoscope holds a valuable lesson."
- **Month entries.**
  - YourTango: Best Day line → the month's dominant energy and the life area it hits → what to do, with a concrete scene ("book that last-minute trip") → sometimes a link forward ("which will come back in September").
  - Cafe Astrology monthly: a one-sentence life-area headline ("Partnerships are in sharp focus this month, dear Leo") → mood → mid-month shift → dates written as "on the 5th" or "from the 18th".
- **Closings are weak almost everywhere.** Most pages end in a product plug: the AstroTwins planner, "Want more 2023 predictions?", the CHANI candle. Nobody closes with a written ending, so a real closing is an easy way for us to stand out.

## 2. Dates [CHANGED: measured]

| Reading | Words | Exact dates | Dates per 100 w | Where the dates go |
|---|---|---|---|---|
| Cafe Astrology Leo summary | 272 | **0** | 0 | phases only: "from May forward" |
| Cafe Astrology Leo yearly (whole) | 8,928 | 24 | 0.3 | inside the transit paragraphs |
| Cafe Astrology monthly overview (Feb) | 518 | 5 | 1.0 | inline, written as "on the 5th", "from the 18th" |
| AstroTwins Leo/Taurus 2023 | ~1,320 | **31 / 35** | 2.4–2.7 | inline in every section, plus a key-dates box with clock times ("5:38 AM ET") |
| AstroTwins 2024 Leo/Scorpio | ~1,260 | 27 / 22 | 1.8–2.1 | inline, plus lucky dates (3 for love, 3 for money) |
| YourTango Leo 2024 | 2,622 | 13 | 0.5 | **exactly 1 per month ("Best Day"), on its own line**; the body uses month names |
| CHANI Leo entry | 245 | 2 | 0.8 | only the two lunar events of the season |
| TODAY all signs | 1,736 | ~26 in the key-dates block, ~0 in the sign entries | — | **all pooled in one shared key-dates block** |
| Horoscope.com overview | 307 | 0 | 0 | phases: "early March" |
| Romper / LoveToKnow | 1,031 / 833 | 8 / 5 | 0.6–0.8 | inline; LoveToKnow puts the eclipse dates in the intro |
| **GATO gold EN** | 1,340 | **20** (16 in the months + 4 key days) | 1.5 | 1–2 per month inline, each tied to an action |

**Takeaway**
- The most readable sources keep the prose at **0–1 exact dates per 100 words** and put days on a separate line or in a block: YourTango's "Best Day", TODAY's shared block, the AstroTwins' lucky dates.
- The AstroTwins have the most dates (2.5 per 100 w) and the most jargon, and read as the most "astro-insider".
- Our gold (1.5 per 100 w) sits between these. The difference is that every date carries an action, which none of the market sources does consistently. That is good.

## 3. Jargon [CHANGED: measured]

Astrology terms per 100 words (planets, house/sector, aspects, retrograde, eclipse, node, decan and so on; sign names excluded):

| Reading | Terms / 100 w |
|---|---|
| Cafe Astrology yearly summary | **0.0** |
| TODAY sign entries | 0.2 |
| LoveToKnow | 0.4 |
| Horoscope.com overview | 1.0 |
| Romper | 1.4 |
| Cafe Astrology monthly overview | 1.7 |
| CHANI | 2.0 |
| YourTango | 2.2 |
| Cafe Astrology yearly (whole) | 2.2 |
| AstroTwins | 3.1–4.3 |
| TODAY key-dates block | 5.8 |
| **GATO gold EN** | **0.0** |

**How the jargon is handled**
1. **The summary or top layer is jargon-free in the best sources.** Cafe Astrology's 272-word summary has no planet names at all. The planets appear only in the "Key Events" and decan layers below it. The same goes for TODAY's sign entries, while its key-dates block holds the technical material. **The pattern is plain prose on top and the sky underneath.**
2. **The AstroTwins use an epithet plus a gloss.** "Serious Saturn", "worldly Jupiter", "fate-fueling North Node", "the ivory tower of your ninth house", "your investment zone".
3. **YourTango glosses on first mention**: "Uranus, the planet of shock and awe". It still leaks unexplained terms: "asteroid Pallas", "the Nodes of Fate".
4. **Cafe Astrology gives a one-word glossary chart**: "Jupiter= Luck, Confidence, Expansion…".
5. **CHANI names one or two events per entry** (an eclipse, a New Moon) and spends the rest on lived experience ("don your comfiest socks under your business shoes").

**Measured:** no popular source has *zero* astrology across the whole reading. Even the most plain-spoken ones (TODAY, Cafe Astrology's summary) have a technical layer next to the prose. Readers seem to want the prose plain, with the "why" one click away.

## 4. Themes, balance, hedging, personal feel [CHANGED: measured hedging]

- **Life areas (from the section headings):**
  - AstroTwins 2023: love, money, health, family.
  - AstroTwins 2024: love, money & career.
  - Romper: love, finances, family, career.
  - LoveToKnow: love, family, work, finance.
  - Horoscope.com: overview, love, money & career.
  - CHANI's paid yearly reading: 4 life areas.

  Love and money/career are in every source; family/home in most; health in about half. Personal growth comes up as a theme, not a section.
- **Balance:** areas are weighted unevenly on purpose. The AstroTwins' "lucky with: career, travel / challenged with: emotional growth, relationship dynamics" gives each sign one strong area and one weak area.
- **Hedging:**
  - Cafe Astrology uses can/could/may/might at **2.5–4.0 per 100 words** and "will" at 0–0.4.
  - The AstroTwins and YourTango hedge less (0.7–1.9 per 100 w) and use "will" more (0.2–1.1).
  - The GATO gold is at 1.0 hedges and 0.9 "will" per 100 w, which puts it on the confident side.
  - Cafe Astrology pairs cautions with an alternative: "it's not the best time to push forward aggressively with new ventures, but it's an excellent period for developing new plans" (Leo, July 2023).
- **Personal feel:**
  - Direct address ("dear Leo", "you little lion", "you curious cat").
  - Concrete scenes from everyday life (AstroTwins: "start a podcast, draft a few chapters of your memoir"; CHANI: "savor stillness during your lunch break").
  - The past-year bridge (Romper: "2022 wasn't too shabby for you").
  - Forward links between months (YourTango: "which will come back in September").

## 5. Hooks [CHANGED: verified]

These come from the full texts:
- **A hook question as the first line:** "Give me shelter…or give me freedom?" (AstroTwins).
- **A two-word year title:** "Rise up!", "Join forces" (AstroTwins 2024).
- **The "Lucky with / Challenged with" pair** (AstroTwins 2023).
- **"Top 5 themes" with imperative headlines:** "Smash through the (glass) ceiling", "Assemble your soul squad" (AstroTwins 2024).
- **Headline sentences as section titles:** "Leo needs 'good mood foods' to keep humming along" (AstroTwins).
- **One "Best Day" for each month** (YourTango). YourTango also runs a spin-off, "The Luckiest Day Of Each Month In 2024 For Leo".
- **Rarity and duration framing:**
  - "Your most auspicious professional period in over a decade" (AstroTwins).
  - "four rare months" of Venus (AstroTwins).
  - "for the first time since mid-2013" (AstroTwins).
- **Quotable lines, e.g. "the world is ready for you, and you're ready for the world"** (TODAY/Stardust, Leo).
- **"Major takeaways" in 3 bullets for the time-poor** (LoveToKnow).
- **A small practice at the end of an entry:** "Start small and witness what happens." (CHANI)

## 6. Example excerpts [CHANGED: all checked against the full text]

Good practice:
1. "Progress in the outer world and a special focus on expanding your mind and experiences are themes in 2023, dear Leo." Cafe Astrology, 2023 Leo yearly: https://cafeastrology.com/2023-leo-horoscope-summary.html. *A one-line thesis with no jargon.*
2. "With conservative Saturn in your investment zone for three years, pay down what you owe and park your funds in safer bets." AstroTwins, 2023 Leo: https://astrostyle.com/2023-leo-horoscope-and-astrology-forecast/. *An epithet plus a gloss, a duration and a concrete action.*
3. "Partnerships are in sharp focus this month, dear Leo, and can be supportive and spirited." Cafe Astrology, Leo Feb 2023: https://cafeastrology.com/leo-monthly-horoscope-february-2023/. *The month opener.*
4. "Best Day: Saturday, January 27" (the line format repeated in every month). YourTango, 2024 Leo: https://www.yourtango.com/node/369010. *A date line kept separate from the prose.*
5. "Whether you choose to don your comfiest socks under your business shoes or savor stillness during your lunch break, this season is your reminder to exhale." CHANI: https://chaninicholas.com/horoscopes-for-the-sun-in-taurus-2023/. *A concrete everyday scene.*
6. "It's 2023 — the world is ready for you, and you're ready for the world." TODAY / Lisa Stardust: https://www.today.com/today/amp/rcna60942. *A shareable closing line.*
7. "Leo will be lucky with: Career, travel / Leo will be challenged with: Emotional growth, relationship dynamics." AstroTwins 2023 Leo. *An at-a-glance box.*
8. "If you're short on time but need the top insights, we've got a few major takeaways for you." LoveToKnow: https://www.lovetoknow.com/life/astrology/leo-horoscope-2024. *A summary layer for the time-poor.*

Weak practices (measured or seen):
- **Unexplained term stacks.** "Jupiter conjuncts the True North Node in early June" and "Jupiter forms a sextile with Saturn in June" (Cafe Astrology Key Events). Each is followed by generic "we" text that is not about the reader.
- **Collective "we" instead of "you".** Cafe Astrology's Key Events mostly describes "we", then adds a "For Leo, …" line.
- **Clock times in key dates:** "at 5:38 AM ET" (AstroTwins). This means nothing to a reader in Lithuania.
- **Unglossed minor bodies:** "asteroid Pallas, ruler of wisdom and intuition, shifting into Sagittarius" (YourTango).
- **Medicalised house claims:** "your eighth house, which rules reproductive organs… get hormone levels tested" (AstroTwins).
- **Ending on a sales plug**, which most sources do.

## 7. Recommended template for GATO 2027 [CHANGED: budgets re-based on the measurements]

| Block | Words | Content |
|---|---|---|
| Title | ≤15 | A personal thesis headline (the gold already does this well) |
| **Hook and "Your 2027"** | 120–150 | Line 1 is a hook (question or image). Then a season-by-season arc. One rarity line ("a new nine-year cycle", "once in 29 years"). |
| **At a glance** | 120–150 | Your word for 2027 · strongest area / area to watch · 3 best months · 3 life areas × 2–3 sentences |
| **Month by month** | 12 × 70–100 (about 1,000) | A **unique 2–4 word headline** with a tone tag. The gist in italics. 3–4 sentences built on: focus → concrete scene → what to push / what to ease off, with every caution paired with an alternative. Optionally **one plain-language "why" clause** in pivotal months only. Then a **"Best day:"** line with 1 date (2 at most). |
| **Key days** | 6–8 lines | Group them (work/money, love/family, rest) in the AstroTwins style, 5–8 words each |
| **Closing** | 80–120 | A bridge to 2028, one reflection question (the CHANI practice), the motto last |
| Appendix (code) | — | The full day table, and optionally a "sky layer" for fans (the Cafe Astrology / TODAY pattern) |

**Budgets**
- **Total:** 1,500–1,800 w. That is just above the gold's 1,340 and well below YourTango's 2,622.
- **Dates:** 12–16 exact dates in the prose (at most 1–2 per month, kept to the Best-day line), and phrases like "mid-March" or "from late July" elsewhere.
- **Jargon:** 0 in the main prose. At most 4–5 optional "why" clauses a year, written in plain words: "the slow planet of responsibility" rather than "Saturn conjunct natal Mars".
- **Hedging:** aim for about 2 hedges per 100 w (can/could/may) and ≤0.5 "will" per 100 w, but keep 1–2 confident punchlines per month.

## 8. [NEW] Gold example (EN) compared with the best sources

**What the gold already does better than the market**
- It has zero jargon in the prose, which matches the jargon-free top layers of Cafe Astrology's summary and TODAY's sign entries.
- **Every date carries an action.** No market source does this consistently.
- It is genuinely month by month at 56–80 w per month (measured). That is tighter than YourTango (147–235 w) but fine for email.
- The headline thesis ("this year you don't adjust to others – they adjust to you") is as strong as the best AstroTwins titles.
- It has concrete scenes ("a book instead of the news", "gather everyone around one table") and topics that suit her age.

**What is missing or reads flat (measured on the EN text)**

1. **The month labels repeat.** The months are tagged "kind" ×6, "demanding" ×4 and "pivotal" ×2. "A kind month" is also unidiomatic English, a calque. The italic gists already do the work.
   - *Rewrite:* lead with the gist as the headline and add a small tag. For example: **"April — Take the wheel"** · *Turning point*. Use tags such as *Easy going / Testing / Turning point*.
2. **There is no "why" layer at all.** Every popular source carries some astrology, even if only in a second layer. Without it, the reading can feel like generic life coaching, and readers lose the "this is about *my* chart" signal. Rarity is also the market's strongest hook, and the gold leaves it out.
   - *Rewrite:* add one italic plain-language clause in the 4–5 pivotal months only. For example, April: *"Why now: the planet of slow, hard-won progress is testing your drive – a checkpoint that comes round about once every 29 years."* (Saturn's return to natal Mars takes about 29 years.) For October: *"…the luckiest planet passes over your emotional centre, about once in 12 years."*
3. **Too many "don't"s and "will"s.**
   - It has 12 "don't" in 1,340 words, 3 "without guilt" and 8 "good for / good day".
   - It hedges at 1.0 per 100 w, against 2.5–4.0 for Cafe Astrology.
   - Negatives pile up in January, June, August and October.
   - *Rewrite (January):* "Don't argue over small things: on January 12, hold your tongue even if you're right." → "On January 12, let a small argument go – being right can wait a week." *(July):* "Recognition arrives at work" → "Recognition can arrive at work – praise, an offer, or the opening you've been waiting for."
   - Vary the date verbs: "is your day for…", "save … for", "mark … for".
4. **The opening is a summary, not a hook.** "Your 2027" starts with "The year starts slowly…".
   - *Rewrite:* open with a hook line in the AstroTwins/Romper style. For example: "Who's driving this year? For once – you." Then the arc. Add the rarity fact here: "A new nine-year cycle begins, so what you start now has a long life." That sentence already exists; move it up front.
5. **The at-a-glance box has no scannable layer.** It is three paragraphs.
   - *Add* the LoveToKnow/AstroTwins devices above the paragraphs:
     - **Your word for 2027:** Steering.
     - **Strongest:** work & recognition.
     - **Watch:** your energy in spring and in December.
     - **Best months:** July, October, May.
6. **The ending is flat.** The reading ends on a data block ("Numbers and motto"), and there is no farewell or look ahead. Every market source is weak here too, which makes it an easy win.
   - *Rewrite:* add a closing of about 90 words.
     - A bridge: "By December you'll know which roles are truly yours – take that into 2028."
     - One question to keep: "What would you start if you knew it would last nine years?"
     - Then the motto as the last line.
7. **Key days duplicate the month entries and have no categories.**
   - *Rewrite:* group them as **For work** (Jul 21, Apr 24) · **For home & heart** (Oct 8, Sep 18) · **For you** (Feb 18, May 25), each with 5–8 words. This is the AstroTwins lucky-dates-for-love-and-money pattern.
8. **Some months read alike.** June, August and September share the same shape: calm → don't overdo it → good day for X.
   - *Fix:* give each month one distinct concrete scene and one forward link. YourTango does this ("which will come back in September"). For example, in June: "keep a note of the offers – one of them matters in July".
9. **Smaller points.**
   - "Your birthday month" in March is a nice personal touch. Do the same for the anniversary of the Personal Year cycle.
   - The EN title uses "Gintarė" with the diacritic, which is correct; keep it consistently.
   - The dash style mixes "–" and ":" for the same job; pick one.

## Sources (all read in full unless noted)
- Cafe Astrology: https://cafeastrology.com/2023-leo-horoscope-summary.html · https://cafeastrology.com/2023-taurus-horoscope-summary.html · https://cafeastrology.com/2023-leo-horoscope-overview.html · https://cafeastrology.com/2023-leo-love-horoscope.html · https://cafeastrology.com/leo-monthly-horoscope-february-2023/ · https://cafeastrology.com/leo-monthly-horoscope-july-2023/
- AstroTwins: https://astrostyle.com/2023-leo-horoscope-and-astrology-forecast/ · https://astrostyle.com/2023-taurus-horoscope-and-astrology-forecast/ · https://astrostyle.com/leo-2024-horoscope-astrology-forecast/ · https://astrostyle.com/scorpio-2024-horoscope-astrology-forecast/
- YourTango (Kate Rose): https://www.yourtango.com/node/369010
- CHANI: https://chaninicholas.com/horoscopes-for-the-sun-in-taurus-2023/ · https://www.chani.com/blogs/2022-astrology-of-the-year-ahead · structure of the paid yearly reading from https://apps.apple.com/us/app/chani-your-astrology-guide/id1532791252 (not the reading itself)
- TODAY (Lisa Stardust): https://www.today.com/today/amp/rcna60942
- Horoscope.com: https://www.horoscope.com/us/horoscopes/yearly/2023-horoscope-leo.aspx (overview and the `?type=career` tab)
- Romper: https://www.romper.com/life/leo-2023-horoscope · LoveToKnow: https://www.lovetoknow.com/life/astrology/leo-horoscope-2024
- Contrast only: https://www.ganeshaspeaks.com/horoscopes/yearly-horoscope/leo/ · https://www.astrosage.com/2023/leo-horoscope-2023.asp · https://www.tatlerasia.com/lifestyle/wellbeing/2024-horoscope
- Not accessible:
  - astrologyzone.com (blocked by the site, 403)
  - web.archive.org (the connection dropped on every attempt)
  - Elle (404)
  - freewillastrology.com (stub page)
  - astrolis.com (the page rendered no text)
  - the CHANI paid yearly reading (paywall)
