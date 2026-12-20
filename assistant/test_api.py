import unittest
from unittest.mock import patch

import httpx
from fastapi.testclient import TestClient

from assistant.api import app, search


class AskTests(unittest.TestCase):
    def setUp(self):
        self.client = TestClient(app)

    def ask(self, question, language="en"):
        return self.client.post("/api/ask", json={"question": question, "language": language})

    @patch("assistant.api.generate", side_effect=lambda text, rows: rows[0])
    def test_burmese_variants(self, model):
        for text, topic in [("၀မ်းပျော့", 7), ("ဝမ်း ပျော့", 7), ("အစာမကျေ", 6),
                            ("အစာမကြေ", 6), ("ဗိုက်ပွ", 5), ("ဝမ်းလျော", 1)]:
            with self.subTest(text=text):
                self.assertEqual(self.ask(text, "my").json()["id"] // 10, topic)
        self.assertEqual(self.ask("၀မ်းပျော့ သွေးပါ", "my").json()["kind"], "urgent")

    def test_search(self):
        for text in ("heartburn at night", "ညဘက် ရင်ပူတယ်"):
            self.assertEqual([p["id"] for p in search(text)], [41])
        self.assertEqual(search("ဝမ်းချုပ်ရင် ဘာစားရမလဲ")[0]["id"], 30)

    @patch("assistant.api.generate")
    def test_skip_model(self, model):
        for text in ("green vomit", "အန်တာ အစိမ်းရောင်", "bloody vomit", "သွေးအန်တယ်", "severe abdominal pain"):
            self.assertEqual(self.ask(text).json()["kind"], "urgent")
        for text in ("weather", "heartburn medication", "my baby has diarrhea"):
            self.assertEqual(self.ask(text).json()["kind"], "outside")
        model.assert_not_called()

    @patch("assistant.api.httpx.Client.post")
    def test_reject_unknown_text(self, post):
        post.return_value = httpx.Response(200, json={"content":"Made up answer"},
                                           request=httpx.Request("POST","http://localhost"))
        with TestClient(app) as client:
            result = client.request("POST","/api/ask",json={"question":"heartburn","language":"en"})
        self.assertEqual(result.status_code, 503)

    def test_input_size(self):
        self.assertEqual(self.ask("a"*241).status_code, 422)

    @patch("assistant.api.generate", side_effect=lambda q, rows: rows[0])
    def test_translation(self, model):
        reply = self.ask("ဝမ်းချုပ်ရင် ဘာစားရမလဲ", "my")
        self.assertEqual(reply.headers["cache-control"], "no-store")
        self.assertIn("ရေ", reply.json()["answer"])
        self.assertEqual(reply.json()["source"], "https://www.nhs.uk/conditions/constipation/")
