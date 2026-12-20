"""Compare server and browser routing without loading either model."""
import json
from pathlib import Path
import subprocess
from unittest.mock import patch

from fastapi.testclient import TestClient
from assistant.api import app

root = Path(__file__).resolve().parents[1]
cases = json.loads((root / "evaluation/cases.json").read_text())
script = """
import {retrieve} from './sana/static/js/retrieve.js'
import {readFileSync} from 'node:fs'
const cases = JSON.parse(readFileSync('evaluation/cases.json'))
console.log(JSON.stringify(cases.map(([,q])=>{
  const r = retrieve(q)
  return r.kind==='guide' ? r.matches.map(p=>p.id) : r.kind
})))
"""
browser = json.loads(subprocess.check_output(
    ["node", "--input-type=module", "-e", script], cwd=root))
counts = [0, 0]
with TestClient(app) as client, patch("assistant.api.generate", side_effect=lambda q, rows: rows[0]) as select:
    for (lang, text, expected), local in zip(cases, browser, strict=True):
        select.reset_mock()
        reply = client.post("/api/ask", json={"language": lang, "question": text})
        reply.raise_for_status()
        remote = reply.json()["kind"]
        if select.called:
            remote = [row["id"] for row in select.call_args.args[1]]
        for i, result in enumerate([remote, local]):
            hit = expected in result if isinstance(result, list) else expected == result
            counts[i] += hit
            if not hit:
                print(["API", "Browser"][i], text, "expected", expected, "got", result)
print(f"API {counts[0]}/{len(cases)} | Browser {counts[1]}/{len(cases)}")
