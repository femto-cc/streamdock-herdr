// Generated from cc.femto.streamdock.herdr.sdPlugin/plugin/render.js via scripts/sync-site-render.js
const AGENT_COLORS = {
  omp: '#8B5CF6',
  claude: '#E07A5F',
  codex: '#3B82F6',
  gemini: '#06B6D4',
  aider: '#14B8A6',
};

const VALID_STYLES = ['herdr', 'flood', 'pop', 'cockpit', 'crt', 'neon'];
const DEFAULT_STYLE = 'herdr';

function normalizeStyle(style) {
  const s = String(style || '').toLowerCase();
  return VALID_STYLES.includes(s) ? s : DEFAULT_STYLE;
}

function escapeXml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function wrapProject(name, maxPerLine = 10) {
  const s = String(name || 'herdr');
  if (s.length <= maxPerLine) return [s];
  const parts = s.split(/[-_]/).filter(Boolean);
  if (parts.length >= 2) {
    const l1 = parts[0].slice(0, maxPerLine);
    const rest = parts.slice(1).join('-');
    const l2 = rest.length > maxPerLine ? `${rest.slice(0, maxPerLine - 1)}…` : rest;
    return [l1, l2];
  }
  const l1 = s.slice(0, maxPerLine);
  const tail = s.slice(maxPerLine);
  const l2 = tail.length > maxPerLine ? `${tail.slice(0, maxPerLine - 1)}…` : tail;
  return [l1, l2];
}

function agentColor(agentName) {
  return AGENT_COLORS[String(agentName || '').toLowerCase()] || '#64748B';
}

function renderSummaryKey(counts, offline = false, style = DEFAULT_STYLE) {
  const st = normalizeStyle(style);
  if (offline) return `offline:${st}:summary`;
  const c = counts || {};
  return [
    'summary',
    st,
    c.wait || 0,
    c.run || 0,
    c.done || 0,
    c.err || 0,
    c.idle || 0,
    c.total || 0,
  ].join('|');
}

