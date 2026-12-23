#!/usr/bin/env node
const fs = require('node:fs');
const path = require('node:path');
const { sortAgents } = require('../cc.femto.streamdock.herdr.sdPlugin/plugin/herdr');
const {
  renderSummarySvg,
  renderTileSvg,
  renderWorkflowSvg,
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

function getFleetCounts(agents) {
  const counts = { wait: 0, run: 0, done: 0, err: 0, idle: 0, total: agents.length };
  for (const a of agents) {
    if (a.status === 'WAIT') counts.wait += 1;
    else if (a.status === 'RUN') counts.run += 1;
    else if (a.status === 'DONE') counts.done += 1;
    else if (a.status === 'ERR') counts.err += 1;
    else counts.idle += 1;
  }
  return counts;
}

function buildSimData() {
  const triageQueue = MOCK_AGENTS_15.filter((a) => a.status === 'WAIT' || a.status === 'ERR');
  const overflowAgents = MOCK_AGENTS_15.slice(6);
  const baseCounts = getFleetCounts(MOCK_AGENTS_15);
  const byStyle = {};

  for (const style of VALID_STYLES) {
    const overflow = overflowAgents.map((agent, i) => ({
      label: `Overflow ${i + 1}/${overflowAgents.length}: ${agent.project} (${agent.status})`,
      svg: renderTileSvg(agent, 0, false, style, {
        mode: 'overflow',
        badge: `${i + 1}/${overflowAgents.length}`,
        alert: overflowAgents.some(
          (a, idx) => idx !== i && (a.status === 'WAIT' || a.status === 'ERR'),
        ),
      }),
    }));

    const triage = [
      ...triageQueue.map((agent, i) => {
        const remaining = triageQueue.length - i;
        return {
          label: `Next Waiting (1/${remaining}): ${agent.project} (${agent.status})`,
          svg: renderTileSvg(agent, 0, false, style, {
            mode: 'triage',
            badge: `1/${remaining}`,
            alert: remaining > 1,
          }),
        };
      }),
      {
        label: 'Next Waiting: ALL CLEAR (0 WAIT)',
        svg: renderTileSvg(null, 0, false, style, { mode: 'triage' }),
      },
    ];

    const summary = [
      {
        label: `Fleet Summary (${baseCounts.wait} WAIT · ${baseCounts.err} ERR)`,
        svg: renderSummarySvg(baseCounts, false, style),
      },
      {
        label: `Fleet Summary (0 WAIT · ${baseCounts.err} ERR)`,
        svg: renderSummarySvg(
          { ...baseCounts, wait: 0, run: baseCounts.run + baseCounts.wait },
          false,
          style,
        ),
      },
      {
        label: 'Fleet Summary (0 WAIT · 0 ERR)',
        svg: renderSummarySvg(
          {
            ...baseCounts,
            wait: 0,
            err: 0,
            done: baseCounts.done + baseCounts.wait + baseCounts.err,
          },
          false,
          style,
        ),
      },
    ];

    byStyle[style] = { overflow, triage, summary };
  }
  return byStyle;
}

const SIM_DATA = buildSimData();

function renderSpecialKeys(style) {
  const sim = SIM_DATA[style];
  const tiles = [
    {
      simKind: 'triage',
      label: sim.triage[0].label,
      svg: sim.triage[0].svg,
    },
    {
      simKind: '',
      label: 'Next Waiting (All Clear)',
      svg: renderTileSvg(null, 0, false, style, { mode: 'triage' }),
    },
    {
      simKind: 'overflow',
      label: sim.overflow[0].label,
      svg: sim.overflow[0].svg,
    },
    {
      simKind: '',
      label: 'Overflow Cycler (Empty)',
      svg: renderTileSvg(null, 0, false, style, { mode: 'overflow' }),
    },
    {
      simKind: 'summary',
      label: sim.summary[0].label,
      svg: sim.summary[0].svg,
    },
    {
      simKind: '',
      label: 'Split Pane (Right)',
      svg: renderWorkflowSvg(
        { kind: 'split', direction: 'right', preset: 'shell', command: '', label: '' },
        { ready: true },
        false,
        style,
      ),
    },
    {
      simKind: '',
      label: 'Split Pane (Down)',
      svg: renderWorkflowSvg(
        { kind: 'split', direction: 'down', preset: 'shell', command: '', label: '' },
        { ready: true },
        false,
        style,
      ),
    },
    {
      simKind: '',
      label: 'Split Right + hunk diff --watch --wrap',
      svg: renderWorkflowSvg(
        {
          kind: 'split',
          direction: 'right',
          preset: 'hunk',
          command: 'hunk diff --watch --wrap',
          label: '',
        },
        { ready: true },
        false,
        style,
      ),
    },
    {
      simKind: '',
      label: 'New Worktree (streamdock-herdr)',
      svg: renderWorkflowSvg(
        { kind: 'worktree', base: '' },
        { ready: true, workspaceLabel: 'streamdock-herdr' },
        false,
        style,
      ),
    },
  ];
  return tiles
    .map(({ simKind, label, svg }) => {
      const simAttr = simKind ? ` data-sim="${simKind}" data-style="${style}"` : '';
      const clickAttr =
        simKind === 'overflow' ? '' : ` onclick="logPress('${label.replace(/'/g, "\\'")}')"`;
      return `<button class="lcd-key"${simAttr} title="${label}"${clickAttr}>${svg}</button>`;
    })
    .join('\n');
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

    <section class="deck-card">
      <h2>Special Tiles (Next Waiting · Overflow Cycler · Fleet Summary)</h2>
      <div class="chassis">
        <div class="lcd-grid cols-5" data-px="112">${renderSpecialKeys(style)}</div>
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
        <button class="style-btn" id="st-signal" onclick="setStyle('signal')">Signal</button>
        <button class="style-btn" id="st-flood" onclick="setStyle('flood')">Flood</button>
        <button class="style-btn" id="st-minimal" onclick="setStyle('minimal')">Minimal</button>
        <button class="style-btn" id="st-pop" onclick="setStyle('pop')">Pop</button>
        <button class="style-btn" id="st-crt" onclick="setStyle('crt')">CRT</button>
        <button class="style-btn" id="st-neon" onclick="setStyle('neon')">Neon</button>
        <button class="style-btn" id="st-jumbo" onclick="setStyle('jumbo')">Jumbo</button>
      </div>
      <div class="style-bar">
        <button class="style-btn active" id="mode-vector" onclick="setRaster(false)">Vector</button>
        <button class="style-btn" id="mode-raster" onclick="setRaster(true)">Raster (Hardware)</button>
        <button class="style-btn" id="mode-sim" onclick="toggleSim()">Simulate: Off</button>
      </div>
    </div>
  </header>
  ${stylePanels}
  <div id="log">Ready. Click a key to simulate focus.</div>
  <script>
    const SIM_DATA = ${JSON.stringify(SIM_DATA)};
    let currentStyle = 'herdr';
    let rasterMode = false;
    let simTimer = null;
    let simStep = 0;
    const overflowIdxByStyle = {};

    function renderButtonSvg(btn, svg) {
      btn.dataset.origSvg = svg;
      if (!rasterMode) {
        btn.innerHTML = svg;
        return;
      }
      const grid = btn.closest('.lcd-grid');
      const px = Number(grid?.dataset.px || 112);
      let canvas = btn.querySelector('canvas');
      if (!canvas || canvas.width !== px) {
        canvas = document.createElement('canvas');
        canvas.width = px;
        canvas.height = px;
        btn.innerHTML = '';
        btn.appendChild(canvas);
      }
      const ctx = canvas.getContext('2d');
      const img = new Image();
      img.onload = () => {
        ctx.clearRect(0, 0, px, px);
        ctx.drawImage(img, 0, 0, px, px);
      };
      img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
    }

    function setRaster(on) {
      rasterMode = on;
      document.getElementById('mode-vector').classList.toggle('active', !on);
      document.getElementById('mode-raster').classList.toggle('active', on);
      applyRaster();
    }

    function applyRaster() {
      document.querySelectorAll('.lcd-grid').forEach((grid) => {
        grid.querySelectorAll('.lcd-key').forEach((btn) => {
          if (!btn.dataset.origSvg) btn.dataset.origSvg = btn.innerHTML;
          renderButtonSvg(btn, btn.dataset.origSvg);
        });
      });
    }

    function setStyle(st) {
      currentStyle = st;
      for (const s of ['herdr', 'signal', 'flood', 'minimal', 'pop', 'crt', 'neon', 'jumbo']) {
        document.getElementById('st-' + s).classList.toggle('active', s === st);
        document.getElementById('panel-' + s).hidden = s !== st;
      }
    }

    function advanceOverflowPreview(style, reason) {
      const frames = SIM_DATA[style].overflow;
      const next = ((overflowIdxByStyle[style] || 0) + 1) % frames.length;
      overflowIdxByStyle[style] = next;
      const frame = frames[next];
      const btn = document.querySelector('#panel-' + style + ' [data-sim="overflow"]');
      if (btn) {
        btn.title = frame.label;
        renderButtonSvg(btn, frame.svg);
      }
      document.getElementById('log').textContent = reason + ' → ' + frame.label;
    }

    function toggleSim() {
      const btn = document.getElementById('mode-sim');
      if (simTimer) {
        clearInterval(simTimer);
        simTimer = null;
        btn.classList.remove('active');
        btn.textContent = 'Simulate: Off';
        document.getElementById('log').textContent = 'Simulation stopped. Overflow tile supports short press (focus), double press & long press (advance).';
        return;
      }
      btn.classList.add('active');
      btn.textContent = 'Simulate: Live';
      simTimer = setInterval(() => {
        simStep += 1;
        const st = currentStyle;
        const data = SIM_DATA[st];
        advanceOverflowPreview(st, simStep % 2 === 0 ? 'sim long-press' : 'sim double-press');
        const tIdx = simStep % data.triage.length;
        const tBtn = document.querySelector('#panel-' + st + ' [data-sim="triage"]');
        if (tBtn) {
          tBtn.title = data.triage[tIdx].label;
          renderButtonSvg(tBtn, data.triage[tIdx].svg);
        }
        const sBtn = document.querySelector('#panel-' + st + ' [data-sim="summary"]');
        if (sBtn) {
          sBtn.title = data.summary[tIdx].label;
          renderButtonSvg(sBtn, data.summary[tIdx].svg);
        }
      }, 1600);
    }

    document.querySelectorAll('[data-sim="overflow"]').forEach((btn) => {
      const style = btn.dataset.style;
      let longPressTimer = null;
      let pendingClickTimer = null;
      let longPressFired = false;
      let doublePressConsumed = false;

      btn.addEventListener('pointerdown', () => {
        if (pendingClickTimer) {
          clearTimeout(pendingClickTimer);
          pendingClickTimer = null;
          doublePressConsumed = true;
          longPressFired = false;
          advanceOverflowPreview(style, 'double-press');
          return;
        }
        longPressFired = false;
        doublePressConsumed = false;
        clearTimeout(longPressTimer);
        longPressTimer = setTimeout(() => {
          longPressTimer = null;
          longPressFired = true;
          advanceOverflowPreview(style, 'long-press');
        }, 450);
      });

      btn.addEventListener('pointerup', () => {
        if (longPressTimer) {
          clearTimeout(longPressTimer);
          longPressTimer = null;
        }
        if (longPressFired || doublePressConsumed) {
          longPressFired = false;
          doublePressConsumed = false;
          return;
        }
        pendingClickTimer = setTimeout(() => {
          pendingClickTimer = null;
          const idx = overflowIdxByStyle[style] || 0;
          logPress(SIM_DATA[style].overflow[idx].label);
        }, 300);
      });
    });

    function logPress(label) {
      document.getElementById('log').textContent = 'keyDown → ' + label;
    }
  </script>
</body>
</html>`;

const outPath = path.join(__dirname, '..', 'preview.html');
fs.writeFileSync(outPath, html, 'utf8');
console.log(`Wrote ${outPath}`);
