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

function renderKey(agent, slot, offline = false, style = DEFAULT_STYLE) {
  const st = normalizeStyle(style);
  if (offline) return `offline:${st}:${slot}`;
  if (!agent) return `empty:${st}:${slot}`;
  return [
    st,
    slot,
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

function renderTileSvg(agent, slot, offline = false, style = DEFAULT_STYLE) {
  if (offline) {
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 144 144" width="144" height="144">
  <rect width="144" height="144" rx="16" fill="#111827"/>
  <rect x="4" y="4" width="136" height="136" rx="12" fill="none" stroke="#374151" stroke-width="2" stroke-dasharray="6 4"/>
  <text x="72" y="66" text-anchor="middle" fill="#6B7280" font-family="system-ui, -apple-system, sans-serif" font-size="16" font-weight="700">HERDR</text>
  <text x="72" y="90" text-anchor="middle" fill="#9CA3AF" font-family="system-ui, -apple-system, sans-serif" font-size="14" font-weight="600">OFFLINE</text>
</svg>`;
  }

  if (!agent) {
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 144 144" width="144" height="144">
  <rect width="144" height="144" rx="16" fill="#0B101B"/>
  <rect x="6" y="6" width="132" height="132" rx="12" fill="none" stroke="#1E293B" stroke-width="2" stroke-dasharray="4 4"/>
  <text x="72" y="80" text-anchor="middle" fill="#334155" font-family="system-ui, -apple-system, sans-serif" font-size="22" font-weight="700">#${slot}</text>
</svg>`;
  }

  const st = normalizeStyle(style);
  if (st === 'herdr') return renderHerdr(agent);
  if (st === 'pop') return renderPop(agent);
  if (st === 'cockpit') return renderCockpit(agent, slot);
  if (st === 'crt') return renderCrt(agent);
  if (st === 'neon') return renderNeon(agent);
  return renderFlood(agent);
}

function renderTileDataUri(agent, slot, offline = false, style = DEFAULT_STYLE) {
  const svg = renderTileSvg(agent, slot, offline, style);
  return `data:image/svg+xml;base64,${Buffer.from(svg, 'utf8').toString('base64')}`;
}

module.exports = {
  VALID_STYLES,
  DEFAULT_STYLE,
  normalizeStyle,
  renderKey,
  renderTileSvg,
  renderTileDataUri,
};
