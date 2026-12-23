import { getInstallRecipe, HOSTS_BY_OS, OS_LIST } from './install-data.js';
import { renderSummarySvg, renderTileSvg, renderWorkflowSvg, VALID_STYLES } from './render.esm.js';

const THEME_META = [
  {
    id: 'herdr',
    name: 'Herdr',
    description:
      'Dark monospace layout matching Herdr’s sidebar, with oversized status dots and labels, big project names, and an indigo focus border.',
  },
  {
    id: 'signal',
    name: 'Signal',
    description:
      'Full-width colored status header band above bold centered project names, with a color-coded bottom strip for agent type.',
  },
  {
    id: 'flood',
    name: 'Flood',
    description:
      'Full-bleed status tint for peripheral-vision scanning with unified vector status badges and heavy centered labels.',
  },
  {
    id: 'minimal',
    name: 'Minimal',
    description:
      'Pure black OLED canvas with a thick left status rail, crisp agent footer, and giant centered symbols on workflow keys.',
  },
  {
    id: 'pop',
    name: 'Pop',
    description:
      'Saturated solid keycaps for WAIT, DONE, and ERR with monochrome status badges and bold typography built for instant glanceability.',
  },
  {
    id: 'crt',
    name: 'CRT',
    description:
      'Dark phosphor terminal canvas with oversized monospace ASCII status glyphs ([!], [~], [✓], [✕]) and high-contrast labels.',
  },
  {
    id: 'neon',
    name: 'Neon',
    description:
      'Pure dark OLED void with double glowing colored neon outlines, oversized status dots, and crisp white labels.',
  },
  {
    id: 'jumbo',
    name: 'Jumbo',
    description:
      'High-contrast white on pure black OLED with oversized 36px scrolling marquee names for long project labels.',
  },
];

const THEME_SAMPLE_AGENTS = [
  {
    label: 'WAIT',
    agent: {
      paneId: 's1',
      agent: 'omp',
      status: 'WAIT',
      focused: false,
      project: 'streamdock-herdr',
    },
  },
  {
    label: 'RUN · Focused',
    agent: { paneId: 's2', agent: 'codex', status: 'RUN', focused: true, project: 'api-gateway' },
  },
  {
    label: 'DONE',
    agent: { paneId: 's3', agent: 'claude', status: 'DONE', focused: false, project: 'web-app' },
  },
  {
    label: 'IDLE',
    agent: {
      paneId: 's4',
      agent: 'gemini',
      status: 'IDLE',
      focused: false,
      project: 'billing-svc',
    },
  },
  {
    label: 'ERR',
    agent: { paneId: 's5', agent: 'claude', status: 'ERR', focused: false, project: 'docs-site' },
  },
];

