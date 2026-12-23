"""Bundle the original, unmarked R05 connector STLs for browser downloads."""
import base64
import json
from pathlib import Path

root = Path(__file__).resolve().parents[1] / "models" / "R05"
keys = {}
for family in ("R04", "TPU"):
    files = sorted(root.glob(f"{family}-*.stl"))
    assert [f.name.split("-")[1] for f in files] == list("ABC")
    keys[family] = [base64.b64encode(f.read_bytes()).decode() for f in files]
(root / "keys.js").write_text("globalThis.R05keys=" + json.dumps(keys) + ";\n", newline="\n")
