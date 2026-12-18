#!/bin/bash
set -eu
cd "$(dirname "$0")"
export PATH="/opt/homebrew/bin:/usr/local/bin:/Library/Frameworks/Python.framework/Versions/3.13/bin:$PATH"
umask 077
export PYTHONDONTWRITEBYTECODE=1
export SANA_HOME="${SANA_HOME:-$HOME/.sana-health}"
VENV="$SANA_HOME/venv"
mkdir -p "$SANA_HOME"
if ! test -x "$VENV/bin/python"; then python3 -m venv "$VENV"; fi
if ! cmp -s requirements.txt "$VENV/installed.txt"; then
  "$VENV/bin/python" -m pip install -r requirements.txt
  cp requirements.txt "$VENV/installed.txt"
fi
exec "$VENV/bin/python" run.py
