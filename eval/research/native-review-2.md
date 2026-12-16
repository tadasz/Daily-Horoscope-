# Native Lithuanian review 2: 2027 bundle (run 2026-12-14T22-18-05)

Source: `eval/out/2026-12-14T22-18-05/native-review.md`. It holds 8 personal readings (Gintarė, Ona, Matas, Tomas, Rūta, Lukas, Emily, Marius), a family table of 4 with its January, and a friends table of 7 with pairs, titles and January.

Standard: `eval/gold/lt-style-notes.md` and the approved `eval/gold/family/tadas-2027-full.md`. Dates and astrology were not checked.

Severity:
- **must-fix**: wrong Lithuanian, wrong meaning, or broken format the reader sees.
- **should-fix**: unnatural, a calque, or a repetition a careful reader notices.
- **taste**: an editor's preference.

---

## 0. Verdict in one paragraph

The month texts are good. In most places they read like an experienced Lithuanian columnist rather than a translation. There are proverbs used in the right place („rytas už vakarą protingesnis“, „akys bijo, rankos daro“, „žodis – ne žvirblis“), real local hooks (Valstybės diena, Žolinė, Motinos diena, Vėlinės, Kūčios), concrete advice for each age (a phone-scam warning for Ona, a warm-up before sport for Matas, a nap-time birthday for Marius), and the "ne X, o Y" tic is nearly gone (2 real uses in 12,000 words). „sulaukti“ + genitive is used correctly all 24 times. Gender agreement is clean for all feminine readers (Gintarė, Ona, Rūta, Emily) and all masculine ones, and there are no slips into "tu".

**It is not ready for customers yet.** The problems are mostly systemic rather than sentence-level:
1. ISO dates appear in reader text 154 times („2027-08-30 – …“).
2. The broken „Trumpai“ line and a duplicated „Jūsų 2027-ieji.“ heading.
3. The friends table calls itself a family throughout.
4. Gintarė, Tomas and Ona read near-verbatim sentences in both tables and in their personal readings.
5. A bundle-wide sameness of frame: every reading opens with a question or image and closes with „Į 2028-uosius įžengsite… Kurį vieną…?“, „ramus ir lygus“ appears 12 times, „pareikalaus ištvermės“ 12 times.

There are also about 15 sentence-level grammar or meaning errors. The editor pass changed only 0–7% of words and caught none of the above.

**Score for "sounds native": 7.5/10** for the month bodies and 5/10 for the bundle as delivered.

---

## 1. Errors

### 1.0 Systemic issues (all readings; fix in code or prompt)

| # | Fragment | Correction | Type | Severity |
|---|---|---|---|---|
| S1 | „*Geriausia diena:* 2027-01-01 – …“, „Darbui: 2027-08-30 – …“ (154 ISO dates in reader text) | „*Geriausia diena:* sausio 1 d. – …“ | date format | **must-fix** |
| S2 | „**Trumpai:** metų žodis – Nauja pradžia; stipriausia – Meilė ir artimieji; atsargiau – Sausį ir gruodį – su pinigais ir pažadais.“ (all 8) | „**Trumpai:** metų žodis – nauja pradžia; stipriausia sritis – meilė ir artimieji; atsargiau – sausį ir gruodį, su pinigais ir pažadais.“ Lowercase after the dash, one dash per item. Better still, use the Tadas list format. | punctuation / capitals | **must-fix** |
| S3 | Lukas, Emily: „**Jūsų 2027-ieji.** Jūsų 2027-ieji. Ar …“ | Delete the second „Jūsų 2027-ieji.“ | duplication | **must-fix** |
| S4 | Geriausia diena / Svarbiausios dienos: „2027-10-06 – geriausia metų diena – artimiesiems…“, „– atlyginimui, sutartims ir pinigams – geriausia metų diena“ (about 12 times) | „spalio 6 d. – palankiausia metų diena artimiesiems ir pinigų sprendimams“. No „geriausia“ inside a „Geriausia diena“ line, and one dash. | tautology / punctuation | should-fix |
| S5 | „*Kodėl:* … toks laikotarpis **nutinka** kartą ar du per gyvenimą“ (Matas, Rūta, Lukas, plus 2 more) | „toks laikotarpis **pasitaiko** …“. A period does not "nutikti". | collocation | should-fix |
| S6 | „kas 7 metus“, „kas 20 metų“, „per 12 metų“ (Emily, Rūta) vs „kas septynerius metus“ elsewhere | Words: „kas septynerius metus“, „kas dvidešimt metų“, „kartą per dvylika metų“ | numerals | should-fix |
| S7 | „**šiuo metu**“ + future verb (Gintarė lapkritis, Rūta liepa, Lukas birželis) | „**tuo metu**“ | tense / deixis | should-fix |
| S8 | „pradėti naują judėjimo / sporto / miego **įprotį**“ (Gintarė ×2, Matas ×2, Lukas ×2, Emily ×2), „naujai judėjimo **rutinai**“ (Lukas) | „pradėti reguliariai judėti / sportuoti“, „nusistatyti miego režimą“, „grįžti prie treniruočių“. "Start a new habit" is a calque, and *rutina* is an anglicism. | calque | should-fix |
| S9 | *Ilgesnis fonas* packed with 2–4 periods and their end dates (Ona sausis, Matas sausis, Lukas sausis/rugpjūtis, Emily sausis) | One period, one end date, at most about 35 words. Move the rest to the month where it starts. | style (data dump) | should-fix |
| S10 | Section heading „Darbas ir pinigai“ for Matas (school) and Marius (play) | Matas: „Mokslai ir pomėgiai“. Marius: „Žaidimai ir atradimai“ (and „Artimieji ir svečiai“, „Miegas ir savijauta“). | wrong frame | **must-fix** (Marius), should-fix (Matas) |
| S11 | Heading punctuation: Gintarė's heading ends with a period, the others do not | No final period | consistency | taste |

### 1.1 Gintarė (58, feminine)

