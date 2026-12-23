import { expect, test } from 'vitest';
import {
  closePane,
  createWorktree,
  fetchAgents,
  fetchSnapshot,
  focusAgent,
  normalizeStatus,
  parseSnapshot,
  parseSnapshotState,
  sortAgents,
  splitPane,
} from '../cc.femto.streamdock.herdr.sdPlugin/plugin/herdr.js';

test('normalizeStatus maps herdr agent statuses into WAIT, DONE, RUN, IDLE, ERR', () => {
  expect(normalizeStatus('waiting')).toBe('WAIT');
  expect(normalizeStatus('needs_input')).toBe('WAIT');
  expect(normalizeStatus('attention')).toBe('WAIT');
  expect(normalizeStatus('prompt')).toBe('WAIT');

  expect(normalizeStatus('running')).toBe('RUN');
  expect(normalizeStatus('working')).toBe('RUN');
  expect(normalizeStatus('busy')).toBe('RUN');
  expect(normalizeStatus('active')).toBe('RUN');

  expect(normalizeStatus('error')).toBe('ERR');
  expect(normalizeStatus('failed')).toBe('ERR');
  expect(normalizeStatus('crashed')).toBe('ERR');

  expect(normalizeStatus('done')).toBe('DONE');
  expect(normalizeStatus('idle')).toBe('IDLE');
  expect(normalizeStatus('something_future')).toBe('IDLE');
  expect(normalizeStatus(undefined)).toBe('IDLE');
});

test('parseSnapshot extracts normalized agent records from herdr api snapshot', () => {
  const sample = JSON.stringify({
    id: 'cli:api:snapshot',
    result: {
      snapshot: {
        agents: [
          {
            agent: 'omp',
            agent_status: 'running',
            cwd: '/Users/hpost/Code/streamdock-herdr',
            focused: true,
            pane_id: 'w1:p2',
            tab_id: 'w1:t1',
            workspace_id: 'w1',
            terminal_title_stripped: 'omp > build plugin',
          },
          {
            agent: 'claude',
            agent_status: 'waiting',
            foreground_cwd: '/Users/hpost/Code/fastly/',
            focused: false,
            pane_id: 'w2:p1',
            tab_id: 'w2:t1',
            workspace_id: 'w2',
            terminal_title_stripped: '',
          },
        ],
      },
    },
  });

  const agents = parseSnapshot(sample);
  expect(agents).toHaveLength(2);
  expect(agents[0]).toEqual({
    paneId: 'w1:p2',
    workspaceId: 'w1',
    tabId: 'w1:t1',
    agent: 'omp',
    status: 'RUN',
    focused: true,
    project: 'streamdock-herdr',
    title: 'omp > build plugin',
    stateChangeSeq: 0,
    completionSeq: 0,
  });
  expect(agents[1].project).toBe('fastly');
  expect(agents[1].status).toBe('WAIT');
});

test('sortAgents prioritizes WAIT first, then most recent stateChangeSeq descending', () => {
  const agents = [
    { paneId: 'w1:p2', workspaceId: 'w1', tabId: 'w1:t1', status: 'IDLE', stateChangeSeq: 7000 },
    { paneId: 'w5:p1', workspaceId: 'w5', tabId: 'w5:t1', status: 'IDLE', stateChangeSeq: 7050 },
    { paneId: 'w3V:p1', workspaceId: 'w3V', tabId: 'w3V:t1', status: 'DONE', stateChangeSeq: 4367 },
    { paneId: 'w1:p1', workspaceId: 'w1', tabId: 'w1:t1', status: 'RUN', stateChangeSeq: 7080 },
    { paneId: 'wC:p1', workspaceId: 'wC', tabId: 'wC:t1', status: 'DONE', stateChangeSeq: 7065 },
    { paneId: 'w3:p1', workspaceId: 'w3', tabId: 'w3:t1', status: 'WAIT', stateChangeSeq: 6900 },
  ];

  const sorted = sortAgents(agents);
  expect(sorted.map((a) => a.paneId)).toEqual([
    'w3:p1',
    'w1:p1',
    'wC:p1',
    'w5:p1',
    'w1:p2',
    'w3V:p1',
  ]);
});

