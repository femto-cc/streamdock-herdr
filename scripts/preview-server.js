#!/usr/bin/env node
const http = require('node:http');
const {
  createWorktree,
  fetchSnapshot,
  focusAgent,
  splitPane,
} = require('../cc.femto.streamdock.herdr.sdPlugin/plugin/herdr');
const {
  renderSummarySvg,
  renderTileSvg,
  renderWorkflowSvg,
} = require('../cc.femto.streamdock.herdr.sdPlugin/plugin/render');

const PORT = Number(process.env.PORT || 4847);

const PAGE_HTML = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Herdr StreamDock — Live Preview</title>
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
    #meta { font-size: 12px; color: #94a3b8; }
    .pill {
      display: inline-block;
      padding: 2px 8px;
      border-radius: 999px;
      font-weight: 600;
      font-size: 11px;
      margin-right: 6px;
    }
    .pill.live { background: #14532d; color: #86efac; }
    .pill.off { background: #7f1d1d; color: #fca5a5; }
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
    main {
      max-width: 1120px;
      margin: 0 auto;
      display: flex;
      flex-wrap: wrap;
      gap: 28px;
      align-items: flex-start;
    }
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
    .lcd-grid.cols-4 { grid-template-columns: repeat(4, var(--key)); }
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
      <h1>Herdr StreamDock — Live Preview</h1>
      <p>Live <code>herdr api snapshot</code> (750ms). Click any key to run <code>herdr agent focus</code>.</p>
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
      </div>
      <div id="meta">Connecting…</div>
    </div>
  </header>
  <main>
    <section class="deck-card">
      <h2>StreamDock N3 (6 keys · 64×64)</h2>
      <div class="chassis">
        <div class="n3-left">
          <div id="grid-n3" class="lcd-grid cols-3" data-px="64"></div>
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
        <div id="grid-293s" class="lcd-grid cols-5" data-px="85"></div>
        <div class="info-strip">
          <strong id="info-count">0</strong>
          <span>AGENTS</span>
        </div>
      </div>
    </section>

    <section class="deck-card">
      <h2>Elgato Stream Deck MK.2 (15 keys · 72×72)</h2>
      <div class="chassis">
        <div id="grid-elgato" class="lcd-grid cols-5" data-px="72"></div>
      </div>
    </section>

    <section class="deck-card">
      <h2>StreamDock 293V3 (15 keys · 112×112)</h2>
      <div class="chassis chassis-alu">
        <div id="grid-293v3" class="lcd-grid cols-5" data-px="112"></div>
      </div>
    </section>

    <section class="deck-card">
      <h2>Special Tiles (Next Waiting · Overflow Cycler · Fleet Summary)</h2>
      <div class="chassis">
        <div id="grid-special" class="lcd-grid cols-3" data-px="112"></div>
      </div>
    </section>
    <section class="deck-card">
      <h2>Workflow Tiles (Split Right · Split Down · Hunk Diff · New Worktree)</h2>
      <div class="chassis">
        <div id="grid-workflow" class="lcd-grid cols-4" data-px="112"></div>
      </div>
    </section>
  </main>
  <div id="log">Ready. Click any occupied key to focus that agent in Herdr.</div>

  <script>
    let currentStyle = 'herdr';
    let rasterMode = false;

    function setStyle(st) {
      currentStyle = st;
      for (const s of ['herdr', 'signal', 'flood', 'minimal', 'pop', 'crt', 'neon', 'jumbo']) {
        document.getElementById('st-' + s).classList.toggle('active', s === st);
      }
      poll();
    }

    function setRaster(on) {
      rasterMode = on;
      document.getElementById('mode-vector').classList.toggle('active', !on);
      document.getElementById('mode-raster').classList.toggle('active', on);
      poll();
    }

    async function focusPane(paneId, label) {
      if (!paneId) return;
      document.getElementById('log').textContent = 'Focusing ' + label + ' (' + paneId + ')…';
      try {
        const res = await fetch('/api/focus', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ paneId }),
        });
        const data = await res.json();
        document.getElementById('log').textContent = data.ok
          ? 'Focused ' + label + ' (' + paneId + ')'
          : 'Failed to focus ' + paneId;
      } catch (err) {
        document.getElementById('log').textContent = 'Error: ' + err.message;
      }
    }

    async function runWorkflow(workflowId, label) {
      if (!workflowId) return;
      document.getElementById('log').textContent = 'Running ' + label + '…';
      try {
        const res = await fetch('/api/workflow', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ id: workflowId }),
        });
        const data = await res.json();
        document.getElementById('log').textContent = data.ok
          ? 'Completed: ' + label
          : 'Failed: ' + label + (data.error ? ' (' + data.error + ')' : '');
        poll();
      } catch (err) {
        document.getElementById('log').textContent = 'Error: ' + err.message;
      }
    }

    function drawToCanvas(btn, svgStr, px) {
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
      img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svgStr);
    }

    function syncGrid(el, tiles) {
      const px = Number(el.dataset.px || 64);
      while (el.children.length < tiles.length) {
        const btn = document.createElement('button');
        btn.className = 'lcd-key';
        btn.addEventListener('click', () => {
          if (btn.dataset.workflow) {
            runWorkflow(btn.dataset.workflow, btn.dataset.label || '');
          } else {
            focusPane(btn.dataset.paneId || '', btn.dataset.label || '');
          }
        });
        el.appendChild(btn);
      }
      tiles.forEach((t, i) => {
        const btn = el.children[i];
        btn.title = t.label;
        btn.dataset.paneId = t.paneId || '';
        btn.dataset.workflow = t.workflowId || '';
        btn.dataset.label = t.label;
        const sig = (rasterMode ? 'R' + px : 'V') + '|' + t.svg;
        if (btn.dataset.sig === sig) return;
        btn.dataset.sig = sig;
        if (rasterMode) {
          drawToCanvas(btn, t.svg, px);
        } else {
          btn.innerHTML = t.svg;
        }
      });
    }

    async function poll() {
      try {
        const res = await fetch('/api/state?style=' + encodeURIComponent(currentStyle));
        const data = await res.json();
        const meta = document.getElementById('meta');
        if (data.offline) {
          meta.innerHTML = '<span class="pill off">HERDR OFFLINE</span>';
        } else {
          meta.innerHTML = '<span class="pill live">LIVE</span> ' + data.totalAgents + ' agents';
        }
        document.getElementById('info-count').textContent = data.offline ? '--' : String(data.totalAgents);
        syncGrid(document.getElementById('grid-n3'), data.n3);
        syncGrid(document.getElementById('grid-293s'), data.s293);
        syncGrid(document.getElementById('grid-elgato'), data.s293);
        syncGrid(document.getElementById('grid-293v3'), data.s293);
        syncGrid(document.getElementById('grid-special'), data.special);
        syncGrid(document.getElementById('grid-workflow'), data.workflow || []);
      } catch (err) {
        document.getElementById('meta').innerHTML = '<span class="pill off">SERVER ERROR</span>';
      }
    }

    poll();
    setInterval(poll, 750);
  </script>
