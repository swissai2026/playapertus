#!/usr/bin/env bash
# Verify your Public AI key works. Run from the repo root: ./scripts/check-api.sh
# Copy .env.example to .env and put your own key in it first.
set -euo pipefail
cd "$(dirname "$0")/.."
[ -f .env ] || { echo "FAIL: no .env. Copy .env.example to .env and add your key."; exit 1; }
set -a; . ./.env; set +a

echo "== 1. auth =="
code=$(curl -sS -o /tmp/pai-models.json -w '%{http_code}' "$PUBLICAI_BASE_URL/models" \
  -H "Authorization: Bearer $PUBLICAI_API_KEY" -H "User-Agent: $PUBLICAI_USER_AGENT")
[ "$code" = "200" ] || { echo "FAIL: /models returned $code"; head -c 300 /tmp/pai-models.json; exit 1; }
echo "  ok: key accepted"
echo "  Apertus models served:"
tr ',' '\n' < /tmp/pai-models.json | grep -o '"id":"[^"]*apertus[^"]*"' | sed 's/"id":/    /'

echo "== 2. the model actually answers =="
out=$(curl -sS "$PUBLICAI_BASE_URL/chat/completions" \
  -H "Authorization: Bearer $PUBLICAI_API_KEY" -H "User-Agent: $PUBLICAI_USER_AGENT" \
  -H 'Content-Type: application/json' \
  -d "{\"model\":\"$APERTUS_MODEL\",\"messages\":[{\"role\":\"user\",\"content\":\"Reply with exactly: OK\"}],\"max_tokens\":10}")
echo "  model served: $(echo "$out" | sed -n 's/.*"model":"\([^"]*\)".*/\1/p')"
echo "  backend:      $(echo "$out" | sed -n 's/.*"system_fingerprint":"\([^"]*\)".*/\1/p')"
echo "$out" | grep -q '"content"' || { echo "FAIL: no completion returned"; echo "$out" | head -c 300; exit 1; }
echo "  ok: completion returned"
echo "API OK"
