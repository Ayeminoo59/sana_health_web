from collections import deque
from datetime import datetime
import re
import secrets
from threading import Lock
from time import monotonic
from zoneinfo import ZoneInfo

from flask import Blueprint, abort, jsonify, request, session
from pymysql.err import IntegrityError
from werkzeug.security import check_password_hash, generate_password_hash

from .db import cursor

bp = Blueprint("api", __name__)
TZ = ZoneInfo("Asia/Yangon")
SYMPTOMS = {"pain", "diarrhoea", "vomiting", "constipation", "heartburn", "other"}
attempts = {}
lock = Lock()


def body():
    payload = request.get_json()
    if not isinstance(payload, dict):
        abort(400)
    return payload


def owner():
    if not session.get("uid"):
        abort(401)
    return session["uid"]


@bp.get("/session")
def status():
    token = session.setdefault("csrf", secrets.token_hex(32))
    return jsonify(csrf=token, username=session.get("username"),
                   now=datetime.now(TZ).isoformat(timespec="seconds"))


@bp.post("/<any(login,register):action>")
def authenticate(action):
    data = body()
    name, password = data.get("username"), data.get("password")
    if not (isinstance(name, str) and re.fullmatch(r"[\w.-]{3,40}", name, re.ASCII)
            and isinstance(password, str) and 8 <= len(password) <= 128):
        return jsonify(error="format"), 400
    with lock:
        recent = attempts.setdefault(request.remote_addr, deque())
        now = monotonic()
        while recent and recent[0] < now - 60:
            recent.popleft()
        if len(recent) >= 12:
            return jsonify(error="limit"), 429
        recent.append(now)
    with cursor() as cur:
        if action == "register":
            try:
                cur.execute("INSERT INTO users(username,password_hash) VALUES(%s,%s)",
                            (name, generate_password_hash(password)))
            except IntegrityError:
                return jsonify(error="taken"), 409
            uid = cur.lastrowid
        else:
            cur.execute("SELECT * FROM users WHERE username=%s", (name,))
            row = cur.fetchone()
            if not row or not check_password_hash(row["password_hash"], password):
                return jsonify(error="credentials"), 401
            uid, name = row["id"], row["username"]
    session.clear()
    session.permanent = True
    session.update(uid=uid, username=name)
    return status()


@bp.post("/logout")
def logout():
    session.clear()
    return status()


def fields():
    data = body()
    symptom, severity = data.get("symptom"), data.get("severity")
    note = data.get("note", "")
    try:
        when = datetime.strptime(data["date"], "%Y-%m-%dT%H:%M")
    except (KeyError, TypeError, ValueError):
        abort(400)
    if (not isinstance(symptom, str) or symptom not in SYMPTOMS
            or type(severity) is not int or severity not in (1, 2, 3)
            or not isinstance(note, str) or len(note) > 1500
            or when.year < 1900 or when > datetime.now(TZ).replace(tzinfo=None)):
        abort(400)
    return symptom, severity, when, note.strip()


@bp.get("/entries")
def entries():
    uid = owner()
    with cursor() as cur:
        cur.execute("SELECT id,symptom,severity,occurred_at,note FROM entries "
                    "WHERE user_id=%s ORDER BY occurred_at DESC,id DESC", (uid,))
        rows = cur.fetchall()
    for row in rows:
        row["date"] = row.pop("occurred_at").isoformat(timespec="minutes")
    return jsonify(rows)


@bp.post("/entries")
def create_entry():
    uid = owner()
    values = fields()
    with cursor() as cur:
        cur.execute("INSERT INTO entries(symptom,severity,occurred_at,note,user_id) "
                    "VALUES (%s,%s,%s,%s,%s)", (*values, uid))
        return jsonify(id=cur.lastrowid), 201


@bp.route("/entries/<int:item>", methods=["PUT", "DELETE"])
def change_entry(item):
    uid = owner()
    with cursor() as cur:
        if request.method == "DELETE":
            cur.execute("DELETE FROM entries WHERE id=%s AND user_id=%s", (item, uid))
            if not cur.rowcount:
                abort(404)
        else:
            cur.execute("UPDATE entries SET symptom=%s,severity=%s,occurred_at=%s,note=%s "
                        "WHERE id=%s AND user_id=%s", (*fields(), item, uid))
            if not cur.rowcount:
                # MySQL also reports zero changed rows when the submitted values are unchanged.
                cur.execute("SELECT 1 FROM entries WHERE id=%s AND user_id=%s", (item, uid))
                if not cur.fetchone():
                    abort(404)
    return jsonify(ok=True)
