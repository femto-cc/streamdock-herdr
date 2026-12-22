#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
PLUGIN_NAME="cc.femto.streamdock.herdr.sdPlugin"
SRC="$ROOT_DIR/$PLUGIN_NAME"
TARGET="${1:-vsd}"

if [[ ! -d "$SRC/node_modules" ]]; then
  echo "Installing plugin dependencies..."
  (cd "$SRC" && npm install --omit=dev)
fi

install_to() {
  local label="$1"
  local dest="$2"
  mkdir -p "$(dirname "$dest")"
  rsync -av --delete "$SRC/" "$dest/"
  echo "Installed $PLUGIN_NAME for $label -> $dest"
}

case "$TARGET" in
  vsd)
    install_to "VSD Craft" "$HOME/Library/Application Support/HotSpot/StreamDock/plugins/$PLUGIN_NAME"
    echo "Restart VSD Craft to load the plugin."
    ;;
  elgato)
    install_to "Elgato Stream Deck" "$HOME/Library/Application Support/com.elgato.StreamDeck/Plugins/$PLUGIN_NAME"
    echo "Restart Elgato Stream Deck to load the plugin."
    ;;
  opendeck)
    install_to "OpenDeck" "$HOME/.config/opendeck/plugins/$PLUGIN_NAME"
    echo "Restart OpenDeck to load the plugin."
    ;;
  all)
    install_to "VSD Craft" "$HOME/Library/Application Support/HotSpot/StreamDock/plugins/$PLUGIN_NAME"
    install_to "Elgato Stream Deck" "$HOME/Library/Application Support/com.elgato.StreamDeck/Plugins/$PLUGIN_NAME"
    echo "Restart VSD Craft / Elgato Stream Deck to load the plugin."
    ;;
  *)
    echo "Usage: $0 [vsd|elgato|opendeck|all]" >&2
    exit 1
    ;;
esac