const INITIAL_FLEET = [
  {
    paneId: 'w1:p1',
    agent: 'omp',
    status: 'WAIT',
    focused: false,
    project: 'streamdock-herdr',
    seq: 42,
  },
  {
    paneId: 'w2:p1',
    agent: 'claude',
    status: 'WAIT',
    focused: false,
    project: 'api-gateway',
    seq: 41,
  },
  { paneId: 'w3:p2', agent: 'codex', status: 'RUN', focused: true, project: 'web-app', seq: 40 },
  {
    paneId: 'w4:p1',
    agent: 'claude',
    status: 'ERR',
    focused: false,
    project: 'docs-site',
    seq: 39,
  },
  {
    paneId: 'w5:p1',
    agent: 'gemini',
    status: 'RUN',
    focused: false,
    project: 'billing-svc',
    seq: 38,
  },
  { paneId: 'w6:p3', agent: 'omp', status: 'DONE', focused: false, project: 'auth-proxy', seq: 37 },
  {
    paneId: 'w7:p1',
    agent: 'aider',
    status: 'RUN',
    focused: false,
    project: 'cli-runner',
    seq: 36,
  },
  {
    paneId: 'w8:p2',
    agent: 'claude',
    status: 'DONE',
    focused: false,
    project: 'search-idx',
    seq: 35,
  },
  { paneId: 'w9:p1', agent: 'codex', status: 'IDLE', focused: false, project: 'infra-tf', seq: 34 },
  {
    paneId: 'w10:p1',
    agent: 'gemini',
    status: 'DONE',
    focused: false,
    project: 'metrics-ui',
    seq: 33,
  },
  { paneId: 'w11:p1', agent: 'omp', status: 'IDLE', focused: false, project: 'sdk-ts', seq: 32 },
  {
    paneId: 'w12:p1',
    agent: 'aider',
    status: 'IDLE',
    focused: false,
    project: 'e2e-suite',
    seq: 31,
  },
  // Overflow agents beyond the 12 visible Agent Slot keys
  {
    paneId: 'w13:p1',
    agent: 'claude',
    status: 'RUN',
    focused: false,
    project: 'worker-q',
    seq: 30,
  },
  {
    paneId: 'w14:p2',
    agent: 'codex',
    status: 'DONE',
    focused: false,
    project: 'migrations',
    seq: 29,
  },
  {
    paneId: 'w15:p1',
    agent: 'gemini',
    status: 'IDLE',
    focused: false,
    project: 'storybook',
    seq: 28,
  },
];

const VISIBLE_SLOTS = 3;

const state = {
  theme: 'herdr',
  fleet: INITIAL_FLEET.map((a) => ({ ...a })),
  seqCounter: 50,
  overflowCursor: 0,
  simEnabled: !window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  osId: detectOs(),
  hostId: 'vsd',
};

function detectOs() {
  const ua = navigator.userAgent.toLowerCase();
  if (ua.includes('win')) return 'windows';
  if (ua.includes('linux') && !ua.includes('android')) return 'linux';
  return 'macos';
}

function getSortedFleet() {
  return [...state.fleet].sort((a, b) => {
    const aw = a.status === 'WAIT' ? 1 : 0;
    const bw = b.status === 'WAIT' ? 1 : 0;
    if (aw !== bw) return bw - aw;
    return b.seq - a.seq;
  });
}

function getFleetCounts(fleet) {
  const counts = { wait: 0, run: 0, done: 0, err: 0, idle: 0, total: fleet.length };
  for (const a of fleet) {
    const k = a.status.toLowerCase();
    if (k in counts) counts[k] += 1;
  }
  return counts;
}

function buildDeckModel() {
  const sorted = getSortedFleet();
  const slotAgents = sorted.slice(0, VISIBLE_SLOTS);
  const overflowAgents = sorted.slice(VISIBLE_SLOTS);
  const urgent = sorted.filter((a) => a.status === 'WAIT' || a.status === 'ERR');
  const counts = getFleetCounts(sorted);

  const svgs = [];
  const descriptors = [];

  for (let i = 0; i < VISIBLE_SLOTS; i += 1) {
    const agent = slotAgents[i] || null;
    svgs.push(
      renderTileSvg(agent, i + 1, false, state.theme, {
        flash: Boolean(agent && flashPhaseByPane.get(agent.paneId)),
      }),
    );
    descriptors.push({
      kind: 'slot',
      keyNum: i + 1,
      agent,
    });
  }

  // Key 4: Next Waiting (Triage)
  const topUrgent = urgent[0] || null;
  const triageBadge = urgent.length > 1 ? `${urgent.length}!` : '';
  svgs.push(
    renderTileSvg(topUrgent, 4, false, state.theme, {
      mode: 'triage',
      badge: triageBadge,
      alert: urgent.length > 0,
      flash: Boolean(topUrgent && flashPhaseByPane.get(topUrgent.paneId)),
    }),
  );
  descriptors.push({
    kind: 'triage',
    keyNum: 4,
    agent: topUrgent,
    urgentCount: urgent.length,
  });

  // Key 5: Overflow Cycler
  const overflowIdx = overflowAgents.length > 0 ? state.overflowCursor % overflowAgents.length : 0;
  const overflowAgent = overflowAgents[overflowIdx] || null;
  const overflowBadge =
    overflowAgents.length > 0 ? `${overflowIdx + 1}/${overflowAgents.length}` : '';
  svgs.push(
    renderTileSvg(overflowAgent, 5, false, state.theme, {
      mode: 'overflow',
      badge: overflowBadge,
      flash: Boolean(overflowAgent && flashPhaseByPane.get(overflowAgent.paneId)),
    }),
  );
  descriptors.push({
    kind: 'overflow',
    keyNum: 5,
    agent: overflowAgent,
    overflowCount: overflowAgents.length,
    overflowIdx,
  });

  // Key 6: Fleet Summary
  svgs.push(renderSummarySvg(counts, false, state.theme));
  descriptors.push({
    kind: 'summary',
    keyNum: 6,
    agent: topUrgent,
    counts,
  });

  return { svgs, descriptors };
}

