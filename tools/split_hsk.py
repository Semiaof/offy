"""Split data/hsk.js (the full slim index, ~6 MB) into the two files the app loads:

  data/hsk14.js  everything except the HSK 5-9 rows  -> always loaded (window.OFFY_DATA)
  data/hsk59.js  the HSK 5-9 rows                    -> loaded only when the app is unlocked (js/gate.js)

Locked visitors see HSK 1-4 only (Gate.trimFive drops the rest), so they no longer download and parse
the ~4.5 MB of rows they never use. data/hsk.js stays the full source: the export tools and the course
builders (data/course/src/*.py) keep reading it as before.

Run after every change to data/hsk.js (export_pack.py --write calls it by itself):
    python tools/split_hsk.py
"""
import json, os, sys

APP = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MAX_LV = 4                                  # = MAX_LV in js/gate.js
MARK = "window.OFFY_DATA="


def dump(d):
    return json.dumps(d, ensure_ascii=False, separators=(",", ":"))


def main():
    src = open(os.path.join(APP, "data", "hsk.js"), encoding="utf-8", newline="").read()
    i = src.index(MARK) + len(MARK)
    idx, _ = json.JSONDecoder().raw_decode(src[i:])
    words = idx["words"]
    low = [w for w in words if not w.get("lvl") or int(w["lvl"]) <= MAX_LV]
    high = [w for w in words if w.get("lvl") and int(w["lvl"]) > MAX_LV]
    # the app keeps the order of data/hsk.js: low rows first, then the high ones appended
    if words != low + high:
        raise SystemExit("hsk.js rows are not ordered HSK 1-4 then 5-9; the split would change their order")
    core = dict(idx, words=low)
    head = ("/* Library of Limu · HSK 3.0 slim index, HSK 1-4 rows (+ labels, topics, grammar, pack list).\n"
            "   Made from data/hsk.js by tools/split_hsk.py, do not edit by hand. HSK 5-9 rows: data/hsk59.js */\n")
    open(os.path.join(APP, "data", "hsk14.js"), "w", encoding="utf-8", newline="").write(head + MARK + dump(core) + ";\n")
    open(os.path.join(APP, "data", "hsk59.js"), "w", encoding="utf-8", newline="").write(
        "/* Library of Limu · HSK 3.0 slim index, HSK 5-9 rows; loaded after data/hsk14.js only when unlocked (index.html).\n"
        "   Made from data/hsk.js by tools/split_hsk.py, do not edit by hand. */\n"
        "window.OFFY_DATA.words=window.OFFY_DATA.words.concat(" + dump(high) + ");\n")
    for f in ("hsk.js", "hsk14.js", "hsk59.js"):
        print(f"{f:9} {os.path.getsize(os.path.join(APP, 'data', f)):>9,} bytes")
    print(f"rows: {len(low)} (HSK 1-{MAX_LV}) + {len(high)} (HSK {MAX_LV + 1}-9)")


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    main()