test('fetchAgents returns null when herdr command fails', async () => {
  const failingExec = async () => {
    throw new Error('connect ENOENT');
  };
  expect(await fetchAgents(failingExec)).toBeNull();
});

test('focusAgent calls herdr agent focus <paneId> and returns boolean', async () => {
  let calledArgs = null;
  const okExec = async (_bin, args) => {
    calledArgs = args;
    return { stdout: '{}' };
  };
  expect(await focusAgent('w4:p1', okExec)).toBe(true);
  expect(calledArgs).toEqual(['agent', 'focus', 'w4:p1']);

  const failExec = async () => {
    throw new Error('boom');
  };
  expect(await focusAgent('w4:p1', failExec)).toBe(false);
});

test('parseSnapshotState extracts focused pane, cwd, workspace label, and git status', () => {
  const sample = JSON.stringify({
    result: {
      snapshot: {
        focused_pane_id: 'w2:p3',
        focused_tab_id: 'w2:t1',
        focused_workspace_id: 'w2',
        workspaces: [
          {
            workspace_id: 'w1',
            label: 'other',
            worktree: null,
          },
          {
            workspace_id: 'w2',
            label: 'streamdock-herdr',
            worktree: {
              repo_name: 'streamdock-herdr',
              repo_root: '/Users/hpost/Code/streamdock-herdr',
            },
          },
        ],
        panes: [
          {
            pane_id: 'w2:p3',
            workspace_id: 'w2',
            tab_id: 'w2:t1',
            cwd: '/Users/hpost/Code/streamdock-herdr',
            foreground_cwd: '/Users/hpost/Code/streamdock-herdr/site',
          },
        ],
        agents: [],
      },
    },
  });

  const state = parseSnapshotState(sample);
  expect(state.agents).toEqual([]);
  expect(state.focus).toEqual({
    paneId: 'w2:p3',
    workspaceId: 'w2',
    tabId: 'w2:t1',
    cwd: '/Users/hpost/Code/streamdock-herdr/site',
    workspaceLabel: 'streamdock-herdr',
    isGitRepo: true,
  });
});

test('parseSnapshotState falls back workspaceLabel to repo_name then workspace_id and handles unfocused snapshot', () => {
  const fallbackSample = JSON.stringify({
    result: {
      snapshot: {
        focused_workspace_id: 'w9',
        workspaces: [{ workspace_id: 'w9', label: '', worktree: { repo_name: 'a&b-repo' } }],
        panes: [],
        agents: [],
      },
    },
  });
  expect(parseSnapshotState(fallbackSample).focus).toEqual({
    paneId: '',
    workspaceId: 'w9',
    tabId: '',
    cwd: '',
    workspaceLabel: 'a&b-repo',
    isGitRepo: true,
  });

  const idFallbackSample = JSON.stringify({
    result: {
      snapshot: {
        focused_workspace_id: 'w7',
        workspaces: [{ workspace_id: 'w7', label: '', worktree: null }],
        panes: [],
        agents: [],
      },
    },
  });
  expect(parseSnapshotState(idFallbackSample).focus.workspaceLabel).toBe('w7');
  expect(parseSnapshotState(idFallbackSample).focus.isGitRepo).toBe(false);

  const emptySample = JSON.stringify({ result: { snapshot: { agents: [] } } });
  expect(parseSnapshotState(emptySample).focus).toBeNull();
});

test('fetchSnapshot returns sorted agents and focus, or null on failure', async () => {
  const okExec = async () => ({
    stdout: JSON.stringify({
      result: {
        snapshot: {
          focused_pane_id: 'w1:p1',
          focused_workspace_id: 'w1',
          workspaces: [{ workspace_id: 'w1', label: 'herdr' }],
          panes: [{ pane_id: 'w1:p1', cwd: '/tmp/herdr' }],
          agents: [
            { pane_id: 'w1:p2', agent: 'omp', agent_status: 'idle', state_change_seq: 1 },
            { pane_id: 'w1:p1', agent: 'claude', agent_status: 'waiting', state_change_seq: 2 },
          ],
        },
      },
    }),
  });
  const snap = await fetchSnapshot(okExec);
  expect(snap.agents.map((a) => a.paneId)).toEqual(['w1:p1', 'w1:p2']);
  expect(snap.focus.workspaceLabel).toBe('herdr');

  const failExec = async () => {
    throw new Error('offline');
  };
  expect(await fetchSnapshot(failExec)).toBeNull();
});