| # | Fragment | Correction | Type | Severity |
|---|---|---|---|---|
| G1 | „Pavasaris taps metų **bandymu**“ | „metų **išbandymu**“. *Bandymas* means "an attempt". | word sense | **must-fix** |
| G2 | „su pinigais būkite santūri – piniginė **dar atsigaus** po sausio“ | „piniginė **dar nebus atsigavusi** po sausio“. As written the meaning is reversed. | meaning | **must-fix** |
| G3 | „Apie birželio 25 d. **sutarkite tai**, kas turi tarnauti ilgai“ | „**susitarkite dėl to**, kas turi tarnauti ilgai“. This is the same error as in the Tadas review. | government | **must-fix** |
| G4 | „Jupiteris … kurstys norą augti ir rodytis – **tokių metų būna kas trejus ar ketverius metus**“ | „… – toks laikotarpis pasikartoja kas trejus ketverius metus“ | grammar / logic | **must-fix** |
| G5 | Heading „šiemet pradėsite naują ratą – ir jis **laikysis tvirtai**.“ | „2027-aisiais pradėsite naują ratą – ir jis bus tvirtas“ (and no period) | collocation | should-fix |
| G6 | „Žiema bus kiek **triukšminga**: norėsis daugiau, nei leis piniginė“ | „Žiema bus **išlaidi**: …“ | word choice | should-fix |
| G7 | „Pinigai labiau **kliuvinės** žiemą“ | „Su pinigais keblumų daugiau bus žiemą“ | word choice | should-fix |
| G8 | „tinkamas metas **susitvarkyti, kas** jau pradėta“ | „**užbaigti tai, kas** jau pradėta“ | verb choice | should-fix |
| G9 | „Kovą saugokite nugarą, o lapkritį – **šilumą ir miegą**: … kai kūnas **prašys tausoti**“ | „o lapkritį pasirūpinkite šiluma ir miegu: … kai kūną reikės tausoti“ | collocation / missing object | should-fix |
| G10 | „bet jėgos **seks** greičiau, nei tikėsitės“ | „bet jėgų **ims mažėti** greičiau…“. *Seks* reads as "will follow". | ambiguity | should-fix |
| G11 | „pirmai treniruotei“ | „pirmajai treniruotei“ | definite adjective | should-fix |
| G12 | „Mėnesio gale **noras visko daugiau** nuslūgs“ | „noras turėti visko daugiau nuslūgs“ | word order | should-fix |
| G13 | „**leiskite sau tylą** ir prisiminimus“ | „skirkite laiko tylai ir prisiminimams“ | calque | should-fix |
| G14 | „nors artimieji jus **lydės šiltai**“ | „nors artimieji bus šalia“ | collocation | taste |
| G15 | „ramus ir **subalansuotas**“ | „ramus ir darnus“ | anglicism | taste |
| G16 | „Į 2028-uosius įžengsite **nešina** dviem dalykais“ | „Į 2028-uosius žengsite su dviem dalykais“ | style | taste |

Checked and correct: „užuot vaikytis kiekio“ (*užuot* + infinitive is standard), „prieš sutikdama“, „Sulauksite penkiasdešimt devynerių“.

### 1.2 Ona (76, feminine)

| # | Fragment | Correction | Type | Severity |
|---|---|---|---|---|
| O1 | „dosnumas svečiams lengvai virsta išlaidomis, **kurių vėliau pasigesite**“ | „… išlaidomis, **dėl kurių vėliau gailėsitės**“. You miss the money, not the spending. | meaning | **must-fix** |
| O2 | „Ar **prisimenate jausmą, kai** pavasarį …“ | This is the same opener as Gintarė's „Ar pamenate jausmą, kai…“, and both are at the same table. Change one, e.g. start with the image: „Pavasarį, kai pirmą kartą atveriate langą po ilgos žiemos, …“. | repetition | **must-fix** |
| O3 | „popieriai ir susitarimai **reikalaus peržiūros**“ | „teks peržiūrėti dokumentus ir susitarimus“ | bureaucratese | should-fix |
| O4 | Sausio fonas: „senos **tvarkos** … nebetinka …; be to, … truks kantrybės metas **pinigų ir vertybių klausimais**“ | „senoji tvarka … nebetinka“. Split the sentence and drop „klausimais“: „…kantrybės pareikalaus pinigai“. | grammar / bureaucratese | should-fix |
| O5 | „padės **nuotaikai prasiblaivyti**“ | „pakels nuotaiką“ | collocation | should-fix |
| O6 | „atslūgs **piniginė įtampa**“ | „atslūgs įtampa dėl pinigų“ | ambiguity | should-fix |
| O7 | „priimkite pagalbą, kai ją **siūlo**“ | „kai ją **siūlys**“ | tense | should-fix |
| O8 | „Vienintelė niūresnė **vieta** – gegužės 13 d.“ | „Vienintelė niūresnė **diena**“ | word choice | should-fix |
| O9 | „Tinka sėti tai, ką norėsite skinti“ | „Metas sėti tai, …“. It also repeats Gintarė's and Matas's „metas sėti“. | style / repetition | should-fix |
| O10 | „Senųjų metų vakarą pasitiksite **lengvesne širdimi**“ + „Į 2028-uosius įžengsite **lengvesne širdimi**“ | Keep one | repetition | should-fix |
| O11 | „paklauskite savęs: ką šiemet pradėjau, kuo norėčiau džiaugtis dar ilgai?“ | „… ką šiemet pradėjau **ir** kuo norėčiau džiaugtis dar ilgai?“ | syntax | should-fix |
| O12 | „Gegužę … tegul ta diena būna jauki, **be didelio šurmulio**“ vs Gintarė „gimtadienį švęskite jaukiai, **be didelio šurmulio**“ | Vary one: „tegul ta diena būna tyli ir šilta“ | repetition | should-fix |
| O13 | „pasikvieskite artimuosius **šiltai arbatai**“ | „pasikvieskite artimuosius arbatos“ | idiom | taste |

### 1.3 Matas (16, masculine)

