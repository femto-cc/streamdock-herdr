const PLUGIN_DIR = 'cc.femto.streamdock.herdr.sdPlugin';
const REPO_URL = 'https://github.com/femto-cc/streamdock-herdr.git';

export const OS_LIST = [
  { id: 'macos', label: 'macOS' },
  { id: 'windows', label: 'Windows' },
  { id: 'linux', label: 'Linux' },
];

export const HOSTS_BY_OS = {
  macos: [
    { id: 'vsd', label: 'VSD Craft / StreamDock' },
    { id: 'elgato', label: 'Elgato Stream Deck' },
    { id: 'opendeck', label: 'OpenDeck' },
    { id: 'all', label: 'VSD + Elgato (Both)' },
  ],
  windows: [
    { id: 'vsd', label: 'VSD Craft / StreamDock' },
    { id: 'elgato', label: 'Elgato Stream Deck' },
    { id: 'opendeck', label: 'OpenDeck' },
  ],
  linux: [{ id: 'opendeck', label: 'OpenDeck' }],
};

const RECIPES = {
  macos: {
    vsd: {
      commands: `git clone ${REPO_URL}\ncd streamdock-herdr\nnpm run install-plugin`,
      destPath: `~/Library/Application Support/HotSpot/StreamDock/plugins/${PLUGIN_DIR}`,
      restartNote:
        'Restart VSD Craft, open the Herdr category, and drag Herdr Agent Slot onto your keys.',
    },
    elgato: {
      commands: `git clone ${REPO_URL}\ncd streamdock-herdr\nbash scripts/install.sh elgato`,
      destPath: `~/Library/Application Support/com.elgato.StreamDeck/Plugins/${PLUGIN_DIR}`,
      restartNote:
        'Restart Elgato Stream Deck 6.5+, find Herdr in the action list, and drag tiles onto your deck.',
    },
    opendeck: {
      commands: `git clone ${REPO_URL}\ncd streamdock-herdr\nbash scripts/install.sh opendeck`,
      destPath: `~/.config/opendeck/plugins/${PLUGIN_DIR}`,
      restartNote: 'Restart OpenDeck to load the bundle, then place Herdr actions on any key.',
    },
    all: {
      commands: `git clone ${REPO_URL}\ncd streamdock-herdr\nbash scripts/install.sh all`,
      destPath: `VSD Craft + Elgato Stream Deck plugin directories (${PLUGIN_DIR})`,
      restartNote:
        'Restart VSD Craft and Elgato Stream Deck. Both hosts receive synced copies of the plugin.',
    },
  },
  windows: {
    vsd: {
      commands: [
        `git clone ${REPO_URL}`,
        `cd streamdock-herdr\\${PLUGIN_DIR}`,
        'npm install --omit=dev',
        `$dest = "$env:APPDATA\\HotSpot\\StreamDock\\plugins\\${PLUGIN_DIR}"`,
        'New-Item -ItemType Directory -Force $dest | Out-Null',
        'Copy-Item -Recurse -Force .\\* $dest',
      ].join('\n'),
      destPath: `%APPDATA%\\HotSpot\\StreamDock\\plugins\\${PLUGIN_DIR}`,
      restartNote:
        'Run in PowerShell, then restart VSD Craft or StreamDock and drag Herdr actions onto keys.',
    },
    elgato: {
      commands: [
        `git clone ${REPO_URL}`,
        `cd streamdock-herdr\\${PLUGIN_DIR}`,
        'npm install --omit=dev',
        `$dest = "$env:APPDATA\\Elgato\\StreamDeck\\Plugins\\${PLUGIN_DIR}"`,
        'New-Item -ItemType Directory -Force $dest | Out-Null',
        'Copy-Item -Recurse -Force .\\* $dest',
      ].join('\n'),
      destPath: `%APPDATA%\\Elgato\\StreamDeck\\Plugins\\${PLUGIN_DIR}`,
      restartNote:
        'Run in PowerShell, then restart Elgato Stream Deck 6.5+ to load the Herdr category.',
    },
    opendeck: {
      commands: [
        `git clone ${REPO_URL}`,
        `cd streamdock-herdr\\${PLUGIN_DIR}`,
        'npm install --omit=dev',
        `$dest = "$env:APPDATA\\opendeck\\plugins\\${PLUGIN_DIR}"`,
        'New-Item -ItemType Directory -Force $dest | Out-Null',
        'Copy-Item -Recurse -Force .\\* $dest',
      ].join('\n'),
      destPath: `%APPDATA%\\opendeck\\plugins\\${PLUGIN_DIR}`,
      restartNote:
        'Run in PowerShell, then restart OpenDeck and assign Herdr actions to your keys.',
    },
  },
  linux: {
    opendeck: {
      commands: `git clone ${REPO_URL}\ncd streamdock-herdr\nbash scripts/install.sh opendeck`,
      destPath: `~/.config/opendeck/plugins/${PLUGIN_DIR}`,
      restartNote:
        'Installs ws inside the plugin bundle and syncs it via rsync. Restart OpenDeck to load.',
    },
  },
};

export function getInstallRecipe(osId, hostId) {
  const validOs = RECIPES[osId] ? osId : 'macos';
  const hosts = HOSTS_BY_OS[validOs];
  const matchedHost = hosts.find((h) => h.id === hostId) || hosts[0];
  const recipe = RECIPES[validOs][matchedHost.id];
  return {
    osId: validOs,
    hostId: matchedHost.id,
    hostLabel: matchedHost.label,
    commands: recipe.commands,
    destPath: recipe.destPath,
    restartNote: recipe.restartNote,
  };
}
