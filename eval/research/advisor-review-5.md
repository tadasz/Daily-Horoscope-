# Advisor review 5: model Y with the LT editor pass (run 2026-12-14T20-09-46)

**Scope.** I read the drafts and finals of `tomas`, `lukas`, `matas` and `ona` in full, all of `editor-diff.md`, and every draft and final violation. Across all 12 edited pieces I checked by script, draft against final: dates, best days, each month's verdict word, the assigned idiom, mottos and known error patterns. key.json was not opened.

**Verdict:** Y + editor is ready for the native-speaker review once three small fixes are in (section f).

- **What the editor does well:** it reliably fixes spelling and grammar.
- **Where it goes wrong:** about 1 piece in 4 gets "safe" rewrites:
  - a computed verdict changed;
  - a true superlative weakened;
  - hedges turned into certainties;
  - the varied verdict wording flattened back to "įtemptas".

## a) What the editor fixed, and what it missed

**Fixed (good, native-sounding):** "neparuošti namų darbai **kaups**" → "kaupsis" (`matas`); "**beldsis**" → "belsis" and "**nepasitikite**" → "nesutikite" (`ruta`); "vieno **spąsto**" → "vienų spąstų" and "**kažkam**" → "kam nors" (`group_table:seima4`); "artimajam **patys**" → "pati" (`ona`); "seni įpročiai ir popieriai prašysis peržiūrimi" → "senus įpročius ir popierius reikės peržiūrėti" (`ona`); "Mėgstamam pomėgiui" → "Mėgstamam užsiėmimui" and the stray label "Klausimas apmąstyti:" removed (`matas`); "nauji skoniai" → "nauji potyriai" and "laimingiausią ranką" → "lengviausią ranką" (`draugai7`); the motto person fixed to "Drąsiai keiskitės, ramiai rinkitės" (`emily`).

**Missed:**
- "jūsų **trečieji** asmeniniai metai" (`ruta`) → "tretieji". Hunspell flagged it and the editor ignored the finding.
- "švęskite taip, kaip patinka jums **patiems**" (`matas`, singular jūs) → "jums pačiam".
- "paskambinkite tam, su kuriuo **seniai kalbėjotės**" (`tomas`). The meaning is inverted; it should be "seniai nesikalbėjote".
- "Vasaris bus lygus, ypač piniginiams reikalams" (`tomas`): the words don't fit together.
- "smulkios išlaidos lengvai **išsitemps**" (`tomas`) → "išsiplės".
- **The warning-pool line is copied verbatim:** "nevairuokite pavargęs/pavargusi ir neskubėkite kelyje" appears in `gintare`, `tomas` and `lukas`, all three at the same draugai7 table.
- **A shared image inside one family:** Ona's "atverčiate pirmą naujo sąsiuvinio puslapį" and Matas's "tuščią sąsiuvinio puslapį ir naują rašiklį". The overlap check misses paraphrases.

## b) Did the editor make anything worse?

**Dates and best days:** never lost. Concrete dates were sometimes turned into phrases, which is fine:
- "iki spalio 29 d." → "iki spalio pabaigos" (`lukas`);
- April fonas "lapkričio 4 d." → "vėlyvą rudenį", with the date kept in the November fonas (`tomas`).

**Real regressions:**
1. **A computed verdict was changed.** `ruta` July: "Liepa bus **lemtinga**" → "Liepa bus **jausminga**". The brief says "LIEPA – lemtingas".
2. **A true claim was weakened.** `matas` August: "Rugpjūtis bus vienas geriausių jūsų metų mėnesių" (August *is* in his best months) → "Rugpjūtis bus kupinas sėkmės – vienas palankiausių šių metų laikotarpių", which is clumsier and vaguer.
3. **Hedges became certainties**, which risks over-promising and puts conflict at the family table:
   - "gali atnešti smulkių ginčų" → "**atneš** smulkių ginčų" (`family_month:seima4`);
   - "turėtų kur nors išvažiuoti" → "**išvažiuos** kartu";
   - "gali apgaubti lyg rūkas" → "apgaubs";
   - "gali atrodyti ilgesnis" → "atrodys" (`draugai7`).

   The editor seems to read the future-tense rule and the "-tųsi" check as "remove all modality". The research recommends hedging with "gali".