function focusAgent(paneId) {
  for (const a of state.fleet) {
    a.focused = a.paneId === paneId;
  }
}

function updateReadout(descriptor) {
  const cmdEl = document.getElementById('hero-readout');
  const metaEl = document.getElementById('hero-readout-meta');
  if (!cmdEl || !metaEl || !descriptor) return;

  const keyLabel = `Key ${String(descriptor.keyNum).padStart(2, '0')}`;
  if (descriptor.kind === 'overflow') {
    if (descriptor.cycled && descriptor.agent) {
      cmdEl.textContent = `# overflow -> ${descriptor.overflowIdx + 1}/${descriptor.overflowCount} (${descriptor.agent.project})`;
      metaEl.textContent = `${keyLabel} · OVERFLOW CYCLE · ${descriptor.agent.status}`;
    } else if (descriptor.agent) {
      cmdEl.textContent = `herdr agent focus ${descriptor.agent.paneId}`;
      metaEl.textContent = `${keyLabel} · OVERFLOW ${descriptor.overflowIdx + 1}/${descriptor.overflowCount} · ${descriptor.agent.project}`;
    } else {
      cmdEl.textContent = '# overflow empty';
      metaEl.textContent = `${keyLabel} · +0 overflow`;
    }
    return;
  }

  if (descriptor.kind === 'summary') {
    if (descriptor.agent) {
      cmdEl.textContent = `herdr agent focus ${descriptor.agent.paneId}`;
      metaEl.textContent = `${keyLabel} · SUMMARY (${descriptor.counts.total} agents) -> ${descriptor.agent.project}`;
    } else {
      cmdEl.textContent = '# fleet all clear';
      metaEl.textContent = `${keyLabel} · SUMMARY (${descriptor.counts.total} agents)`;
    }
    return;
  }

  if (descriptor.kind === 'triage') {
    if (descriptor.agent) {
      cmdEl.textContent = `herdr agent focus ${descriptor.agent.paneId}`;
      metaEl.textContent = `${keyLabel} · NEXT WAITING (${descriptor.urgentCount} urgent) · ${descriptor.agent.project}`;
    } else {
      cmdEl.textContent = '# all clear (0 waiting)';
      metaEl.textContent = `${keyLabel} · NEXT WAITING`;
    }
    return;
  }

  if (descriptor.agent) {
    cmdEl.textContent = `herdr agent focus ${descriptor.agent.paneId}`;
    metaEl.textContent = `${keyLabel} · ${descriptor.agent.status} · ${descriptor.agent.project}`;
  } else {
    cmdEl.textContent = '# empty slot';
    metaEl.textContent = `${keyLabel} · Slot #${descriptor.keyNum}`;
  }
}

let deck3d = null;
let lastModel = null;

const fallbackButtons = [];
const fallbackSvgs = [];

