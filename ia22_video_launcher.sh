#!/data/data/com.termux/files/usr/bin/bash
set -u

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
CFG_FILE="$SCRIPT_DIR/config.json"

echo "🎥 [NetSecurePro IA] Chargement IA22 Video Launcher..."

if ! command -v jq >/dev/null 2>&1; then
  echo "❌ 'jq' n'est pas installé. Exécutez : pkg install jq"
  exit 1
fi

if [[ ! -f "$CFG_FILE" ]]; then
  echo "❌ Fichier introuvable : $CFG_FILE"
  exit 1
fi

FLUX=$(jq -r '.flux // empty' "$CFG_FILE")

case "$FLUX" in
  youtube)
    URL=$(jq -r '.youtube_url // empty' "$CFG_FILE")
    ;;
  peertube)
    URL=$(jq -r '.peertube_url // empty' "$CFG_FILE")
    ;;
  *)
    echo "⚠️ Flux non reconnu ou vide"
    exit 1
    ;;
esac

if [[ -z "$URL" ]]; then
  echo "⚠️ URL vide pour le flux '$FLUX'"
  exit 1
fi

am start -a android.intent.action.VIEW -d "$URL"

