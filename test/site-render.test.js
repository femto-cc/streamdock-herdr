import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const pluginRender = require('../cc.femto.streamdock.herdr.sdPlugin/plugin/render');

describe('site/render.esm.js sync', () => {
  it('exports browser-safe ES module matching plugin render.js across all styles and modes', async () => {
    const esmPath = path.resolve(__dirname, '../site/render.esm.js');
    const source = fs.readFileSync(esmPath, 'utf8');
    expect(source).not.toContain('Buffer.from');
    expect(source).not.toContain('module.exports');

    const siteRender = await import('../site/render.esm.js');
    expect(siteRender.VALID_STYLES).toEqual(pluginRender.VALID_STYLES);

    const sample = {
      paneId: 'w1:p1',
      agent: 'claude',
      status: 'WAIT',
      focused: true,
      project: 'streamdock-herdr',
    };
    for (const style of pluginRender.VALID_STYLES) {
      expect(siteRender.renderTileSvg(sample, 1, false, style)).toBe(
        pluginRender.renderTileSvg(sample, 1, false, style),
      );
    }

    expect(siteRender.renderTileSvg(null, 1, false, 'herdr', { mode: 'triage' })).toBe(
      pluginRender.renderTileSvg(null, 1, false, 'herdr', { mode: 'triage' }),
    );
    expect(siteRender.renderTileSvg(null, 1, false, 'herdr', { mode: 'overflow' })).toBe(
      pluginRender.renderTileSvg(null, 1, false, 'herdr', { mode: 'overflow' }),
    );

    const counts = { wait: 2, run: 3, done: 4, err: 1, total: 10 };
    expect(siteRender.renderSummarySvg(counts, false)).toBe(
      pluginRender.renderSummarySvg(counts, false),
    );

    const wtConfig = { kind: 'worktree', base: '' };
    const wtState = { ready: true, workspaceLabel: 'streamdock-herdr', feedback: '' };
    expect(siteRender.renderWorkflowSvg(wtConfig, wtState, false, 'herdr')).toBe(
      pluginRender.renderWorkflowSvg(wtConfig, wtState, false, 'herdr'),
    );
  });
});
