// Generated from cc.femto.streamdock.herdr.sdPlugin/plugin/render.js via scripts/sync-site-render.js
const FONT_MONO = 'Menlo';
const FONT_SANS = 'Helvetica Neue';

const VALID_STYLES = ['herdr', 'signal', 'flood', 'minimal', 'pop', 'crt', 'neon', 'jumbo'];
const DEFAULT_STYLE = 'herdr';

function normalizeStyle(style) {
  const s = String(style || '')
    .trim()
    .toLowerCase();
  return VALID_STYLES.includes(s) ? s : DEFAULT_STYLE;
}

const STATUS_META = {
  WAIT: { color: '#F97316', bg: '#431407', popFg: '#090D16', neon: '#FF6B00', sym: '[!]' },
  RUN: { color: '#FACC15', bg: '#422006', popFg: '#FEF08A', neon: '#FFE600', sym: '[~]' },
  DONE: { color: '#2DD4BF', bg: '#042F2E', popFg: '#042F2E', neon: '#00F5D4', sym: '[✓]' },
  ERR: { color: '#EF4444', bg: '#450A0A', popFg: '#FFFFFF', neon: '#FF2E5B', sym: '[✕]' },
  IDLE: { color: '#94A3B8', bg: '#1E293B', popFg: '#090D16', neon: '#94A3B8', sym: '[·]' },
};

const AGENT_COLORS = {
  omp: { color: '#A78BFA', short: 'O' },
  claude: { color: '#FB923C', short: 'C' },
  codex: { color: '#38BDF8', short: 'X' },
  gemini: { color: '#4ADE80', short: 'G' },
  cursor: { color: '#E879F9', short: 'R' },
  aider: { color: '#F472B6', short: 'A' },
  opencode: { color: '#2DD4BF', short: 'P' },
};

function escapeXml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function wrapProjectName(name, maxLineChars = 10) {
  const clean = String(name || 'agent').trim() || 'agent';
  if (clean.length <= maxLineChars) return [clean];

  const parts = clean.split(/[-_/\s]+/).filter(Boolean);
  if (parts.length >= 2) {
    const line1 =
      parts[0].length > maxLineChars ? `${parts[0].slice(0, maxLineChars - 1)}…` : parts[0];
    const rest = parts.slice(1).join('-');
    const line2 = rest.length > maxLineChars ? `${rest.slice(0, maxLineChars - 1)}…` : rest;
    return [line1, line2];
  }

  const line1 = clean.slice(0, maxLineChars);
  const rem = clean.slice(maxLineChars);
  const line2 = rem.length > maxLineChars ? `${rem.slice(0, maxLineChars - 1)}…` : rem;
  return [line1, line2];
}

function formatAgentLabel(agent) {
  const raw = String(agent || 'agent').trim();
  if (raw.length <= 12) return raw;
  return `${raw.slice(0, 11)}…`;
}

function getStatusMeta(status) {
  return STATUS_META[status] || STATUS_META.IDLE;
}

function getAgentMeta(agentName) {
  const key = String(agentName || '').toLowerCase();
  if (AGENT_COLORS[key]) return AGENT_COLORS[key];
  const short = (key[0] || 'A').toUpperCase();
  return { color: '#94A3B8', short };
}

function fitFontSize(lines, baseSize, maxCharsBeforeShrink = 8, minSize = 18) {
  const longest = lines.reduce((m, l) => Math.max(m, l.length), 0);
  if (longest <= maxCharsBeforeShrink) return baseSize;
  const reduced = Math.round(baseSize * (maxCharsBeforeShrink / longest) * 1.08);
  return Math.max(minSize, Math.min(baseSize, reduced));
}

function renderStatusBadge(
  status,
  color,
  cx,
  cy,
  s = 14,
  cutout = '#090D16',
  errCutout = '#FFFFFF',
) {
  if (status === 'WAIT') {
    return `<g transform="translate(${cx},${cy})">
    <circle r="${s}" fill="${color}"/>
    <rect x="${(-s * 0.16).toFixed(1)}" y="${(-s * 0.56).toFixed(1)}" width="${(s * 0.32).toFixed(1)}" height="${(s * 0.68).toFixed(1)}" rx="${(s * 0.14).toFixed(1)}" fill="${cutout}"/>
    <circle cy="${(s * 0.42).toFixed(1)}" r="${(s * 0.18).toFixed(1)}" fill="${cutout}"/>
  </g>`;
  }
  if (status === 'RUN') {
    const dr = (s * 0.17).toFixed(1);
    const dx = (s * 0.46).toFixed(1);
    return `<g transform="translate(${cx},${cy})">
    <circle r="${s}" fill="${color}"/>
    <circle cx="-${dx}" cy="0" r="${dr}" fill="${cutout}"/>
    <circle cx="0" cy="0" r="${dr}" fill="${cutout}"/>
    <circle cx="${dx}" cy="0" r="${dr}" fill="${cutout}"/>
  </g>`;
  }
  if (status === 'DONE') {
    return `<g transform="translate(${cx},${cy})">
    <circle r="${s}" fill="${color}"/>
    <path d="M${(-s * 0.46).toFixed(1)},0 L${(-s * 0.12).toFixed(1)},${(s * 0.36).toFixed(1)} L${(s * 0.48).toFixed(1)},${(-s * 0.34).toFixed(1)}" fill="none" stroke="${cutout}" stroke-width="${(s * 0.26).toFixed(1)}" stroke-linecap="round" stroke-linejoin="round"/>
  </g>`;
  }
  if (status === 'ERR') {
    return `<g transform="translate(${cx},${cy})">
    <circle r="${s}" fill="${color}"/>
    <path d="M${(-s * 0.38).toFixed(1)},${(-s * 0.38).toFixed(1)} L${(s * 0.38).toFixed(1)},${(s * 0.38).toFixed(1)} M${(s * 0.38).toFixed(1)},${(-s * 0.38).toFixed(1)} L${(-s * 0.38).toFixed(1)},${(s * 0.38).toFixed(1)}" stroke="${errCutout}" stroke-width="${(s * 0.26).toFixed(1)}" stroke-linecap="round"/>
  </g>`;
  }
  return `<circle cx="${cx}" cy="${cy}" r="${(s * 0.78).toFixed(1)}" fill="none" stroke="${color}" stroke-width="3"/>`;
}

function renderHerdrDot(status, color, cx, cy, r = 10) {
  if (status === 'RUN') {
    return `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${color}" stroke-width="${(r * 0.35).toFixed(1)}"/>
  <circle cx="${cx}" cy="${cy}" r="${(r * 0.4).toFixed(1)}" fill="${color}"/>`;
  }
  if (status === 'IDLE') {
    return `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${color}" stroke-width="${(r * 0.3).toFixed(1)}"/>`;
  }
  return `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${color}"/>`;
}

function renderSplitIcon(direction, color, x, y, w = 68, h = 52) {
  if (direction === 'down') {
    return `<g transform="translate(${x},${y})">
    <rect width="${w}" height="${h}" rx="7" fill="none" stroke="${color}" stroke-width="3.5"/>
    <line x1="3" y1="${h / 2}" x2="${w - 3}" y2="${h / 2}" stroke="${color}" stroke-width="3"/>
    <rect x="5" y="${h / 2 + 4}" width="${w - 10}" height="${h / 2 - 9}" rx="3" fill="${color}" fill-opacity="0.4"/>
  </g>`;
  }
  return `<g transform="translate(${x},${y})">
    <rect width="${w}" height="${h}" rx="7" fill="none" stroke="${color}" stroke-width="3.5"/>
    <line x1="${w / 2}" y1="3" x2="${w / 2}" y2="${h - 3}" stroke="${color}" stroke-width="3"/>
    <rect x="${w / 2 + 4}" y="5" width="${w / 2 - 9}" height="${h - 10}" rx="3" fill="${color}" fill-opacity="0.4"/>
  </g>`;
}