</body>
</html>`;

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

function buildSpecialTiles(agents, offline, style) {
  const waiting = offline ? [] : agents.filter((a) => a.status === 'WAIT' || a.status === 'ERR');
  const triageAgent = waiting[0] || null;
  const overflow = offline ? [] : agents.slice(6);
  const overflowAgent = overflow[0] || null;
  const hasHiddenAlert = overflow.slice(1).some((a) => a.status === 'WAIT' || a.status === 'ERR');
  const counts = offline ? null : getFleetCounts(agents);
  const summaryTarget = triageAgent || (offline ? null : agents[0] || null);

  return [
    {
      paneId: triageAgent ? triageAgent.paneId : null,
      label: triageAgent
        ? `Next Waiting: ${triageAgent.project} (1/${waiting.length})`
        : 'Next Waiting (All Clear)',
      svg: renderTileSvg(triageAgent, 0, offline, style, {
        mode: 'triage',
        badge: waiting.length > 0 ? `1/${waiting.length}` : '',
        alert: waiting.length > 1,
      }),
    },
    {
      paneId: overflowAgent ? overflowAgent.paneId : null,
      label: overflowAgent
        ? `Overflow Cycler: ${overflowAgent.project} (1/${overflow.length})`
        : 'Overflow Cycler (+0)',
      svg: renderTileSvg(overflowAgent, 0, offline, style, {
        mode: 'overflow',
        badge: overflow.length > 0 ? `1/${overflow.length}` : '',
        alert: hasHiddenAlert,
      }),
    },
    {
      paneId: summaryTarget ? summaryTarget.paneId : null,
      label: offline ? 'Fleet Summary (Offline)' : `Fleet Summary (${agents.length} agents)`,
      svg: renderSummarySvg(counts, offline, style),
    },
  ];
}

const WORKFLOW_PRESETS = {
  'split-right': { kind: 'split', direction: 'right', command: '', focus: true },
  'split-down': { kind: 'split', direction: 'down', command: '', focus: true },
  'hunk-diff': {
    kind: 'split',
    direction: 'right',
    command: 'hunk diff --watch --wrap',
    focus: true,
  },
  'new-worktree': { kind: 'worktree', focus: true },
};

function resolveWorkflowPreset(id) {
  const key = String(id || '');
  return Object.hasOwn(WORKFLOW_PRESETS, key) ? WORKFLOW_PRESETS[key] : null;
}

function isAllowedWorkflowRequest(req, port = PORT) {
  const headers = req?.headers || {};
  const host = String(headers.host || '').toLowerCase();
  const allowedHosts = new Set([`127.0.0.1:${port}`, `localhost:${port}`]);
  if (!allowedHosts.has(host)) return false;

  const contentType = String(headers['content-type'] || '').toLowerCase();
  if (!contentType.startsWith('application/json')) return false;

  const origin = headers.origin ? String(headers.origin).toLowerCase() : '';
  if (origin && !new Set([`http://127.0.0.1:${port}`, `http://localhost:${port}`]).has(origin)) {
    return false;
  }

  return true;
}

