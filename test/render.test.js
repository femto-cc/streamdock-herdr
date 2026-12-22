import { expect, test } from 'vitest';
import {
  renderKey,
  renderSummaryKey,
  renderSummarySvg,
  renderTileDataUri,
  renderTileSvg,
} from '../cc.femto.streamdock.herdr.sdPlugin/plugin/render.js';

test('renders 2-layer SVG with agent type band, project name, and status bar', () => {
  const agent = {
    paneId: 'w1:p1',
    agent: 'omp',
    status: 'WAIT',
    focused: false,
    project: 'streamdock-herdr',
    title: 'omp',
  };
  const svg = renderTileSvg(agent, 1);
  expect(svg).toMatch(/^<svg[^>]*viewBox="0 0 144 144"/);
  expect(svg).toMatch(/omp/i);
  expect(svg).toMatch(/wait/i);
  expect(svg).toMatch(/streamdock/);
});

test('renders distinct focused border when focused is true', () => {
  const base = {
    paneId: 'w1:p1',
    agent: 'claude',
    status: 'RUN',
    focused: false,
    project: 'fastly',
    title: '',
  };
  const unfocusedSvg = renderTileSvg(base, 1);
  const focusedSvg = renderTileSvg({ ...base, focused: true }, 1);
  expect(unfocusedSvg).not.toBe(focusedSvg);
  expect(renderKey(base, 1)).not.toBe(renderKey({ ...base, focused: true }, 1));
});

test('XML-escapes special characters and truncates long project names', () => {
  const agent = {
    paneId: 'w1:p1',
    agent: 'unknown-bot',
    status: 'ERR',
    focused: false,
    project: 'a&b<c>d_very_long_project_name',
    title: '',
  };
  const svg = renderTileSvg(agent, 2);
  expect(svg).toMatch(/&amp;/);
  expect(svg).toMatch(/&lt;/);
  expect(svg).toMatch(/&gt;/);
  expect(svg).not.toMatch(/very_long_project_name/);
});

test('renders distinct empty and offline tiles and valid base64 data URI', () => {
  const emptyKey = renderKey(null, 3, false);
  const offlineKey = renderKey(null, 3, true);
  expect(emptyKey).not.toBe(offlineKey);

  const uri = renderTileDataUri(null, 3, true);
  expect(uri.startsWith('data:image/svg+xml;base64,')).toBe(true);
  const decoded = Buffer.from(uri.slice('data:image/svg+xml;base64,'.length), 'base64').toString(
    'utf8',
  );
  expect(decoded).toBe(renderTileSvg(null, 3, true));
});

test('supports all six tile styles with distinct SVG outputs and renderKeys', () => {
  const agent = {
    paneId: 'w1:p1',
    agent: 'omp',
    status: 'DONE',
    focused: false,
    project: 'api-gateway',
    title: '',
  };
  const styles = ['herdr', 'flood', 'pop', 'cockpit', 'crt', 'neon'];
  const svgs = new Set(styles.map((s) => renderTileSvg(agent, 1, false, s)));
  const keys = new Set(styles.map((s) => renderKey(agent, 1, false, s)));
  expect(svgs.size).toBe(styles.length);
  expect(keys.size).toBe(styles.length);
});

test('renders triage and overflow empty states and badge overlays', () => {
  expect(renderTileSvg(null, 0, false, 'herdr', { mode: 'triage' })).toContain('ALL CLEAR');
  expect(renderTileSvg(null, 0, false, 'herdr', { mode: 'overflow' })).toContain('OVERFLOW');

  const agent = {
    paneId: 'w1:p1',
    agent: 'omp',
    status: 'WAIT',
    focused: false,
    project: 'herdr',
    title: '',
  };
  const svg = renderTileSvg(agent, 0, false, 'herdr', {
    mode: 'overflow',
    badge: '2/4',
    alert: true,
  });
  expect(svg).toContain('2/4');
  expect(svg).toContain('#F97316');
});

test('renders fleet summary SVG and distinct keys', () => {
  const counts = { wait: 2, run: 3, done: 1, err: 1, idle: 0, total: 7 };
  const svg = renderSummarySvg(counts, false);
  expect(svg).toContain('7 AGENTS');
  expect(svg).toContain('#F97316');
  expect(renderSummaryKey(counts, false)).not.toBe(renderSummaryKey(counts, true));
  expect(renderSummarySvg(counts, true)).toContain('OFFLINE');
});