function renderHunkIcon(color, x, y, w = 72, h = 52) {
  return `<g transform="translate(${x},${y})">
    <rect width="${w}" height="${h}" rx="7" fill="none" stroke="${color}" stroke-width="3.5"/>
    <line x1="${w / 2}" y1="3" x2="${w / 2}" y2="${h - 3}" stroke="${color}" stroke-width="2.5"/>
    <line x1="8" y1="${(h * 0.38).toFixed(1)}" x2="${(w / 2 - 7).toFixed(1)}" y2="${(h * 0.38).toFixed(1)}" stroke="#F87171" stroke-width="4" stroke-linecap="round"/>
    <line x1="8" y1="${(h * 0.65).toFixed(1)}" x2="${(w / 2 - 11).toFixed(1)}" y2="${(h * 0.65).toFixed(1)}" stroke="#F87171" stroke-width="4" stroke-linecap="round" opacity="0.65"/>
    <line x1="${(w / 2 + 7).toFixed(1)}" y1="${(h * 0.38).toFixed(1)}" x2="${(w - 8).toFixed(1)}" y2="${(h * 0.38).toFixed(1)}" stroke="#34D399" stroke-width="4" stroke-linecap="round"/>
    <line x1="${(w / 2 + 7).toFixed(1)}" y1="${(h * 0.65).toFixed(1)}" x2="${(w - 12).toFixed(1)}" y2="${(h * 0.65).toFixed(1)}" stroke="#34D399" stroke-width="4" stroke-linecap="round"/>
  </g>`;
}

function renderWorktreeIcon(color, x, y, scale = 1.5) {
  return `<g transform="translate(${x},${y}) scale(${scale})">
    <circle cx="8" cy="6" r="4.2" fill="none" stroke="${color}" stroke-width="2.6"/>
    <circle cx="8" cy="26" r="4.2" fill="${color}"/>
    <circle cx="24" cy="14" r="4.2" fill="none" stroke="${color}" stroke-width="2.6"/>
    <path d="M8 10 V22 M8 18 C8 14 24 18 24 18" fill="none" stroke="${color}" stroke-width="2.6" stroke-linecap="round"/>
  </g>`;
}

function computeMarqueeOffset(text, tick = 0, charWidth = 21, boxWidth = 124) {
  const clean = String(text || '')
    .replace(/\s+/g, ' ')
    .trim();
  const totalWidth = clean.length * charWidth;
  const overflow = totalWidth - boxWidth;
  if (overflow <= 0) return null;
  const stepPx = 6;
  const startHold = 6;
  const endHold = 4;
  const moveSteps = Math.ceil((overflow + 8) / stepPx);
  const cycle = startHold + moveSteps + endHold;
  const phase = (((Number(tick) || 0) % cycle) + cycle) % cycle;
  if (phase < startHold) return 0;
  if (phase < startHold + moveSteps) {
    return Math.min(overflow + 8, (phase - startHold + 1) * stepPx);
  }
  return overflow + 8;
}

function renderMarqueeLine(
  text,
  {
    y,
    tick = 0,
    color = '#FFFFFF',
    fontSize = 30,
    fontFamily = FONT_SANS,
    fontWeight = 900,
    clipX = 10,
    clipW = 124,
    anchor = 'middle',
    staticX = 72,
  },
) {
  const clean = String(text || 'agent')
    .replace(/\s+/g, ' ')
    .trim();
  const offset = computeMarqueeOffset(clean, tick, Math.round(fontSize * 0.58), clipW);
  if (offset === null) {
    const anchorAttr = anchor === 'middle' ? ' text-anchor="middle"' : '';
    return `<text x="${staticX}" y="${y}"${anchorAttr} fill="${color}" font-family="${fontFamily}" font-size="${fontSize}" font-weight="${fontWeight}">${escapeXml(clean)}</text>`;
  }
  return `<defs><clipPath id="jc"><rect x="${clipX}" y="${y - fontSize - 4}" width="${clipW}" height="${fontSize + 18}"/></clipPath></defs>
  <g clip-path="url(#jc)">
    <text x="${clipX + 2 - offset}" y="${y}" fill="${color}" font-family="${fontFamily}" font-size="${fontSize}" font-weight="${fontWeight}">${escapeXml(clean)}</text>
  </g>`;
}

function renderJumboText(text, y, tick = 0, color = '#FFFFFF', fontSize = 36) {
  return renderMarqueeLine(text, { y, tick, color, fontSize });
}

function renderProjectBlock(text, cfg, options = null) {
  if (options?.marquee) {
    return renderMarqueeLine(text, {
      y: cfg.ySingle,
      tick: options.marqueeTick || 0,
      color: cfg.fill,
      fontSize: cfg.marqueeFontSize || cfg.fontSize + 4,
      fontFamily: cfg.fontFamily,
      fontWeight: cfg.fontWeight,
      clipX: cfg.clipX ?? 12,
      clipW: cfg.clipW ?? 120,
      anchor: cfg.anchor || 'start',
      staticX: cfg.x,
    });
  }
  const lines = wrapProjectName(text, cfg.maxChars ?? 10);
  const fs = fitFontSize(lines, cfg.fontSize, cfg.maxCharsBeforeShrink ?? 8, cfg.minFontSize ?? 18);
  const y0 = lines.length === 1 ? cfg.ySingle : cfg.yDouble;
  const anchorAttr = cfg.anchor === 'middle' ? ' text-anchor="middle"' : '';
  const lh = cfg.lineHeight ?? 28;
  return lines
    .map(
      (line, i) =>
        `<text x="${cfg.x}" y="${y0 + i * lh}"${anchorAttr} fill="${cfg.fill}" font-family="${cfg.fontFamily}" font-size="${fs}" font-weight="${cfg.fontWeight}">${escapeXml(line)}</text>`,
    )
    .join('\n  ');
}

function renderKey(agent, slot, offline = false, style = DEFAULT_STYLE, options = null) {
  const st = normalizeStyle(style);
  const mode = options?.mode || 'slot';
  const badge = options?.badge || '';
  const alert = options?.alert ? '1' : '0';
  const flash = options?.flash ? '1' : '0';
  const useMarquee = st === 'jumbo' || Boolean(options?.marquee);
  if (offline) return `offline:${st}:${mode}:${slot}`;
  if (!agent) return `empty:${st}:${mode}:${slot}:${badge}`;
  const mqCharW = st === 'jumbo' ? 21 : 16;
  const mqBoxW = st === 'minimal' ? 104 : 120;
  const mq = useMarquee
    ? (computeMarqueeOffset(agent.project, options?.marqueeTick || 0, mqCharW, mqBoxW) ?? '')
    : '';
  return [
    st,
    mode,
    slot,
    badge,
    alert,
    flash,
    useMarquee ? 'm1' : 'm0',
    mq,
    agent.paneId,
    agent.agent,
    agent.status,
    agent.focused ? '1' : '0',
    agent.project,
  ].join('|');
}

