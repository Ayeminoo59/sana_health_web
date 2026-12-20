#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")"
export PATH="/opt/homebrew/bin:/usr/local/bin:/Library/Frameworks/Python.framework/Versions/3.13/bin:$PATH"
umask 077
home="$HOME/.sana-health"
envdir="$home/ai-venv"
mkdir -p "$home/models"
if [[ ! -x "$envdir/bin/python" ]]; then python3 -m venv "$envdir"; fi
if ! cmp -s assistant/requirements.txt "$envdir/installed.txt"; then
  "$envdir/bin/python" -m pip install -r assistant/requirements.txt
  cp assistant/requirements.txt "$envdir/installed.txt"
fi
if [[ ! -x portable/node_modules/.bin/esbuild ]] || ! cmp -s portable/package-lock.json portable/node_modules/sana-lock.json; then
  npm ci --prefix portable --no-fund --no-audit
  cp portable/package-lock.json portable/node_modules/sana-lock.json
fi
node portable/build.mjs
model="$home/models/sana-360m.gguf"
if [[ ! -f "$model" && -z "${SANA_LLM:-}" ]]; then
  echo "Downloading SmolLM2 (271 MB)"
  url="https://huggingface.co/bartowski/SmolLM2-360M-Instruct-GGUF/resolve/7be6f65f1db715fe5dc5a4634c0d459b4eed42ec/SmolLM2-360M-Instruct-Q4_K_M.gguf"
  curl --proto '=https' --proto-redir '=https' -fL --retry 2 "$url" -o "$model.part"
  echo "2fa3f013dcdd7b99f9b237717fa0b12d75bbb89984cc1274be1471a465bac9c2  $model.part" | shasum -a 256 -c -
  mv "$model.part" "$model"
fi
exec "$envdir/bin/python" assistant/serve.py --open