function renderFallbackGrid(svgs) {
  const grid = document.getElementById('fallback-grid');
  if (!grid) return;

  if (fallbackButtons.length === 0) {
    for (let idx = 0; idx < svgs.length; idx += 1) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'fallback-key';
      btn.setAttribute('aria-label', `Deck key ${idx + 1}`);
      btn.addEventListener('click', () => handleKeyPress(idx));
      grid.appendChild(btn);
      fallbackButtons.push(btn);
      fallbackSvgs.push('');
    }
  }

  for (let idx = 0; idx < svgs.length; idx += 1) {
    const svg = svgs[idx];
    if (svg && fallbackSvgs[idx] !== svg) {
      fallbackSvgs[idx] = svg;
      fallbackButtons[idx].innerHTML = svg;
    }
  }
}

const kbdButtons = [];
let lastOverflowClickAt = 0;

function syncKeyboardControls() {
  const wrap = document.getElementById('deck-kbd-controls');
  if (!wrap || !lastModel) return;

  if (kbdButtons.length === 0) {
    for (let idx = 0; idx < lastModel.descriptors.length; idx += 1) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'deck-kbd-btn';
      btn.addEventListener('click', (e) => {
        if (deck3d) deck3d.pressKey(idx);
        handleKeyPress(idx, { longPress: e.shiftKey });
      });
      wrap.appendChild(btn);
      kbdButtons.push(btn);
    }
  }

  for (let idx = 0; idx < lastModel.descriptors.length; idx += 1) {
    const desc = lastModel.descriptors[idx];
    const label = desc.agent
      ? `Key ${desc.keyNum}: ${desc.agent.project} (${desc.agent.status})`
      : `Key ${desc.keyNum}: ${desc.kind}`;
    kbdButtons[idx].textContent = label;
  }
}

function syncDeck() {
  lastModel = buildDeckModel();
  if (deck3d) {
    deck3d.setKeys(lastModel.svgs);
  } else {
    renderFallbackGrid(lastModel.svgs);
  }
  syncKeyboardControls();
}

function handleKeyPress(index, meta = {}) {
  if (!lastModel) return;
  const desc = lastModel.descriptors[index];
  if (!desc) return;

  if (desc.kind === 'overflow' && desc.overflowCount > 0) {
    const now = performance.now();
    const isDoubleClick = now - lastOverflowClickAt < 340;
    lastOverflowClickAt = now;

    if (meta.longPress || isDoubleClick) {
      state.overflowCursor = (state.overflowCursor + 1) % desc.overflowCount;
      syncDeck();
      const nextDesc = lastModel.descriptors[index];
      updateReadout({ ...nextDesc, cycled: true });
      return;
    }
  }

  if (desc.agent) {
    focusAgent(desc.agent.paneId);
  }
  updateReadout(desc);
  syncDeck();
}

function initHeroThemeSelect() {
  const select = document.getElementById('hero-theme-select');
  if (!select) return;
  select.innerHTML = '';
  for (const theme of THEME_META) {
    const opt = document.createElement('option');
    opt.value = theme.id;
    opt.textContent = theme.name;
    select.appendChild(opt);
  }
  select.value = state.theme;
  select.addEventListener('change', () => setTheme(select.value));
}