function renderOffline(style) {
  const bg = style === 'crt' ? '#040905' : style === 'minimal' ? '#000000' : '#0A0B0F';
  const fg = style === 'crt' ? '#166534' : '#64748B';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 144 144" width="144" height="144">
  <rect width="144" height="144" rx="16" fill="${bg}"/>
  <rect x="6" y="6" width="132" height="132" rx="12" fill="none" stroke="#1E293B" stroke-width="2" stroke-dasharray="6 4"/>
  <text x="72" y="66" text-anchor="middle" fill="${fg}" font-family="${FONT_MONO}" font-size="18" font-weight="800">HERDR</text>
  <text x="72" y="94" text-anchor="middle" fill="#475569" font-family="${FONT_MONO}" font-size="16" font-weight="700">OFFLINE</text>
</svg>`;
}

function renderEmpty(slot, style, options = null) {
  const mode = options?.mode || 'slot';
  const bg = style === 'crt' ? '#040905' : style === 'minimal' ? '#000000' : '#0A0B0F';
  const stroke = style === 'crt' ? '#14532D' : '#1E293B';

  if (mode === 'triage') {
    if (style === 'signal') {
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 144 144" width="144" height="144">
  <rect width="144" height="144" rx="16" fill="#0A0D14"/>
  <path d="M0 16 Q0 0 16 0 H128 Q144 0 144 16 V24 H0 Z" fill="#2DD4BF"/>
  <text x="72" y="71" text-anchor="middle" fill="#2DD4BF" font-family="${FONT_SANS}" font-size="24" font-weight="900">ALL</text>
  <text x="72" y="101" text-anchor="middle" fill="#F8FAFC" font-family="${FONT_SANS}" font-size="24" font-weight="900">CLEAR</text>
  <rect x="20" y="130" width="104" height="7" rx="3.5" fill="#2DD4BF"/>
</svg>`;
    }
    if (style === 'flood') {
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 144 144" width="144" height="144">
  <rect width="144" height="144" rx="16" fill="#042F2E"/>
  <rect x="4" y="4" width="136" height="136" rx="13" fill="none" stroke="#2DD4BF" stroke-width="3" opacity="0.7"/>
  <text x="72" y="66" text-anchor="middle" fill="#2DD4BF" font-family="${FONT_SANS}" font-size="24" font-weight="900">ALL</text>
  <text x="72" y="96" text-anchor="middle" fill="#FFFFFF" font-family="${FONT_SANS}" font-size="24" font-weight="900">CLEAR</text>
</svg>`;
    }
    if (style === 'minimal') {
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 144 144" width="144" height="144">
  <rect width="144" height="144" rx="16" fill="#000000"/>
  <rect x="8" y="14" width="11" height="116" rx="5.5" fill="#2DD4BF"/>
  <text x="81" y="66" text-anchor="middle" fill="#2DD4BF" font-family="${FONT_SANS}" font-size="22" font-weight="900">ALL</text>
  <text x="81" y="94" text-anchor="middle" fill="#FFFFFF" font-family="${FONT_SANS}" font-size="22" font-weight="900">CLEAR</text>
</svg>`;
    }
    if (style === 'pop') {
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 144 144" width="144" height="144">
  <rect width="144" height="144" rx="16" fill="#2DD4BF"/>
  <text x="72" y="66" text-anchor="middle" fill="#042F2E" font-family="${FONT_SANS}" font-size="24" font-weight="900">ALL</text>
  <text x="72" y="96" text-anchor="middle" fill="#042F2E" font-family="${FONT_SANS}" font-size="24" font-weight="900">CLEAR</text>
</svg>`;
    }
    if (style === 'crt') {
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 144 144" width="144" height="144">
  <rect width="144" height="144" rx="16" fill="#040905"/>
  <rect x="4" y="4" width="136" height="136" rx="12" fill="none" stroke="#166534" stroke-width="3"/>
  <text x="72" y="66" text-anchor="middle" fill="#4ADE80" font-family="${FONT_MONO}" font-size="23" font-weight="900">ALL</text>
  <text x="72" y="96" text-anchor="middle" fill="#4ADE80" font-family="${FONT_MONO}" font-size="23" font-weight="900">CLEAR</text>
</svg>`;
    }
    if (style === 'neon') {
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 144 144" width="144" height="144">
  <rect width="144" height="144" rx="16" fill="#05050A"/>
  <rect x="5" y="5" width="134" height="134" rx="13" fill="none" stroke="#00F5D4" stroke-opacity="0.28" stroke-width="9"/>
  <rect x="5" y="5" width="134" height="134" rx="13" fill="none" stroke="#00F5D4" stroke-width="3.5"/>
  <text x="72" y="66" text-anchor="middle" fill="#00F5D4" font-family="${FONT_SANS}" font-size="24" font-weight="900">ALL</text>
  <text x="72" y="96" text-anchor="middle" fill="#FFFFFF" font-family="${FONT_SANS}" font-size="24" font-weight="900">CLEAR</text>
</svg>`;
    }
    if (style === 'jumbo') {
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 144 144" width="144" height="144">
  <rect width="144" height="144" rx="16" fill="#000000"/>
  <rect x="10" y="10" width="124" height="8" rx="4" fill="#2DD4BF"/>
  <text x="72" y="72" text-anchor="middle" fill="#2DD4BF" font-family="${FONT_SANS}" font-size="28" font-weight="900">ALL</text>
  <text x="72" y="106" text-anchor="middle" fill="#FFFFFF" font-family="${FONT_SANS}" font-size="28" font-weight="900">CLEAR</text>
</svg>`;
    }
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 144 144" width="144" height="144">
  <rect width="144" height="144" rx="16" fill="#0A0B0F"/>
  <rect x="4" y="4" width="136" height="136" rx="13" fill="none" stroke="#134E4A" stroke-width="3"/>
  <text x="72" y="66" text-anchor="middle" fill="#2DD4BF" font-family="${FONT_MONO}" font-size="23" font-weight="800">ALL</text>
  <text x="72" y="96" text-anchor="middle" fill="#F9FAFB" font-family="${FONT_MONO}" font-size="23" font-weight="800">CLEAR</text>