| # | Fragment | Correction | Type | Severity |
|---|---|---|---|---|
| M1 | „Liepa bus įtempta, nors ir **dosni progų**“ | „nors ir **dosni progomis**“ / „nors progų netrūks“ | case | **must-fix** |
| M2 | „**Nuo** liepos 12 d. **iki** rugpjūčio 24 d. **prasidės** augimo metas“ | „Liepos 12 d. prasidės augimo metas ir truks iki rugpjūčio 24 d.“ | grammar | **must-fix** |
| M3 | „šiemet **pasėti daigai** … ims augti“ | „šiemet pasėtos sėklos …“ / „pasodinti daigai“ | word sense | **must-fix** |
| M4 | „Jūsų 2027-ieji bus lyg **naujas sąsiuvinis**“ | This is Gintarė's image (same family table), and the notebook comes back in Matas's table tip. Change it, e.g. „lyg nauja žaidimo trasa: pirmas lygis jau atrakintas“. | repetition | **must-fix** |
| M5 | Register: „Matai, … drąsiai pro jas eikite“, „nesėdėkite iki paryčių“ | „Jūs“ to a 16-year-old reads like a school letter. This is a decision for the founder (see §6). | register | should-fix |
| M6 | Sausio fonas: „Nuo praėjusio rudens kiti jus **matys lyg pro vandens atspindį**“ | „Nuo praėjusio rudens kiti jus **mato** lyg vandens atspindyje“. Also cut the fonas to one period. | tense / mixed image | should-fix |
| M7 | „vasario 2 d. **drąsiai imkitės** sunkiausio kontrolinio“ | „jei vasario 2 d. laukia kontrolinis ar pristatymas, sėkmė bus jūsų pusėje“. A pupil does not pick the test date. | logic | should-fix |
| M8 | „išsikelkite ilgesnį tikslą – …, – **jis prigis**“ | „… – **toks įprotis** prigis“. A goal does not "take root". | collocation | should-fix |
| M9 | „grįš **pavasarį pažinti** nuovargis“ | „vėl grįš jau pavasarį patirtas nuovargis“ (same as the Tadas review) | ambiguity | should-fix |
| M10 | „susitikimas su draugais suteiks jėgų – **laikykitės jų** visą rudenį“ | „… – laikykitės draugų visą rudenį“ (as written, *jų* can mean the strength) | ambiguity | should-fix |
| M11 | „Gruodžio 9 d. susitikite su draugais**,** juokas grąžins jėgas“ | „… su draugais **–** juokas grąžins jėgas“ | punctuation (comma splice) | should-fix |
| M12 | „kiekvienas šių metų žingsnis taps atrama **kitiems**“ | „… atrama tolesniems žingsniams“ | ambiguity | should-fix |
| M13 | „saugokite miegą“ | „nepaaukokite miego“ | collocation | taste |
| M14 | „kai kas, kas atrodė svarbu“ | „tai, kas atrodė svarbu“ | style | taste |

### 1.4 Tomas (masculine, turns 62)

