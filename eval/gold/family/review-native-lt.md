# Native Lithuanian editor review: Tadas 2027 + family January/February

Files: `tadas-2027-full.md` (T), `family-january-2027.md` (FJ), `family-february-2027.md` (FF). English notes and data tables skipped.

## 1. Overall verdict

**Score: 7/10 for "sounds native".** The text is clearly a big step up from the earlier gold example. It keeps jūs and the future tense throughout, gender agreement for Tadas and Rasa is correct everywhere (pavargęs, atsargus, vienam, nesuprastam; atsargesnė), and there are genuinely native turns: „apsišarvuoti kantrybe“, „užtat“, „Pyktis dabar būtų prastas patarėjas“, „Organizmas paprašys poilsio, o jei to nepaisysite, privers sustoti pats“, „atsijosite“, „dviese“, „trise“. The typical LLM tic „ne X, o Y“ is gone. What still gives away a machine/English draft:

- about 8 real grammar or word-sense errors, e.g. „grįš pataisyti“, „stabdę darbai“, „įtampa … pasijus“, „tai, ką norite įtvirtinti, susitarkite“, „sukaks penkiasdešimt“ (against the founder rule);
- a layer of calques: „tam tikras rūkas“, „atsakinga už meilę“, „kris ant“, „skaičiuojasi dvigubai“, „visomis prasmėmis“, „po du kartus“, „iš emocijų“, „naujas skonis“;
- heavy repetition: „pabaig-“ appears **20 times** in about 1,500 words, „Darbe“ opens or sits in 9 sentences, „įtemptas“ is the verdict for 4 months, the fog/„ko nebenorite – ko norite“ passage is repeated almost verbatim three times;
- template text copied between family members in the same household („Nuo antros dekados kai kurie darbai sulėtės“ for both Tadas and Rasa).

None of this would embarrass the brand, but a careful Lithuanian reader of Palmira's columns would feel the seams in 10–15 places.

## 2. Issues

Categories: gramatika / skyryba / kalkė / žodžio parinkimas / stilius / kartojimas. Severity: **klaida** = must fix; siūlymas = suggestion.

### 2a. Tadas, full year (T)