</svg>`;
  }

  if (mode === 'overflow') {
    if (style === 'signal') {
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 144 144" width="144" height="144">
  <rect width="144" height="144" rx="16" fill="#0A0D14"/>
  <path d="M0 16 Q0 0 16 0 H128 Q144 0 144 16 V44 H0 Z" fill="#334155"/>
  <text x="72" y="30" text-anchor="middle" fill="#E2E8F0" font-family="${FONT_SANS}" font-size="19" font-weight="900" letter-spacing="0.4">OVERFLOW</text>
  <text x="72" y="104" text-anchor="middle" fill="#94A3B8" font-family="${FONT_SANS}" font-size="42" font-weight="900">+0</text>
  <rect x="20" y="130" width="104" height="7" rx="3.5" fill="#475569"/>
</svg>`;
    }
    if (style === 'flood') {
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 144 144" width="144" height="144">
  <rect width="144" height="144" rx="16" fill="#1E293B"/>
  <rect x="4" y="4" width="136" height="136" rx="13" fill="none" stroke="#64748B" stroke-width="3" opacity="0.7"/>
  <text x="72" y="76" text-anchor="middle" fill="#FFFFFF" font-family="${FONT_SANS}" font-size="46" font-weight="900">+0</text>
  <text x="72" y="114" text-anchor="middle" fill="#CBD5E1" font-family="${FONT_SANS}" font-size="21" font-weight="900">OVERFLOW</text>
</svg>`;
    }
    if (style === 'minimal') {
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 144 144" width="144" height="144">
  <rect width="144" height="144" rx="16" fill="#000000"/>
  <rect x="8" y="14" width="11" height="116" rx="5.5" fill="#64748B"/>
  <text x="81" y="74" text-anchor="middle" fill="#FFFFFF" font-family="${FONT_SANS}" font-size="42" font-weight="900">+0</text>
  <text x="81" y="114" text-anchor="middle" fill="#94A3B8" font-family="${FONT_MONO}" font-size="18" font-weight="800">OVERFLOW</text>
</svg>`;
    }
    if (style === 'pop') {
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 144 144" width="144" height="144">
  <rect width="144" height="144" rx="16" fill="#334155"/>
  <text x="72" y="76" text-anchor="middle" fill="#F8FAFC" font-family="${FONT_SANS}" font-size="46" font-weight="900">+0</text>
  <text x="72" y="114" text-anchor="middle" fill="#CBD5E1" font-family="${FONT_SANS}" font-size="21" font-weight="900">OVERFLOW</text>
</svg>`;
    }
    if (style === 'crt') {
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 144 144" width="144" height="144">
  <rect width="144" height="144" rx="16" fill="#040905"/>
  <rect x="4" y="4" width="136" height="136" rx="12" fill="none" stroke="#14532D" stroke-width="2.5"/>
  <text x="72" y="76" text-anchor="middle" fill="#4ADE80" opacity="0.85" font-family="${FONT_MONO}" font-size="42" font-weight="900">+0</text>
  <text x="72" y="114" text-anchor="middle" fill="#4ADE80" opacity="0.65" font-family="${FONT_MONO}" font-size="20" font-weight="800">OVERFLOW</text>
</svg>`;
    }
    if (style === 'neon') {
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 144 144" width="144" height="144">
  <rect width="144" height="144" rx="16" fill="#05050A"/>
  <rect x="5" y="5" width="134" height="134" rx="13" fill="none" stroke="#64748B" stroke-opacity="0.28" stroke-width="9"/>
  <rect x="5" y="5" width="134" height="134" rx="13" fill="none" stroke="#64748B" stroke-width="3.5"/>
  <text x="72" y="76" text-anchor="middle" fill="#FFFFFF" font-family="${FONT_SANS}" font-size="44" font-weight="900">+0</text>
  <text x="72" y="114" text-anchor="middle" fill="#94A3B8" font-family="${FONT_MONO}" font-size="19" font-weight="800">OVERFLOW</text>
</svg>`;
    }
    if (style === 'jumbo') {
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 144 144" width="144" height="144">
  <rect width="144" height="144" rx="16" fill="#000000"/>
  <rect x="10" y="10" width="124" height="8" rx="4" fill="#64748B"/>
  <text x="72" y="54" text-anchor="middle" fill="#94A3B8" font-family="${FONT_SANS}" font-size="21" font-weight="900">OVERFLOW</text>
  <text x="72" y="114" text-anchor="middle" fill="#FFFFFF" font-family="${FONT_SANS}" font-size="46" font-weight="900">+0</text>
</svg>`;
    }
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 144 144" width="144" height="144">
  <rect width="144" height="144" rx="16" fill="#0A0B0F"/>
  <rect x="5" y="5" width="134" height="134" rx="13" fill="none" stroke="#334155" stroke-width="2.5" stroke-dasharray="7 5"/>
  <text x="72" y="74" text-anchor="middle" fill="#E2E8F0" font-family="${FONT_MONO}" font-size="40" font-weight="800">+0</text>
  <text x="72" y="112" text-anchor="middle" fill="#94A3B8" font-family="${FONT_MONO}" font-size="21" font-weight="800">OVERFLOW</text>
</svg>`;
  }

  const fg = style === 'crt' ? '#166534' : '#334155';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 144 144" width="144" height="144">
  <rect width="144" height="144" rx="16" fill="${bg}"/>
  <rect x="6" y="6" width="132" height="132" rx="12" fill="none" stroke="${stroke}" stroke-width="2" stroke-dasharray="6 4"/>
  <text x="72" y="78" text-anchor="middle" fill="${fg}" font-family="${FONT_MONO}" font-size="22" font-weight="800">SLOT ${escapeXml(slot)}</text>
</svg>`;
}

// A. HERDR XL — Original Herdr monospace font + scaled-up status dot & word + big project name
function renderHerdr(agent, options = null) {
  const meta = getStatusMeta(agent.status);
  const bg = agent.focused ? '#1A1B2E' : '#0A0B0F';
  const focus = agent.focused
    ? '<rect x="3" y="3" width="138" height="138" rx="14" fill="none" stroke="#818CF8" stroke-width="4.5"/>'
    : '';
  const els = renderProjectBlock(
    agent.project,
    {
      x: 16,
      ySingle: 104,
      yDouble: 88,
      fontSize: 22,
      marqueeFontSize: 28,
      minFontSize: 18,
      fontFamily: FONT_MONO,
      fontWeight: 700,
      fill: '#F9FAFB',
      clipX: 12,
      clipW: 120,
    },
    options,
  );

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 144 144" width="144" height="144">
  <rect width="144" height="144" rx="16" fill="${bg}"/>
  ${renderHerdrDot(agent.status, meta.color, 26, 30, 10)}
  <text x="45" y="38" fill="${meta.color}" font-family="${FONT_MONO}" font-size="22" font-weight="700">${escapeXml(agent.status.toLowerCase())}</text>
  ${els}
  ${focus}
</svg>`;
}

// B. SIGNAL BAND — Full-width colored header band + big centered name + bottom agent color strip
function renderSignal(agent, options = null) {
  const meta = getStatusMeta(agent.status);
  const am = getAgentMeta(agent.agent);
  const focus = agent.focused
    ? '<rect x="3" y="3" width="138" height="138" rx="14" fill="none" stroke="#FFFFFF" stroke-width="5"/>'
    : '';
  const els = renderProjectBlock(
    agent.project,
    {
      x: 72,
      anchor: 'middle',
      ySingle: 98,
      yDouble: 84,
      fontSize: 24,
      marqueeFontSize: 30,
      minFontSize: 19,
      fontFamily: FONT_SANS,
      fontWeight: 800,
      fill: '#F8FAFC',
      clipX: 12,
      clipW: 120,
    },
    options,
  );

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 144 144" width="144" height="144">
  <rect width="144" height="144" rx="16" fill="#0A0D14"/>
  <path d="M0 16 Q0 0 16 0 H128 Q144 0 144 16 V44 H0 Z" fill="${meta.color}"/>
  <text x="72" y="31" text-anchor="middle" fill="${meta.popFg === '#FEF08A' ? '#090D16' : meta.popFg}" font-family="${FONT_SANS}" font-size="21" font-weight="900" letter-spacing="0.5">${escapeXml(agent.status)}</text>
  ${els}
  <rect x="20" y="130" width="104" height="7" rx="3.5" fill="${am.color}"/>
  ${focus}
</svg>`;
}

// C. FLOOD 2.0 — Full-bleed color flood + unified status badge icon + heavy centered name
function renderFlood(agent, options = null) {
  const meta = getStatusMeta(agent.status);
  const focus = agent.focused
    ? '<rect x="3" y="3" width="138" height="138" rx="14" fill="none" stroke="#FFFFFF" stroke-width="6"/>'
    : '';
  const els = renderProjectBlock(
    agent.project,
    {
      x: 72,
      anchor: 'middle',
      ySingle: 106,
      yDouble: 90,
      fontSize: 24,
      marqueeFontSize: 30,
      minFontSize: 19,
      fontFamily: FONT_SANS,
      fontWeight: 900,
      fill: '#FFFFFF',
      clipX: 12,
      clipW: 120,
    },
    options,
  );

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 144 144" width="144" height="144">
  <rect width="144" height="144" rx="16" fill="${meta.bg}"/>
  <rect x="4" y="4" width="136" height="136" rx="13" fill="none" stroke="${meta.color}" stroke-width="3" opacity="0.7"/>
  ${renderStatusBadge(agent.status, meta.color, 32, 34, 15)}
  <text x="56" y="42" fill="${meta.color}" font-family="${FONT_SANS}" font-size="22" font-weight="900">${escapeXml(agent.status)}</text>
  ${els}
  ${focus}
</svg>`;
}

// D. HARDWARE MINIMAL — Pure black OLED + thick 11px left status rail + agent footer
function renderMinimal(agent, options = null) {
  const meta = getStatusMeta(agent.status);
  const am = getAgentMeta(agent.agent);
  const focus = agent.focused
    ? '<rect x="3" y="3" width="138" height="138" rx="14" fill="none" stroke="#FFFFFF" stroke-width="5"/>'
    : '';
  const els = renderProjectBlock(
    agent.project,
    {
      x: 30,
      ySingle: 80,
      yDouble: 64,
      fontSize: 24,
      marqueeFontSize: 28,
      minFontSize: 18,
      maxChars: 9,
      maxCharsBeforeShrink: 7,
      fontFamily: FONT_SANS,
      fontWeight: 800,
      fill: '#FFFFFF',
      clipX: 28,
      clipW: 104,
    },
    options,
  );

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 144 144" width="144" height="144">
  <rect width="144" height="144" rx="16" fill="#000000"/>
  <rect x="8" y="14" width="11" height="116" rx="5.5" fill="${meta.color}"/>
  ${els}
  <circle cx="38" cy="118" r="7" fill="${am.color}"/>
  <text x="52" y="124" fill="${am.color}" font-family="${FONT_MONO}" font-size="18" font-weight="800">${escapeXml(formatAgentLabel(agent.agent))}</text>
  ${focus}
</svg>`;
}

