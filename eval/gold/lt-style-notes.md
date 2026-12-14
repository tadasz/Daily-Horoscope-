# Lithuanian style notes (from founder review)

These are rules collected while reviewing the example readings. They become prompt rules and, where possible, automated checks when the prompt is rebuilt.

## Wording

| Avoid | Use | Note |
|---|---|---|
| „Birželį sukaksite keturiasdešimt“ | „Birželį sulauksite keturiasdešimties“ / „sulauksite keturiasdešimt vienerių“ | When talking about the reader's age, use *sulaukti* + genitive. |

## Register and format (approved)

- Use **jūs**, with gender agreement in participles and adjectives (pavargęs / pavargusi, atsargus / atsargi).
- Write in the **future tense** about the year.
- Each month has:
  - an optional *Ilgesnis fonas* line (a period of weeks or months and when it ends);
  - the month text with 1–2 exact dates, each tied to an action;
  - a *Geriausia diena* line.
- Use Lithuanian calendar hooks where they fall: Užgavėnės, Vasario 16-oji, Joninės and so on.

## Facts the model must not compute

- **Age and round birthdays:** code passes the age the person reaches in the year and a round-birthday flag. The model never does date arithmetic. In one example a 41st birthday was wrongly written as the 40th.
