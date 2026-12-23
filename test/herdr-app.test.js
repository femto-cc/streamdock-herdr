import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { normalizeBackend } from '../cc.femto.streamdock.herdr.sdPlugin/plugin/herdr.js';
import {
  normalizeAppStatus,
  parseAppSnapshot,
  resolveAppWorktreesDir,
} from '../cc.femto.streamdock.herdr.sdPlugin/plugin/herdr-app.js';

describe('Herdr.app adapter', () => {
  it('normalizes backend preference and defaults unknown values to auto', () => {
    expect(normalizeBackend('app')).toBe('app');
    expect(normalizeBackend('cli')).toBe('cli');
    expect(normalizeBackend('AUTO')).toBe('auto');
    expect(normalizeBackend('other')).toBe('auto');
    expect(normalizeBackend('')).toBe('auto');
  });

  it('normalizes herdr-app terminal statuses', () => {
    expect(normalizeAppStatus('waiting')).toBe('WAIT');
    expect(normalizeAppStatus('needs_input')).toBe('WAIT');
    expect(normalizeAppStatus('running')).toBe('RUN');
    expect(normalizeAppStatus('working')).toBe('RUN');
    expect(normalizeAppStatus('done')).toBe('DONE');
    expect(normalizeAppStatus('error')).toBe('ERR');
    expect(normalizeAppStatus('idle')).toBe('IDLE');
  });

  it('parses herdr-app ls + status JSON into sorted agents and focus context', () => {
    const ls = {
      spaces: [
        {
          id: 'sp1',
          name: 'Code',
          folder: '/Users/hpost/Code/streamdock-herdr',
          active: true,
          tabs: [
            {
              id: 'tb1',
              name: '1',
              active: true,
              terminals: [
                { terminal: 't1', pane: 'p1', status: 'idle', app: 'omp', name: null },
                { terminal: 't2', pane: 'p2', status: 'waiting', app: 'claude', name: 'api-gw' },
                { terminal: 't3', pane: 'p3', status: 'idle', app: null, name: 'zsh' },
              ],
            },
          ],
        },
        {
          id: 'sp2',
          name: 'Billing',
          folder: '/Users/hpost/Code/billing',
          active: false,
          tabs: [
            {
              id: 'tb2',
              name: '1',
              active: true,
              terminals: [
                { terminal: 't4', pane: 'p4', status: 'running', app: 'codex', name: null },
              ],
            },
          ],
        },
      ],
    };
    const status = {
      space: 'sp1',
      tab: 'tb1',
      focused_pane: 'p1',
      agent: 't1',
    };

    const snap = parseAppSnapshot(ls, status);
    expect(snap).not.toBeNull();
    expect(snap.backend).toBe('app');
    // Non-agent shell t3 is filtered out of agents, but p3 remains in focus.paneIds
    expect(snap.agents.map((a) => `${a.status}:${a.project}:${a.terminalId}`)).toEqual([
      'WAIT:api-gw:t2',
      'RUN:Billing:t4',
      'IDLE:Code:t1',
    ]);
    expect(snap.agents[2].focused).toBe(true);
    expect(snap.focus).toEqual({
      paneId: 'p1',
      workspaceId: 'sp1',
      workspaceLabel: 'Code',
      tabId: 'tb1',
      cwd: '/Users/hpost/Code/streamdock-herdr',
      paneIds: ['p1', 'p2', 'p3', 'p4'],
      backend: 'app',
    });
  });

  it('reads worktrees.directory from HERDR_APP_HOME settings.json with ~ expansion', () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'herdr-app-test-'));
    try {
      fs.writeFileSync(
        path.join(tmpDir, 'settings.json'),
        JSON.stringify({ worktrees: { directory: '~/Developer/worktrees' } }),
      );
      expect(resolveAppWorktreesDir(tmpDir)).toBe(path.join(os.homedir(), 'Developer/worktrees'));
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });
});
