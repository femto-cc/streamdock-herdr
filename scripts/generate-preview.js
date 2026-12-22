#!/usr/bin/env node
const fs = require('node:fs');
const path = require('node:path');
const { sortAgents } = require('../cc.femto.streamdock.herdr.sdPlugin/plugin/herdr');
const {
  renderTileSvg,
  VALID_STYLES,
} = require('../cc.femto.streamdock.herdr.sdPlugin/plugin/render');

const MOCK_AGENTS_6 = sortAgents([
  {
    paneId: 'w1:p1',
    workspaceId: 'w1',
    tabId: 'w1:t1',
    agent: 'omp',
    status: 'WAIT',
    focused: false,
    project: 'streamdock-herdr',
    title: 'omp',
    stateChangeSeq: 900,
  },
  {
    paneId: 'w2:p1',
    workspaceId: 'w2',
    tabId: 'w2:t1',
    agent: 'claude',
    status: 'DONE',
    focused: false,
    project: 'api-gateway',
    title: 'claude',
    stateChangeSeq: 880,
  },
  {
    paneId: 'w3:p1',
    workspaceId: 'w3',
    tabId: 'w3:t1',
    agent: 'codex',
    status: 'RUN',
    focused: true,
    project: 'web-app',
    title: 'codex',
    stateChangeSeq: 860,
  },
  {
    paneId: 'w4:p1',
    workspaceId: 'w4',
    tabId: 'w4:t1',
    agent: 'gemini',
    status: 'IDLE',
    focused: false,
    project: 'billing-svc',
    title: 'gemini',
    stateChangeSeq: 840,
  },
  {
    paneId: 'w5:p1',
    workspaceId: 'w5',
    tabId: 'w5:t1',
    agent: 'claude',
    status: 'ERR',
    focused: false,
    project: 'docs-site',
    title: 'claude',
    stateChangeSeq: 820,
  },
]);

const MOCK_AGENTS_15 = sortAgents([
  ...MOCK_AGENTS_6,
  {
    paneId: 'w6:p1',
    workspaceId: 'w6',
    tabId: 'w6:t1',
    agent: 'omp',
    status: 'RUN',
    focused: false,
    project: 'search-index',
    title: 'omp',
    stateChangeSeq: 800,
  },
  {
    paneId: 'w7:p1',
    workspaceId: 'w7',
    tabId: 'w7:t1',
    agent: 'aider',
    status: 'IDLE',
    focused: false,
    project: 'auth-worker',
    title: 'aider',
    stateChangeSeq: 780,
  },
  {
    paneId: 'w8:p1',
    workspaceId: 'w8',
    tabId: 'w8:t1',
    agent: 'codex',
    status: 'IDLE',
    focused: false,
    project: 'mobile-sdk',
    title: 'codex',
    stateChangeSeq: 760,
  },
  {
    paneId: 'w9:p1',
    workspaceId: 'w9',
    tabId: 'w9:t1',
    agent: 'claude',
    status: 'IDLE',
    focused: false,
    project: 'infra-tf',
    title: 'claude',
    stateChangeSeq: 740,
  },
  {
    paneId: 'w10:p1',
    workspaceId: 'w10',
    tabId: 'w10:t1',
    agent: 'omp',
    status: 'IDLE',
    focused: false,
    project: 'metrics-pipe',
    title: 'omp',
    stateChangeSeq: 720,
  },
  {
    paneId: 'w11:p1',
    workspaceId: 'w11',
    tabId: 'w11:t1',
    agent: 'gemini',
    status: 'IDLE',
    focused: false,
    project: 'worker-queue',
    title: 'gemini',
    stateChangeSeq: 700,
  },
]);

function renderKeys(agents, count, style) {
  return Array.from({ length: count }, (_, idx) => {
    const slot = idx + 1;
    const agent = agents[idx] || null;
    const svg = renderTileSvg(agent, slot, false, style);
    const label = agent
      ? `${agent.agent} · ${agent.project} (${agent.status})`
      : `Empty slot #${slot}`;
    return `<button class="lcd-key" title="${label}" onclick="logPress('${label.replace(/'/g, "\\'")}')">${svg}</button>`;
  }).join('\n');
}

