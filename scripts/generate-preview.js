#!/usr/bin/env node
const fs = require('node:fs');
const path = require('node:path');
const { sortAgents } = require('../cc.femto.streamdock.herdr.sdPlugin/plugin/herdr');
const {
  VALID_STYLES,
  renderTileSvg,
} = require('../cc.femto.streamdock.herdr.sdPlugin/plugin/render');

const SAMPLE_AGENTS_11 = sortAgents([
  {
    paneId: 'w1:p1',
    workspaceId: 'w1',
    tabId: 'w1:t1',
    agent: 'omp',
    status: 'WAIT',
    focused: false,
    project: 'streamdock-herdr',
    title: '',
    stateChangeSeq: 110,
  },
  {
    paneId: 'w1:p2',
    workspaceId: 'w1',
    tabId: 'w1:t2',
    agent: 'claude',
    status: 'WAIT',
    focused: false,
    project: 'api-gateway',
    title: '',
    stateChangeSeq: 109,
  },
  {
    paneId: 'w2:p1',
    workspaceId: 'w2',
    tabId: 'w2:t1',
    agent: 'claude',
    status: 'DONE',
    focused: false,
    project: 'web-app',
    title: '',
    stateChangeSeq: 108,
  },
  {
    paneId: 'w3:p1',
    workspaceId: 'w3',
    tabId: 'w3:t1',
    agent: 'codex',
    status: 'RUN',
    focused: true,
    project: 'billing-svc',
    title: '',
    stateChangeSeq: 107,
  },
  {
    paneId: 'w3:p2',
    workspaceId: 'w3',
    tabId: 'w3:t2',
    agent: 'omp',
    status: 'RUN',
    focused: false,
    project: 'search-index',
    title: '',
    stateChangeSeq: 106,
  },
  {
    paneId: 'w4:p1',
    workspaceId: 'w4',
    tabId: 'w4:t1',
    agent: 'gemini',
    status: 'IDLE',
    focused: false,
    project: 'docs-site',
    title: '',
    stateChangeSeq: 105,
  },
  {
    paneId: 'w4:p2',
    workspaceId: 'w4',
    tabId: 'w4:t2',
    agent: 'aider',
    status: 'IDLE',
    focused: false,
    project: 'infra-tf',
    title: '',
    stateChangeSeq: 104,
  },
  {
    paneId: 'w5:p1',
    workspaceId: 'w5',
    tabId: 'w5:t1',
    agent: 'codex',
    status: 'IDLE',
    focused: false,
    project: 'mobile-sdk',
    title: '',
    stateChangeSeq: 103,
  },
  {
    paneId: 'w6:p1',
    workspaceId: 'w6',
    tabId: 'w6:t1',
    agent: 'omp',
    status: 'IDLE',
    focused: false,
    project: 'metrics-pipe',
    title: '',
    stateChangeSeq: 102,
  },
  {
    paneId: 'w7:p1',
    workspaceId: 'w7',
    tabId: 'w7:t1',
    agent: 'claude',
    status: 'ERR',
    focused: false,
    project: 'auth-worker',
    title: '',
    stateChangeSeq: 101,
  },
  {
    paneId: 'w8:p1',
    workspaceId: 'w8',
    tabId: 'w8:t1',
    agent: 'codex',
    status: 'ERR',
    focused: false,
    project: 'worker-queue',
    title: '',
    stateChangeSeq: 100,
  },
]);

const SCENARIOS = [
  {
    id: 'n3-active',
    device: 'n3',
    name: 'StreamDock N3 — Active (5 agents, 6 keys)',
    offline: false,
    keyCount: 6,
    cols: 3,
    agents: SAMPLE_AGENTS_11.slice(0, 5),
  },
  {
    id: 'n3-offline',
    device: 'n3',
    name: 'StreamDock N3 — Herdr Offline',
    offline: true,
    keyCount: 6,
    cols: 3,
    agents: [],
  },
  {
    id: '293s-active',
    device: '293s',
    name: 'Stream Dock 293S — Active (11 agents, 5×3 = 15 keys)',
    offline: false,
    keyCount: 15,
    cols: 5,
    agents: SAMPLE_AGENTS_11,
  },
];

function renderDeck(scenario, style) {
  const keys = Array.from({ length: scenario.keyCount }, (_, i) => {
    const slot = i + 1;
    const agent = scenario.offline ? null : (scenario.agents[i] ?? null);
    const svg = renderTileSvg(agent, slot, scenario.offline, style);
    const label = agent
      ? `${agent.agent} · ${agent.project} (${agent.status})`
      : scenario.offline
        ? 'Herdr Offline'
        : `Empty Slot #${slot}`;
    return `<button class="lcd-key" title="${label}" onclick="logPress('${label.replace(/'/g, "\\'")}')">${svg}</button>`;
  }).join('\n');

  const bottomControls =
    scenario.device === 'n3'
      ? `<div class="n3-bottom">
        <div class="knobs">
          <div class="knob"><span>K1</span></div>
          <div class="knob"><span>K2</span></div>
          <div class="knob"><span>K3</span></div>
        </div>
        <div class="plain-buttons">
          <div class="plain-btn"></div>
          <div class="plain-btn"></div>
          <div class="plain-btn"></div>
        </div>
      </div>`
      : '';

  const spanClass = scenario.device === '293s' ? ' deck-wide' : '';

  return `
  <section class="deck-card${spanClass}">
    <h2>${scenario.name}</h2>
    <div class="n3-chassis">
      <div class="lcd-grid cols-${scenario.cols}">
        ${keys}
      </div>
      ${bottomControls}
    </div>
  </section>`;
}