// E. POP 2.0 — Saturated solid keycap + monochrome status badge + bold centered name
function renderPop(agent, options = null) {
  const meta = getStatusMeta(agent.status);
  const isSolid = agent.status === 'WAIT' || agent.status === 'DONE' || agent.status === 'ERR';
  const isIdle = agent.status === 'IDLE';
  const bg = isSolid ? meta.color : isIdle ? '#334155' : '#18181B';
  const fg = isSolid ? meta.popFg : isIdle ? '#CBD5E1' : '#FEF08A';
  const focus = agent.focused
    ? '<rect x="3" y="3" width="138" height="138" rx="14" fill="none" stroke="#FFFFFF" stroke-width="6"/>'
    : '';
  const els = renderProjectBlock(
    agent.project,
    {
      x: 72,
      anchor: 'middle',
      ySingle: 106,
      yDouble: 90,
      fontSize: 25,
      marqueeFontSize: 31,
      minFontSize: 19,
      fontFamily: FONT_SANS,
      fontWeight: 900,
      fill: fg,
      clipX: 12,
      clipW: 120,
    },
    options,
  );

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 144 144" width="144" height="144">
  <rect width="144" height="144" rx="16" fill="${bg}"/>
  ${renderStatusBadge(agent.status, fg, 30, 32, 13.5, bg, bg)}
  <text x="52" y="40" fill="${fg}" font-family="${FONT_SANS}" font-size="22" font-weight="900" letter-spacing="0.4">${escapeXml(agent.status)}</text>
  ${els}
  ${focus}
</svg>`;
}

// F. CRT BOLD — Oversized phosphor monospace with corner glyph
function renderCrt(agent, options = null) {
  const meta = getStatusMeta(agent.status);
  const am = getAgentMeta(agent.agent);
  const phosphor =
    {
      WAIT: '#FBBF24',
      RUN: '#FEF08A',
      DONE: '#4ADE80',
      ERR: '#FB7185',
      IDLE: '#4ADE80',
    }[agent.status] || '#4ADE80';
  const focus = agent.focused
    ? `<rect x="4" y="4" width="136" height="136" rx="12" fill="none" stroke="${phosphor}" stroke-width="4"/>`
    : '<rect x="4" y="4" width="136" height="136" rx="12" fill="none" stroke="#14532D" stroke-width="2.5"/>';
  const els = renderProjectBlock(
    agent.project,
    {
      x: 16,
      ySingle: 106,
      yDouble: 92,
      lineHeight: 26,
      fontSize: 22,
      marqueeFontSize: 28,
      minFontSize: 18,
      fontFamily: FONT_MONO,
      fontWeight: 800,
      fill: phosphor,
      clipX: 12,
      clipW: 120,
    },
    options,
  );

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 144 144" width="144" height="144">
  <rect width="144" height="144" rx="16" fill="#040905"/>
  ${focus}
  <text x="16" y="44" fill="${phosphor}" font-family="${FONT_MONO}" font-size="26" font-weight="900">${escapeXml(meta.sym)}</text>
  <text x="128" y="42" text-anchor="end" fill="${phosphor}" opacity="0.7" font-family="${FONT_MONO}" font-size="18" font-weight="800">${escapeXml(am.short)}</text>
  ${els}
</svg>`;
}

// G. NEON XL — Pure dark OLED void + glowing colored neon outline + big status & name
function renderNeon(agent, options = null) {
  const meta = getStatusMeta(agent.status);
  const neon = meta.neon;
  const border = agent.focused
    ? '<rect x="4" y="4" width="136" height="136" rx="14" fill="none" stroke="#FFFFFF" stroke-width="4.5"/>'
    : `<rect x="5" y="5" width="134" height="134" rx="13" fill="none" stroke="${neon}" stroke-opacity="0.28" stroke-width="9"/>
  <rect x="5" y="5" width="134" height="134" rx="13" fill="none" stroke="${neon}" stroke-width="3.5"/>`;
  const els = renderProjectBlock(
    agent.project,
    {
      x: 18,
      ySingle: 104,
      yDouble: 88,
      fontSize: 23,
      marqueeFontSize: 29,
      minFontSize: 18,
      fontFamily: FONT_SANS,
      fontWeight: 800,
      fill: '#FFFFFF',
      clipX: 14,
      clipW: 116,
    },
    options,
  );

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 144 144" width="144" height="144">
  <rect width="144" height="144" rx="16" fill="#05050A"/>
  ${border}
  ${renderHerdrDot(agent.status, neon, 28, 32, 10)}
  <text x="47" y="40" fill="${neon}" font-family="${FONT_MONO}" font-size="22" font-weight="800">${escapeXml(agent.status.toLowerCase())}</text>
  ${els}
</svg>`;
}

// H. JUMBO — High-contrast white on pure black OLED with oversized scrolling marquee name
function renderJumbo(agent, options = null) {
  const meta = getStatusMeta(agent.status);
  const focus = agent.focused
    ? '<rect x="3" y="3" width="138" height="138" rx="14" fill="none" stroke="#FFFFFF" stroke-width="6"/>'
    : '';
  const nameEl = renderJumboText(agent.project, 114, options?.marqueeTick || 0, '#FFFFFF', 36);

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 144 144" width="144" height="144">
  <rect width="144" height="144" rx="16" fill="#000000"/>
  <rect x="10" y="10" width="124" height="8" rx="4" fill="${meta.color}"/>
  ${renderHerdrDot(agent.status, meta.color, 26, 46, 10)}
  <text x="44" y="55" fill="${meta.color}" font-family="${FONT_SANS}" font-size="26" font-weight="900">${escapeXml(agent.status)}</text>
  ${nameEl}
  ${focus}
</svg>`;
}

function renderBadgeOverlay(badge, alert) {
  if (!badge) return '';
  const text = String(badge);
  const w = Math.max(48, text.length * 13 + 20);
  const x = 136 - w;
  const bg = alert ? '#F97316' : '#0F172A';
  const stroke = alert ? '#FFEDD5' : '#475569';
  const fg = alert ? '#090D16' : '#F8FAFC';
  return `<g>
    <rect x="${x}" y="104" width="${w}" height="32" rx="16" fill="${bg}" stroke="${stroke}" stroke-width="2"/>
    <text x="${x + w / 2}" y="126" text-anchor="middle" fill="${fg}" font-family="${FONT_MONO}" font-size="18" font-weight="900">${escapeXml(text)}</text>
  </g>`;
}

