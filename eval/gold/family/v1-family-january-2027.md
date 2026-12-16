# Sausis 2027: Tadas, Rasa ir Marius (example, draft v1)

Built from your real computed 2027 data (no birth times). The format follows the v2 rules with your changes:
- "jūs" throughout.
- Each month opens with **a longer period ("ilgesnis fonas")**: a sentence on what has been going on for weeks or months and when it ends.
- Then the month itself, with **1–2 exact dates in the text**, each tied to an action.
- Then one **Geriausia diena** line.
- Personal readings contain no family content; that lives only in the family reading at the end.

---

## Tadas – sausis

*Ilgesnis fonas:* Nuo praėjusios vasaros pabaigos jus lydi tam tikras rūkas: aiškiai jaučiate, ko nebenorite, bet dar ne visai matote, ko norite. Šis laikotarpis tęsis iki kovo pabaigos, tad didelių posūkių kol kas nedarykite – aiškumas ateis pats.

**Sausis** bus vienas palankiausių jūsų metų mėnesių. Darbe reikalai klostysis sklandžiai, o jūsų pastangas pagaliau pastebės. Šį mėnesį stipriausia bus pastovumas: tai, dėl ko susitarsite – atlyginimas, įsipareigojimai, ilgalaikiai planai, – laikysis tvirtai. Nuo antros dekados kai kurie darbai sulėtės ar grįš pataisyti; nesinervinkite, verčiau dar kartą viską patikrinkite. Apie sausio 18 d. venkite skubotų sprendimų ir ginčų dėl smulkmenų.

*Geriausia diena: sausio 22 d. – svarbiam susitarimui ar pokalbiui dėl atlygio.*

---

## Rasa – sausis

*Ilgesnis fonas:* Nuo praėjusios vasaros jus spaudusi įtampa – jausmas, kad privalote keistis, net jei to nenorite, – sausio pirmoje pusėje pagaliau atslūgs. Pasijusite lengviau, lyg kambaryje būtų atvertas langas.

**Sausis** bus palankus ir energingas. Pirmomis dienomis turėsite daugiau jėgų ir drąsos nei per visą rudenį – tinkamas metas imtis to, ką seniai planavote. Stipriausia sritis – pinigai: verta peržiūrėti savo biudžetą, susitarti dėl darbo sąlygų ar pagaliau sutvarkyti atidėtus finansinius reikalus. Nuo antros dekados kai kurie darbai sulėtės – tai laikina. Apie sausio 23 d. naujų įsipareigojimų nesiimkite, o paskutinėmis mėnesio dienomis nežadėkite daugiau, nei spėsite padaryti.

*Geriausia diena: sausio 7 d. – finansiniams sprendimams ar svarbiam skambučiui.*

---

## Marius – sausis *(skaitinys tėvams)*

*Ilgesnis fonas:* Pagal numerologiją sausio 16 d. Mariui prasidės pirmieji asmeniniai metai – nauja pradžia visomis prasmėmis.

**Sausis** – Mariaus pirmojo gimtadienio mėnuo. Gimtadienio savaitę jis bus ypač smalsus ir judrus: tikėtina, kad nustebins nauju žodžiu ar drąsesniu žingsniu. Po šventinio šurmulio, apie sausio 22 d., jis gali būti irzlesnis – tomis dienomis jam labiausiai reikės ramybės, įprasto dienos ritmo ir ankstesnio miego.

*Geriausia diena: sausio 13 d. – išvykai, naujai vietai ar susitikimui su seneliais.*

---

## Šeima – sausis *(bendras šeimos skaitinys)*

Jūsų šeimos sausis suksis apie vieną svarbiausių metų dienų – **sausio 16-ąją, kai Mariui sueis vieneri**. Antroje dekadoje Tadas ir Rasa puikiai sutars dėl praktinių reikalų: apie **sausio 12 d.** verta kartu suplanuoti šventę ar didesnius metų pirkinius. Rasa ir Marius gimtadienio savaitę ypač gerai jaus vienas kitą. Tadas ir Marius gimę po priešingais ženklais – Vėžiu ir Ožiaragiu, tad tėtis tomis dienomis gali jaustis draskomas tarp darbo ir namų; geriausias vaistas – valanda tik dviese su sūnumi, be telefono. Mėnesio pabaigoje, apie **sausio 30 d.**, Tadas ir Rasa gali skirtingai matyti, kaip leisti pinigus ar laisvą vakarą, – pirma pasitarkite, tik tada spręskite.

---

## What data each piece used (hidden from readers)

| | Ilgesnis fonas | Sausis |
|---|---|---|
| **Tadas** (Vėžys, asmeniniai metai 5) | Neptūnas kvadratu Saulei: 2026-08-16 → 2027-03-22 | Palankus mėnuo, stipriausia sritis darbas · Saturnas trigonu Venerai (pastovumas, susitarimai), tiksliai 01-28 · Marso atgalinis judėjimas nuo 01-10 · palankios dienos 11, 13, **22**, 30 · sunkesnės 2, 8, **18**, 28 |
| **Rasa** (Jautis, asmeniniai metai 2) | Plutonas kvadratu Saulei: 2026-07-10 → 2027-01-11 | Palankus mėnuo, stipriausia sritis pinigai · Jupiteris sekstiliu Marsui (energija), tiksliai 01-01 · Jupiteris kvadratu Merkurijui nuo 01-31 (per daug pažadų) · palankios dienos 2, **7**, 11, 25 · sunkesnės 15, **23**, 26, 31 |
| **Marius** (Ožiaragis, asmeniniai metai 1) | 1-asis gimtadienis 01-16 | Palankus mėnuo · palankios dienos 3, **13**, 18, 30 · sunkesnės 1, 15, **22**, 28 |
| **Tadas + Rasa** | – | Bendri darbai 01-11 → 01-13 · trintis ir pinigai 01-29 → 01-31 |
| **Rasa + Marius** | – | Gera dermė 01-12 → 01-17 |
| **Tadas + Marius** | – | Pipeline labels 10 events on 01-11 → 01-19 as "conflict" (priešingi ženklai). I rewrote this as "tarp darbo ir namų". See issue 2 below. |

## Issues this example exposed in the pipeline

1. **Moon sign without a birth time is unreliable for all three of you.** The Moon changes sign during each of your birth days. Tadas: Ožiaragis → Vandenis. Rasa: Skorpionas → Šaulys. Marius: Šaulys → Ožiaragis. The current prompt still states a Moon sign, and an Ascendant computed for noon. Without a birth time, both should be dropped or hedged.
2. **Parent and infant "conflict".** Opposite Sun signs make the pair code label everything between Tadas and Marius as conflict. For a child under about 12 that framing should never reach the text. It needs to become a "complementary" or "how to connect" frame.
3. **An infant needs its own format.** It should be a short reading addressed to the parents, about mood, sleep, first words and steps, and routine, with no work, money or love.
4. **Some events start before 2027 and end inside it** (Rasa's Pluto, Tadas's Neptune). These are exactly where the "ilgesnis fonas" line comes from, so the input should keep them, flagged as "prasidėjo 2026".
