#!/usr/bin/env bash
# Saves your Anthropic API key to .env.local (git-ignored, readable only by you).
# The key is hidden while you paste it and is never printed in full.
set -euo pipefail
cd "$(dirname "$0")/.."
printf 'Paste your Anthropic API key (it will stay hidden), then press Enter: '
IFS= read -rs KEY
echo
KEY="${KEY//[$'\t\r\n ']/}"
if [[ -z "$KEY" ]]; then
  echo "Nothing was pasted. Try again: right-click > Paste, or Ctrl+Shift+V, then Enter."
  exit 1
fi
if [[ "$KEY" != sk-ant-* ]]; then
  echo "That doesn't look like an Anthropic key (they start with sk-ant-). Nothing saved."
  exit 1
fi
umask 177
printf 'ANTHROPIC_API_KEY=%s\n' "$KEY" > .env.local
chmod 600 .env.local
echo "Saved: ${KEY:0:10}... (${#KEY} characters). You can close this tab."
unset KEY