| # | Fragment | Correction | Type | Severity |
|---|---|---|---|---|
| T1 | „Žiema bus **dosni progoms**“ | „Žiemą progų netrūks“ | case | **must-fix** |
| T2 | „Jupiteris … viską išpūs – **tokių metų būna kas trejus ar ketverius metus**“ (word for word Gintarė's) | „… – toks laikotarpis pasikartoja kas trejus ketverius metus“ | grammar / repetition | **must-fix** |
| T3 | „tad tuomet daugiau klausykitės nei aiškinkite“ | „daugiau klausykitės, nei aiškinkite“ | punctuation | should-fix |
| T4 | „Sunkiausias **jėgų atžvilgiu** bus laikotarpis …“ | „Daugiausia jėgų pareikalaus laikotarpis nuo birželio iki spalio“ | bureaucratese | should-fix |
| T5 | „atsakykite „pagalvosiu““ (rugpjūtis) | The same advice appears in Gintarė (balandis), Rūta and Lukas, which is 4 people at the same friends table. Vary it: „prašykite laiko apsvarstyti“. | repetition | should-fix |
| T6 | „būkite atsargesnis – … tad turėkite **atsargą**“ | „… tad turėkite pinigų rezervą“ | repetition | taste |
| T7 | „Vasaros sumanymai **įgaus aiškią formą**“ | „Vasaros sumanymai įgis aiškius kontūrus“ | calque | taste |
| T8 | „palankus **piniginiams** reikalams“ | „pinigų reikalams“ | word choice | taste |
| T9 | The *tvirt-* / *pagrindas* / *statyti* image runs through his heading, metų žodis, balandis, Į 2028-uosius, the motto and both tables (see §2) | Keep it in the heading and one month | repetition | should-fix |

### 1.5 Rūta (33, feminine)

| # | Fragment | Correction | Type | Severity |
|---|---|---|---|---|
| R1 | „Rugsėjo 11 d. nesiaiškinkite santykių žinutėmis …: **žodis – ne žvirblis, o parašytas sakinys išliks ilgam**. … **akis į akį**“ | The proverb is also in Matas's reading, and the whole piece of advice is in Emily's birželis (same friends table). Keep it in Matas only, and write it differently for Emily and Rūta. | repetition | **must-fix** |
| R2 | „**namuose ir viduje** kažkas pradės judėti“ | „namuose ir širdyje kažkas ims judėti“ | word choice | should-fix |
| R3 | „teks **pristabdyti pažadus**“ | „teks susilaikyti nuo pažadų“ | collocation | should-fix |
| R4 | „atidėti dalį **santaupų**“ | „atidėti dalį **pajamų**“ (savings are already put aside) | word sense | should-fix |
| R5 | „gali **įkvėpti naujiems sumanymams**“ | „gali įkvėpti naujų sumanymų“ | government | should-fix |
| R6 | „**neimkite** papildomų užduočių“ | „**nesiimkite** papildomų užduočių“ (Emily has the same) | verb choice | should-fix |
| R7 | „Darbe **būsite matoma** ir vertinama“ | „Darbe jus pastebės ir įvertins“ | calque ("visible") | should-fix |
| R8 | „ko **vertas jūsų laikas** ir kur einate“ | „kam verta skirti laiką ir kur link einate“ | collocation | should-fix |
| R9 | Svarbiausios dienos: „birželio 27 – Geriausia metų diena pinigų planams“, while birželio 13 is „geriausia jūsų metų diena“ | Only one day may be called the year's best | consistency | should-fix |
| R10 | „dauguma daiktų **taps** nebereikalingi“ | „… **pasirodys** nebereikalingi“ | word choice | taste |

### 1.6 Lukas (turns 37, masculine)

| # | Fragment | Correction | Type | Severity |
|---|---|---|---|---|
| L1 | „Ar pastebėjote, kad … tapo per ankšti, **lyg praėjusios žiemos batai**? … nusiauti“ | Emily has the same image („senas paltas tapo ankštas… nusivilksite“) at the same friends table. Change one. | repetition | **must-fix** |
| L2 | „sutartys ir susitarimai, **pasiekti** tuo metu“ | „… **sudaryti** tuo metu“ | collocation | should-fix |
| L3 | „atsivers **progos su pinigais**“ | „atsivers progų užsidirbti“ | calque | should-fix |
| L4 | „jums **prasideda** devintieji asmeniniai metai“ | „prasidės“ | tense | should-fix |
| L5 | Sausio fonas: „… iki gruodžio pradžios**; o** nuo sausio pabaigos …“ | Make it two sentences, and cut the fonas to one period | punctuation / overload | should-fix |
| L6 | „vasarą **sudėti pamatai** … ims **duoti vaisių**“ | „ant vasarą sudėtų pamatų ims kilti sienos“, or „vasarą pasėta ims duoti vaisių“ | mixed metaphor | should-fix |
| L7 | „Gegužė pareikalaus ištvermės, ypač **piniginės**“ | „ypač piniginei“ | idiom | taste |
| L8 | „**sąmoningai** skirkite jiems vakarus“ | „būtinai skirkite“ | calque | taste |
| L9 | „pajusite, kad daug kas **atsistojo** į savo vietas“ | „… kad daug kas stojo į savo vietas“ | tense / idiom | taste |

### 1.7 Emily (lives in London, turns 40, feminine)

| # | Fragment | Correction | Type | Severity |
|---|---|---|---|---|
| E1 | „Sausio 11 d. **pasirinkite** svarbiausiam pokalbiui su vadovu“ | „Sausio 11-ąją **skirkite** svarbiausiam pokalbiui su vadovu“ | missing object | **must-fix** |
| E2 | „senas paltas tapo ankštas“ (repeats Lukas's image) and the birželis texting advice (repeats Rūta's) | See L1 and R1 | repetition | **must-fix** |
| E3 | Sausio fonas: four periods with six dates („Sausio 5 d. baigsis …, o nuo sausio 23 d. iki rugsėjo 12 d. vyks …, kurios metų gale sugrįš. Nuo sausio 24 d. … iki 2028 m. vasario 21 d.“) | Keep the „rūkas“ sentence only; move the rest | data dump | should-fix |
| E4 | „Kai mintys **aptems**“ | „Kai mintys ims painiotis“ | word choice | should-fix |
| E5 | „tinka **naujai sporto pradžiai**“ (twice, also in Geriausia diena) | „tinka pradėti sportuoti“ | calque | should-fix |
| E6 | „tinka **atsidėti santaupų**“ | „tinka atsidėti pinigų“ | word sense | should-fix |
| E7 | „**kas 7 metus**“ | „kas septynerius metus“ | numerals | should-fix |
| E8 | „Jėgų turėsite daugiau, nei **tikėjotės** po jubiliejaus šurmulio“ | „nei tikėsitės“ | tense | taste |
| E9 | London: the reading keeps only Kūčios and Velykos hooks, with no euros and no LT state holidays. That is good. The friends-table pair texts, however, put her at Gintarė's sink and in Lukas's doorway (see F12). | – | localisation | (see F12) |

### 1.8 Marius (baby, to parents): language

| # | Fragment | Correction | Type | Severity |
|---|---|---|---|---|
| B1 | Heading „**Mariau**, pasaulis šiemet taps didesnis …“ (addressed to the baby, while the rest speaks to the parents) | „Mariaus 2027-ieji: pasaulis taps didesnis, o kiekviena diena – mažu atradimu“ | voice | should-fix |
| B2 | „Metus pradės pirmasis gimtadienis, o po jo **laukia** šilta žiema“ | „… **lauks** …“ | tense | should-fix |
| B3 | „birželį dienos tvarka gali **pasvirti**“ | „… gali išsiderinti“ | word choice | should-fix |
| B4 | „Kokį vieną mažą šeimos įprotį **norėtumėte, kad Marius prisimintų** užaugęs?“ | „Kokį mažą šeimos įprotį norėtumėte perduoti Mariui, kad jį prisimintų užaugęs?“ | syntax | should-fix |
| B5 | Svarbiausios dienos labelled „Sau“ / „Širdžiai“ | „Išvykoms“, „Šventėms“, „Ramybei“ | frame | should-fix |
| B6 | „ten, kur Marius **dar nebuvo**“ | „ten, kur Marius dar nėra buvęs“ | aspect | taste |
| B7 | „Rugpjūtis bus **įtemptesnis**.“ (no comparison point) | „Rugpjūtis bus įtemptas.“ | style | taste |
| B8 | „Per Jonines jis neturėtų **budėti** su suaugusiaisiais“ | „Per Jonines nelaikykite jo iki vėlumos“ | word choice | taste |

### 1.9 Family table (9a) and family January (9b)

| # | Fragment | Correction | Type | Severity |
|---|---|---|---|---|
| F1 | Gintarė: „jūsų metai primins **brandos egzaminą** …“ + „**Atsakomybės padaugės, ir jūs ją nešite oriai**“ | The same image and sentence are in the friends table, and the image is also in her personal balandis. Rewrite one table. | repetition | **must-fix** |
| F2 | Tomas: „**Lapkritį sulauksite šešiasdešimt dvejų, tačiau tas mėnuo pareikalaus ištvermės**“ + „Gruodis atlygins už viską“ | The same sentences are in the friends table | repetition | **must-fix** |
| F3 | Ona: „**Gegužę sulauksite septyniasdešimt šešerių, o birželio 8 d.** …“ + „Vasaris pareikalaus …“ | The same sentences are in the friends table | repetition | **must-fix** |
| F4 | 9b: „**Nuo sausio 10 d. iki balandžio 1 d. didesni šeimos sumanymai judės lėčiau, kai ką teks perdaryti**“ | Nearly the same sentence is in 10d (friends January) | repetition | **must-fix** |
| F5 | „kiekvienas **išgirsite** kai ką savo“ | „kiekvienas iš jūsų išgirs kai ką apie save“ | agreement | should-fix |
| F6 | „jūsų žodis šeimoje **sveria** daugiau“ | „… **svers** daugiau“ | tense | should-fix |
| F7 | „**Rinkitės svarbiausia**, o kita palaukti tikrai galės“ | „Rinkitės tai, kas svarbiausia, …“ | grammar | should-fix |
| F8 | Matas: „Svajotojas, pasukantis **į naują kelią**“ | „… pasukantis nauju keliu“ | government | should-fix |
| F9 | Matas: „įsigykite **sąsiuvinį** svajonėms“ | This is the third notebook. Use „telefone susikurkite svajonių sąrašą“. | repetition | should-fix |
| F10 | 9b: „**trys iš jūsų** pasitiks su gera nuotaika – Gintarė, Tomas ir Matas“ | It leaves the 76-year-old grandmother out, read aloud at her own table. Say something kind about Ona too, or drop the count. | tone | should-fix |
| F11 | „plotkelės laužiamos“ | „kalėdaičiai laužiami“ (*plotkelės* is regional) | word choice | taste |
| F12 | Matas motto „Svajokite drąsiai, **eikite žingsniu**“ | „… eikite žingsnis po žingsnio“ (this also repeats his personal motto) | idiom | taste |
| F13 | 9b: „jis **atsiveš** smalsumo“ | „jis atsineš smalsumo“ | word choice | taste |

### 1.10 Friends table (10a–10d)

| # | Fragment | Correction | Type | Severity |
|---|---|---|---|---|
| D1 | Every title is „**Šeimos** švyturys / finansų ministrė / statybininkas / nuotykių ieškotoja / vairininkas / jubiliatė / tyrinėtojas“; 10c „**Šeimos** tvirtoji atrama“; 10d „Sausis jūsų **šeimai**“; Ona „Šeima mokysis iš jūsų“ | Replace with „Kompanijos …“ or drop it („Ona – švyturys, kuris…“). In 10d: „Sausis jums visiems“. | wrong frame | **must-fix** |
| D2 | 10d: „**Gintarei** šis mėnuo pareikalaus ištvermės“ | „**Iš Gintarės** šis mėnuo pareikalaus ištvermės“ | government | **must-fix** |
| D3 | 10c Rūta: „žengsite pro **kiekvienas jų**“ (*durys* has no singular) | „žengsite pro visas“ | grammar | **must-fix** |
| D4 | James: „nauja Kūčių tradicija – iš pradžių keista, vėliau **nebeįsivaizduojama**“ | „… vėliau be jos nebeįsivaizduosite Kūčių“. As written it means "unimaginable". | meaning | **must-fix** |
| D5 | Intro: „Kol žvakės dar dega, o kūčiukai dar nespėjo dingti … Klausykitės atidžiai“ | This echoes the family intro (žvakės, kūčiukai, „Klausykitės atidžiai“), which Gintarė, Tomas and Ona hear twice. Rewrite. | repetition | **must-fix** |
| D6 | 10b: „Emily ir Gintarė ginčysis … kieno eilė **plauti indus**“; „Lukas … ateis su **termosu**“ | Emily lives in London. Use remote or visit scenes („per vaizdo skambutį“, „kai Emily atskris per Kalėdas“). | localisation | should-fix |
| D7 | 10c titles contradict the readings: Tomas „Metų **lagaminų karalius**“ (his year is home and building), Gintarė „Sėkmė … lydės **kiekvieną** jūsų žingsnį“ (her year is an exam), Emily „tvirtoji atrama“ (her year is change and a jubilee) | Build each title from that person's personal reading | consistency | should-fix |
| D8 | 10b: „Patarimas: pirmiausia **išpakuoti** dovanas“; „planą **patvirtinti** abiem“ | „išpakuokite“, „patvirtinkite“ | mood | should-fix |
| D9 | 10b: „James **nešios žemes**“ | „James neš žemę“ | number | should-fix |
| D10 | 10c Ona: „Jūsų namų durys šiemet **nesivers tuščiai**“ | „Jūsų namų durys šiemet retai bus uždarytos“ | idiom | should-fix |
| D11 | Lukas motto „Posūkis – **tai** naujas kelias“ | „Posūkis – naujas kelias“ (*tai* used as a copula is a Russianism) | grammar | should-fix |
| D12 | Gintarė: „Šeimos finansų ministrė **su sparnais**“ | „Kompanijos finansų ministrė“ | odd image | should-fix |
| D13 | James motto „Pokyčiai – naujos **durys**“ | „durys“ appears 7 times in the bundle (Ona, Matas, Emily, Rūta's title, James) | repetition | should-fix |
| D14 | Lukas: „**klausykite** savo savijautos“ | „atsižvelkite į savijautą“ | collocation | taste |
| D15 | „kūčiukai **dar** nespėjo“ after „žvakės **dar** dega“ | Drop one „dar“ | repetition | taste |

---

## 2. Repetition across the bundle

**Who reads what.**
- Gintarė, Tomas and Ona each read their own reading, the family table, family January, the friends table and friends January, plus each other's texts at both tables.
- Matas sits at the family table.
- Rūta, Lukas and Emily (and James) sit at the friends table with Gintarė, Tomas and Ona.

### 2a. Verbatim or near-verbatim sentences (must-fix)

| What | Where |
|---|---|
| „Atsakomybės padaugės, ir jūs ją nešite oriai“ | Gintarė: family table + friends table |
| „Lapkritį sulauksite šešiasdešimt dvejų, tačiau tas mėnuo pareikalaus ištvermės“ + „Gruodis (viską) atlygins“ | Tomas: family table + friends table |
| „Gegužę sulauksite septyniasdešimt šešerių, o birželio 8 d. …“ + „Vasaris pareikalaus …“ | Ona: family table + friends table |
| „Nuo sausio 10 d. iki balandžio 1 d. didesni … sumanymai judės lėčiau, kai ką teks perdaryti / taisyti iš naujo“ | Family January + friends January |
| „Jupiteris, sėkmės ir augimo planeta, … – tokių metų būna kas trejus ar ketverius metus“ | Gintarė lapkritis + Tomas spalis |
| Table intros: žvakės + kūčiukai + „Klausykitės atidžiai“ | Family intro + friends intro |
| „švęskite jaukiai, be didelio šurmulio“ / „tegul ta diena būna jauki, be didelio šurmulio“ | Gintarė kovas + Ona gegužė |

### 2b. Shared images and advice (should-fix)

| Image or phrase | Count | Where (★ = in front of Gintarė, Tomas or Ona) |
|---|---|---|
| Exam („brandos egzaminas“ / „mokyklinis egzaminas“) | 3 | ★Gintarė personal balandis, ★family table, ★friends table |
| Notebook („švarus sąsiuvinio puslapis“, „naujas sąsiuvinis“, „sąsiuvinis svajonėms“) | 3 | ★Gintarė, ★Matas personal, ★Matas family tip |
| Sowing („metas sėti, ne pjauti“, „Tinka sėti“, „metas sėti“, „pasėti sumanymai sudygs“, „pasėti daigai“) | 5 | ★Gintarė, ★Ona, ★Matas, ★Gintarė's title, Matas |
| Building / foundations (*tvirt-* 35 times in the bundle) | 7+ | Tomas: heading, metų žodis, motto „Statykite lėtai, statykite ilgam“, family title and motto „Kas sukalta tvirtai, tas stovi“, friends title „kas pastatyta, tas stovės“ and motto „Tvirtai, lėtai, ilgam“; ★Gintarė motto „Pradėti drąsiai, **statyti tvirtai**“ and birželis „tvirto pamato laikotarpis“ |
| „Ar pamenate / prisimenate jausmą, kai…“ | 2 | ★Gintarė, ★Ona (identical opener) |
| Clothes grown too tight (batai / paltas) | 2 | Lukas, Emily (same friends table) |
| „atsakykite „pagalvosiu““ | 4 | ★Gintarė, ★Tomas, Rūta, Lukas, all at the friends table |
| „palaukite parą / atidėkite parai“ | 4 | ★Gintarė, ★Tomas, Rūta, Lukas |
| „žodis – ne žvirblis“ + texting advice and „akis į akį“ | 2 + 3 | Matas, Rūta; Rūta, Emily, Matas |
| „Jūsų žodis turės svorio / sveria“ | 3 | ★Gintarė birželis, ★Gintarė family table, Lukas vasaris |
| Doors („atvers (naujas) duris“, „naujos durys“) | 7 | ★Ona heading, ★Matas heading, Emily, Rūta's title, James and others |

### 2c. Frame sameness (should-fix)

- **Openers:** 4 of 7 adult readings open „Jūsų 2027-ieji“ with a rhetorical question („Ar pamenate…“, „Ar prisimenate…“, „Ar pastebėjote…“, „Ar jaučiate…“). The other 3 use „prasidės lyg / kaip …“.
- **Closing paragraph:** all 7 adults get „Į 2028-uosius įžengsite …“, and Marius gets „žengs“.
- **Closing question:** 4 readings use „Kurį (kurią, kokį) vieną … ?“.
- **Month verdicts:** „ramus ir lygus / rami ir lygi“ 12 times; „pareikalaus ištvermės“ 12; „vienas šviesiausių metų mėnesių“ 6+; „leiskite sau“ 8; „seniai atidėliojote“ 7; „atrama“ 12; „šiemet“ 23.
- **Mottos:** „drąsiai“ appears in 5 of 17 mottos (Gintarė, Matas ×2, Rūta, Emily). Rūta's „Keiskitės drąsiai, kalbėkite atvirai“ and Emily's „Drąsiai keiskitės, ramiai rinkitės“, at the same table, are near twins.
- **Birthdays:** the formula („švęskite jaukiai / taip, kaip patinka jums / su tais, kurie jus tikrai …“) repeats in 6 readings.

---

## 3. Natural voice

**Overall.** In the month bodies this is close to Palmira level. The sentences are short, the tense is future, the advice is concrete, the proverbs and calendar hooks sit in the right places, and the warnings are real. The machine shows in four places:
1. **The frame:** the question opener, „Į 2028-uosius įžengsite“, the „Kurį vieną…?“ closing, and the motto.
2. **The fonas lines:** data dumps with up to six dates.
3. **Labels and lists:** ISO dates, capitals, double dashes.
4. **Group pieces:** these are assembled from the same personal facts and so echo one another.

A Lithuanian reader of one reading would not suspect a machine. A family comparing readings at Kūčios would notice in minutes.

### 5 best passages (keep as style examples)

1. Ona, vasaris: „Jei paskambins nepažįstamasis ir ragins skubiai pervesti pinigus ar pasakyti kodą, padėkite ragelį ir pati paskambinkite artimiesiems.“ It is concrete, protective, right for her age, and in perfect Lithuanian.
2. Matas, sausis: „žodis – ne žvirblis, o ekrano nuotrauka išliks ilgiau už jūsų nuotaiką.“ An old proverb is updated for a teenager. (Keep it only here.)
3. Emily, gruodis: „Kūčių stalas neturi būti tobulas, kad būtų šiltas.“
4. Tomas, lapkritis: „Gimtadienis sutaps su Vėlinėmis: sulauksite šešiasdešimt dvejų tyliai, artimųjų rate, o pasisėdėjimą galite nukelti vėlesnei savaitei.“ This is tactful and local. A close runner-up is „Pinigų srityje progų netrūks, bet energijos pritrūks.“
5. Marius, sausis: „Šventę rengkite trumpą ir jaukią, pritaikykite ją prie jo miego laiko, kad jubiliatas nepavargtų dar neišvydęs torto.“

Honourable mentions:
- Ona: „Kovas bus šiltesnis, nei atrodys pro langą“; „obuolių pyragas sutelks geriau už ilgas kalbas“; „rytas už vakarą protingesnis“.
- Lukas: „akys bijo, rankos daro“; „trumpa treniruotė bus naudingesnė nei savaitė, praleista su perkrautais raumenimis“.
- Matas: „namų užduotys kaupsis kaip sniegas ant palangės“; „nauja medžiaga gulsis į galvą“.
- Gintarė: „Spalis bus dviejų spalvų“; „krepšelis tarsi prisipildys pats“; „darbų sąrašai ilgės greičiau nei dienos“.
- Tomas (family table): „Vienas kranas per savaitę – irgi didvyriškumas“.
- Marius: „išmoksite skaityti jo nuotaikas kaip orų prognozę“.

### 5 worst passages

1. **The „Trumpai“ line and the ISO-dated lists** (every reading): „atsargiau – Sausį ir gruodį – su pinigais ir pažadais.“ and „Širdžiai: 2027-10-06 – Geriausia metų diena“. They look like a database export.
2. **Emily, sausio fonas:** „Sausio 5 d. baigsis nuo pernai lapkričio besitęsęs kantrybės išbandymas, o nuo sausio 23 d. iki rugsėjo 12 d. vyks gilios, bet sklandžios permainos, kurios metų gale sugrįš. Nuo sausio 24 d. jus lydės lyg rūkas …; jis išsisklaidys tik 2028 m. vasario 21 d.“ It is unreadable.
3. **Gintarė and Tomas:** „Jupiteris … viską išpūs – tokių metų būna kas trejus ar ketverius metus“. It is ungrammatical, and it is the same sentence in a couple's two readings.
4. **Friends table:** „Tomas – **Šeimos** statybininkas“ … „Sausis jūsų **šeimai** prasidės …“ … „**Gintarei** šis mėnuo pareikalaus ištvermės“. The frame is wrong and so is the case.
5. **Ona, liepa:** „dosnumas svečiams lengvai virsta išlaidomis, kurių vėliau pasigesite“. The meaning is reversed. Runners-up: Matas „šiemet pasėti daigai“; Gintarė „piniginė dar atsigaus po sausio“.

---

## 4. The baby reading (Marius)

**Tone: right.** It is warm, practical and addressed to the parents. The rituals are concrete (vonia, knygelė, lopšinė), the play ideas suit the age (puodai su šaukštais, slėpynės po antklode, balos ir šakelės), and the hooks are well chosen (Užgavėnės without masks near his face, Joninės bonfire seen from afar, Motinos diena, kalėdinė mugė). There is no work, money or romance in the text, only in one heading (B-headings, S10).

**Safety: mostly safe.**
- There are no development predictions: no "will walk / talk by …" and no milestones.
- There are no medical claims.
- Several tips are sound general advice: offer drinks in heat, change wet clothes, dress in layers, „pavargęs mažylis užmiega sunkiau“.

Things to soften or add:

| Fragment | Issue | Fix | Severity |
|---|---|---|---|
| „Rugpjūčio 22 d. bus **irzliausia metų diena** – tądien likite namie, atidėkite svečius“ | Too deterministic for a baby; parents may cancel plans over a horoscope | „Apie rugpjūčio 22 d. jis gali būti irzlesnis – didelių planų tądien nedarykite.“ | should-fix |
| „**Spalio 1 d.** saugokite jį nuo peršalimo“ | A dated illness forecast | „Spalį, orams vėstant, rinkite jį sluoksniais …“ (seasonal, no date) | should-fix |
| „Birželio 1 d. Marius gali būti ypač neramus – … **atidžiau stebėkite jį** žaidimų aikštelėje“ | Implies an accident risk on a date; supervision is always needed | „Birželio 1-ąją, per Vaikų gynimo dieną, rinkitės ramesnę aikštelę ir trumpesnį žaidimą.“ This also adds the missed hook. | should-fix |
| „vanduo dubenyje“, „vandens dubuo kieme“ | Drowning risk at age 1 | Add „tik būdami šalia“ | should-fix |
| „stebės žvakių liepsneles“ (Kūčios) | Candles near a toddler | „… saugiu atstumu“ | taste |
| Monthly sleep forecasts („Ramiausiai Marius miegos sausį …“) | Harmless as long as it stays „gali“-level | Keep the hedging | ok |

**Verdict:** ship after small fixes (headings, B1–B4, and the four safety softenings).

---

## 5. Verdict per piece

| Piece | Verdict | Main reasons |
|---|---|---|
| 1. Gintarė | **Ship after small fixes** | G1–G4 must-fix, opener and motto de-dup, S1–S2 |
| 2. Ona | **Ship after small fixes** (best of the bundle) | O1, opener de-dup, S1–S2 |
| 3. Matas | **Ship after small fixes**, plus a register decision | M1–M4, Mokslai heading, tu/jūs |
| 4. Tomas | **Ship after small fixes** | T1–T2, tone down the building image |
| 5. Rūta | **Ship after small fixes** | R1 de-dup, R2–R8 |
| 6. Lukas | **Ship after small fixes** | S3 duplicate heading, L1 de-dup, L2–L6 |
| 7. Emily | **Ship after small fixes** | S3, E1, rewrite the sausio fonas, de-dup with Lukas and Rūta |
| 8. Marius | **Ship after small fixes** | Headings, voice, 4 safety softenings |
| 9a. Family table | **Small fixes plus a de-dup pass** | F1–F3 depend on the friends table; F5–F10 |
| 9b. Family January | **Ship after small fixes** | F4, F10 |
| 10a. Friends table | **Rewrite** | Family framing, verbatim overlap with 9a for 3 people, D4 |
| 10b. Pairs | **Rewrite** (light) | Emily-in-London scenes, infinitive advice, D9 |
| 10c. Titles | **Rewrite** | Titles contradict the readings, D3, D10 |
| 10d. Friends January | **Rewrite** (light) | „šeimai“, D2, sentence shared with 9b |

**Overall: not ready for real customers in this form. It is ready after one fix round.** The Lithuanian itself is about 85–90% at magazine standard. What blocks launch is fixable in code or prompt, not a talent problem:
1. Render dates in Lithuanian.
2. Fix the „Trumpai“ template and the duplicated heading.
3. Give friends tables a friends frame.
4. De-duplicate across every piece one person reads.
5. Add the grammar and calque checks below.

The current editor pass changed 0–7% of words and missed all of these. Also, `editor-diff.md` aligns sentences wrongly after „d.“ abbreviations (e.g. „~~iki liepos 27 d.~~ → Galite sulaukti papildomų pajamų …“). The sentence splitter treats „d.“ as a sentence end, so check that the editor does not merge or drop sentences.

---

## 6. New rules for the rulebook and checker

Rules marked **[check]** can be added to the automated checker; the others are prompt rules.

1. **[check] No ISO dates in reader text.** Flag `\b20\d\d-\d\d-\d\d\b` outside the hidden data block. Render dates as „rugpjūčio 30 d.“ / „rugpjūčio 30-ąją“.
2. **[check] „Trumpai“ format:** flag `– [A-ZĄČĘĖĮŠŲŪŽ]` inside the line, and more than one „–“ per item.
3. **[check] Duplicated lead-in:** flag a paragraph whose first sentence repeats its bold label (`\*\*(.+?)\.\*\* \1\.`).
4. **[check] Cross-piece overlap per reader.** For each person, collect every piece they will read (their personal reading, every table and every group month they appear in). Flag any shared run of 6 or more words, excluding dates and fixed labels. Run the same check across the whole bundle for openers, closing paragraphs and mottos.
5. **[check] Image budget per bundle.** Allow each of these at most once per bundle and never twice in front of the same reader: sąsiuvinis, durys, egzaminas, sėti / pasėti, pamatas / statyti, „pagalvosiu“, „palaukite parą“, „žodis – ne žvirblis“, „akis į akį“, ankšti batai / paltas.
6. **[check] Phrase budget per reading:**
   - „ramus ir lygus“ at most once (at most 3 per bundle);
   - „pareikalaus ištvermės“ at most once;
   - „vienas šviesiausių / geriausių metų mėnesių“ at most once;
   - „leiskite sau“ at most twice;
   - „seniai atidėliojote“ at most once;
   - „tvirt-“ at most 4 times.
7. **Rotate the frame across the bundle.** Opener: a question in at most 2 readings, the rest an image or a statement. Closing paragraph: vary „Į 2028-uosius įžengsite“ (for example „2028-uosius pasitiksite …“, „Metus baigsite …“, „Kitąmet …“). Use the „Kurį vieną …?“ question in at most 2 readings.
8. **[check] Group frame:** a friends table must not contain „šeim-“. Titles must take one line from that person's personal reading and must not contradict its main theme.
9. **[check] Government and case list** (extends the Tadas review):
   - „sutarkite / susitarkite tai“ → „susitarkite dėl to“;
   - „dosnus / dosni + noun in the dative or genitive“ → instrumental;
   - „[Dative name] … pareikalaus“ → „iš + genitive“;
   - „įkvėpti + dative“ → „įkvėpti + genitive“;
   - „pro kiekvienas“ with a plural-only noun → „pro visas“.
10. **[check] Tense and deixis:** „šiuo metu“ in a sentence with a future verb → „tuo metu“; „nuo X iki Y prasidės“ → „prasidės X ir truks iki Y“; present-tense verbs about 2027 in „Jūsų 2027-ieji“ („prasideda“, „laukia“, „siūlo“).
11. **[check] Calque list additions:**
    - „naujas … įprotis“ / „pradėti įprotį“ → „pradėti reguliariai …“;
    - „rutina“ → „režimas“;
    - „būsite matoma / matomas“ → „jus pastebės“;
    - „progos su pinigais“ → „progų užsidirbti“;
    - „laikotarpis nutinka“ → „pasitaiko“;
    - „tokių metų būna … metus“ → „toks laikotarpis pasikartoja“;
    - „kurių pasigesite“ (for spending) → „dėl kurių gailėsitės“;
    - „atidėti / atsidėti santaupų“ → „pinigų“;
    - „pasėti daigai“ → „pasėtos sėklos“;
    - „X – tai Y“ in a motto → „X – Y“;
    - „nebeįsivaizduojama“ → „be jos nebeįsivaizduosite …“;
    - „metų bandymas“ → „išbandymas“;
    - „sporto pradžia“ → „pradėti sportuoti“.
12. **[check] Numerals:** in prose, write cycle lengths in words („kas septynerius metus“, „kas dvidešimt metų“, „kartą per dvylika metų“).
13. **Ilgesnis fonas:** one period, at most two dates, at most about 35 words. Mention a recurrence („sugrįš …“) in the month where it returns, not in January.
14. **Geriausia diena line:** one dash, no „geriausia“ inside, and only one day per reading may be called the best of the year. Today a reading can name two or three.
15. **Section names by age:** under 18, „Mokslai ir pomėgiai“ instead of „Darbas ir pinigai“; babies get „Žaidimai ir atradimai“, „Artimieji ir svečiai“, „Miegas ir savijauta“, with list labels „Išvykoms / Šventėms / Ramybei“. Baby headings speak about the child, not to the child.
16. **Register for minors (founder decision).** I recommend „tu“ under 18 („Matai, šie metai tau atvers…“). If „jūs“ stays, keep the teen texts light and avoid school-letter imperatives.
17. **Baby safety:**
    - no dated illness or accident forecasts (seasonal wording only);
    - no superlatives such as „irzliausia metų diena“;
    - water, candles and fire always come with „tik būdami šalia“ / „saugiu atstumu“;
    - no milestone predictions (keep the current behaviour).
18. **Location:** when a group member lives abroad, pair scenes must not assume physical co-presence (dishes, doorstep). Use calls and visits instead. Limit Lithuanian hooks to the feasts the person keeps (Kūčios, Velykos), and never use euros if the currency is GBP.
19. **Tables read aloud must not rank people out loud** („trys iš jūsų pasitiks su gera nuotaika“ leaves someone out). Mention every person kindly at least once in a group month.
20. **Calendar hooks to add to the code list:** birželio 1 d. – Vaikų gynimo diena (for children). Valentino diena, Motinos diena, Valstybės diena, Žolinė and Vėlinės are already used well, so keep them.