4. **Voice flattened, against the rulebook's "vary the verdict wording":**
   - "Lapkritis pareikalaus daugiau ištvermės" → "Lapkritis **bus įtemptas**";
   - "Spalis pareikalaus daugiau jėgų" → "Spalis bus sunkesnis";
   - "pareikalaus ištvermės" → "varginanti" (`draugai7`).
5. **Worse word choices:** "Paguodos rasite pinigų reikaluose" → "Paguodos rasite **finansuose**" (`ruta`). "piniginiams sprendimams" replaces "finansiniams" in places where the original read better.
6. **Natural conditionals flattened:** "daugiau, nei **norėtumėte**" → "nei norėsite"; "Kurį … **norėtumėte** po metų matyti" → "norite" (`gintare`). The conditional is idiomatic Lithuanian here.
7. **Assigned idiom deleted.** The checker flagged Emily's assigned idiom "laikas – geriausias gydytojas" as an illness topic ("gydytoj-"), so the editor removed it. The idiom pool and the banned list contradict each other.

**About the rising warnings for ona, matas and james.** This is a measurement artifact, not the editor. `bundle_overlap` and `motto_similar` appear only in the final findings, never among the draft findings (they are computed across finished readings). Every warning that rose is one of these two.

## c) Did changes 1–4 take effect?

- **Idioms: yes.**
  - Each reading uses exactly its assigned idiom once.
  - Within each group the idioms are all different: seima4 has gera pradžia / apsišarvuoti / rytas / žodis; draugai7 adds akys bijo / laikas / upeliai.
  - The old repeats are gone: "pinigai mėgsta tylą" now appears 0 times.
  - Matas and Rūta share "žodis – ne žvirblis", but they are never in the same group, so that is fine.
- **Mottos: partly.** The person is now always correct (imperative or infinitive). Near-identical pairs remain in the same group:
  - Ona "Drąsi pradžia, ramus žingsnis" / Matas "Drąsi pradžia, kantrus augimas" (seima4);
  - Gintarė "Mažiau pažadų – daugiau prasmės." / James "Mažiau pažadų, daugiau tvirtų žingsnių" (draugai7).
- **No "geriausia darbo diena" for 65+ or teens: yes.** It is absent from the Ona and Matas briefs, and their best days are "artimiesiems ir svečiams", "namų darbams", "atsiskaitymui".
- **No "d..": yes.** None in any brief.
- **Checker false positives from review 4: fixed.** "aistra" and "you will love" no longer block, and there are no superlative-parser false positives. The new grammar checks work, apart from the spelling false positives below.

## d) Quality against the gold

Y's finals match the gold structure: headline with vocative, glance, overview, areas, 12 uneven months, fonas, ≤3 "why" lines, Geriausia diena, key days, closing question, motto. Length is 988–1,261 words, against about 1,000–1,300.

**Where Y matches or beats the gold:**
- concrete, age-specific scenes;
- correctly handled solemn days;
- one clear thread per person: Tomas "statyti ilgam", Lukas "paleisti".

Examples:
- Ona: "nelipkite ant kopėčių ar kėdės valyti langų"; "jei paskambins „anūkas“ … padėkite ragelį"; "pokalbis prie arbatos sušildys geriau nei radiatorius".
- Matas: "nesiderėkite su savimi: bent pusę užduočių padarykite vos grįžęs".
- Tomas: "Šešiasdešimt dvejų sulauksite per Vėlines, rimties dieną, tad pasisėdėjimą … perkelkite į savaitgalį".

**Where Y is still below the gold:** imagery repeats inside a family (the notebook image in Ona and Matas), the warning pool is copied verbatim, and formula openings ("X bus vienas geriausių metų mėnesių") repeat across a 7-person group table.

**Group and family pieces** are publishable: "Laužkite plotkelę"-level cultural detail, one friction per group, and everyone titled. The editor's hedge removals are the main risk there.

**Not tested in this run:** a baby/infant reading. The family gold (Marius) is not in the fixtures.

