import os
import tempfile
import unittest
from pathlib import Path

from scripts.local_mysql import database
from sana import create_app


class DiaryTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        directory = tempfile.TemporaryDirectory(dir="/tmp")
        cls.addClassCleanup(directory.cleanup)
        db, secret = cls.enterClassContext(database(Path(directory.name)))
        cls.app = create_app(db, secret)
        cls.app.testing = True

    def account(self, name):
        client = self.app.test_client()
        client.environ_base["REMOTE_ADDR"] = name
        token = client.get("/api/session").json["csrf"]
        client.environ_base["HTTP_X_CSRF_TOKEN"] = token
        res = client.post("/api/register", json=dict(username=name, password="test-only-456"))
        self.assertEqual(res.status_code, 200)
        client.environ_base["HTTP_X_CSRF_TOKEN"] = res.json["csrf"]
        return client

    sample = dict(symptom="pain", severity=2, date="2025-03-02T13:45", note="ဗိုက်နာ")

    def test_diary(self):
        a = self.account("one")
        b = self.account("two")
        entries = "/api/entries"
        res = a.post(entries, json=self.sample)
        self.assertEqual(res.status_code, 201)
        item = f"{entries}/{res.json['id']}"
        self.assertEqual(a.get(entries).json, [dict(self.sample, id=res.json["id"])])
        self.assertEqual(b.get(entries).json, [])
        self.assertEqual(b.put(item, json=self.sample).status_code, 404)
        self.assertEqual(b.delete(item, json={}).status_code, 404)
        self.assertEqual(a.put(item, json=dict(self.sample, note="edited")).status_code, 200)
        self.assertEqual(a.get(entries).json[0]["note"], "edited")
        self.assertEqual(a.delete(item, json={}).status_code, 200)
        self.assertEqual(a.get(entries).json, [])

    def test_invalid_entries(self):
        client = self.account("three")
        for change in [dict(severity=4), dict(severity=True), dict(date="2999-04-01T10:00"),
                       dict(symptom="x"), dict(note="a"*1501)]:
            self.assertEqual(client.post("/api/entries", json={**self.sample, **change}).status_code, 400)
        self.assertEqual(client.get("/api/entries").json, [])

    def test_session(self):
        client = self.app.test_client()
        self.assertEqual(client.get("/api/entries").status_code, 401)
        self.assertEqual(client.post("/api/register", json={}).status_code, 403)
        client = self.account("four")
        token = client.post("/api/logout", json={}).json["csrf"]
        self.assertEqual(client.get("/api/entries").status_code, 401)
        client.environ_base["HTTP_X_CSRF_TOKEN"] = token
        data = dict(username="four", password="test-only-456")
        self.assertEqual(client.post("/api/register", json=data).status_code, 409)
        self.assertEqual(client.post("/api/login", json=data).status_code, 200)
