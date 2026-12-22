#!/usr/bin/env node
const http = require('node:http');
const { fetchAgents, focusAgent } = require('../cc.femto.streamdock.herdr.sdPlugin/plugin/herdr');
const { renderTileSvg } = require('../cc.femto.streamdock.herdr.sdPlugin/plugin/render');

const PORT = Number(process.env.PORT || 3847);

const PAGE_HTML = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>StreamDock — Live Herdr Preview</title>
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
      align-items: baseline;
      gap: 16px;
      flex-wrap: wrap;
    }
    h1 { margin: 0 0 6px; font-size: 22px; }
    p { margin: 0; color: #94a3b8; font-size: 14px; }
    #meta { font-size: 13px; color: #93c5fd; font-family: ui-monospace, SFMono-Regular, monospace; }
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
    main {
      max-width: 960px;
      margin: 0 auto;
      display: grid;
      grid-template-columns: 1fr;
      gap: 28px;
    }
    .deck-card h2 { font-size: 15px; color: #cbd5e1; margin: 0 0 12px; }
    .chassis {
      background: linear-gradient(160deg, #1e2430, #11151d);
      border: 1px solid #2d3748;
      border-radius: 24px;
      padding: 24px;
      box-shadow: 0 20px 50px rgba(0,0,0,0.55);
    }
    .n3-wrap { max-width: 440px; }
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
      <h1>Live Herdr Preview — <code>cc.femto.streamdock.herdr</code></h1>
      <p>Polling <code>herdr api snapshot</code> every 750ms. Click any key to run <code>herdr agent focus</code>.</p>
    </div>
    <div style="display:flex; flex-direction:column; align-items:flex-end; gap:8px;">
      <div class="style-bar">
        <button class="style-btn active" id="st-herdr" onclick="setStyle('herdr')">Herdr</button>
        <button class="style-btn" id="st-flood" onclick="setStyle('flood')">Flood</button>
        <button class="style-btn" id="st-pop" onclick="setStyle('pop')">Pop</button>
        <button class="style-btn" id="st-cockpit" onclick="setStyle('cockpit')">Cockpit</button>
        <button class="style-btn" id="st-crt" onclick="setStyle('crt')">CRT</button>
        <button class="style-btn" id="st-neon" onclick="setStyle('neon')">Neon</button>
      </div>
      <div id="meta">Connecting…</div>
    </div>
  </header>
  <main>
    <section class="deck-card n3-wrap">
      <h2>StreamDock N3 (6 keys)</h2>
      <div class="chassis">
        <div id="grid-n3" class="lcd-grid cols-3"></div>
        <div class="n3-bottom">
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
        </div>
      </div>
    </section>
    <section class="deck-card">
      <h2>Stream Dock 293S (5×3 = 15 keys)</h2>
      <div class="chassis">
        <div id="grid-293s" class="lcd-grid cols-5"></div>
      </div>
    </section>
  </main>
  <div id="log">Ready.</div>
  <script>
    async function focusPane(paneId, label) {
      const logEl = document.getElementById('log');
      if (!paneId) {
        logEl.textContent = 'Empty slot: ' + label;
        return;
      }
      logEl.textContent = 'Focusing ' + paneId + ' (' + label + ')…';
      try {
        const res = await fetch('/api/focus', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ paneId }),
        });
        const data = await res.json();
        logEl.textContent = data.ok ? 'Focused ' + paneId + ' (' + label + ')' : 'Failed to focus ' + paneId;
      } catch (err) {
        logEl.textContent = 'Error focusing ' + paneId + ': ' + err.message;
      }
    }

    function renderGrid(el, tiles) {
      el.innerHTML = tiles.map((t) => {
        const safeLabel = t.label.replace(/'/g, "\\'");
        const safePane = (t.paneId || '').replace(/'/g, "\\'");
        return '<button class="lcd-key" title="' + t.label + '" onclick="focusPane(\\'' + safePane + '\\', \\'' + safeLabel + '\\')">' + t.svg + '</button>';
      }).join('');
    }

    let currentStyle = 'herdr';
    function setStyle(st) {
      currentStyle = st;
      for (const s of ['herdr', 'flood', 'pop', 'cockpit', 'crt', 'neon']) {
        document.getElementById('st-' + s).classList.toggle('active', s === st);
      }
      poll();
    }

    async function poll() {
      try {
        const res = await fetch('/api/state?style=' + encodeURIComponent(currentStyle));
        const data = await res.json();
        document.getElementById('meta').textContent = data.offline
          ? 'Herdr OFFLINE'
          : data.totalAgents + ' live agents · updated ' + new Date().toLocaleTimeString();
        renderGrid(document.getElementById('grid-n3'), data.n3);
        renderGrid(document.getElementById('grid-293s'), data.s293);
      } catch {
        document.getElementById('meta').textContent = 'Preview server disconnected';
      }
    }

    poll();
    setInterval(poll, 750);
  </script>
</body>
</html>
`;

function buildTiles(agents, count, offline, style) {
  return Array.from({ length: count }, (_, i) => {
    const slot = i + 1;
    const agent = offline ? null : (agents[i] ?? null);
    return {
      slot,
      paneId: agent ? agent.paneId : null,
      label: agent
        ? `${agent.agent} · ${agent.project} (${agent.status})`
        : offline
          ? 'Herdr Offline'
          : `Empty Slot #${slot}`,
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
    const agents = await fetchAgents();
    const offline = agents === null;
    const list = offline ? [] : agents;
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(
      JSON.stringify({
        offline,
        style,
        totalAgents: list.length,
        n3: buildTiles(list, 6, offline, style),
        s293: buildTiles(list, 15, offline, style),
      }),
    );
    return;
  }

  if (req.method === 'POST' && req.url === '/api/focus') {
    let body = '';
    for await (const chunk of req) body += chunk;
    try {
      const { paneId } = JSON.parse(body || '{}');
      const ok = await focusAgent(paneId);
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok }));
    } catch {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: false }));
    }
    return;
  }

  res.writeHead(404);
  res.end('Not found');
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`Live Herdr preview running at http://127.0.0.1:${PORT}`);
});
