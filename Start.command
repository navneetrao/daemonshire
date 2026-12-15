#!/bin/zsh
cd "$(dirname "$0")" || exit 1
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
if ! command -v node >/dev/null; then
  echo "Install Node.js 20 or newer from https://nodejs.org and reopen this launcher."
  exit 1
fi
exec node server.js --open