test('splitPane splits pane with cwd and passes trimmed command verbatim to pane run preserving quotes', async () => {
  const calls = [];
  const execFn = async (_bin, args) => {
    calls.push(args);
    if (args[1] === 'split') {
      return { stdout: JSON.stringify({ result: { pane: { pane_id: 'w2:p9' } } }) };
    }
    return { stdout: '{}' };
  };

  const res = await splitPane(
    {
      paneId: 'w2:p1',
      direction: 'right',
      cwd: '/Users/hpost/Code/streamdock-herdr',
      focus: true,
      command: '  hunk diff --theme "dark plus" --watch --wrap  ',
    },
    execFn,
  );
  expect(res).toEqual({ ok: true, paneId: 'w2:p9' });
  expect(calls).toEqual([
    [
      'pane',
      'split',
      'w2:p1',
      '--direction',
      'right',
      '--cwd',
      '/Users/hpost/Code/streamdock-herdr',
      '--focus',
    ],
    ['pane', 'run', 'w2:p9', 'hunk diff --theme "dark plus" --watch --wrap'],
  ]);

  // Blank command skips pane run and respects --no-focus
  calls.length = 0;
  const plainRes = await splitPane(
    { paneId: 'w2:p1', direction: 'down', focus: false, command: '   ' },
    execFn,
  );
  expect(plainRes).toEqual({ ok: true, paneId: 'w2:p9' });
  expect(calls).toEqual([['pane', 'split', 'w2:p1', '--direction', 'down', '--no-focus']]);
});

test('splitPane returns ok:false when pane run fails or split yields no pane_id', async () => {
  const runFailsExec = async (_bin, args) => {
    if (args[1] === 'split') {
      return { stdout: JSON.stringify({ result: { pane: { pane_id: 'w2:p9' } } }) };
    }
    throw new Error('command not found');
  };
  const runRes = await splitPane(
    { paneId: 'w2:p1', direction: 'right', command: 'hunk diff --watch --wrap' },
    runFailsExec,
  );
  expect(runRes.ok).toBe(false);

  const missingIdExec = async () => ({ stdout: JSON.stringify({ result: {} }) });
  const missingRes = await splitPane(
    { paneId: 'w2:p1', direction: 'right', command: 'hunk diff' },
    missingIdExec,
  );
  expect(missingRes.ok).toBe(false);

  const missingPlainRes = await splitPane(
    { paneId: 'w2:p1', direction: 'right', command: '' },
    missingIdExec,
  );
  expect(missingPlainRes.ok).toBe(false);
});

test('createWorktree calls herdr worktree create with workspace, base, focus, and error handling', async () => {
  const calls = [];
  const okExec = async (_bin, args) => {
    calls.push(args);
    return { stdout: JSON.stringify({ result: { workspace: { workspace_id: 'w10' } } }) };
  };

  const res = await createWorktree({ workspaceId: 'w2', base: 'main', focus: true }, okExec);
  expect(res).toEqual({ ok: true, workspaceId: 'w10' });
  expect(calls[0]).toEqual([
    'worktree',
    'create',
    '--workspace',
    'w2',
    '--base',
    'main',
    '--focus',
  ]);

  calls.length = 0;
  await createWorktree({ cwd: '/tmp/repo', focus: false }, okExec);
  expect(calls[0]).toEqual(['worktree', 'create', '--cwd', '/tmp/repo', '--no-focus']);

  const failExec = async () => {
    throw new Error('not a git repository');
  };
  const failRes = await createWorktree({ workspaceId: 'w2' }, failExec);
  expect(failRes.ok).toBe(false);
});