function buildWorkflowTiles(focus, offline, style) {
  const splitReady = !offline && Boolean(focus?.paneId);
  const wtReady = !offline && Boolean(focus?.workspaceId || focus?.cwd);
  const spaceLabel = offline ? '' : focus?.workspaceLabel || '';

  const splitRightCfg = {
    kind: 'split',
    direction: 'right',
    preset: 'shell',
    command: '',
    label: '',
  };
  const splitDownCfg = {
    kind: 'split',
    direction: 'down',
    preset: 'shell',
    command: '',
    label: '',
  };
  const hunkCfg = {
    kind: 'split',
    direction: 'right',
    preset: 'hunk',
    command: 'hunk diff --watch --wrap',
    label: '',
  };
  const wtCfg = { kind: 'worktree', base: '' };

  return [
    {
      label: 'Split Right (vertical)',
      workflowId: 'split-right',
      svg: renderWorkflowSvg(splitRightCfg, { ready: splitReady }, offline, style),
    },
    {
      label: 'Split Down (horizontal)',
      workflowId: 'split-down',
      svg: renderWorkflowSvg(splitDownCfg, { ready: splitReady }, offline, style),
    },
    {
      label: 'Split Right + hunk diff --watch --wrap',
      workflowId: 'hunk-diff',
      svg: renderWorkflowSvg(hunkCfg, { ready: splitReady }, offline, style),
    },
    {
      label: spaceLabel ? `New Worktree (${spaceLabel})` : 'New Worktree',
      workflowId: 'new-worktree',
      svg: renderWorkflowSvg(wtCfg, { ready: wtReady, workspaceLabel: spaceLabel }, offline, style),
    },
  ];
}

function buildTiles(agents, count, offline, style) {
  return Array.from({ length: count }, (_, idx) => {
    const slot = idx + 1;
    const agent = offline ? null : agents[idx] || null;
    const label = agent ? `${agent.agent} · ${agent.project} (${agent.status})` : `Slot ${slot}`;
    return {
      slot,
      paneId: agent ? agent.paneId : null,
      label,
      svg: renderTileSvg(agent, slot, offline, style),
    };
  });
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://127.0.0.1:${PORT}`);
  if (req.method === 'GET' && url.pathname === '/') {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(PAGE_HTML);
    return;
  }

  if (req.method === 'GET' && url.pathname === '/api/state') {
    const style = url.searchParams.get('style') || 'herdr';
    const snapshot = await fetchSnapshot();
    const offline = snapshot === null;
    const list = snapshot?.agents || [];
    const focus = snapshot?.focus || null;
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(
      JSON.stringify({
        offline,
        totalAgents: list.length,
        n3: buildTiles(list, 6, offline, style),
        s293: buildTiles(list, 15, offline, style),
        special: buildSpecialTiles(list, offline, style),
        workflow: buildWorkflowTiles(focus, offline, style),
      }),
    );
    return;
  }

  if (req.method === 'POST' && url.pathname === '/api/workflow') {
    if (!isAllowedWorkflowRequest(req, PORT)) {
      res.writeHead(403, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: false, error: 'Forbidden' }));
      return;
    }
    let body = '';
    req.on('data', (chunk) => {
      body += chunk;
    });
    req.on('end', async () => {
      try {
        const payload = JSON.parse(body || '{}');
        const preset = resolveWorkflowPreset(payload.id);
        if (!preset) {
          res.writeHead(400, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ ok: false, error: 'Unknown workflow preset' }));
          return;
        }
        const snapshot = await fetchSnapshot();
        const focus = snapshot?.focus || null;
        let result = { ok: false, error: 'Herdr offline or unfocused' };
        if (preset.kind === 'split' && focus?.paneId) {
          result = await splitPane({
            paneId: focus.paneId,
            direction: preset.direction,
            cwd: focus.cwd || '',
            focus: preset.focus,
            command: preset.command,
          });
        } else if (preset.kind === 'worktree' && (focus?.workspaceId || focus?.cwd)) {
          result = await createWorktree({
            workspaceId: focus.workspaceId || '',
            cwd: focus.cwd || '',
            base: '',
            focus: preset.focus,
          });
        }
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify(result));
      } catch {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: false }));
      }
    });
    return;
  }

  if (req.method === 'POST' && url.pathname === '/api/focus') {
    let body = '';
    req.on('data', (chunk) => {
      body += chunk;
    });
    req.on('end', async () => {
      try {
        const { paneId } = JSON.parse(body || '{}');
        const ok = paneId ? await focusAgent(paneId) : false;
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok }));
      } catch {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: false }));
      }
    });
    return;
  }

  res.writeHead(404);
  res.end('Not found');
});

if (require.main === module) {
  server.listen(PORT, '127.0.0.1', () => {
    console.log(`Herdr StreamDock live preview running at http://127.0.0.1:${PORT}`);
  });
}

module.exports = {
  isAllowedWorkflowRequest,
  resolveWorkflowPreset,
};
