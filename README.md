# streamdock-herdr

![StreamDock Herdr tile styles](docs/hero-preview.svg)

A `.sdPlugin` (`cc.femto.streamdock.herdr.sdPlugin`) that puts your live [Herdr](https://herdr.dev) AI coding agents on programmable LCD keys. Press any key to focus that agent pane.

## Supported devices and hosts

- VSD Craft and StreamDock on macOS and Windows: Mirabox OEM decks and rebrands sold as VSDinside, Mirabox, TreasLin, Ajazz, and FHOOU (models including N3, N4, N4 Pro, 293, 293S, 293V3, and other `.sdPlugin` decks).
- Elgato Stream Deck 6.5+ on macOS and Windows: Mini, MK.2, XL, Stream Deck +, and similar models.
- OpenDeck on Linux, macOS, and Windows: any Mirabox, VSDinside, or Elgato deck OpenDeck supports.

## What it does

The plugin polls `herdr api snapshot` every 750ms and fills whatever slot keys you place on your deck. Agents waiting for input stay pinned at the top. Everything else sorts by `state_change_seq` descending, matching Herdr's `priority` sidebar.

Six tile styles are built in and switchable from the key inspector:

- Herdr uses a black monospace layout with filled, ringed, and hollow status dots matching Herdr's sidebar.
- Flood tints the whole key to the status color, puts a bright status pill at the top, and wraps the project name across two lines.
- Pop fills `WAIT`, `DONE`, and `ERR` keys with solid bright color and dims `IDLE` keys so only actionable agents stand out.
- Cockpit puts a hardware LED status bar across the top with micro-labels and a corner slot index.
- CRT renders a dark phosphor terminal with ASCII status glyphs.
- Neon uses a pure black background with a status-colored border that thickens when focused.

Drag Herdr Agent Slot onto as many keys as you want across one or more pages. If you copy-paste a key in VSD Craft or Stream Deck, the plugin catches the duplicate slot number and reassigns it automatically. Pressing an occupied key runs `herdr agent focus <paneId>`.

## Install on macOS

```bash
# VSD Craft (default)
npm run install-plugin

# Elgato Stream Deck
bash scripts/install.sh elgato

# Both VSD Craft and Elgato Stream Deck
bash scripts/install.sh all
```

Restart VSD Craft or Elgato Stream Deck, find Herdr -> Herdr Agent Slot, and drag it onto your keys.

## Install on Linux (OpenDeck)

```bash
bash scripts/install.sh opendeck
```

This installs `ws` inside `cc.femto.streamdock.herdr.sdPlugin/` and syncs the bundle to `~/.config/opendeck/plugins/cc.femto.streamdock.herdr.sdPlugin`. Restart OpenDeck to load the plugin.

## Preview without hardware

Run the live preview server to see your real Herdr agents and test focus clicks in a browser:

```bash
npm run preview
# or PORT=4847 npm run preview
```

To generate a standalone static preview with mock data instead:

```bash
node scripts/generate-preview.js
open preview.html
```

## Tests

```bash
npm test
```
