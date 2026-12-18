"""Run a private, socket-only MySQL instance. Never touch the system database."""
import fcntl
import json
import os
import secrets
import shutil
import subprocess
import time
from contextlib import contextmanager
from pathlib import Path

import pymysql

ROOT = Path(__file__).resolve().parents[1]


@contextmanager
def database(state):
    state.mkdir(mode=0o700, parents=True, exist_ok=True)
    with (state / "mysql.lock").open("w") as lock:
        fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
        data = state / "data"
        config = state / "private.json"
        sock = str(state / "mysql.sock")
        binary = shutil.which("mysqld")
        if not binary:
            raise RuntimeError("Install MySQL Server and put mysqld on PATH.")
        if not config.exists():
            if data.exists():
                raise RuntimeError("Missing private.json. Restore it alongside the database.")
            with config.open("x") as file:
                json.dump({k: secrets.token_hex(32) for k in ("root", "app", "secret")}, file)
        keys = json.loads(config.read_text())
        base = Path(binary).resolve().parents[1]
        args = [binary, "--no-defaults", f"--basedir={base}", f"--datadir={data}",
                "--skip-networking", "--mysqlx=OFF", "--skip-log-bin",
                "--secure-file-priv=NULL", "--innodb-buffer-pool-size=64M",
                f"--socket={sock}", f"--pid-file={state / 'mysql.pid'}",
                f"--log-error={state / 'mysql.log'}"]
        if not data.exists():
            subprocess.run(args + ["--initialize-insecure"], check=True)
        proc = subprocess.Popen(args)
        try:
            for _ in range(300):
                if proc.poll() is not None:
                    raise RuntimeError(f"MySQL stopped. See {state / 'mysql.log'}")
                if not Path(sock).exists():
                    time.sleep(.1)
                    continue
                try:
                    admin = pymysql.connect(unix_socket=sock, user="root", password=keys["root"])
                    break
                except pymysql.OperationalError as e:
                    if e.args[0] == 1045 and not (state / "secured").exists():
                        admin = pymysql.connect(unix_socket=sock, user="root", password="")
                        with admin.cursor() as cur:
                            cur.execute("ALTER USER 'root'@'localhost' IDENTIFIED BY %s", (keys["root"],))
                        break
                    if e.args[0] not in (2002, 2003, 2013):
                        raise
                    time.sleep(.1)
            else:
                raise TimeoutError("MySQL startup timed out")
            with admin, admin.cursor() as cur:
                (state / "secured").touch()
                cur.execute("CREATE DATABASE IF NOT EXISTS sana CHARACTER SET utf8mb4")
                cur.execute("USE sana")
                cur.execute("CREATE TABLE IF NOT EXISTS migrations (filename VARCHAR(150) PRIMARY KEY)")
                for file in sorted((ROOT / "database").glob("*.sql")):
                    cur.execute("SELECT 1 FROM migrations WHERE filename=%s", (file.name,))
                    if not cur.fetchone():
                        for sql in file.read_text().split(";"):
                            if sql.strip():
                                cur.execute(sql)
                        cur.execute("INSERT INTO migrations VALUES (%s)", (file.name,))
                        admin.commit()
                cur.execute("CREATE USER IF NOT EXISTS 'sana'@'localhost' IDENTIFIED BY %s", (keys["app"],))
                cur.execute("GRANT SELECT, INSERT, UPDATE, DELETE ON sana.* TO 'sana'@'localhost'")
            yield dict(unix_socket=sock, user="sana", password=keys["app"], database="sana"), keys["secret"]
        finally:
            if proc.poll() is None:
                proc.terminate()
            proc.wait(timeout=60)
