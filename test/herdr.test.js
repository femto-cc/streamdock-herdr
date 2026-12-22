import { expect, test } from 'vitest';
import {
  fetchAgents,
  focusAgent,
  normalizeStatus,
  parseSnapshot,
  sortAgents,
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