function renderTileShowcase() {
  const container = document.getElementById('tile-showcase');
  if (!container) return;

  const slotActive = renderTileSvg(
    { paneId: 'w1:p1', agent: 'omp', status: 'WAIT', focused: false, project: 'streamdock-herdr' },
    1,
    false,
    state.theme,
  );
  const slotFocused = renderTileSvg(
    { paneId: 'w3:p2', agent: 'codex', status: 'RUN', focused: true, project: 'web-app' },
    3,
    false,
    state.theme,
  );

  const triageActive = renderTileSvg(
    { paneId: 'w2:p1', agent: 'claude', status: 'WAIT', focused: false, project: 'api-gateway' },
    13,
    false,
    state.theme,
    { mode: 'triage', badge: '3!', alert: true },
  );
  const triageEmpty = renderTileSvg(null, 13, false, state.theme, { mode: 'triage' });

  const overflowActive = renderTileSvg(
    { paneId: 'w13:p1', agent: 'claude', status: 'RUN', focused: false, project: 'worker-q' },
    14,
    false,
    state.theme,
    { mode: 'overflow', badge: '1/3' },
  );
  const overflowEmpty = renderTileSvg(null, 14, false, state.theme, { mode: 'overflow' });

  const summaryActive = renderSummarySvg({ wait: 2, run: 4, done: 4, err: 1, total: 15 }, false);
  const summaryOffline = renderSummarySvg(null, true);

  const splitHunk = renderWorkflowSvg(
    {
      kind: 'split',
      direction: 'right',
      preset: 'hunk',
      command: 'hunk diff --watch --wrap',
      label: '',
    },
    { ready: true },
    false,
    state.theme,
  );
  const splitDown = renderWorkflowSvg(
    { kind: 'split', direction: 'down', preset: 'shell', command: '', label: '' },
    { ready: true },
    false,
    state.theme,
  );

  const worktreeActive = renderWorkflowSvg(
    { kind: 'worktree', base: '' },
    { ready: true, workspaceLabel: 'streamdock-herdr' },
    false,
    state.theme,
  );
  const worktreeOk = renderWorkflowSvg(
    { kind: 'worktree', base: '' },
    { ready: true, workspaceLabel: 'streamdock-herdr', feedback: 'ok' },
    false,
    state.theme,
  );

  const specs = [
    {
      title: 'Herdr Agent Slot',
      uuid: 'cc.femto.streamdock.herdr.slot',
      body: 'Place as many slots as you want across one or more deck pages. Waiting agents stay pinned at the top; everything else sorts by state_change_seq descending. Copy-pasted keys auto-reassign duplicate slot numbers.',
      press: 'herdr agent focus &lt;paneId&gt;',
      previews: [slotActive, slotFocused],
    },
    {
      title: 'Herdr Next Waiting',
      uuid: 'cc.femto.streamdock.herdr.triage',
      body: 'Dedicated triage key that surfaces the highest-priority WAIT or ERR agent with a queue alert badge when multiple panes need attention. Drops to ALL CLEAR when nothing is blocked.',
      press: 'Focus top WAIT / ERR pane',
      previews: [triageActive, triageEmpty],
    },
    {
      title: 'Herdr Overflow Cycler',
      uuid: 'cc.femto.streamdock.herdr.overflow',
      body: 'Handles fleets larger than your physical deck without adding extra pages. Displays agents past your visible slots with an index badge (1/3) so nothing falls off the edge.',
      press: 'Single press: focus · Double / long press: next',
      previews: [overflowActive, overflowEmpty],
    },
    {
      title: 'Herdr Fleet Summary',
      uuid: 'cc.femto.streamdock.herdr.summary',
      body: 'Compact 2x2 live status matrix counting WAIT, RUN, DONE, and ERR across your entire Herdr fleet plus total agent count. Border highlights amber or red while anything needs attention.',
      press: 'Jump to top WAIT / ERR pane',
      previews: [summaryActive, summaryOffline],
    },
    {
      title: 'Herdr Split Pane',
      uuid: 'cc.femto.streamdock.herdr.split',
      body: 'Splits the focused Herdr pane right or down while preserving its working directory. Includes a built-in Hunk Diff preset (hunk diff --watch --wrap) or any custom command in the key inspector.',
      press: 'Tap: split + optional run · Long press: close opened pane',
      previews: [splitHunk, splitDown],
    },
    {
      title: 'Herdr New Worktree',
      uuid: 'cc.femto.streamdock.herdr.worktree',
      body: 'Displays the currently focused Herdr workspace name right on the key for live context and spawns a fresh Git worktree in that space with one press, flashing OK or ERR feedback.',
      press: 'herdr worktree create --workspace &lt;focused&gt;',
      previews: [worktreeActive, worktreeOk],
    },
  ];

  container.innerHTML = specs
    .map(
      (s) => `
      <article class="tile-spec">
        <div class="tile-preview-pair" aria-hidden="true">
          <div class="tile-frame">${s.previews[0]}</div>
          <div class="tile-frame tile-frame-sm">${s.previews[1]}</div>
        </div>
        <div class="tile-body">
          <h3>${s.title}</h3>
          <span class="tile-uuid">${s.uuid}</span>
          <p>${s.body}</p>
          <div class="tile-press"><span>On press:</span> ${s.press}</div>
        </div>
      </article>`,
    )
    .join('');
}

