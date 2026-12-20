import os
from pathlib import Path
import shutil
import subprocess
import sys
import time
import webbrowser

import httpx
import uvicorn

from api import app

model = Path.home() / ".sana-health/models/sana-360m.gguf"
binary = shutil.which("llama-server") or "/Applications/Ollama.app/Contents/Resources/llama-server"
port = int(os.getenv("SANA_AI_PORT", "5387"))
url = f"http://127.0.0.1:{port}/"


def run():
    process = None
    try:
        if "SANA_LLM" not in os.environ:
            if not model.exists() or not Path(binary).is_file():
                sys.exit("Install llama-server and run the model setup first. See README.md.")
            process = subprocess.Popen([binary, "-m", str(model), "--host", "127.0.0.1",
                "--port", "5391", "-c", "1024", "-np", "1", "--no-webui", "--log-disable"])
            with httpx.Client(trust_env=False, timeout=1) as client:
                for _ in range(100):
                    if process.poll() is not None:
                        sys.exit("Could not start llama-server. Check port 5391.")
                    try:
                        if client.get("http://127.0.0.1:5391/health").is_success:
                            break
                    except httpx.HTTPError:
                        pass
                    time.sleep(.3)
                else:
                    sys.exit("Model startup timed out.")
        print("Sana Health AI", url, flush=True)
        if "--open" in sys.argv:
            import threading
            threading.Timer(1, webbrowser.open, args=(url,)).start()
        uvicorn.run(app, host="127.0.0.1", port=port, access_log=False)
    finally:
        if process and process.poll() is None:
            process.terminate()
            process.wait(timeout=10)


if __name__ == "__main__":
    run()
