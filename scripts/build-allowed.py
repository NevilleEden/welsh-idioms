# Regenerates api/_allowed.json: the only texts the speech proxy will send to techiaith.
# Run after editing data/idioms.json:  python3 scripts/build-allowed.py
import json, pathlib
root = pathlib.Path(__file__).resolve().parent.parent
d = json.loads((root / "data/idioms.json").read_text())
texts = set()
for i in d["idioms"]:
    for t in [i["tts_text"], i["welsh"], i.get("example_cy", "")] + i.get("welsh_variants", []):
        t = (t or "").strip()
        if t:
            texts.add(t)
(root / "api/_allowed.json").write_text(json.dumps(sorted(texts), ensure_ascii=False, indent=0))
print(len(texts), "texts")
