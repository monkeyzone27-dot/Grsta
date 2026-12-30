#!/bin/bash
cd "$(dirname "$0")" || exit 1
if ! command -v python3 >/dev/null; then
  echo "Instale Python 3 ou hospede os arquivos em HTTPS. Veja README.md."
  exit 1
fi
echo "Monkey Gestão — acesse http://127.0.0.1:8000 e mantenha esta janela aberta."
(sleep 1; open http://127.0.0.1:8000) &
exec python3 -m http.server 8000 --bind 127.0.0.1
