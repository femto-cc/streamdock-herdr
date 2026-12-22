#!/usr/bin/env node
const fs = require('node:fs');
const path = require('node:path');
const { renderTileSvg } = require('../cc.femto.streamdock.herdr.sdPlugin/plugin/render');

const MOCK_AGENTS = [
  { paneId: 'w1:p1', agent: 'omp', status: 'WAIT', focused: false, project: 'streamdock-herdr' },
  { paneId: 'w2:p1', agent: 'claude', status: 'DONE', focused: false, project: 'api-gateway' },
  { paneId: 'w3:p1', agent: 'codex', status: 'RUN', focused: true, project: 'web-app' },
  { paneId: 'w4:p1', agent: 'gemini', status: 'IDLE', focused: false, project: 'billing-svc' },
  { paneId: 'w5:p1', agent: 'claude', status: 'ERR', focused: false, project: 'docs-site' },
  null,
];

const STYLES = [
  { id: 'herdr', title: 'Herdr', subtitle: 'Terminal native' },
  { id: 'flood', title: 'Flood', subtitle: 'Status-tinted canvas' },
  { id: 'pop', title: 'Pop', subtitle: 'High-contrast active' },
];

function stripOuterSvg(svg) {
  return svg.replace(/^<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '');
}

const CARD_W = 360;
const CARD_GAP = 28;
const PAD_X = 32;
const PAD_TOP = 84;
const WIDTH = PAD_X * 2 + CARD_W * 3 + CARD_GAP * 2;
const HEIGHT = 406;
const KEY_SIZE = 96;
const KEY_GAP = 12;

const cards = STYLES.map((st, idx) => {
  const x = PAD_X + idx * (CARD_W + CARD_GAP);
  const y = PAD_TOP;

  const keys = MOCK_AGENTS.map((agent, i) => {
    const col = i % 3;
    const row = Math.floor(i / 3);
    const kx = x + 24 + col * (KEY_SIZE + KEY_GAP);
    const ky = y + 66 + row * (KEY_SIZE + KEY_GAP);
    const inner = stripOuterSvg(renderTileSvg(agent, i + 1, false, st.id));
    const scale = (KEY_SIZE / 144).toFixed(6);
    return `<g transform="translate(${kx}, ${ky}) scale(${scale})">${inner}</g>`;
  }).join('\n');

  return `
  <g>
    <rect x="${x}" y="${y}" width="${CARD_W}" height="292" rx="22" fill="#111622" stroke="#243045" stroke-width="1.5"/>
    <text x="${x + 24}" y="${y + 34}" fill="#F8FAFC" font-family="system-ui, -apple-system, sans-serif" font-size="18" font-weight="800">${st.title}</text>
    <text x="${x + 24}" y="${y + 52}" fill="#64748B" font-family="system-ui, -apple-system, sans-serif" font-size="12" font-weight="600">${st.subtitle}</text>
    ${keys}
  </g>`;
}).join('\n');

const heroSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${WIDTH} ${HEIGHT}" width="${WIDTH}" height="${HEIGHT}">
  <rect width="${WIDTH}" height="${HEIGHT}" rx="20" fill="#080B12"/>
  <text x="${PAD_X}" y="42" fill="#F8FAFC" font-family="system-ui, -apple-system, sans-serif" font-size="22" font-weight="800">streamdock-herdr</text>
  <text x="${PAD_X}" y="64" fill="#94A3B8" font-family="system-ui, -apple-system, sans-serif" font-size="13" font-weight="500">Live Herdr AI agent status on StreamDock LCD keys — 3 configurable tile styles</text>
  ${cards}
</svg>
`;

const outPath = path.join(__dirname, '..', 'docs', 'hero-preview.svg');
fs.mkdirSync(path.dirname(outPath), { recursive: true });
fs.writeFileSync(outPath, heroSvg, 'utf8');
console.log(`Wrote ${outPath}`);
