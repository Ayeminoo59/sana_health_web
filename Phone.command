#!/bin/bash
set -eu
cd "$(dirname "$0")"
iface="$(route -n get default | awk '/interface:/ {print $2}')"
address="$(ipconfig getifaddr "$iface" || true)"
case "$address" in
  192.168.*|10.*|172.1[6-9].*|172.2[0-9].*|172.3[01].*) ;;
  *) echo 'Connect to a trusted private Wi-Fi network first.'; exit 1;;
esac
echo "Local Wi-Fi test only. HTTP is unencrypted. Use fictional data and a test password."
echo "Open http://$address:${SANA_PORT:-5080} on the same network. Stop with Ctrl+C."
export SANA_HOST="$address"
exec ./Start.command
