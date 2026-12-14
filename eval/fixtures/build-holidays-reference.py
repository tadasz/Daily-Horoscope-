"""Refresh eval/fixtures/holidays-reference.json from the python-holidays package (official public holidays)."""
import json, pathlib, holidays

YEARS = [2026, 2027, 2028]
ref = {"_source": f"python-holidays {holidays.__version__} (official public holidays only; cultural days like Užgavėnės or Mothering Sunday are not in it)",
       "_years": YEARS}
for c in ["LT", "GB", "IE"]:
    h = holidays.country_holidays(c, years=YEARS, language="en_US" if c == "LT" else None)
    ref[c] = {str(d): n for d, n in sorted(h.items()) if "observed" not in n.lower()}
out = pathlib.Path(__file__).with_name("holidays-reference.json")
out.write_text(json.dumps(ref, ensure_ascii=False, indent=1))
print(f"wrote {out}")
