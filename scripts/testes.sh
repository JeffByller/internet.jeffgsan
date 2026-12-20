#!/bin/sh
# Roda o build do jogo (tsc + vite, MUNDO=0 pula) e os testes do app, tudo em container (não precisa de Node/Python no PC).
set -e
cd "$(dirname "$0")/.."
if [ "${MUNDO:-1}" != "0" ]; then
  docker run --rm -u "$(id -u):$(id -g)" -e HOME=/tmp -v "$PWD":/w -w /w/mundo node:22-alpine sh -c "npm ci --no-audit --no-fund --loglevel=error && npm run build"
fi
docker run --rm -u "$(id -u):$(id -g)" -e HOME=/tmp -v "$PWD":/w -w /w python:3.12-slim sh -c \
  "pip install -q --user -r requirements.txt pytest==8.* 2>/dev/null && python -m pytest -q -p no:cacheprovider tests"