function renderThemeShowcase() {
  const container = document.getElementById('theme-showcase');
  if (!container) return;

  container.innerHTML = '';
  for (const theme of THEME_META) {
    const row = document.createElement('article');
    row.className = `theme-row${theme.id === state.theme ? ' is-active' : ''}`;
    row.dataset.themeId = theme.id;

    const samplesHtml = THEME_SAMPLE_AGENTS.map((sample, idx) => {
      const svg = renderTileSvg(sample.agent, idx + 1, false, theme.id);
      return `
        <div class="theme-sample">
          <div class="theme-sample-key" aria-hidden="true">${svg}</div>
          <span class="theme-sample-label">${sample.label}</span>
        </div>`;
    }).join('');

    row.innerHTML = `
      <div class="theme-info">
        <h3>${theme.name}</h3>
        <p>${theme.description}</p>
      </div>
      <div class="theme-strip">${samplesHtml}</div>`;

    container.appendChild(row);
  }
}

function updateThemeHighlights() {
  const select = document.getElementById('hero-theme-select');
  if (select && select.value !== state.theme) {
    select.value = state.theme;
  }
  document.querySelectorAll('#theme-showcase .theme-row').forEach((row) => {
    row.classList.toggle('is-active', row.dataset.themeId === state.theme);
  });
}

function setTheme(styleId) {
  if (!VALID_STYLES.includes(styleId)) return;
  state.theme = styleId;
  updateThemeHighlights();
  renderTileShowcase();
  syncDeck();
}

function renderInstallSection() {
  const osWrap = document.getElementById('os-tabs');
  const hostWrap = document.getElementById('host-tabs');
  const titleEl = document.getElementById('install-title');
  const cmdEl = document.getElementById('install-commands');
  const destEl = document.getElementById('install-dest');
  const noteEl = document.getElementById('install-note');

  const recipe = getInstallRecipe(state.osId, state.hostId);
  state.osId = recipe.osId;
  state.hostId = recipe.hostId;

  osWrap.innerHTML = '';
  for (const os of OS_LIST) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'seg-btn';
    btn.textContent = os.label;
    btn.setAttribute('aria-pressed', String(os.id === state.osId));
    btn.addEventListener('click', () => {
      state.osId = os.id;
      renderInstallSection();
    });
    osWrap.appendChild(btn);
  }

  hostWrap.innerHTML = '';
  for (const host of HOSTS_BY_OS[state.osId]) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'seg-btn';
    btn.textContent = host.label;
    btn.setAttribute('aria-pressed', String(host.id === state.hostId));
    btn.addEventListener('click', () => {
      state.hostId = host.id;
      renderInstallSection();
    });
    hostWrap.appendChild(btn);
  }

  const osLabel = OS_LIST.find((o) => o.id === state.osId)?.label || state.osId;
  titleEl.textContent = `${osLabel} · ${recipe.hostLabel}`;
  cmdEl.textContent = recipe.commands;
  destEl.textContent = recipe.destPath;
  noteEl.textContent = recipe.restartNote;
}

function setupCopyButton() {
  const copyBtn = document.getElementById('copy-btn');
  const cmdEl = document.getElementById('install-commands');
  if (!copyBtn || !cmdEl) return;

  let timer = 0;
  copyBtn.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(cmdEl.textContent || '');
      copyBtn.textContent = 'Copied';
      clearTimeout(timer);
      timer = setTimeout(() => {
        copyBtn.textContent = 'Copy';
      }, 1600);
    } catch {
      copyBtn.textContent = 'Select & copy';
    }
  });
}

