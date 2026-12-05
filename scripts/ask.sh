#!/usr/bin/env bash
# Ask Apertus one question: ./scripts/ask.sh "Your question"
set -euo pipefail
source "$(dirname "$0")/../.env"

curl -s "$PUBLICAI_BASE_URL/chat/completions" \
  -H "Authorization: Bearer $PUBLICAI_API_KEY" \
  -H "User-Agent: $PUBLICAI_USER_AGENT" \
  -H "Content-Type: application/json" \
  -d "$(jq -n --arg m "$APERTUS_MODEL" --arg q "${1:-Say hi}" \
    '{model: $m, messages: [{role: "user", content: $q}], max_tokens: 300}')" |
  jq -r '.choices[0].message.content // .'