function renderTileSvg(agent, slot, offline = false, style = DEFAULT_STYLE, options = null) {
  const st = normalizeStyle(style);
  if (offline) return renderOffline(st);
  if (!agent) return renderEmpty(slot, st, options);

  let svg;
  if (st === 'signal') svg = renderSignal(agent, options);
  else if (st === 'flood') svg = renderFlood(agent, options);
  else if (st === 'minimal') svg = renderMinimal(agent, options);
  else if (st === 'pop') svg = renderPop(agent, options);
  else if (st === 'crt') svg = renderCrt(agent, options);
  else if (st === 'neon') svg = renderNeon(agent, options);
  else if (st === 'jumbo') svg = renderJumbo(agent, options);
  else svg = renderHerdr(agent, options);

  const overlay = renderBadgeOverlay(options?.badge, options?.alert);
  if (overlay) {
    svg = svg.replace('</svg>', `  ${overlay}\n</svg>`);
  }
  if (options?.flash) {
    const flashEl = `<rect width="144" height="144" rx="16" fill="#FFFFFF" fill-opacity="0.72"/>
  <rect x="4" y="4" width="136" height="136" rx="13" fill="none" stroke="#FFFFFF" stroke-width="8"/>`;
    svg = svg.replace('</svg>', `  ${flashEl}\n</svg>`);
  }
  return svg;
}

function renderSummaryKey(counts, offline = false, style = DEFAULT_STYLE) {
  const st = normalizeStyle(style);
  if (offline) return `summary:offline:${st}`;
  const c = counts || {};
  return `summary:${st}:${c.wait || 0}:${c.run || 0}:${c.done || 0}:${c.err || 0}:${c.total || 0}`;
}