const stylePanels = VALID_STYLES.map((style) => {
  const hidden = style === 'herdr' ? '' : ' hidden';
  return `<div class="style-panel" id="panel-${style}"${hidden}>
    <section class="deck-card">
      <h2>StreamDock N3 (6 keys · 64×64)</h2>
      <div class="chassis">
        <div class="n3-left">
          <div class="lcd-grid cols-3" data-px="64">${renderKeys(MOCK_AGENTS_6, 6, style)}</div>
          <div class="paging-row">
            <div class="round-btn"></div>
            <div class="round-btn"></div>
            <div class="round-btn"></div>
          </div>
        </div>
        <div class="n3-right">
          <div class="dial dial-lg"></div>
          <div class="dial-pair">
            <div class="dial dial-sm"></div>
            <div class="dial dial-sm"></div>
          </div>
        </div>
      </div>
    </section>

    <section class="deck-card">
      <h2>StreamDock 293S (15 keys · 85×85)</h2>
      <div class="chassis">
        <div class="lcd-grid cols-5" data-px="85">${renderKeys(MOCK_AGENTS_15, 15, style)}</div>
        <div class="info-strip">
          <strong>${MOCK_AGENTS_15.length}</strong>
          <span>AGENTS</span>
        </div>
      </div>
    </section>

    <section class="deck-card">
      <h2>Elgato Stream Deck MK.2 (15 keys · 72×72)</h2>
      <div class="chassis">
        <div class="lcd-grid cols-5" data-px="72">${renderKeys(MOCK_AGENTS_15, 15, style)}</div>
      </div>
    </section>

    <section class="deck-card">
      <h2>StreamDock 293V3 (15 keys · 112×112)</h2>
      <div class="chassis chassis-alu">
        <div class="lcd-grid cols-5" data-px="112">${renderKeys(MOCK_AGENTS_15, 15, style)}</div>
      </div>
    </section>
  </div>`;
}).join('\n');