test('createWorktree skips snapshot and pane run when command is whitespace-only', async () => {
  const calls = [];
  const execFn = async (_bin, args) => {
    calls.push(args);
    return { stdout: JSON.stringify({ result: { workspace: { workspace_id: 'w10' } } }) };
  };

  const res = await createWorktree({ workspaceId: 'w2', command: '   ' }, execFn);
  expect(res).toEqual({ ok: true, workspaceId: 'w10' });
  expect(calls).toEqual([['worktree', 'create', '--workspace', 'w2', '--focus']]);
});

test('createWorktree runs trimmed command directly when worktree create returns pane_id', async () => {
  const calls = [];
  const execFn = async (_bin, args) => {
    calls.push(args);
    if (args[0] === 'worktree') {
      return {
        stdout: JSON.stringify({
          result: {
            workspace: { workspace_id: 'w10' },
            pane: { pane_id: 'w10:p1' },
          },
        }),
      };
    }
    return { stdout: '{}' };
  };

  const res = await createWorktree({ workspaceId: 'w2', command: '  omp  ' }, execFn);
  expect(res).toEqual({ ok: true, workspaceId: 'w10', paneId: 'w10:p1' });
  expect(calls).toEqual([
    ['worktree', 'create', '--workspace', 'w2', '--focus'],
    ['pane', 'run', 'w10:p1', 'omp'],
  ]);
});

test('createWorktree falls back to api snapshot to resolve pane_id for command', async () => {
  const calls = [];
  const execFn = async (_bin, args) => {
    calls.push(args);
    if (args[0] === 'worktree') {
      return {
        stdout: JSON.stringify({
          result: { workspace: { workspace_id: 'w10' } },
        }),
      };
    }
    if (args[0] === 'api' && args[1] === 'snapshot') {
      return {
        stdout: JSON.stringify({
          result: {
            snapshot: {
              panes: [
                { pane_id: 'w2:p1', workspace_id: 'w2' },
                { pane_id: 'w10:p3', workspace_id: 'w10' },
              ],
            },
          },
        }),
      };
    }
    return { stdout: '{}' };
  };

  const res = await createWorktree({ workspaceId: 'w2', command: '  claude --resume  ' }, execFn);
  expect(res).toEqual({ ok: true, workspaceId: 'w10', paneId: 'w10:p3' });
  expect(calls).toEqual([
    ['worktree', 'create', '--workspace', 'w2', '--focus'],
    ['api', 'snapshot'],
    ['pane', 'run', 'w10:p3', 'claude --resume'],
  ]);
});

test('createWorktree returns ok:false when no pane is found in snapshot or pane run fails', async () => {
  const noPaneExec = async (_bin, args) => {
    if (args[0] === 'worktree') {
      return { stdout: JSON.stringify({ result: { workspace: { workspace_id: 'w10' } } }) };
    }
    return {
      stdout: JSON.stringify({
        result: { snapshot: { panes: [{ pane_id: 'w2:p1', workspace_id: 'w2' }] } },
      }),
    };
  };
  const noPaneRes = await createWorktree({ workspaceId: 'w2', command: 'omp' }, noPaneExec);
  expect(noPaneRes.ok).toBe(false);

  const runFailsExec = async (_bin, args) => {
    if (args[0] === 'worktree') {
      return {
        stdout: JSON.stringify({
          result: {
            workspace: { workspace_id: 'w10' },
            pane: { pane_id: 'w10:p1' },
          },
        }),
      };
    }
    throw new Error('pane run failed');
  };
  const runFailRes = await createWorktree({ workspaceId: 'w2', command: 'omp' }, runFailsExec);
  expect(runFailRes.ok).toBe(false);
});

test('closePane calls herdr pane close <paneId> and handles errors', async () => {
  let calledArgs = null;
  const okExec = async (_bin, args) => {
    calledArgs = args;
    return { stdout: '{}' };
  };
  expect(await closePane('w2:p9', okExec)).toEqual({ ok: true });
  expect(calledArgs).toEqual(['pane', 'close', 'w2:p9']);

  expect((await closePane('', okExec)).ok).toBe(false);
  expect(
    (
      await closePane('w2:p9', async () => {
        throw new Error('gone');
      })
    ).ok,
  ).toBe(false);
});
