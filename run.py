import os
import signal
from pathlib import Path

from waitress import serve
from sana import create_app
from scripts.local_mysql import database


def stop(*_):
    raise KeyboardInterrupt


if __name__ == "__main__":
    os.umask(0o077)
    signal.signal(signal.SIGTERM, stop)
    host = os.getenv("SANA_HOST", "127.0.0.1")
    port = int(os.getenv("SANA_PORT", "5080"))
    state = Path(os.getenv("SANA_HOME", Path.home() / ".sana-health"))
    with database(state.resolve()) as (db, secret):
        app = create_app(db, secret)
        app.config["TRUSTED_HOSTS"] = ["localhost", "127.0.0.1", host]
        print(f"Sana Health → http://{host}:{port}  (Ctrl+C to stop)", flush=True)
        serve(app, host=host, port=port, max_request_body_size=32768)