const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Herdr StreamDock — Static Preview</title>
  <style>
    :root { color-scheme: dark; --key: 68px; --gap: 10px; }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 28px;
      background: #0b0e14;
      color: #e2e8f0;
      font-family: system-ui, -apple-system, BlinkMacSystemFont, sans-serif;
    }
    header {
      max-width: 1120px;
      margin: 0 auto 24px;
      display: flex;
      justify-content: space-between;
      align-items: flex-end;
      gap: 16px;
      flex-wrap: wrap;
    }
    header h1 { margin: 0 0 6px; font-size: 22px; }
    header p { margin: 0; color: #94a3b8; font-size: 13px; }
    .controls { display: flex; flex-direction: column; align-items: flex-end; gap: 8px; }
    .style-bar { display: flex; gap: 6px; flex-wrap: wrap; }
    .style-btn {
      background: #1e293b;
      color: #cbd5e1;
      border: 1px solid #334155;
      border-radius: 8px;
      padding: 5px 11px;
      font-size: 12px;
      font-weight: 600;
      cursor: pointer;
    }
    .style-btn.active { background: #2563eb; border-color: #3b82f6; color: #fff; }
    .style-panel {
      max-width: 1120px;
      margin: 0 auto;
      display: flex;
      flex-wrap: wrap;
      gap: 28px;
      align-items: flex-start;
    }
    .style-panel[hidden] { display: none; }
    .deck-card h2 { font-size: 14px; color: #cbd5e1; margin: 0 0 10px; font-weight: 600; }
    .chassis {
      background: linear-gradient(160deg, #252932, #171a21);
      border: 1px solid #333a47;
      border-radius: 22px;
      padding: 24px;
      box-shadow: 0 20px 50px rgba(0,0,0,0.55);
      display: inline-flex;
      gap: 24px;
      align-items: center;
    }
    .chassis-alu {
      background: linear-gradient(150deg, #4b5563, #2d333d 48%, #3f4754);
      border-color: #64748b;
    }
    .n3-left { display: flex; flex-direction: column; gap: 18px; }
    .n3-right {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: space-between;
      gap: 22px;
      padding: 0 6px;
    }
    .lcd-grid { display: grid; gap: var(--gap); }
    .lcd-grid.cols-3 { grid-template-columns: repeat(3, var(--key)); }
    .lcd-grid.cols-5 { grid-template-columns: repeat(5, var(--key)); }
    .lcd-key {
      all: unset;
      cursor: pointer;
      display: block;
      width: var(--key);
      height: var(--key);
      border-radius: 10px;
      overflow: hidden;
      border: 2px solid #090b10;
      background: #0a0c10;
      box-shadow: inset 0 1px 0 rgba(255,255,255,0.08), 0 3px 8px rgba(0,0,0,0.5);
      transition: transform 80ms ease;
    }
    .lcd-key:hover { border-color: #60a5fa; }
    .lcd-key:active { transform: scale(0.95); }
    .lcd-key svg, .lcd-key canvas { width: 100%; height: 100%; display: block; }
    .lcd-key canvas { image-rendering: pixelated; }
    .paging-row {
      display: grid;
      grid-template-columns: repeat(3, var(--key));
      gap: var(--gap);
      justify-items: center;
    }
    .round-btn {
      width: 44px;
      height: 44px;
      border-radius: 50%;
      background: radial-gradient(circle at 35% 30%, #3a404d, #1f232b);
      border: 3px solid #14171d;
      box-shadow: inset 0 1px 2px rgba(255,255,255,0.1), 0 2px 6px rgba(0,0,0,0.6);
    }
    .dial {
      border-radius: 50%;
      background: conic-gradient(from 40deg, #4b5260, #232832, #6b7385, #232832, #4b5260);
      border: 4px solid #11141a;
      box-shadow: inset 0 0 0 2px rgba(255,255,255,0.12), 0 6px 14px rgba(0,0,0,0.65);
    }
    .dial-lg { width: 104px; height: 104px; }
    .dial-sm { width: 52px; height: 52px; }
    .dial-pair { display: flex; gap: 22px; }
    .info-strip {
      width: 54px;
      align-self: stretch;
      border-radius: 10px;
      background: linear-gradient(180deg, #0b0f17, #111827);
      border: 2px solid #090b10;
      box-shadow: inset 0 0 12px rgba(0,0,0,0.8);
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 6px;
      color: #64748b;
      font-size: 10px;
      font-family: ui-monospace, SFMono-Regular, monospace;
      text-align: center;
      padding: 8px 4px;
    }
    .info-strip strong { color: #38bdf8; font-size: 13px; }
    #log {
      max-width: 1120px;
      margin: 22px auto 0;
      padding: 12px 16px;
      background: #0f172a;
      border: 1px solid #1e293b;
      border-radius: 12px;
      font-family: ui-monospace, SFMono-Regular, monospace;
      font-size: 12px;
      color: #93c5fd;
    }
  </style>
</head>
<body>
  <header>
    <div>
      <h1>Herdr StreamDock — Static Preview</h1>
      <p>Mock data rendered by <code>plugin/render.js</code>. Click any key to simulate <code>keyDown</code>.</p>
    </div>
    <div class="controls">
      <div class="style-bar">
        <button class="style-btn active" id="st-herdr" onclick="setStyle('herdr')">Herdr</button>
        <button class="style-btn" id="st-flood" onclick="setStyle('flood')">Flood</button>
        <button class="style-btn" id="st-pop" onclick="setStyle('pop')">Pop</button>
        <button class="style-btn" id="st-cockpit" onclick="setStyle('cockpit')">Cockpit</button>
        <button class="style-btn" id="st-crt" onclick="setStyle('crt')">CRT</button>
        <button class="style-btn" id="st-neon" onclick="setStyle('neon')">Neon</button>
      </div>
      <div class="style-bar">
        <button class="style-btn active" id="mode-vector" onclick="setRaster(false)">Vector</button>
        <button class="style-btn" id="mode-raster" onclick="setRaster(true)">Raster (Hardware)</button>
      </div>
    </div>
  </header>
  ${stylePanels}
  <div id="log">Ready. Click a key to simulate focus.</div>
  <script>
    let rasterMode = false;

    function setRaster(on) {
      rasterMode = on;
      document.getElementById('mode-vector').classList.toggle('active', !on);
      document.getElementById('mode-raster').classList.toggle('active', on);
      applyRaster();
    }

    function applyRaster() {
      document.querySelectorAll('.lcd-grid').forEach((grid) => {
        const px = Number(grid.dataset.px || 64);
        grid.querySelectorAll('.lcd-key').forEach((btn) => {
          if (!btn.dataset.origSvg) btn.dataset.origSvg = btn.innerHTML;
          if (!rasterMode) {
            btn.innerHTML = btn.dataset.origSvg;
            return;
          }
          const canvas = document.createElement('canvas');
          canvas.width = px;
          canvas.height = px;
          const ctx = canvas.getContext('2d');
          const img = new Image();
          img.onload = () => {
            ctx.clearRect(0, 0, px, px);
            ctx.drawImage(img, 0, 0, px, px);
          };
          img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(btn.dataset.origSvg);
          btn.innerHTML = '';
          btn.appendChild(canvas);
        });
      });
    }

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
</html>`;

const outPath = path.join(__dirname, '..', 'preview.html');
fs.writeFileSync(outPath, html, 'utf8');
console.log(`Wrote ${outPath}`);
