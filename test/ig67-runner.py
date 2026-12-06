import json
import sys
from pathlib import Path

engine_src = Path(__file__).resolve().parents[1] / "lib" / "engines" / "ig67" / "src"
sys.path.insert(0, str(engine_src))

from obfuscate import build

request = json.load(sys.stdin)
output = build(
    request["source"],
    request["seed"],
    request["minKb"],
    request["name"],
    request["version"],
)
json.dump({"success": True, "engine": "ig67", "output": output}, sys.stdout)
