"""Split the pinned SmolLM2 Q4_0 file for the Pages build."""
import hashlib
import shutil
import sys
from pathlib import Path

source = Path(sys.argv[1]).read_bytes()
if hashlib.sha256(source).hexdigest() != "bcc3af2849ad6095af57e9b5cd43775256efdc66e306acb529172f92d0c04b03":
    raise SystemExit("Wrong model file")
out = Path(__file__).parent / "pages" / "weights-v1"
out.mkdir(parents=True, exist_ok=True)
step = 4 * 1024 * 1024
for i, offset in enumerate(range(0, len(source), step)):
    (out / f"{i:02}.bin").write_bytes(source[offset:offset + step])
for name in ("LICENSE-2.0.txt", "NOTICE.txt"):
    shutil.copy(Path(__file__).with_name(name), out)