const FLASH_STATUSES = new Set(['WAIT', 'DONE', 'ERR']);
const FLASH_STEP_MS = 160;
const flashPhaseByPane = new Map();
const flashTimersByPane = new Map();

function triggerPaneFlash(paneId) {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const prev = flashTimersByPane.get(paneId) || [];
  for (const t of prev) clearTimeout(t);
  flashPhaseByPane.set(paneId, true);
  const timers = [
    setTimeout(() => {
      flashPhaseByPane.set(paneId, false);
      syncDeck();
    }, FLASH_STEP_MS),
    setTimeout(() => {
      flashPhaseByPane.set(paneId, true);
      syncDeck();
    }, FLASH_STEP_MS * 2),
    setTimeout(() => {
      flashPhaseByPane.delete(paneId);
      flashTimersByPane.delete(paneId);
      syncDeck();
    }, FLASH_STEP_MS * 3),
  ];
  flashTimersByPane.set(paneId, timers);
}

function stepSimulation() {
  const sorted = getSortedFleet();
  const visible = sorted.slice(0, VISIBLE_SLOTS);
  const waitCount = state.fleet.filter((a) => a.status === 'WAIT').length;

  // Prefer mutating a visible slot key so transitions and 2x flashes play on the 3D hero deck
  const pool = Math.random() < 0.75 && visible.length > 0 ? visible : state.fleet;
  const agent = pool[Math.floor(Math.random() * pool.length)];

  const transitions = {
    RUN: waitCount >= 2 ? ['DONE'] : ['DONE', 'WAIT'],
    WAIT: ['DONE', 'RUN'],
    DONE: ['RUN'],
    IDLE: ['RUN'],
    ERR: ['RUN', 'DONE'],
  };

  const nextOptions = transitions[agent.status] || ['RUN'];
  const nextStatus = nextOptions[Math.floor(Math.random() * nextOptions.length)];
  if (nextStatus !== agent.status) {
    state.seqCounter += 1;
    agent.status = nextStatus;
    agent.seq = state.seqCounter;
    if (FLASH_STATUSES.has(nextStatus)) {
      triggerPaneFlash(agent.paneId);
    }
    syncDeck();
  }
}

function setupSimulationToggle() {
  const btn = document.getElementById('sim-toggle');
  const label = document.getElementById('sim-toggle-label');
  if (!btn || !label) return;

  function syncUi() {
    btn.setAttribute('aria-pressed', String(state.simEnabled));
    label.textContent = state.simEnabled ? 'Live simulation' : 'Simulation paused';
  }

  btn.addEventListener('click', () => {
    state.simEnabled = !state.simEnabled;
    syncUi();
  });

  syncUi();
  setInterval(() => {
    if (state.simEnabled && !document.hidden) {
      stepSimulation();
    }
  }, 3400);
}

async function initDeck() {
  const host = document.getElementById('deck-canvas');
  const fallback = document.getElementById('deck-fallback');
  const hint = document.getElementById('stage-hint');
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  if (host) {
    try {
      const { createDeck3D } = await import('./deck3d.js');
      deck3d = createDeck3D(host, {
        onKeyPress: handleKeyPress,
        reducedMotion,
      });
    } catch {
      deck3d = null;
    }
  }

  if (!deck3d && fallback) {
    fallback.hidden = false;
    if (hint) hint.textContent = 'Click any key to focus';
  }

  syncDeck();
  if (lastModel?.descriptors[0]) {
    updateReadout(lastModel.descriptors[0]);
  }
}

function init() {
  initHeroThemeSelect();
  renderTileShowcase();
  renderThemeShowcase();
  renderInstallSection();
  setupCopyButton();
  setupSimulationToggle();
  initDeck();
}

init();
