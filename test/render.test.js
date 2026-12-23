import { expect, test } from 'vitest';
import {
  renderKey,
  renderSummaryKey,
  renderSummarySvg,
  renderTileDataUri,
  renderTileSvg,
  renderWorkflowDataUri,
  renderWorkflowKey,
  renderWorkflowSvg,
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
  expect(svg).toMatch(/wait/i);
  expect(svg).toMatch(/streamdock/);
  expect(renderTileSvg(agent, 1, false, 'minimal')).toMatch(/omp/i);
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

test('supports all eight tile styles with distinct SVG outputs and renderKeys', () => {
  const agent = {
    paneId: 'w1:p1',
    agent: 'omp',
    status: 'DONE',
    focused: false,
    project: 'api-gateway',
    title: '',
  };
  const styles = ['herdr', 'signal', 'flood', 'minimal', 'pop', 'crt', 'neon', 'jumbo'];
  const svgs = new Set(styles.map((s) => renderTileSvg(agent, 1, false, s)));
  const keys = new Set(styles.map((s) => renderKey(agent, 1, false, s)));
  expect(svgs.size).toBe(styles.length);
  expect(keys.size).toBe(styles.length);
});

test('renders triage and overflow empty states and badge overlays', () => {
  expect(renderTileSvg(null, 0, false, 'herdr', { mode: 'triage' })).toMatch(/ALL[\s\S]*CLEAR/);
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

  const flashed = renderTileSvg(agent, 1, false, 'herdr', { flash: true });
  expect(flashed).toContain('fill="#FFFFFF" fill-opacity="0.72"');
  expect(renderKey(agent, 1, false, 'herdr', { flash: true })).not.toBe(
    renderKey(agent, 1, false, 'herdr'),
  );
});

test('renders fleet summary SVG and distinct keys', () => {
  const counts = { wait: 2, run: 3, done: 1, err: 1, idle: 0, total: 7 };
  const svg = renderSummarySvg(counts, false);
  expect(svg).toContain('>2<');
  expect(svg).toContain('>3<');
  expect(svg).toContain('#F97316');
  expect(renderSummaryKey(counts, false)).not.toBe(renderSummaryKey(counts, true));
  expect(renderSummarySvg(counts, true)).toContain('OFFLINE');
});

test('renders split and worktree workflow tiles across all seven styles with distinct outputs and keys', () => {
  const styles = ['herdr', 'signal', 'flood', 'minimal', 'pop', 'crt', 'neon', 'jumbo'];
  const splitConfig = {
    kind: 'split',
    direction: 'right',
    preset: 'shell',
    command: '',
    label: '',
  };
  const hunkConfig = {
    kind: 'split',
    direction: 'right',
    preset: 'hunk',
    command: 'hunk diff --watch --wrap',
    label: '',
  };
  const wtConfig = { kind: 'worktree', base: '' };
  const readyState = { ready: true, workspaceLabel: 'streamdock-herdr', feedback: '' };

  const splitSvgs = new Set(
    styles.map((s) => renderWorkflowSvg(splitConfig, readyState, false, s)),
  );
  const splitKeys = new Set(
    styles.map((s) => renderWorkflowKey(splitConfig, readyState, false, s)),
  );
  expect(splitSvgs.size).toBe(styles.length);
  expect(splitKeys.size).toBe(styles.length);

  const wtSvgs = new Set(styles.map((s) => renderWorkflowSvg(wtConfig, readyState, false, s)));
  expect(wtSvgs.size).toBe(styles.length);

  const hunkSvg = renderWorkflowSvg(hunkConfig, readyState, false, 'herdr');
  expect(hunkSvg).toMatch(/^<svg[^>]*viewBox="0 0 144 144"/);
  expect(hunkSvg).toContain('HUNK');
  expect(hunkSvg).not.toContain('cx="126" cy="18"');

  const hunkOpenSvg = renderWorkflowSvg(
    hunkConfig,
    { ...readyState, hasOpenedPane: true },
    false,
    'herdr',
  );
  expect(hunkOpenSvg).toContain('cx="126" cy="18"');
  expect(renderWorkflowKey(hunkConfig, readyState, false, 'herdr')).not.toBe(
    renderWorkflowKey(hunkConfig, { ...readyState, hasOpenedPane: true }, false, 'herdr'),
  );

  const quotedPathSvg = renderWorkflowSvg(
    {
      kind: 'split',
      direction: 'right',
      preset: 'custom',
      command: '"/Applications/My App/bin/lazygit" --path .',
      label: '',
    },
    readyState,
    false,
    'herdr',
  );
  expect(quotedPathSvg).toContain('>LAZYGIT<');

  const wtSvg = renderWorkflowSvg(wtConfig, readyState, false, 'herdr');
  expect(wtSvg).toContain('streamdock');
  expect(wtSvg).toContain('herdr');
});

test('workflow tile handles offline, not-ready, feedback states, escaping, and data URI', () => {
  const wtConfig = { kind: 'worktree', base: '' };
  const ready = { ready: true, workspaceLabel: 'a&b<long-workspace-name>', feedback: '' };
  const notReady = { ready: false, workspaceLabel: '', feedback: '' };
  const okState = { ready: true, workspaceLabel: 'herdr', feedback: 'ok' };
  const errState = { ready: true, workspaceLabel: 'herdr', feedback: 'err' };

  const escapedSvg = renderWorkflowSvg(wtConfig, ready, false, 'herdr');
  expect(escapedSvg).toContain('&amp;');
  expect(escapedSvg).toContain('&lt;');

  const noSpaceSvg = renderWorkflowSvg(wtConfig, notReady, false, 'herdr');
  expect(noSpaceSvg).toContain('NO SPACE');

  const okSvg = renderWorkflowSvg(wtConfig, okState, false, 'herdr');
  const errSvg = renderWorkflowSvg(wtConfig, errState, false, 'herdr');
  expect(okSvg).toContain('OK');
  expect(errSvg).toContain('ERR');
  expect(renderWorkflowKey(wtConfig, okState, false, 'herdr')).not.toBe(
    renderWorkflowKey(wtConfig, errState, false, 'herdr'),
  );
  expect(renderWorkflowKey(wtConfig, ready, true, 'herdr')).not.toBe(
    renderWorkflowKey(wtConfig, ready, false, 'herdr'),
  );
  expect(renderWorkflowSvg(wtConfig, ready, true, 'herdr')).toContain('OFFLINE');

  const uri = renderWorkflowDataUri(wtConfig, okState, false, 'herdr');
  expect(uri.startsWith('data:image/svg+xml;base64,')).toBe(true);
  const decoded = Buffer.from(uri.slice('data:image/svg+xml;base64,'.length), 'base64').toString(
    'utf8',
  );
  expect(decoded).toBe(okSvg);
});

test('jumbo style uses high-contrast white on black and scrolls long project names by tick', () => {
  const longAgent = {
    paneId: 'w1:p1',
    agent: 'omp',
    status: 'WAIT',
    focused: false,
    project: 'streamdock-herdr',
  };
  const shortAgent = { ...longAgent, project: 'herdr' };
  const svg0 = renderTileSvg(longAgent, 1, false, 'jumbo', { marqueeTick: 0 });
  const svg12 = renderTileSvg(longAgent, 1, false, 'jumbo', { marqueeTick: 12 });
  expect(svg0).toContain('fill="#000000"');
  expect(svg0).toContain('fill="#FFFFFF"');
  expect(svg0).toContain('clip-path="url(#jc)"');
  expect(svg12).not.toBe(svg0);
  expect(renderKey(longAgent, 1, false, 'jumbo', { marqueeTick: 0 })).not.toBe(
    renderKey(longAgent, 1, false, 'jumbo', { marqueeTick: 12 }),
  );
  // Short names stay static and centered (no marquee churn)
  expect(renderKey(shortAgent, 1, false, 'jumbo', { marqueeTick: 0 })).toBe(
    renderKey(shortAgent, 1, false, 'jumbo', { marqueeTick: 12 }),
  );

  // Marquee option also works on any non-jumbo theme
  const herdrWrap = renderTileSvg(longAgent, 1, false, 'herdr', {
    marquee: false,
    marqueeTick: 12,
  });
  const herdrScroll0 = renderTileSvg(longAgent, 1, false, 'herdr', {
    marquee: true,
    marqueeTick: 0,
  });
  const herdrScroll12 = renderTileSvg(longAgent, 1, false, 'herdr', {
    marquee: true,
    marqueeTick: 12,
  });
  expect(herdrWrap).not.toContain('clip-path="url(#jc)"');
  expect(herdrScroll0).toContain('clip-path="url(#jc)"');
  expect(herdrScroll12).not.toBe(herdrScroll0);
});

test('pop style renders IDLE with a distinct slate gray palette from RUN', () => {
  const base = { paneId: 'w1:p1', agent: 'omp', focused: false, project: 'streamdock' };
  const runSvg = renderTileSvg({ ...base, status: 'RUN' }, 0, false, 'pop');
  const idleSvg = renderTileSvg({ ...base, status: 'IDLE' }, 0, false, 'pop');
  expect(runSvg).toContain('#18181B');
  expect(runSvg).toContain('#FEF08A');
  expect(idleSvg).toContain('#334155');
  expect(idleSvg).toContain('#CBD5E1');
  expect(idleSvg).not.toContain('#FEF08A');
});