function renderSummarySvg(counts, offline = false) {
  if (offline) {
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 144 144" width="144" height="144">
  <rect width="144" height="144" rx="16" fill="#111827"/>
  <rect x="4" y="4" width="136" height="136" rx="12" fill="none" stroke="#374151" stroke-width="2" stroke-dasharray="6 4"/>
  <text x="72" y="66" text-anchor="middle" fill="#6B7280" font-family="system-ui, -apple-system, sans-serif" font-size="16" font-weight="700">HERDR</text>
  <text x="72" y="90" text-anchor="middle" fill="#9CA3AF" font-family="system-ui, -apple-system, sans-serif" font-size="14" font-weight="600">OFFLINE</text>
</svg>`;
  }

  const c = {
    wait: counts?.wait || 0,
    run: counts?.run || 0,
    done: counts?.done || 0,
    err: counts?.err || 0,
    total: counts?.total || 0,
  };

  const borderStroke = c.wait > 0 ? '#F97316' : c.err > 0 ? '#F87171' : '#1E293B';
  const cells = [
    { label: 'WAIT', value: c.wait, color: '#F97316', x: 10, y: 10 },
    { label: 'RUN', value: c.run, color: '#FACC15', x: 74, y: 10 },
    { label: 'DONE', value: c.done, color: '#5EEAD4', x: 10, y: 66 },
    { label: 'ERR', value: c.err, color: '#F87171', x: 74, y: 66 },
  ];

  const cellEls = cells
    .map(({ label, value, color, x, y }) => {
      const opacity = value > 0 ? '1' : '0.32';
      return `<g opacity="${opacity}">
    <rect x="${x}" y="${y}" width="60" height="50" rx="10" fill="#111827"/>
    <circle cx="${x + 13}" cy="${y + 16}" r="4.5" fill="${color}"/>
    <text x="${x + 22}" y="${y + 20}" fill="${color}" font-family="ui-monospace, SFMono-Regular, monospace" font-size="10" font-weight="800">${label}</text>
    <text x="${x + 30}" y="${y + 42}" text-anchor="middle" fill="#F8FAFC" font-family="ui-monospace, SFMono-Regular, monospace" font-size="20" font-weight="800">${value}</text>
  </g>`;
    })
    .join('\n  ');

  const totalLabel = c.total === 1 ? '1 AGENT' : `${c.total} AGENTS`;

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 144 144" width="144" height="144">
  <rect width="144" height="144" rx="16" fill="#0A0B0F"/>
  <rect x="2" y="2" width="140" height="140" rx="14" fill="none" stroke="${borderStroke}" stroke-width="2.5"/>
  ${cellEls}
  <text x="72" y="133" text-anchor="middle" fill="#64748B" font-family="ui-monospace, SFMono-Regular, monospace" font-size="11" font-weight="700">${escapeXml(totalLabel)}</text>
</svg>`;
}

function renderSummaryDataUri(counts, offline = false, style = DEFAULT_STYLE) {
  const svg = renderSummarySvg(counts, offline, style);
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

function renderKey(agent, slot, offline = false, style = DEFAULT_STYLE, options = null) {
  const st = normalizeStyle(style);
  const mode = options?.mode || 'slot';
  const badge = options?.badge || '';
  const alert = options?.alert ? '1' : '0';
  if (offline) return `offline:${st}:${mode}:${slot}`;
  if (!agent) return `empty:${st}:${mode}:${slot}:${badge}`;
  return [
    st,
    mode,
    slot,
    badge,
    alert,
    agent.paneId,
    agent.agent,
    agent.status,
    agent.focused ? '1' : '0',
    agent.project,
  ].join('|');
}

function renderFlood(agent) {
  const themes = {
    WAIT: { bg: '#431407', accent: '#F97316', text: '#FFF7ED' },
    DONE: { bg: '#042F2E', accent: '#14B8A6', text: '#F0FDFA' },
    RUN: { bg: '#422006', accent: '#EAB308', text: '#FEFCE8' },
    IDLE: { bg: '#111827', accent: '#4B5563', text: '#9CA3AF' },
    ERR: { bg: '#450A0A', accent: '#EF4444', text: '#FEF2F2' },
  };
  const t = themes[agent.status] || themes.IDLE;
  const lines = wrapProject(agent.project, 10);
  const yStart = lines.length === 1 ? 82 : 68;
  const textEls = lines
    .map(
      (l, i) =>
        `<text x="72" y="${yStart + i * 26}" text-anchor="middle" fill="${t.text}" font-family="system-ui, -apple-system, sans-serif" font-size="22" font-weight="800">${escapeXml(l)}</text>`,
    )
    .join('');
  const focus = agent.focused
    ? `<rect x="3" y="3" width="138" height="138" rx="14" fill="none" stroke="#FFFFFF" stroke-width="5"/>`
    : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 144 144" width="144" height="144">
  <rect width="144" height="144" rx="16" fill="${t.bg}"/>
  <rect x="12" y="12" width="66" height="24" rx="12" fill="${t.accent}"/>
  <text x="45" y="29" text-anchor="middle" fill="#090D16" font-family="system-ui, -apple-system, sans-serif" font-size="13" font-weight="900">${escapeXml(agent.status)}</text>
  <circle cx="122" cy="24" r="8" fill="${agentColor(agent.agent)}"/>
  ${textEls}
  <text x="72" y="130" text-anchor="middle" fill="${t.accent}" font-family="system-ui, -apple-system, sans-serif" font-size="12" font-weight="700" opacity="0.9">${escapeXml(String(agent.agent || 'agent').toUpperCase())}</text>
  ${focus}
</svg>`;
}

function renderHerdr(agent) {
  const statusColors = {
    WAIT: '#F97316',
    DONE: '#5EEAD4',
    RUN: '#FACC15',
    IDLE: '#6B7280',
    ERR: '#F87171',
  };
  const sc = statusColors[agent.status] || statusColors.IDLE;
  const dot =
    agent.status === 'IDLE'
      ? `<circle cx="26" cy="28" r="8" fill="none" stroke="${sc}" stroke-width="3"/>`
      : agent.status === 'RUN'
        ? `<circle cx="26" cy="28" r="9" fill="none" stroke="${sc}" stroke-width="2.5"/><circle cx="26" cy="28" r="4.5" fill="${sc}"/>`
        : `<circle cx="26" cy="28" r="8" fill="${sc}"/>`;
  const lines = wrapProject(agent.project, 10);
  const yStart = lines.length === 1 ? 82 : 68;
  const textEls = lines
    .map(
      (l, i) =>
        `<text x="16" y="${yStart + i * 25}" fill="${agent.status === 'IDLE' ? '#9CA3AF' : '#F9FAFB'}" font-family="ui-monospace, SFMono-Regular, monospace" font-size="19" font-weight="700">${escapeXml(l)}</text>`,
    )
    .join('');
  const focus = agent.focused
    ? `<rect x="2" y="2" width="140" height="140" rx="14" fill="none" stroke="#818CF8" stroke-width="4"/>`
    : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 144 144" width="144" height="144">
  <rect width="144" height="144" rx="16" fill="${agent.focused ? '#1A1B2E' : '#0A0B0F'}"/>
  ${dot}
  <text x="44" y="33" fill="${sc}" font-family="ui-monospace, SFMono-Regular, monospace" font-size="14" font-weight="700">${escapeXml(String(agent.status || 'IDLE').toLowerCase())}</text>
  ${textEls}
  <text x="16" y="128" fill="#64748B" font-family="ui-monospace, SFMono-Regular, monospace" font-size="13">${escapeXml(agent.agent)}</text>
  ${focus}
</svg>`;
}

function renderPop(agent) {
  const themes = {
    WAIT: { bg: '#F97316', fg: '#090D16', sub: '#431407' },
    DONE: { bg: '#14B8A6', fg: '#042F2E', sub: '#115E59' },
    ERR: { bg: '#EF4444', fg: '#FFFFFF', sub: '#FEE2E2' },
    RUN: { bg: '#18181B', fg: '#FEF08A', sub: '#EAB308' },
    IDLE: { bg: '#111827', fg: '#6B7280', sub: '#4B5563' },
  };
  const t = themes[agent.status] || themes.IDLE;
  const lines = wrapProject(agent.project, 10);
  const yStart = lines.length === 1 ? 80 : 66;
  const textEls = lines
    .map(
      (l, i) =>
        `<text x="72" y="${yStart + i * 26}" text-anchor="middle" fill="${t.fg}" font-family="system-ui, -apple-system, sans-serif" font-size="22" font-weight="900">${escapeXml(l)}</text>`,
    )
    .join('');
  const runBar =
    agent.status === 'RUN'
      ? `<rect x="16" y="120" width="112" height="8" rx="4" fill="#27272A"/><rect x="16" y="120" width="68" height="8" rx="4" fill="#EAB308"/>`
      : '';
  const border = agent.focused
    ? `<rect x="3" y="3" width="138" height="138" rx="14" fill="none" stroke="#FFFFFF" stroke-width="5"/>`
    : agent.status === 'RUN'
      ? `<rect x="3" y="3" width="138" height="138" rx="14" fill="none" stroke="#EAB308" stroke-width="3"/>`
      : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 144 144" width="144" height="144">
  <rect width="144" height="144" rx="16" fill="${t.bg}"/>
  <text x="14" y="26" fill="${t.sub}" font-family="system-ui, -apple-system, sans-serif" font-size="13" font-weight="900">${escapeXml(agent.status)}</text>
  <text x="130" y="26" text-anchor="end" fill="${t.sub}" font-family="system-ui, -apple-system, sans-serif" font-size="12" font-weight="800">${escapeXml(String(agent.agent || 'agent').toUpperCase())}</text>
  ${textEls}
  ${runBar}
  ${border}
</svg>`;
}

function renderCockpit(agent, slot) {
  const sc =
    {
      WAIT: '#F97316',
      DONE: '#14B8A6',
      RUN: '#EAB308',
      IDLE: '#334155',
      ERR: '#EF4444',
    }[agent.status] || '#334155';
  const lines = wrapProject(agent.project, 10);
  const yStart = lines.length === 1 ? 86 : 72;
  const textEls = lines
    .map(
      (l, i) =>
        `<text x="72" y="${yStart + i * 25}" text-anchor="middle" fill="${agent.status === 'IDLE' ? '#94A3B8' : '#F8FAFC'}" font-family="system-ui, -apple-system, sans-serif" font-size="21" font-weight="800">${escapeXml(l)}</text>`,
    )
    .join('');
  const focus = agent.focused
    ? `<rect x="3" y="3" width="138" height="138" rx="14" fill="none" stroke="#E2E8F0" stroke-width="4"/>`
    : '';
  const slotLabel = String(slot).padStart(2, '0');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 144 144" width="144" height="144">
  <rect width="144" height="144" rx="16" fill="#0B0F17"/>
  <rect x="18" y="10" width="108" height="8" rx="4" fill="${sc}"/>
  <text x="16" y="38" fill="#64748B" font-family="ui-monospace, SFMono-Regular, monospace" font-size="11" font-weight="700">${escapeXml(String(agent.agent || 'agent').toUpperCase())}</text>
  <text x="128" y="38" text-anchor="end" fill="${sc}" font-family="ui-monospace, SFMono-Regular, monospace" font-size="11" font-weight="800">${escapeXml(agent.status)}</text>
  ${textEls}
  <text x="128" y="132" text-anchor="end" fill="#334155" font-family="ui-monospace, SFMono-Regular, monospace" font-size="11" font-weight="700">${slotLabel}</text>
  ${focus}
</svg>`;
}

function renderCrt(agent) {
  const themes = {
    WAIT: { fg: '#FFB000', glyph: '[!]' },
    DONE: { fg: '#33FF99', glyph: '[✓]' },
    RUN: { fg: '#FFE066', glyph: '[~]' },
    IDLE: { fg: '#3B6E52', glyph: '[·]' },
    ERR: { fg: '#FF5555', glyph: '[X]' },
  };
  const t = themes[agent.status] || themes.IDLE;
  const lines = wrapProject(agent.project, 10);
  const yStart = lines.length === 1 ? 84 : 70;
  const textEls = lines
    .map(
      (l, i) =>
        `<text x="14" y="${yStart + i * 24}" fill="${t.fg}" font-family="ui-monospace, SFMono-Regular, monospace" font-size="19" font-weight="700">${escapeXml(l)}</text>`,
    )
    .join('');
  const focus = agent.focused
    ? `<rect x="4" y="4" width="136" height="136" rx="12" fill="none" stroke="${t.fg}" stroke-width="3"/>`
    : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 144 144" width="144" height="144">
  <rect width="144" height="144" rx="16" fill="#07110C"/>
  <text x="14" y="30" fill="${t.fg}" font-family="ui-monospace, SFMono-Regular, monospace" font-size="14" font-weight="800">${t.glyph} ${escapeXml(agent.status)}</text>
  ${textEls}
  <text x="14" y="130" fill="${t.fg}" font-family="ui-monospace, SFMono-Regular, monospace" font-size="12" opacity="0.65">&gt; ${escapeXml(agent.agent)}</text>
  ${focus}
</svg>`;
}

function renderNeon(agent) {
  const sc =
    {
      WAIT: '#FB923C',
      DONE: '#2DD4BF',
      RUN: '#FACC15',
      IDLE: '#334155',
      ERR: '#F87171',
    }[agent.status] || '#334155';
  const lines = wrapProject(agent.project, 10);
  const yStart = lines.length === 1 ? 80 : 66;
  const textEls = lines
    .map(
      (l, i) =>
        `<text x="72" y="${yStart + i * 26}" text-anchor="middle" fill="${agent.status === 'IDLE' ? '#64748B' : '#FFFFFF'}" font-family="system-ui, -apple-system, sans-serif" font-size="21" font-weight="800">${escapeXml(l)}</text>`,
    )
    .join('');
  const borderW = agent.focused ? 6 : 3;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 144 144" width="144" height="144">
  <rect width="144" height="144" rx="16" fill="#000000"/>
  <rect x="4" y="4" width="136" height="136" rx="13" fill="none" stroke="${sc}" stroke-width="${borderW}"/>
  ${textEls}
  <text x="72" y="124" text-anchor="middle" fill="${sc}" font-family="ui-monospace, SFMono-Regular, monospace" font-size="13" font-weight="800">${escapeXml(agent.status)} · ${escapeXml(agent.agent)}</text>
</svg>`;
}

function renderBadgeOverlay(badge, alert = false) {
  const text = String(badge || '');
  if (!text) return '';
  const width = Math.max(34, text.length * 9 + 16);
  const x = 134 - width;
  const stroke = alert ? '#F97316' : '#334155';
  const textFill = alert ? '#FED7AA' : '#F8FAFC';
  return `<rect x="${x}" y="10" width="${width}" height="22" rx="11" fill="#090D16" fill-opacity="0.88" stroke="${stroke}" stroke-width="1.5"/>
  <text x="${x + width / 2}" y="25" text-anchor="middle" fill="${textFill}" font-family="ui-monospace, SFMono-Regular, monospace" font-size="12" font-weight="800">${escapeXml(text)}</text>`;
}

function renderTileSvg(agent, slot, offline = false, style = DEFAULT_STYLE, options = null) {
  const mode = options?.mode || 'slot';

  if (offline) {
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 144 144" width="144" height="144">
  <rect width="144" height="144" rx="16" fill="#111827"/>
  <rect x="4" y="4" width="136" height="136" rx="12" fill="none" stroke="#374151" stroke-width="2" stroke-dasharray="6 4"/>
  <text x="72" y="66" text-anchor="middle" fill="#6B7280" font-family="system-ui, -apple-system, sans-serif" font-size="16" font-weight="700">HERDR</text>
  <text x="72" y="90" text-anchor="middle" fill="#9CA3AF" font-family="system-ui, -apple-system, sans-serif" font-size="14" font-weight="600">OFFLINE</text>
</svg>`;
  }

  if (!agent) {
    if (mode === 'triage') {
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 144 144" width="144" height="144">
  <rect width="144" height="144" rx="16" fill="#071514"/>
  <rect x="6" y="6" width="132" height="132" rx="12" fill="none" stroke="#134E4A" stroke-width="2" stroke-dasharray="4 4"/>
  <text x="72" y="68" text-anchor="middle" fill="#5EEAD4" font-family="ui-monospace, SFMono-Regular, monospace" font-size="14" font-weight="700">ALL CLEAR</text>
  <text x="72" y="92" text-anchor="middle" fill="#2DD4BF" font-family="ui-monospace, SFMono-Regular, monospace" font-size="12" opacity="0.7">0 WAIT</text>
</svg>`;
    }
    if (mode === 'overflow') {
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 144 144" width="144" height="144">
  <rect width="144" height="144" rx="16" fill="#0B101B"/>
  <rect x="6" y="6" width="132" height="132" rx="12" fill="none" stroke="#1E293B" stroke-width="2" stroke-dasharray="4 4"/>
  <text x="72" y="68" text-anchor="middle" fill="#475569" font-family="ui-monospace, SFMono-Regular, monospace" font-size="14" font-weight="700">OVERFLOW</text>
  <text x="72" y="92" text-anchor="middle" fill="#334155" font-family="ui-monospace, SFMono-Regular, monospace" font-size="13">+0</text>
</svg>`;
    }
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 144 144" width="144" height="144">
  <rect width="144" height="144" rx="16" fill="#0B101B"/>
  <rect x="6" y="6" width="132" height="132" rx="12" fill="none" stroke="#1E293B" stroke-width="2" stroke-dasharray="4 4"/>
  <text x="72" y="80" text-anchor="middle" fill="#334155" font-family="system-ui, -apple-system, sans-serif" font-size="22" font-weight="700">#${slot}</text>
</svg>`;
  }

  const st = normalizeStyle(style);
  let svg;
  if (st === 'herdr') svg = renderHerdr(agent);
  else if (st === 'pop') svg = renderPop(agent);
  else if (st === 'cockpit') svg = renderCockpit(agent, slot);
  else if (st === 'crt') svg = renderCrt(agent);
  else if (st === 'neon') svg = renderNeon(agent);
  else svg = renderFlood(agent);

  const overlay = renderBadgeOverlay(options?.badge, options?.alert);
  if (overlay) {
    svg = svg.replace('</svg>', `  ${overlay}\n</svg>`);
  }
  return svg;
}

function renderTileDataUri(agent, slot, offline = false, style = DEFAULT_STYLE, options = null) {
  const svg = renderTileSvg(agent, slot, offline, style, options);
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

function resolveSplitTitle(config) {
  const customLabel = String(config?.label || '').trim();
  if (customLabel) {
    return customLabel.length > 10 ? `${customLabel.slice(0, 9)}…` : customLabel;
  }
  if (config?.preset === 'hunk') return 'HUNK';
  const cmd = String(config?.command || '').trim();
  if (cmd) {
    const match = cmd.match(/^"([^"]+)"|^'([^']+)'|^(\S+)/);
    const first = match ? match[1] || match[2] || match[3] || '' : '';
    const base = first.replace(/["']/g, '').split(/[\\/]/).pop() || 'RUN';
    const upper = base.toUpperCase();
    return upper.length > 10 ? `${upper.slice(0, 9)}…` : upper;
  }
  return config?.direction === 'down' ? 'SPLIT ↓' : 'SPLIT →';
}

function resolveSplitSubtitle(config) {
  if (config?.preset === 'hunk') return 'diff · watch';
  const cmd = String(config?.command || '').trim();
  if (cmd) return config?.direction === 'down' ? 'split down' : 'split right';
  return config?.direction === 'down' ? 'horizontal' : 'vertical';
}

function renderSplitIcon(direction, color, x = 52, y = 20) {
  if (direction === 'down') {
    return `<g transform="translate(${x}, ${y})">
    <rect x="0" y="0" width="40" height="30" rx="5" fill="none" stroke="${color}" stroke-width="2.5"/>
    <line x1="2" y1="15" x2="38" y2="15" stroke="${color}" stroke-width="2"/>
    <rect x="4" y="18" width="32" height="8" rx="2" fill="${color}" fill-opacity="0.35"/>
  </g>`;
  }
  return `<g transform="translate(${x}, ${y})">
    <rect x="0" y="0" width="40" height="30" rx="5" fill="none" stroke="${color}" stroke-width="2.5"/>
    <line x1="20" y1="2" x2="20" y2="28" stroke="${color}" stroke-width="2"/>
    <rect x="23" y="4" width="13" height="22" rx="2" fill="${color}" fill-opacity="0.35"/>
  </g>`;
}

function renderWorktreeIcon(color, x = 56, y = 18) {
  return `<g transform="translate(${x}, ${y})">
    <circle cx="8" cy="6" r="4" fill="none" stroke="${color}" stroke-width="2.5"/>
    <circle cx="8" cy="26" r="4" fill="${color}"/>
    <circle cx="24" cy="14" r="4" fill="none" stroke="${color}" stroke-width="2.5"/>
    <path d="M8 10 V22 M8 18 C8 14 24 18 24 18" fill="none" stroke="${color}" stroke-width="2.5" stroke-linecap="round"/>
  </g>`;
}

function renderFeedbackOverlay(feedback) {
  if (feedback !== 'ok' && feedback !== 'err') return '';
  const isOk = feedback === 'ok';
  const stroke = isOk ? '#10B981' : '#EF4444';
  const bg = isOk ? '#064E3B' : '#7F1D1D';
  const fg = isOk ? '#A7F3D0' : '#FECACA';
  const text = isOk ? 'OK' : 'ERR';
  return `<rect x="3" y="3" width="138" height="138" rx="14" fill="none" stroke="${stroke}" stroke-width="4.5"/>
  <rect x="92" y="10" width="42" height="22" rx="11" fill="${bg}" stroke="${stroke}" stroke-width="1.5"/>
  <text x="113" y="25" text-anchor="middle" fill="${fg}" font-family="ui-monospace, SFMono-Regular, monospace" font-size="11" font-weight="800">${text}</text>`;
}

function renderWorkflowKey(config, state, offline = false, style = DEFAULT_STYLE) {
  const st = normalizeStyle(style);
  const kind = config?.kind === 'worktree' ? 'worktree' : 'split';
  if (offline) return `offline:${st}:workflow:${kind}`;
  const ready = state?.ready ? '1' : '0';
  const feedback = state?.feedback || '';
  if (kind === 'worktree') {
    return [
      'workflow',
      st,
      'worktree',
      ready,
      feedback,
      String(state?.workspaceLabel || ''),
      String(config?.base || ''),
    ].join('|');
  }
  return [
    'workflow',
    st,
    'split',
    ready,
    feedback,
    state?.hasOpenedPane ? '1' : '0',
    config?.direction === 'down' ? 'down' : 'right',
    String(config?.preset || 'shell'),
    String(config?.command || ''),
    String(config?.label || ''),
  ].join('|');
}

function renderWorkflowSvg(config, state, offline = false, style = DEFAULT_STYLE) {
  if (offline) {
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 144 144" width="144" height="144">
  <rect width="144" height="144" rx="16" fill="#111827"/>
  <rect x="4" y="4" width="136" height="136" rx="12" fill="none" stroke="#374151" stroke-width="2" stroke-dasharray="6 4"/>
  <text x="72" y="66" text-anchor="middle" fill="#6B7280" font-family="system-ui, -apple-system, sans-serif" font-size="16" font-weight="700">HERDR</text>
  <text x="72" y="90" text-anchor="middle" fill="#9CA3AF" font-family="system-ui, -apple-system, sans-serif" font-size="14" font-weight="600">OFFLINE</text>
</svg>`;
  }

  const st = normalizeStyle(style);
  const kind = config?.kind === 'worktree' ? 'worktree' : 'split';
  const ready = Boolean(state?.ready);
  const feedback = state?.feedback || '';
  const isWorktree = kind === 'worktree';
  const isHunk = !isWorktree && config?.preset === 'hunk';

  const palettes = {
    herdr: {
      bg: '#0A0B0F',
      accent: isWorktree ? '#A78BFA' : isHunk ? '#2DD4BF' : '#38BDF8',
      fg: '#F9FAFB',
      sub: '#94A3B8',
      border: '#1E293B',
      font: 'ui-monospace, SFMono-Regular, monospace',
    },
    flood: {
      bg: isWorktree ? '#2E1065' : isHunk ? '#042F2E' : '#082F49',
      accent: isWorktree ? '#C4B5FD' : isHunk ? '#5EEAD4' : '#7DD3FC',
      fg: '#F8FAFC',
      sub: isWorktree ? '#DDD6FE' : isHunk ? '#99F6E4' : '#BAE6FD',
      border: 'none',
      font: 'system-ui, -apple-system, sans-serif',
    },
    pop: {
      bg: ready ? (isWorktree ? '#7C3AED' : isHunk ? '#0D9488' : '#0284C7') : '#111827',
      accent: ready ? '#FFFFFF' : '#64748B',
      fg: ready ? '#FFFFFF' : '#94A3B8',
      sub: ready ? '#E0F2FE' : '#64748B',
      border: 'none',
      font: 'system-ui, -apple-system, sans-serif',
    },
    cockpit: {
      bg: '#0B0F17',
      accent: isWorktree ? '#A78BFA' : isHunk ? '#14B8A6' : '#38BDF8',
      fg: '#F8FAFC',
      sub: '#64748B',
      border: '#1E293B',
      font: 'ui-monospace, SFMono-Regular, monospace',
    },
    crt: {
      bg: '#07110C',
      accent: isWorktree ? '#5EEAD4' : '#33FF99',
      fg: isWorktree ? '#5EEAD4' : '#33FF99',
      sub: '#3B6E52',
      border: '#14532D',
      font: 'ui-monospace, SFMono-Regular, monospace',
    },
    neon: {
      bg: '#000000',
      accent: isWorktree ? '#C084FC' : isHunk ? '#2DD4BF' : '#38BDF8',
      fg: '#FFFFFF',
      sub: isWorktree ? '#C084FC' : isHunk ? '#2DD4BF' : '#38BDF8',
      border: isWorktree ? '#C084FC' : isHunk ? '#2DD4BF' : '#38BDF8',
      font: 'system-ui, -apple-system, sans-serif',
    },
  };

  const p = palettes[st] || palettes.herdr;
  const dimOpacity = ready ? '1' : '0.45';
  const strokeColor = ready ? p.accent : '#475569';
  const fgColor = ready ? p.fg : '#94A3B8';
  const subColor = ready ? p.sub : '#64748B';

  let chrome = '';
  if (st === 'cockpit') {
    chrome = `<rect x="18" y="10" width="108" height="7" rx="3.5" fill="${strokeColor}"/>`;
  } else if (st === 'neon') {
    chrome = `<rect x="4" y="4" width="136" height="136" rx="13" fill="none" stroke="${strokeColor}" stroke-width="3"/>`;
  } else if (p.border !== 'none') {
    chrome = `<rect x="2" y="2" width="140" height="140" rx="14" fill="none" stroke="${p.border}" stroke-width="2"/>`;
  }

  let body = '';
  if (isWorktree) {
    const iconY = st === 'cockpit' ? 24 : 18;
    const spaceRaw = String(state?.workspaceLabel || '').trim();
    const spaceLines = spaceRaw ? wrapProject(spaceRaw, 11) : ['NO SPACE'];
    const spaceY = spaceLines.length === 1 ? 108 : 96;
    const spaceEls = spaceLines
      .map(
        (line, idx) =>
          `<text x="72" y="${spaceY + idx * 18}" text-anchor="middle" fill="${spaceRaw ? fgColor : subColor}" font-family="${p.font}" font-size="15" font-weight="800">${escapeXml(line)}</text>`,
      )
      .join('\n  ');
    const tag = st === 'crt' ? '[+] WORKTREE' : 'WORKTREE';
    body = `${renderWorktreeIcon(strokeColor, 56, iconY)}
  <text x="72" y="${iconY + 50}" text-anchor="middle" fill="${strokeColor}" font-family="ui-monospace, SFMono-Regular, monospace" font-size="11" font-weight="800" letter-spacing="0.6">${tag}</text>
  ${spaceEls}`;
  } else {
    const iconY = st === 'cockpit' ? 26 : 22;
    const title = resolveSplitTitle(config);
    const subtitle = resolveSplitSubtitle(config);
    const crtPrefix = st === 'crt' ? '> ' : '';
    body = `${renderSplitIcon(config?.direction === 'down' ? 'down' : 'right', strokeColor, 52, iconY)}
  <text x="72" y="88" text-anchor="middle" fill="${fgColor}" font-family="${p.font}" font-size="20" font-weight="800">${escapeXml(title)}</text>
  <text x="72" y="116" text-anchor="middle" fill="${subColor}" font-family="ui-monospace, SFMono-Regular, monospace" font-size="12" font-weight="700">${escapeXml(`${crtPrefix}${subtitle}`)}</text>`;
  }

  const feedbackEl = renderFeedbackOverlay(feedback);
  const openDotEl =
    !isWorktree && state?.hasOpenedPane && !feedback && ready
      ? `<circle cx="126" cy="18" r="5" fill="${strokeColor}"/>`
      : '';

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 144 144" width="144" height="144">
  <rect width="144" height="144" rx="16" fill="${p.bg}"/>
  ${chrome}
  <g opacity="${dimOpacity}">
  ${body}
  </g>
  ${openDotEl}
  ${feedbackEl}
</svg>`;
}

function renderWorkflowDataUri(config, state, offline = false, style = DEFAULT_STYLE) {
  const svg = renderWorkflowSvg(config, state, offline, style);
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

export {
  DEFAULT_STYLE,
  normalizeStyle,
  renderKey,
  renderSummaryDataUri,
  renderSummaryKey,
  renderSummarySvg,
  renderTileDataUri,
  renderTileSvg,
  renderWorkflowDataUri,
  renderWorkflowKey,
  renderWorkflowSvg,
  VALID_STYLES,
};