const stylePanels = VALID_STYLES.map((style) => {
  const hidden = style === 'herdr' ? '' : ' hidden';
  return `<div class="style-panel" id="panel-${style}"${hidden}>
    ${SCENARIOS.map((s) => renderDeck(s, style)).join('\n')}
  </div>`;
}).join('\n');

const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>StreamDock — Herdr Plugin Static Preview</title>
  <style>
    :root { color-scheme: dark; }
    body {
      margin: 0;
      padding: 32px;
      background: #090d16;
      color: #e2e8f0;
      font-family: system-ui, -apple-system, sans-serif;
    }
    header {
      max-width: 960px;
      margin: 0 auto 24px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 16px;
      flex-wrap: wrap;
    }
    h1 { margin: 0 0 6px; font-size: 22px; }
    p { margin: 0; color: #94a3b8; font-size: 14px; }
    .style-bar { display: flex; gap: 6px; align-items: center; }
    .style-btn {
      background: #161d2b;
      color: #cbd5e1;
      border: 1px solid #2b3548;
      border-radius: 8px;
      padding: 6px 10px;
      font-size: 12px;
      font-weight: 600;
      cursor: pointer;
    }
    .style-btn.active { background: #2563eb; border-color: #3b82f6; color: #fff; }
    .style-panel {
      max-width: 960px;
      margin: 0 auto;
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(400px, 1fr));
      gap: 28px;
    }
    .style-panel[hidden] { display: none; }
    .deck-card h2 { font-size: 15px; color: #cbd5e1; margin: 0 0 12px; }
    .n3-chassis {
      background: linear-gradient(160deg, #1e2430, #11151d);
      border: 1px solid #2d3748;
      border-radius: 24px;
      padding: 24px;
      box-shadow: 0 20px 50px rgba(0,0,0,0.55);
    }
    .deck-wide { grid-column: 1 / -1; }
    .lcd-grid { display: grid; gap: 14px; }
    .lcd-grid.cols-3 { grid-template-columns: repeat(3, 1fr); }
    .lcd-grid.cols-5 { grid-template-columns: repeat(5, 1fr); }
    .lcd-key {
      all: unset;
      cursor: pointer;
      display: block;
      aspect-ratio: 1 / 1;
      border-radius: 14px;
      overflow: hidden;
      background: #000;
      box-shadow: inset 0 0 0 2px #0b0f17, 0 4px 12px rgba(0,0,0,0.5);
      transition: transform 80ms ease;
    }
    .lcd-key:active { transform: scale(0.96); }
    .lcd-key svg { width: 100%; height: 100%; display: block; }
    .n3-bottom {
      margin-top: 22px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 16px;
    }
    .knobs { display: flex; gap: 16px; }
    .knob {
      width: 54px;
      height: 54px;
      border-radius: 50%;
      background: radial-gradient(circle at 35% 35%, #374151, #111827);
      border: 2px solid #475569;
      display: grid;
      place-items: center;
      font-size: 11px;
      color: #94a3b8;
    }
    .plain-buttons { display: flex; gap: 10px; }
    .plain-btn {
      width: 34px;
      height: 18px;
      border-radius: 6px;
      background: #1f2937;
      border: 1px solid #374151;
    }
    #log {
      max-width: 960px;
      margin: 24px auto 0;
      padding: 12px 16px;
      border-radius: 10px;
      background: #111827;
      border: 1px solid #1f2937;
      font-family: ui-monospace, SFMono-Regular, monospace;
      font-size: 13px;
      color: #93c5fd;
    }
  </style>
</head>
<body>
  <header>
    <div>
      <h1>StreamDock — <code>cc.femto.streamdock.herdr</code> Static Preview</h1>
      <p>Mock data rendered by <code>plugin/render.js</code>. Click any LCD key to simulate <code>keyDown</code>.</p>
    </div>
    <div class="style-bar">
      <button class="style-btn active" id="st-herdr" onclick="setStyle('herdr')">Herdr</button>
      <button class="style-btn" id="st-flood" onclick="setStyle('flood')">Flood</button>
      <button class="style-btn" id="st-pop" onclick="setStyle('pop')">Pop</button>
      <button class="style-btn" id="st-cockpit" onclick="setStyle('cockpit')">Cockpit</button>
      <button class="style-btn" id="st-crt" onclick="setStyle('crt')">CRT</button>
      <button class="style-btn" id="st-neon" onclick="setStyle('neon')">Neon</button>
    </div>
  </header>
  <main>
    ${stylePanels}
  </main>
  <div id="log">Ready. Click a key to simulate focus.</div>
  <script>
    function setStyle(st) {
      for (const s of ['herdr', 'flood', 'pop', 'cockpit', 'crt', 'neon']) {
        document.getElementById('st-' + s).classList.toggle('active', s === st);
        document.getElementById('panel-' + s).hidden = s !== st;
      }
    }
    function logPress(label) {
      document.getElementById('log').textContent = 'keyDown → ' + label;
    }
  </script>
</body>
</html>
`;

const outPath = path.join(__dirname, '..', 'preview.html');
fs.writeFileSync(outPath, html, 'utf8');
console.log(`Wrote ${outPath}`);