| # | Fragment | Corrected | Category | Severity |
|---|---|---|---|---|
| 1 | „Nuo antros dekados kai kurie darbai sulėtės ar grįš **pataisyti**“ (sausis; also FJ) | „…kai kurie darbai sulėtės arba juos teks taisyti iš naujo“ | gramatika (wrong meaning: "will return in order to fix") | **klaida** |
| 2 | „Nuo sausio vidurio **stabdę** darbai … pajudės iš vietos“ (balandis) | „Nuo sausio vidurio **stringę** (užstrigę) darbai…“. *Stabdę* is the active participle of *stabdyti*: "the works that braked something". | gramatika | **klaida** |
| 3 | „įtampa, kuri labiausiai **pasijus** gegužę“ (balandis) | „įtampa, kurią labiausiai **pajusite** gegužę“ | gramatika (*pasijusti* means "to feel oneself") | **klaida** |
| 4 | „**tai, ką** norite įtvirtinti, **susitarkite** iki vasario 18 d.“ (vasaris) | „**Dėl to**, ką norite įtvirtinti, susitarkite iki vasario 18 d.“ *Susitarti* takes *dėl ko*, not an accusative object. | gramatika | **klaida** |
| 5 | „ką norėsite pasakyti apie save, **kai sukaks penkiasdešimt**?“ | „…kai **sulauksite penkiasdešimties**?“ This breaks the founder's approved rule, and the sentence also has no subject (*jums*). | gramatika / taisyklė | **klaida** |
| 6 | „Šį mėnesį **stipriausia bus pastovumas**“ (sausis) | „Didžiausias šio mėnesio privalumas – pastovumas“ | gramatika / stilius (neuter predicate with a masculine noun) | **klaida** |
| 7 | „lydi **tam tikras** rūkas“ (sausis; also FJ) | „lydi rūkas“ / „jus lydi lyg rūkas“. *Tam tikras* is a calque of "a certain". | kalkė | **klaida** |
| 8 | „vietos, kuri **atsakinga už** meilę ir vertybes“ (rugpjūtis, Kodėl) | „vietos, **kuri susijusi su** meile ir vertybėmis“ / „kuri **valdo** meilę ir vertybes“. *Atsakingas už* for things is a known calque. | kalkė | **klaida** |
| 9 | „Jis **kris tiksliai ant** tos jūsų horoskopo vietos“ | „Jis **palies būtent tą** jūsų horoskopo tašką“ / „užtemimas **įvyks tiksliai jūsų Veneros laipsnyje**“ | kalkė ("fall on") | **klaida** |
| 10 | „tikrinkite **po du kartus**“ (birželis) | „tikrinkite **du kartus**“ / „**dukart**“. *Po du kartus* is a Russianism. | kalkė | **klaida** |
| 11 | „nauji žmonės, nauji pomėgiai, **naujas skonis**“ (liepa) | „nauji žmonės, nauji pomėgiai, nauji potyriai“. "New taste" means nothing in Lithuanian. | žodžio parinkimas | **klaida** |
| 12 | „*Geriausia diena:* rugsėjo 6 d. – **geriausia metų diena** sveikatai: pradėkite…“ | „*Geriausia diena:* rugsėjo 6 d. – palankiausia metų diena sveikatai; pradėkite tai, ką seniai atidėliojote.“ This is a tautology with two colons. | stilius / skyryba | **klaida** |
| 13 | „grįš **pavasarį pažįstamas** išbandymas“ (lapkritis) | „grįš **jau gegužę patirtas** išbandymas“. As written it reads "a test known in spring". | žodžio parinkimas (ambiguity) | **klaida** |
| 14 | Priedas: „palankios ir **atsargesnės dienos**“ | „palankios ir **nepalankios** dienos“ / „dienos, kai verta būti atsargesniam“. Days cannot be "more careful". | žodžio parinkimas | **klaida** |
| 15 | „Atsargiau:“ (summary) vs „**Atsargiai:**“ (Svarbiausios dienos) | Use one label, „Atsargiau:“ | stilius (consistency) | **klaida** |
| 16 | „Priedas ***(generuoja kodas)***“ | Remove the internal note from reader text. | stilius | **klaida** |
| 17 | „žinosite, ko nebenorite, **bet ne iki galo – ko norite**“ (Jūsų 2027-ieji) | „žinosite, ko nebenorite, bet dar ne visai suprasite, ko norite“ | stilius (clumsy ellipsis) | siūlymas |
| 18 | „rugpjūtį įvyks **posūkis tame, ką** vertinate ir mylite“ | „rugpjūtį **pasikeis jūsų požiūris į tai**, ką vertinate ir mylite“ | kalkė | siūlymas |
| 19 | „Šiemet šis klausimas jums **nebus abstraktus**“ | „2027-aisiais šis klausimas jums taps labai konkretus“. Also, *šiemet* is ambiguous when the reading is bought in December 2026. | kalkė / žodžio parinkimas | siūlymas |
| 20 | „Kur iš tiesų norite **eiti**?“ + „kur norite eiti“ (vasaris) | „Kokio gyvenimo iš tiesų norite?“ / „Kur iš tiesų link norite suktis?“ | kalkė ("where do you want to go") | siūlymas |
| 21 | „**Metų pabaigoje pinigai seksis** geriau nei darbai“ | „Metų pabaigoje **su pinigais seksis** geriau nei darbe“ | žodžio parinkimas | siūlymas |
| 22 | „**saugokitės persitempti sporte, sode ar remontuodami**“ | „Tuo metu **nepersitempkite** sportuodami, dirbdami sode ar darydami remontą“. This gives parallel forms and avoids *saugotis* + infinitive. | gramatika / stilius | siūlymas |
| 23 | „tada **jūsų pastangas pastebės**“ / „jūsų pastangas pagaliau pastebės“ | „jūsų pastangas pastebės ir įvertins vadovai“ (or „aplinkiniai“). The subjectless "they" is weak in Lithuanian. | gramatika / stilius | siūlymas |
| 24 | „**tai, dėl ko susitarsite – atlyginimas, …, – laikysis tvirtai**“ | „susitarimai dėl atlyginimo, įsipareigojimų ar ilgalaikių planų bus tvirti“. An "atlyginimas" cannot "laikytis". The punctuation is correct. | stilius | siūlymas |
| 25 | „Rūkas, **lydintis** jus nuo praėjusios **vasaros, vasarį**…“ | „Rūkas, **kuris** jus **lydi** nuo praėjusios vasaros, **šį mėnesį** bus tirščiausias“. The participle is bookish, and *vasaros/vasarį* clash. | stilius / kartojimas | siūlymas |
| 26 | „tai jau paskutinė jo **banga**“ | „tačiau tai bus paskutinis kartas“ / „bet jis jau ims sklaidytis“. A wave of fog is a mixed image. | stilius | siūlymas |
| 27 | „Vasaris bus **lemtingas**, nors iš pradžių to ir nepajusite“ | „Vasaris bus **svarbesnis, nei atrodys**“. *Lemtingas* sounds ominous (see research §9, #20), and the month is not bad. Keep *lemtingas* only for rugpjūtis. | žodžio parinkimas | siūlymas |
| 28 | „jūsų nuomonės **bus klausiamasi**“ | „**į jūsų nuomonę įsiklausys**“ / „jūsų žodis bus svarus“ | stilius (bureaucratic reflexive passive) | siūlymas |
| 29 | „sklaistytis“ vs „išsisklaidys“ / „išsisklaido“ | Use one root, *sklaidytis*. *Sklaistytis* is a valid variant but reads as dialectal next to *išsisklaidys*. | žodžio parinkimas | siūlymas |
| 30 | „vienas maloniausių metų **momentų**“ | „viena maloniausių metų **akimirkų**“ | žodžio parinkimas | siūlymas |
| 31 | „Užsirašykite **tas mintis**“ | „Užsirašykite, kas tuo metu ateis į galvą“ | stilius (vague referent) | siūlymas |
| 32 | „Tai, kas tris mėnesius **buvo taisoma**, dabar **galės būti pradėta** iš naujo“ | „Tai, ką tris mėnesius taisėte, dabar galėsite **varyti pirmyn**“ | stilius (double passive) | siūlymas |
| 33 | „**Darbe ramiau** nei kovą“ (balandis) | „Darbe **bus** ramiau nei kovą“ | gramatika (tense) | siūlymas |
| 34 | „Darbe **tai** sunkiausias metų mėnuo“ (rugpjūtis) | „Darbe **tai bus** sunkiausias metų mėnuo“ | gramatika (tense) | siūlymas |
| 35 | „Saturnas … **šiuo metu stabdo**“ (Kodėl, gegužė) | „Saturnas … **tuo metu stabdys**“ | gramatika (tense) | siūlymas |
| 36 | „kur bepasisuksite, viskas **priešinasi**“ | „kur bepasisuksite, viskas **priešinsis**“ | gramatika (tense) | siūlymas |
| 37 | „**išsportuokite**“ | „išliekite judėdami ar sportuodami“. *Išsportuoti* is not standard (it is playful, so keep it only if intended). | žodžio parinkimas | siūlymas |
| 38 | „Birželis – jūsų gimtadienio mėnuo: birželio 24 d. sulauksite…“ | „…**birželio 24 d., per Jonines,** sulauksite keturiasdešimt vienerių“. The birthday falls on Joninės, the strongest calendar hook of the year, and it is missed. The numeral form itself is correct. | stilius (local hook) | siūlymas |
| 39 | „Liepa bus įtempta darbe, **bet gera jums pačiam**“ | „Darbe liepa bus įtempta, tačiau jums pačiam – maloni“ | stilius | siūlymas |
| 40 | „Savijauta ir nuotaika bus **vienos geriausių per metus**“ | „Jausitės geriau nei bet kada per metus“ | stilius | siūlymas |
| 41 | „**ilgesnis malonių netikėtumų laikotarpis širdies ir laisvalaikio reikaluose**“ | „Antroje pusėje ir ilgam širdies bei laisvalaikio reikaluose ims rastis malonių netikėtumų“ | stilius (noun chain) | siūlymas |
| 42 | „Pirmoji mėnesio pusė jums **asmeniškai** bus sėkminga“ | „Pirmoji mėnesio pusė jums bus sėkminga“ | kalkė ("personally") | siūlymas |
| 43 | „pasidaryti seniai atidėtą sveikatos **patikrą**“ + „pradėkite tai, ką seniai atidėliojote“ (same month) | „pasitikrinti sveikatą“. Use the *seniai atidėti* idea once only. | žodžio parinkimas / kartojimas | siūlymas |
| 44 | „Darbe, pinigų reikaluose ir **savijautoje** viskas bus palanku“ | „Darbas, pinigai, sveikata – viskas klostysis palankiai vienu metu“ | stilius | siūlymas |
| 45 | „pagaliau **duos aiškų rezultatą**“ | „pagaliau **duos vaisių**“ | kalkė | siūlymas |
| 46 | „Gruodis bus **įtemptas, ypač sveikatai**“ | „Gruodis **pareikalaus daug jėgų**, ypač sveikatos srityje“ / „Gruodis bus sunkus sveikatai“ | žodžio parinkimas | siūlymas |
| 47 | „nepirkite nieko didelio **iš emocijų**“ | „nepirkite nieko didelio **pasidavę akimirkos nuotaikai**“ | kalkė | siūlymas |
| 48 | „gruodžio 12 d. – finansiniams sprendimams ar **dovanoms**“ | „…ar dovanoms **pirkti**“ | stilius | siūlymas |
| 49 | „Klausimas, kurį verta **pasilikti visiems metams**“ | „Klausimas, kurį verta **apmąstyti ateinančiais metais**“ | kalkė ("keep with you") | siūlymas |
| 50 | „**Šūkis:**“ | „**Metų devizas:**“ / „**Metų mintis:**“. *Šūkis* sounds like a political slogan. | žodžio parinkimas | siūlymas |
| 51 | Label „*Ilgesnis fonas:*“ | „*Ilgesnė tendencija:*“ / „*Platesnis fonas:*“ / „*Jau kurį laiką:*“. *Ilgesnis fonas* is a calque of "longer background". It was approved, so flag it to the founder. | kalkė | siūlymas |
| 52 | Label „*Kodėl:*“ | „*Kodėl taip?*“ / „*Ką rodo žvaigždės:*“ | stilius | siūlymas |
| 53 | Title „…kai rūkas išsisklaidys ir pamatysite savo kelią“ | „…kai rūkas išsisklaidys ir **jūs** pamatysite savo kelią“ (the subject changes) | gramatika / stilius | siūlymas |
| 54 | „**pabaigoje / pabaigos**“ 20 times, e.g. „Nuo birželio pabaigos iki rugsėjo pabaigos“, „Nuo balandžio pabaigos iki gegužės pabaigos“, „mėnesio pabaigoje baigsis“ | Vary it: „iki rugsėjo galo“, „metams baigiantis“, „paskutinę dekadą“, „mėnesio gale“, „rudens pradžioje“ | kartojimas | **klaida** (density) |
| 55 | Fog passage three times almost verbatim: Jūsų 2027-ieji, sausio fonas („aiškiai jaučiate, ko nebenorite, bet dar ne visai matote, ko norite“), vasario fonas; „aiškiai pamatysite“ ×2 | Say it fully once (sausis); later refer back briefly („rūkas tirštės“, „rūkas sklaidysis“) | kartojimas | **klaida** |
| 56 | „kas jums iš tiesų brangu“ in both Meilė (Metų kryptys) and rugpjūtis; „iš tiesų“ ×3 | Rephrase one: „kas jums iš tikrųjų svarbu“ / „ko negalėtumėte atsisakyti“ | kartojimas | siūlymas |
| 57 | „įtemptas / įtempta“ as the verdict for gegužė, liepa, lapkritis, gruodis | Vary it: „Gegužė pareikalaus ištvermės“, „Lapkritis bus nelengvas“, „Gruodis privers sulėtinti tempą“ | kartojimas | siūlymas |
| 58 | „Darbe“ ×9, often at the start of a sentence | Vary it: „Profesinėje srityje“, „Tarnyboje“, or start with the verb („Darbai strigs…“) | kartojimas | siūlymas |
| 59 | „tądien“ ×3, „dar kartą“ ×3, „pagaliau“ ×4, „kantryb-“ ×6 | Thin these out | kartojimas | siūlymas |
| 60 | „Spalio 3 d. – **sėkmingiausia jūsų metų diena**“, but the month's *Geriausia diena* is spalio 30 d. | Logic: make the month's best day the 3rd, or rename the line „Širdžiai ir pinigams:“ | stilius (consistency) | **klaida** |

### 2b. Family January (FJ)

| # | Fragment | Corrected | Category | Severity |
|---|---|---|---|---|
| 61 | Tadas: „grįš pataisyti“, „tam tikras rūkas“, „stipriausia bus pastovumas“ | Same as T #1, #7, #6 | gramatika / kalkė | **klaida** |
| 62 | Rasa: „Nuo antros dekados kai kurie darbai sulėtės“ (word for word the same as Tadas's) | Each household member needs their own wording, e.g. „Antroje mėnesio pusėje tempas kiek sulėtės – tai laikina.“ | kartojimas (template) | **klaida** |
| 63 | Marius: „nauja pradžia **visomis prasmėmis**“ | „nauja pradžia **visais atžvilgiais**“ | kalkė ("in every sense") | **klaida** |
| 64 | Marius: „tikėtina, kad nustebins nauju žodžiu“ | „galbūt **jus** nustebins nauju žodžiu ar drąsesniu žingsniu“ | stilius / gramatika (missing object) | siūlymas |
| 65 | Marius: „ir **ankstesnio miego**“ | „ir **anksčiau guldyti**“ / „ir ankstesnio ėjimo miegoti“ | žodžio parinkimas | siūlymas |
| 66 | Marius: „išvykai, **naujai vietai** ar susitikimui su seneliais“ | „išvykai, naujai vietai aplankyti ar susitikimui su seneliais“ | stilius | siūlymas |
| 67 | Šeima: „Tadas ir Marius **gimę po priešingais ženklais – Vėžiu ir Ožiaragiu**“ | „Tadas gimęs po Vėžio, o Marius – po Ožiaragio ženklu, o tai priešingi ženklai“ | stilius | siūlymas |
| 68 | Šeima: „tėtis **tomis dienomis**“ (it is unclear which days) | „tėtis gimtadienio savaitę“ | stilius | siūlymas |
| 69 | Šeima: „gali **skirtingai matyti**, kaip leisti pinigus“ | „gali **nesutarti**, kaip leisti pinigus ar laisvą vakarą, – pirma pasitarkite…“ | kalkė ("see differently") | siūlymas |
| 70 | Šeima: it moves between „Tadas ir Rasa“ (3rd person) and „pasitarkite“ (2nd person) in one sentence | Choose one: „…tad pirma pasitarkite, tik tada spręskite“ is fine if the whole piece speaks to „jūs“. Prefer „Jūs su Rasa…“ only if the piece is addressed to Tadas. | stilius | siūlymas |
| 71 | Title „Sausis 2027“ | „2027-ųjų sausis“ (Lithuanian order) | stilius | siūlymas |

### 2c. Family February (FF)

| # | Fragment | Corrected | Category | Severity |
|---|---|---|---|---|
| 72 | Tadas: „tai, ką norite įtvirtinti, susitarkite“, „lemtingas“, „lydintis … vasaros, vasarį“ | Same as T #4, #27, #25 | gramatika / žodžio parinkimas | **klaida** |
| 73 | Marius: „kiekvienas pokalbis **skaičiuojasi dvigubai**“ | „dabar kiekvienas pokalbis **jam vertas dvigubai**“ / „ypač svarbus“ | kalkė ("counts double") | **klaida** |
| 74 | Marius: „Marius daugiau **burbės**“ | „Marius daugiau **vapės** / **čiauškės**“. *Burbėti* means to grumble. | žodžio parinkimas | **klaida** |
| 75 | Marius: „Užgavėnės bus **jo pirmosios**“; „pirmosioms Užgavėnėms“ | „Tai bus pirmosios Užgavėnės, kurias jis jau tikrai pastebės.“ Fact: Marius was born on 2026-01-16 and Užgavėnės 2026 fell on 02-17, so these are not literally his first. | stilius / faktas | **klaida** |
| 76 | Marius fonas: „Marius **tęs** savo pirmuosius asmeninius metus – metus, kai beveik kas savaitę **išmoksta**…“ | „Marius gyvens pirmuosius savo asmeninius metus – laiką, kai beveik kas savaitę išmoks ką nors naujo“ | gramatika (tense) / stilius | siūlymas |
| 77 | Rasa fonas: „daugiau idėjų, planų ir **pasiūlymų**“ + „**Tai gera savybė**“ | „daugiau idėjų ir sumanymų, nei įmanoma įgyvendinti. Tai gerai, tik ne visus pažadus verta duoti iš karto.“ A period of time is not a trait. | žodžio parinkimas | siūlymas |
| 78 | Rasa: „Apie vasario 15 d. kils didelių sumanymų“ | „Apie vasario 15 d. **jums** kils didelių sumanymų“ | stilius | siūlymas |
| 79 | Rasa: „perskaitykite, ką **pasirašote ar užsakote**“ | „…ką pasirašysite ar užsisakysite“ | gramatika (tense) | siūlymas |
| 80 | Rasa: „venkite **kalbų**, kurias vėliau tektų aiškinti“ | „nesakykite nieko, ką vėliau tektų aiškintis“ | žodžio parinkimas | siūlymas |
| 81 | Šeima: „Rasa bus **pilna** idėjų“ | „Rasa bus **kupina** idėjų“ / „Rasai netrūks idėjų“ | žodžio parinkimas | siūlymas |
| 82 | Šeima: „**visiems trims** tiks ta pati taisyklė: kelionių … reikalus planuokite“ (this includes a one-year-old) | „visai šeimai galios ta pati taisyklė“ | stilius | siūlymas |
| 83 | Šeima + Marius: „švęskite trumpai“ / „trumpai ir ramiai“, „šurmulio“ (also in FJ) | Say it once per month | kartojimas | siūlymas |
| 84 | Šeima: „Vasario 14 d. palanki …“ | Missed hook: „Valentino dieną (vasario 14 d.)…“ | stilius (local hook) | siūlymas |

Checked and correct (no change needed):

- „sulauksite keturiasdešimt vienerių“: a compound numeral with the tens left undeclined is accepted, and it takes the collective *vienerių*.
- „kai Mariui sueis vieneri“.
- „lengva būti nesuprastam“.
- „ne tokie, kokių tikėjotės“.
- „Vasario 16-ąją“: capital V in the holiday name, and the ordinal ending is correct.
- „„kalbus““: Lithuanian quotation marks.
- En dashes with spaces everywhere; no hyphen-as-dash found.
- The comma before the closing dash in „…, – laikysis“ and „…, – tik leiskite“.

## 3. Patterns to turn into prompt rules

1. **Age always takes *sulaukti* + genitive, including in the closing line.** „kai sukaks penkiasdešimt“ → „kai sulauksite penkiasdešimties“. This can be added to an automated check: regex `sukak\w+ \w*(dešimt|vien)`.
2. **No participles of transitive verbs used as "stuck".** „stabdę darbai“ → „užstrigę darbai“. Prefer a *kuris* clause to an active participle in attributive position: „Rūkas, lydintis jus“ → „Rūkas, kuris jus lydi“.
3. **Check the government of *susitarti*, *tikėtis*, *saugotis*.** „tai, ką … susitarkite“ → „dėl to, ką … susitarkite“; „saugokitės persitempti“ → „nepersitempkite“.
4. **Future tense also in verbless and explanatory lines.** „Darbe ramiau nei kovą“ → „Darbe bus ramiau nei kovą“; „Saturnas šiuo metu stabdo“ → „Saturnas tuo metu stabdys“.
5. **Calque blacklist** (add it to the prompt and to a lint check):
   - „tam tikras“ → drop it;
   - „atsakingas už“ (for things) → „susijęs su“ / „valdo“;
   - „kris ant“ → „palies“;
   - „skaičiuojasi“ → „svarbu“;
   - „visomis prasmėmis“ → „visais atžvilgiais“;
   - „po du kartus“ → „dukart“;
   - „iš emocijų“ → „pasidavę nuotaikai“;
   - „duos rezultatą“ → „duos vaisių“;
   - „momentas“ → „akimirka“;
   - „skirtingai matyti“ → „nesutarti“;
   - „asmeniškai“ → drop it;
   - „nebus abstraktus“ → „taps konkretus“.
6. **The passive and the impersonal reflexive are banned.** „jūsų nuomonės bus klausiamasi“ → „į jūsų nuomonę įsiklausys“; „kas buvo taisoma, galės būti pradėta“ → „ką taisėte, galėsite varyti pirmyn“.
7. **Repetition budget per reading.**
   - Any time word („pabaigoje“, „pradžioje“) at most 6 times, varied with „metams baigiantis“, „paskutinę dekadą“, „mėnesio gale“.
   - Any month verdict adjective („įtemptas“, „palankus“) at most 2 times.
   - „Darbe“ as a sentence opener at most 3 times.
   - Bad: „Nuo balandžio pabaigos iki gegužės pabaigos“ → Good: „Nuo balandžio galo iki pat birželio“.
8. **Say a long-running theme fully once.** Later months refer back in 3–6 words. Bad: three near-verbatim copies of „ko nebenorite – ko norite“ → Good: „Rūkas vasarį dar sutirštės.“
9. **Household de-duplication.** Sentences in the readings of two family members for the same month must not match word for word. Bad: Tadas and Rasa both „Nuo antros dekados kai kurie darbai sulėtės“.
10. **Every date that falls on a Lithuanian feast gets the feast name.** Bad: „birželio 24 d. sulauksite…“ → Good: „birželio 24 d., per Jonines, sulauksite…“. The same goes for Valentino diena.
11. ***Lemtingas* only for genuinely heavy months.** For a "quietly important" month, use „svarbesnis, nei atrodys“.
12. **Labels:** „Geriausia diena“ must not repeat „geriausia“ inside the line, and use one warning label („Atsargiau“). Also consider renaming „Ilgesnis fonas“ (to „Ilgesnė tendencija“) and „Šūkis“ (to „Metų devizas“).
13. **Babies:** use baby vocabulary („vapės“, „čiauškės“, „guldyti anksčiau“), not adult words („burbės“, „ankstesnis miegas“). Do not claim "first" for events the baby already lived through.

## 4. Lines to keep as style examples

- „Sunkiausias – rugpjūtis, kai daug kas strigs ir teks apsišarvuoti kantrybe.“
- „skubėjimas gali baigtis trauma“; „pyktis labiau kenks jums nei kitiems“
- „Pyktis dabar būtų prastas patarėjas“ (a native proverb, used naturally)
- „Šis laikotarpis išmokys vieno – ne viskas turi vykti iš karto.“
- „Užtat asmeniniame gyvenime rugpjūtis atneš posūkį“
- „paaiškės, kas jums iš tiesų brangu, o kas tik įprotis“ (once)
- „Organizmas paprašys poilsio, o jei to nepaisysite, privers sustoti pats.“
- „neleiskite, kad gruodis virstų lenktynėmis“
- „nesėskite pavargęs prie vairo ir nekelkite sunkių daiktų“ (concrete, gendered, Palmira-like)
- „Visą mėnesį lengva būti nesuprastam“
- „Metus baigsite pavargęs, bet daug aiškiau suprasdamas, kas jums svarbu.“
- „tik šįkart jau žinosite, kaip pro jį eiti“ (or „kaip jame nepaklysti“)
- „*Rūkas praeina – kelias lieka.*“ (a strong motto)
- „Mėnesio pabaiga bus šilta ir širdžiai.“
- Rasa: „Pasijusite lengviau, lyg kambaryje būtų atvertas langas.“
- Rasa: „susitikimui su seniai matytu žmogumi“; „ne tokie, kokių tikėjotės“
- Šeima: „geriausias vaistas – valanda tik dviese su sūnumi, be telefono“
- Šeima: „Kartu jūs puikiai atsijosite, kurios idėjos vertos dėmesio, – tik leiskite vienas kitam pabaigti mintį.“
- Šeima: „šią dieną verta praleisti trise, be svečių ir be skubos“
