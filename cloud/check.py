"""Run with SANA_CLOUD_MODEL set to a local copy of the cloud model."""
from fastapi.testclient import TestClient

from assistant.api import app

with TestClient(app) as client:
    assert client.get("/healthz").json()["mode"] == "cloud"
    for question, language, kind in [
        ("ရင်ပူရင် ညဘက် ဘာလုပ်ရမလဲ", "my", "rag"),
        ("what helps with constipation?", "en", "rag"),
        ("What helps with vomiting?", "en", "rag"),
        ("ဗိုက်နာ", "my", "rag"),
        ("diarrhea", "en", "rag"),
        ("vomiting blood", "en", "urgent"),
        ("a headache", "en", "outside"),
    ]:
        res = client.post("/api/ask", json={"question":question,"language":language},
                          headers={"Origin": "https://ayeminoo59.github.io"})
        print(res.status_code, res.text)
        assert res.headers["access-control-allow-origin"] == "https://ayeminoo59.github.io"
        assert res.status_code == 200 and res.json()["kind"] == kind
    assert "access-control-allow-origin" not in client.options("/api/ask", headers={
        "Origin":"https://example.com","Access-Control-Request-Method":"POST"}).headers