function renderSummarySvg(counts, offline = false, style = DEFAULT_STYLE) {
  const st = normalizeStyle(style);
  if (offline) return renderOffline(st);

  const wait = counts?.wait || 0;
  const run = counts?.run || 0;
  const done = counts?.done || 0;
  const err = counts?.err || 0;
  const attentionColor = wait > 0 ? '#F97316' : err > 0 ? '#EF4444' : '#1E293B';

  if (st === 'signal') {
    const cells = [
      { v: wait, c: '#F97316', x: 8, y: 8 },
      { v: run, c: '#FACC15', x: 75, y: 8 },
      { v: done, c: '#2DD4BF', x: 8, y: 75 },
      { v: err, c: '#EF4444', x: 75, y: 75 },
    ];
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 144 144" width="144" height="144">
  <rect width="144" height="144" rx="16" fill="#0A0D14"/>
  ${cells
    .map(
      (
        c,
      ) => `<rect x="${c.x}" y="${c.y}" width="61" height="61" rx="12" fill="${c.c}" fill-opacity="0.18" stroke="${c.c}" stroke-width="3"/>
  <text x="${c.x + 30.5}" y="${c.y + 42}" text-anchor="middle" fill="${c.c}" font-family="${FONT_SANS}" font-size="32" font-weight="900">${c.v}</text>`,
    )
    .join('\n  ')}
</svg>`;
  }

  if (st === 'flood') {
    const cells = [
      { v: wait, c: '#F97316', bg: '#431407', x: 8, y: 8 },
      { v: run, c: '#FACC15', bg: '#422006', x: 75, y: 8 },
      { v: done, c: '#2DD4BF', bg: '#042F2E', x: 8, y: 75 },
      { v: err, c: '#EF4444', bg: '#450A0A', x: 75, y: 75 },
    ];
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 144 144" width="144" height="144">
  <rect width="144" height="144" rx="16" fill="#090D16"/>
  ${cells
    .map(
      (c) => `<rect x="${c.x}" y="${c.y}" width="61" height="61" rx="12" fill="${c.bg}"/>
  <text x="${c.x + 30.5}" y="${c.y + 43}" text-anchor="middle" fill="${c.c}" font-family="${FONT_SANS}" font-size="34" font-weight="900">${c.v}</text>`,
    )
    .join('\n  ')}
</svg>`;
  }

  if (st === 'minimal') {
    const cells = [
      { v: wait, c: '#F97316', x: 38, y: 54 },
      { v: run, c: '#FACC15', x: 106, y: 54 },
      { v: done, c: '#2DD4BF', x: 38, y: 118 },
      { v: err, c: '#EF4444', x: 106, y: 118 },
    ];
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 144 144" width="144" height="144">
  <rect width="144" height="144" rx="16" fill="#000000"/>
  <rect x="3" y="3" width="138" height="138" rx="13" fill="none" stroke="${attentionColor}" stroke-width="3.5"/>
  <line x1="72" y1="14" x2="72" y2="130" stroke="#1E293B" stroke-width="2"/>
  <line x1="14" y1="72" x2="130" y2="72" stroke="#1E293B" stroke-width="2"/>
  ${cells
    .map(
      (c) =>
        `<text x="${c.x}" y="${c.y}" text-anchor="middle" fill="${c.c}" font-family="${FONT_MONO}" font-size="38" font-weight="900">${c.v}</text>`,
    )
    .join('\n  ')}
</svg>`;
  }

  if (st === 'pop') {
    const cells = [
      { v: wait, bg: '#F97316', fg: '#090D16', x: 8, y: 8 },
      { v: run, bg: '#FACC15', fg: '#090D16', x: 75, y: 8 },
      { v: done, bg: '#14B8A6', fg: '#042F2E', x: 8, y: 75 },
      { v: err, bg: '#EF4444', fg: '#FFFFFF', x: 75, y: 75 },
    ];
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 144 144" width="144" height="144">
  <rect width="144" height="144" rx="16" fill="#090D16"/>
  ${cells
    .map(
      (c) => `<rect x="${c.x}" y="${c.y}" width="61" height="61" rx="12" fill="${c.bg}"/>
  <text x="${c.x + 30.5}" y="${c.y + 43}" text-anchor="middle" fill="${c.fg}" font-family="${FONT_SANS}" font-size="34" font-weight="900">${c.v}</text>`,
    )
    .join('\n  ')}
</svg>`;
  }

  if (st === 'crt') {
    const crtBorder = wait > 0 ? '#FBBF24' : err > 0 ? '#FB7185' : '#166534';
    const cells = [
      { sym: '!', v: wait, c: '#FBBF24', x: 18, y: 52 },
      { sym: '~', v: run, c: '#FEF08A', x: 82, y: 52 },
      { sym: '✓', v: done, c: '#4ADE80', x: 18, y: 112 },
      { sym: '✕', v: err, c: '#FB7185', x: 82, y: 112 },
    ];
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 144 144" width="144" height="144">
  <rect width="144" height="144" rx="16" fill="#040905"/>
  <rect x="4" y="4" width="136" height="136" rx="12" fill="none" stroke="${crtBorder}" stroke-width="3"/>
  ${cells
    .map(
      (c) =>
        `<text x="${c.x}" y="${c.y}" fill="${c.c}" font-family="${FONT_MONO}" font-size="28" font-weight="900">${c.sym}${c.v}</text>`,
    )
    .join('\n  ')}
</svg>`;
  }

  if (st === 'neon') {
    const neonBorder = wait > 0 ? '#FF6B00' : err > 0 ? '#FF2E5B' : '#00F5D4';
    const cells = [
      { v: wait, c: '#FF6B00', st: 'WAIT', x: 12, y: 12 },
      { v: run, c: '#FFE600', st: 'RUN', x: 74, y: 12 },
      { v: done, c: '#00F5D4', st: 'DONE', x: 12, y: 74 },
      { v: err, c: '#FF2E5B', st: 'ERR', x: 74, y: 74 },
    ];
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 144 144" width="144" height="144">
  <rect width="144" height="144" rx="16" fill="#05050A"/>
  <rect x="5" y="5" width="134" height="134" rx="13" fill="none" stroke="${neonBorder}" stroke-opacity="0.26" stroke-width="9"/>
  <rect x="5" y="5" width="134" height="134" rx="13" fill="none" stroke="${neonBorder}" stroke-width="3.5"/>
  ${cells
    .map(
      (c) => `<rect x="${c.x}" y="${c.y}" width="58" height="58" rx="10" fill="#0D101B"/>
  ${renderStatusBadge(c.st, c.c, c.x + 17, c.y + 29, 9)}
  <text x="${c.x + 41}" y="${c.y + 38}" text-anchor="middle" fill="#FFFFFF" font-family="${FONT_SANS}" font-size="25" font-weight="900">${c.v}</text>`,
    )
    .join('\n  ')}
</svg>`;
  }

  if (st === 'jumbo') {
    const cells = [
      { v: wait, c: '#F97316', x: 10, y: 10 },
      { v: run, c: '#FACC15', x: 75, y: 10 },
      { v: done, c: '#2DD4BF', x: 10, y: 75 },
      { v: err, c: '#EF4444', x: 75, y: 75 },
    ];
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 144 144" width="144" height="144">
  <rect width="144" height="144" rx="16" fill="#000000"/>
  <rect x="3" y="3" width="138" height="138" rx="14" fill="none" stroke="${attentionColor}" stroke-width="4"/>
  ${cells
    .map(
      (c) => `<circle cx="${c.x + 14}" cy="${c.y + 30}" r="8" fill="${c.c}"/>
  <text x="${c.x + 41}" y="${c.y + 42}" text-anchor="middle" fill="#FFFFFF" font-family="${FONT_SANS}" font-size="34" font-weight="900">${c.v}</text>`,
    )
    .join('\n  ')}
</svg>`;
  }

  // Default: A. Herdr XL (dots matching Herdr agent tiles + big monospace numbers)
  const cells = [
    { v: wait, c: '#F97316', st: 'WAIT', x: 10, y: 10 },
    { v: run, c: '#FACC15', st: 'RUN', x: 75, y: 10 },
    { v: done, c: '#2DD4BF', st: 'DONE', x: 10, y: 75 },
    { v: err, c: '#EF4444', st: 'ERR', x: 75, y: 75 },
  ];
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 144 144" width="144" height="144">
  <rect width="144" height="144" rx="16" fill="#0A0B0F"/>
  <rect x="2" y="2" width="140" height="140" rx="14" fill="none" stroke="${attentionColor}" stroke-width="3"/>
  ${cells
    .map(
      (c) => `<rect x="${c.x}" y="${c.y}" width="59" height="59" rx="11" fill="#111827"/>
  ${renderHerdrDot(c.st, c.c, c.x + 17, c.y + 30, 8)}
  <text x="${c.x + 42}" y="${c.y + 39}" text-anchor="middle" fill="#F9FAFB" font-family="${FONT_MONO}" font-size="25" font-weight="800">${c.v}</text>`,
    )
    .join('\n  ')}
</svg>`;
}

function deriveSplitLabel(config) {
  const custom = String(config?.label || '').trim();
  if (custom) return custom.length > 10 ? `${custom.slice(0, 9)}…` : custom;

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

function renderWorkflowKey(config, state, offline = false, style = DEFAULT_STYLE) {
  const st = normalizeStyle(style);
  const kind = config?.kind === 'worktree' ? 'worktree' : 'split';
  const ready = state?.ready ? '1' : '0';
  const feedback = state?.feedback || '';
  if (offline) return `workflow:offline:${st}:${kind}`;
  if (kind === 'worktree') {
    const space = String(state?.workspaceLabel || '');
    const useMarquee = st === 'jumbo' || Boolean(state?.marquee);
    const mq = useMarquee
      ? (computeMarqueeOffset(
          space || 'NO SPACE',
          state?.marqueeTick || 0,
          st === 'jumbo' ? 21 : 15,
          120,
        ) ?? '')
      : '';
    return ['workflow', st, 'worktree', ready, feedback, space, useMarquee ? 'm1' : 'm0', mq].join(
      '|',
    );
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

function renderFeedbackOverlay(feedback) {
  if (feedback !== 'ok' && feedback !== 'err') return '';
  const color = feedback === 'ok' ? '#10B981' : '#EF4444';
  const text = feedback === 'ok' ? 'OK' : 'ERR';
  return `<rect x="4" y="4" width="136" height="136" rx="14" fill="none" stroke="${color}" stroke-width="5"/>
  <rect x="88" y="10" width="46" height="24" rx="12" fill="${color}"/>
  <text x="111" y="26" text-anchor="middle" fill="#090D16" font-family="${FONT_MONO}" font-size="13" font-weight="900">${text}</text>`;
}

function renderWorkflowSvg(config, state, offline = false, style = DEFAULT_STYLE) {
  const st = normalizeStyle(style);
  if (offline) return renderOffline(st);

  const isWorktree = config?.kind === 'worktree';
  const isHunk = !isWorktree && config?.preset === 'hunk';
  const direction = config?.direction === 'down' ? 'down' : 'right';
  const ready = state?.ready !== false;
  const feedback = state?.feedback || '';
  const dimOpacity = ready ? '1' : '0.42';

  let bg = '#0A0B0F';
  let chrome = '';
  let body = '';
  let accentColor = isWorktree ? '#A78BFA' : isHunk ? '#2DD4BF' : '#38BDF8';

  if (isWorktree) {
    const space = String(state?.workspaceLabel || '').trim();
    const labelText = space || 'NO SPACE';
    const wtOpts = { marquee: Boolean(state?.marquee), marqueeTick: state?.marqueeTick || 0 };
    const wtLabel = (fill, fontFamily, fontWeight, ySingle = 112, yDouble = 98, lineHeight = 25) =>
      renderProjectBlock(
        labelText,
        {
          x: 72,
          anchor: 'middle',
          ySingle,
          yDouble,
          lineHeight,
          fontSize: 21,
          marqueeFontSize: 26,
          minFontSize: 17,
          fontFamily,
          fontWeight,
          fill,
          clipX: 12,
          clipW: 120,
        },
        wtOpts,
      );

    if (st === 'signal') {
      bg = '#0A0D14';
      accentColor = '#A78BFA';
      body = `<path d="M0 16 Q0 0 16 0 H128 Q144 0 144 16 V44 H0 Z" fill="#7C3AED"/>
  <text x="72" y="30" text-anchor="middle" fill="#FFFFFF" font-family="${FONT_SANS}" font-size="20" font-weight="900">+ WT</text>
  ${wtLabel(space ? '#F8FAFC' : '#94A3B8', FONT_SANS, 800, 98, 84, 26)}`;
    } else if (st === 'flood') {
      bg = '#2E1065';
      accentColor = '#DDD6FE';
      body = `${renderWorktreeIcon('#DDD6FE', 48, 12, 1.5)}
  ${wtLabel(space ? '#FAF5FF' : '#C4B5FD', FONT_SANS, 900, 112, 98, 26)}`;
    } else if (st === 'minimal') {
      bg = '#000000';
      accentColor = '#A78BFA';
      chrome =
        '<rect x="3" y="3" width="138" height="138" rx="13" fill="none" stroke="#A78BFA" stroke-width="3.5"/>';
      body = `${renderWorktreeIcon('#A78BFA', 48, 12, 1.5)}
  ${wtLabel(space ? '#FFFFFF' : '#94A3B8', FONT_MONO, 800)}`;
    } else if (st === 'pop') {
      bg = '#7C3AED';
      accentColor = '#FFFFFF';
      body = `${renderWorktreeIcon('#FFFFFF', 48, 12, 1.5)}
  ${wtLabel('#FFFFFF', FONT_SANS, 900, 112, 98, 26)}`;
    } else if (st === 'jumbo') {
      bg = '#000000';
      accentColor = '#A78BFA';
      body = `<rect x="10" y="10" width="124" height="8" rx="4" fill="#A78BFA"/>
  <text x="72" y="55" text-anchor="middle" fill="#A78BFA" font-family="${FONT_SANS}" font-size="24" font-weight="900">+ WT</text>
  ${renderJumboText(labelText, 114, state?.marqueeTick || 0, space ? '#FFFFFF' : '#64748B', 36)}`;
    } else if (st === 'crt') {
      bg = '#040905';
      accentColor = '#4ADE80';
      chrome =
        '<rect x="4" y="4" width="136" height="136" rx="12" fill="none" stroke="#166534" stroke-width="2.5"/>';
      body = `${renderWorktreeIcon('#4ADE80', 48, 12, 1.5)}
  ${wtLabel(space ? '#4ADE80' : '#166534', FONT_MONO, 800, 112, 98, 24)}`;
    } else if (st === 'neon') {
      bg = '#05050A';
      accentColor = '#C084FC';
      chrome = `<rect x="5" y="5" width="134" height="134" rx="13" fill="none" stroke="#C084FC" stroke-opacity="0.26" stroke-width="9"/>
  <rect x="5" y="5" width="134" height="134" rx="13" fill="none" stroke="#C084FC" stroke-width="3.5"/>`;
      body = `${renderWorktreeIcon('#C084FC', 48, 16, 1.45)}
  ${wtLabel(space ? '#FFFFFF' : '#94A3B8', FONT_SANS, 800, 112, 98, 24)}`;
    } else {
      // A. Herdr XL
      bg = '#0A0B0F';
      accentColor = '#A78BFA';
      chrome =
        '<rect x="2" y="2" width="140" height="140" rx="14" fill="none" stroke="#3B0764" stroke-width="2.5"/>';
      body = `${renderWorktreeIcon('#A78BFA', 48, 14, 1.5)}
  ${wtLabel(space ? '#F9FAFB' : '#64748B', FONT_MONO, 700, 112, 98, 24)}`;
    }
  } else {
    const label = deriveSplitLabel(config);
    const labelFs = label.length > 7 ? 20 : 23;
    const renderIcon = (color, x, y, w, h) =>
      isHunk ? renderHunkIcon(color, x, y, w, h) : renderSplitIcon(direction, color, x, y, w, h);

    if (st === 'signal') {
      bg = '#0A0D14';
      accentColor = isHunk ? '#2DD4BF' : '#38BDF8';
      const headerBg = isHunk ? '#0D9488' : '#0284C7';
      body = `<path d="M0 16 Q0 0 16 0 H128 Q144 0 144 16 V44 H0 Z" fill="${headerBg}"/>
  <text x="72" y="30" text-anchor="middle" fill="#FFFFFF" font-family="${FONT_SANS}" font-size="20" font-weight="900">${escapeXml(label)}</text>
  ${renderIcon(accentColor, 36, 62, 72, 52)}`;
    } else if (st === 'flood') {
      bg = isHunk ? '#042F2E' : '#082F49';
      accentColor = isHunk ? '#5EEAD4' : '#7DD3FC';
      body = `${renderIcon(accentColor, 36, 22, 72, 54)}
  <text x="72" y="118" text-anchor="middle" fill="#F0F9FF" font-family="${FONT_SANS}" font-size="${labelFs}" font-weight="900">${escapeXml(label)}</text>`;
    } else if (st === 'minimal') {
      bg = '#000000';
      accentColor = isHunk ? '#2DD4BF' : '#38BDF8';
      chrome = `<rect x="3" y="3" width="138" height="138" rx="13" fill="none" stroke="${accentColor}" stroke-width="3.5"/>`;
      body = `${renderIcon(accentColor, 32, 30, 80, 62)}
  <text x="72" y="124" text-anchor="middle" fill="${accentColor}" font-family="${FONT_MONO}" font-size="19" font-weight="800">${escapeXml(label)}</text>`;
    } else if (st === 'pop') {
      bg = isHunk ? '#0D9488' : '#0284C7';
      accentColor = '#FFFFFF';
      body = `${renderIcon('#FFFFFF', 36, 20, 72, 54)}
  <text x="72" y="118" text-anchor="middle" fill="#FFFFFF" font-family="${FONT_SANS}" font-size="${labelFs + 1}" font-weight="900">${escapeXml(label)}</text>`;
    } else if (st === 'jumbo') {
      bg = '#000000';
      body = `<rect x="10" y="10" width="124" height="8" rx="4" fill="${accentColor}"/>
  ${isHunk ? renderHunkIcon('#FFFFFF', 40, 28, 64, 42) : renderSplitIcon(direction, '#FFFFFF', 42, 28, 60, 42)}
  ${renderJumboText(label, 120, state?.marqueeTick || 0, '#FFFFFF', 30)}`;
    } else if (st === 'crt') {
      bg = '#040905';
      accentColor = '#4ADE80';
      chrome =
        '<rect x="4" y="4" width="136" height="136" rx="12" fill="none" stroke="#166534" stroke-width="2.5"/>';
      body = `${renderIcon('#4ADE80', 36, 22, 72, 52)}
  <text x="72" y="116" text-anchor="middle" fill="#4ADE80" font-family="${FONT_MONO}" font-size="${labelFs}" font-weight="900">${escapeXml(label)}</text>`;
    } else if (st === 'neon') {
      bg = '#05050A';
      accentColor = isHunk ? '#00F5D4' : '#00D4FF';
      chrome = `<rect x="5" y="5" width="134" height="134" rx="13" fill="none" stroke="${accentColor}" stroke-opacity="0.26" stroke-width="9"/>
  <rect x="5" y="5" width="134" height="134" rx="13" fill="none" stroke="${accentColor}" stroke-width="3.5"/>`;
      body = `${renderIcon(accentColor, 36, 22, 72, 50)}
  <text x="72" y="114" text-anchor="middle" fill="#FFFFFF" font-family="${FONT_SANS}" font-size="${labelFs}" font-weight="900">${escapeXml(label)}</text>`;
    } else {
      // A. Herdr XL
      bg = '#0A0B0F';
      accentColor = isHunk ? '#2DD4BF' : '#38BDF8';
      const border = isHunk ? '#134E4A' : '#1E293B';
      chrome = `<rect x="2" y="2" width="140" height="140" rx="14" fill="none" stroke="${border}" stroke-width="2.5"/>`;
      body = `${renderIcon(accentColor, 36, 22, 72, 52)}
  <text x="72" y="116" text-anchor="middle" fill="#F9FAFB" font-family="${FONT_MONO}" font-size="${labelFs}" font-weight="800">${escapeXml(label)}</text>`;
    }
  }

  const feedbackEl = renderFeedbackOverlay(feedback);
  const openDotEl =
    !isWorktree && state?.hasOpenedPane && !feedback && ready
      ? `<circle cx="126" cy="18" r="5" fill="${accentColor}"/>`
      : '';

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 144 144" width="144" height="144">
  <rect width="144" height="144" rx="16" fill="${bg}"/>
  ${chrome}
  <g opacity="${dimOpacity}">
  ${body}
  </g>
  ${openDotEl}
  ${feedbackEl}
</svg>`;
}

function renderTileDataUri(agent, slot, offline = false, style = DEFAULT_STYLE, options = null) {
  const svg = renderTileSvg(agent, slot, offline, style, options);
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

function renderSummaryDataUri(counts, offline = false, style = DEFAULT_STYLE) {
  const svg = renderSummarySvg(counts, offline, style);
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

function renderWorkflowDataUri(config, state, offline = false, style = DEFAULT_STYLE) {
  const svg = renderWorkflowSvg(config, state, offline, style);
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

export {
  computeMarqueeOffset,
  DEFAULT_STYLE,
  formatAgentLabel,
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
  wrapProjectName,
};