## e) Remaining warnings: real or false positive?

| Warning | Verdict |
|---|---|
| `bundle_overlap` reported twice for members in both seima4 and draugai7 | **Noise.** Deduplicate by person pair. |
| Overlaps on formula openings ("liepa bus vienas geriausių metų mėnesių", "13 d. bus sunkiausia metų diena", "Naujųjų metų dieną skirkite artimiesiems") | **Mostly false positives.** Whitelist verdict and superlative formulas, or require 8+ shared words. |
| Overlap "nevairuokite pavargęs ir neskubėkite kelyje" (`lukas`/`tomas`, also in `gintare`) | **Real.** It is the pool text copied verbatim; the pool should be paraphrased. |
| Overlap "tad bent vieną vakarą per savaitę" (`james`/`emily`) | **Real** but minor. |
| `motto_similar` Matas/Ona; James/Gintarė ("Mažiau pažadų…") | **Real.** |
| `motto_similar` "Kas tvirta, tas ilgam" vs "Mažiau pažadų…" | **False positive.** Apart from the stem "tvirt-" in James's motto, nothing is shared. Require a shared content word plus the same structure, or similarity of 0.5 or more. |
| spelling "trečieji" | **Real** ("tretieji"). The editor must act on it. |
| spelling "savanorystės", "užsisklendusi" | **False positives.** Valid words; add them to a custom dictionary. |
| Draft-only spelling "ypu" ("vienu ypu"), "įsižiebti", "palūkuriuoja" | **False positives.** Valid Lithuanian. The editor's rewrites were harmless but unnecessary. |
| Draft-only `banned_topic` "gydytojas" in "laikas – geriausias gydytojas" | **False positive.** It caused the editor to delete the assigned idiom. |
| EN repetition ("best day of the year" ×3–4) and EN fonas `date_budget` | **Real** but minor. EN is not edited, so add an EN editor pass later. |

## f) Ready for the native-speaker review?

**Yes, after three fixes, each about an hour of work:**
1. **Editor prompt guardrails:**
   - never change verdict words, best/worst claims that the brief supports, dates or best days;
   - keep "gali" hedges and idiomatic conditionals (questions, "nei norėtumėte");
   - vary the verdict wording; never collapse to "įtemptas";
   - always act on spelling and grammar findings;
   - add a post-edit diff guard that rejects edits which change a verdict or claim.
2. **Idiom pool vs banned list:** whitelist "geriausias gydytojas" in the illness check (or drop that idiom). Add "savanorystė", "užsisklęsti", "ypu", "įsižiebti" and "palūkuriuoti" to the Hunspell custom dictionary.
3. **Variety across a group:**
   - rewrite the warning pool as topics, not sentences ("vairavimas pavargus"), and tell the model to paraphrase;
   - give each reading in a bundle a code-assigned opening image and motto pattern;
   - deduplicate `bundle_overlap` and whitelist formula openings.

**Which 10 to review.** All are Y + editor, regenerated after the fixes. They cover every age band, both birth-time cases, an English name inside an LT reading, the read-aloud formats and the pieces the editor changed most.
1. `personal:gintare:lt`: compare with the gold.
2. `personal:ona:lt`: 65+.
3. `personal:matas:lt`: teen.
4. `personal:tomas:lt`: no birth time; birthday on Vėlinės.
5. `personal:ruta:lt`: the verdict and "trečieji" regressions.
6. `personal:lukas:lt`: no birth time, adult male.
7. `personal:emily:lt`: English name in an LT reading; idiom deleted.
8. `group_table:seima4:lt`: read aloud at Kūčios.
9. `family_month:seima4:1:lt`: the hedges-to-certainties problem; 9% of words changed.
10. `group_table:draugai7:lt` with `pair_connections` and `superlatives` for draugai7: the 7-person table, as one bundle.

Add an infant/family reading (the Tadas–Rasa–Marius fixture) to the eval before launch, since that format has not been machine-tested.

**Cost and latency.** With the editor, an LT personal page costs about $0.43–0.48 and takes 150–175 s, against about $0.28 and 120 s for the draft alone. That is fine for asynchronous email.
