const { execFile } = require('node:child_process');
const {
  fetchAppSnapshot,
  focusAppAgent,
  splitAppPane,
  closeAppPane,
  createAppWorktree,
} = require('./herdr-app');

const VALID_BACKENDS = ['auto', 'app', 'cli'];
const DEFAULT_BACKEND = 'auto';

function normalizeBackend(backend) {
  const b = String(backend || '')
    .trim()
    .toLowerCase();
  return VALID_BACKENDS.includes(b) ? b : DEFAULT_BACKEND;
}
const { promisify } = require('node:util');
const path = require('node:path');
const fs = require('node:fs');
const os = require('node:os');

const execFileAsync = promisify(execFile);

const STATUS_PRIORITY = {
  WAIT: 0,
  RUN: 1,
  DONE: 1,
  IDLE: 1,
  ERR: 1,
};

function resolveHerdrBin() {
  if (process.env.HERDR_BIN) return process.env.HERDR_BIN;
  const localBin = path.join(os.homedir(), '.local', 'bin', 'herdr');
  if (fs.existsSync(localBin)) return localBin;
  return 'herdr';
}

function normalizeStatus(rawStatus) {
  const s = String(rawStatus || '')
    .toLowerCase()
    .trim();
  if (
    ['waiting', 'wait', 'needs_input', 'needs-input', 'attention', 'prompt', 'input'].includes(s)
  ) {
    return 'WAIT';
  }
  if (['done', 'completed', 'complete', 'finished'].includes(s)) {
    return 'DONE';
  }
  if (['running', 'run', 'working', 'busy', 'active', 'thinking'].includes(s)) {
    return 'RUN';
  }
  if (['error', 'err', 'failed', 'crashed'].includes(s)) {
    return 'ERR';
  }
  return 'IDLE';
}

function projectFromCwd(cwd, fallbackCwd) {
  const raw = cwd || fallbackCwd || '';
  if (!raw) return 'herdr';
  const cleaned = raw.replace(/[\\/]+$/, '');
  return path.basename(cleaned) || 'herdr';
}

function parseSnapshotState(jsonText) {
  const parsed = JSON.parse(jsonText);
  const snapshot = parsed?.result?.snapshot || {};
  const rawAgents = Array.isArray(snapshot.agents) ? snapshot.agents : [];
  const agents = rawAgents.map((item) => ({
    paneId: String(item.pane_id || ''),
    workspaceId: String(item.workspace_id || ''),
    tabId: String(item.tab_id || ''),
    agent: String(item.agent || 'agent'),
    status: normalizeStatus(item.agent_status),
    focused: Boolean(item.focused),
    project: projectFromCwd(item.cwd, item.foreground_cwd),
    title: String(item.terminal_title_stripped || ''),
    stateChangeSeq: Number(item.state_change_seq || 0),
    completionSeq: Number(item.completion_seq || 0),
  }));

  const focusedPaneId = String(snapshot.focused_pane_id || '');
  const focusedWorkspaceId = String(snapshot.focused_workspace_id || '');
  const focusedTabId = String(snapshot.focused_tab_id || '');

  const panes = Array.isArray(snapshot.panes) ? snapshot.panes : [];
  const paneIds = panes.map((p) => String(p.pane_id || '')).filter(Boolean);

  if (!focusedPaneId && !focusedWorkspaceId) {
    return { agents, focus: null, paneIds };
  }

  const workspaces = Array.isArray(snapshot.workspaces) ? snapshot.workspaces : [];
  const pane = panes.find((p) => String(p.pane_id || '') === focusedPaneId) || null;
  const resolvedWorkspaceId = focusedWorkspaceId || String(pane?.workspace_id || '');
  const workspace =
    workspaces.find((w) => String(w.workspace_id || '') === resolvedWorkspaceId) || null;

  const cwd = String(pane?.foreground_cwd || pane?.cwd || '');
  const workspaceLabel = String(
    workspace?.label || workspace?.worktree?.repo_name || resolvedWorkspaceId || '',
  );

  return {
    agents,
    paneIds,
    focus: {
      paneId: focusedPaneId,
      workspaceId: resolvedWorkspaceId,
      tabId: focusedTabId || String(pane?.tab_id || ''),
      cwd,
      workspaceLabel,
      isGitRepo: Boolean(workspace?.worktree),
    },
  };
}

function parseSnapshot(jsonText) {
  return parseSnapshotState(jsonText).agents;
}

function sortAgents(agents) {
  return [...agents].sort((a, b) => {
    const pa = STATUS_PRIORITY[a.status] ?? 99;
    const pb = STATUS_PRIORITY[b.status] ?? 99;
    if (pa !== pb) return pa - pb;
    const seqA = Number(a.stateChangeSeq || 0);
    const seqB = Number(b.stateChangeSeq || 0);
    if (seqA !== seqB) return seqB - seqA;
    const compA = Number(a.completionSeq || 0);
    const compB = Number(b.completionSeq || 0);
    if (compA !== compB) return compB - compA;
    if (a.workspaceId !== b.workspaceId) return a.workspaceId.localeCompare(b.workspaceId);
    if (a.tabId !== b.tabId) return a.tabId.localeCompare(b.tabId);
    return a.paneId.localeCompare(b.paneId);
  });
}

async function fetchSnapshot(execFn = execFileAsync) {
  try {
    const { stdout } = await execFn(resolveHerdrBin(), ['api', 'snapshot'], {
      timeout: 2000,
      maxBuffer: 4 * 1024 * 1024,
    });
    const { agents, focus, paneIds } = parseSnapshotState(stdout);
    return {
      agents: sortAgents(agents),
      focus,
      paneIds,
    };
  } catch {
    return null;
  }
}

async function fetchAgents(execFn = execFileAsync) {
  const snapshot = await fetchSnapshot(execFn);
  return snapshot ? snapshot.agents : null;
}

async function focusAgent(paneId, execFn = execFileAsync) {
  if (!paneId) return false;
  try {
    await execFn(resolveHerdrBin(), ['agent', 'focus', paneId], { timeout: 2000 });
    return true;
  } catch {
    return false;
  }
}

async function splitPane(
  { paneId = '', direction = 'right', cwd = '', focus = true, command = '' } = {},
  execFn = execFileAsync,
) {
  const dir = direction === 'down' ? 'down' : 'right';
  const args = ['pane', 'split'];
  if (paneId) args.push(String(paneId));
  args.push('--direction', dir);
  if (cwd) args.push('--cwd', String(cwd));
  args.push(focus ? '--focus' : '--no-focus');

  try {
    const { stdout } = await execFn(resolveHerdrBin(), args, { timeout: 4000 });
    const parsed = JSON.parse(stdout || '{}');
    const newPaneId = String(parsed?.result?.pane?.pane_id || '');
    if (!newPaneId) {
      return { ok: false, error: 'pane split did not return a pane_id' };
    }

    const trimmedCommand = String(command || '').trim();
    if (trimmedCommand) {
      await execFn(resolveHerdrBin(), ['pane', 'run', newPaneId, trimmedCommand], {
        timeout: 4000,
      });
    }

    return { ok: true, paneId: newPaneId };
  } catch (err) {
    return { ok: false, error: err?.message || 'split failed' };
  }
}

async function closePane(paneId, execFn = execFileAsync) {
  if (!paneId) return { ok: false, error: 'missing pane_id' };
  try {
    await execFn(resolveHerdrBin(), ['pane', 'close', String(paneId)], { timeout: 4000 });
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err?.message || 'close pane failed' };
  }
}

async function createWorktree(
  { workspaceId = '', cwd = '', base = '', focus = true, command = '' } = {},
  execFn = execFileAsync,
) {
  const args = ['worktree', 'create'];
  if (workspaceId) {
    args.push('--workspace', String(workspaceId));
  } else if (cwd) {
    args.push('--cwd', String(cwd));
  }
  const trimmedBase = String(base || '').trim();
  if (trimmedBase) args.push('--base', trimmedBase);
  args.push(focus ? '--focus' : '--no-focus');

  try {
    const bin = resolveHerdrBin();
    const { stdout } = await execFn(bin, args, { timeout: 10000 });
    const parsed = JSON.parse(stdout || '{}');
    const createdWorkspaceId = String(parsed?.result?.workspace?.workspace_id || '');
    const trimmedCommand = String(command || '').trim();
    if (!trimmedCommand) {
      return { ok: true, workspaceId: createdWorkspaceId };
    }

    let targetPaneId = String(
      parsed?.result?.pane?.pane_id ||
        parsed?.result?.pane_id ||
        parsed?.result?.workspace?.active_pane_id ||
        '',
    );
    if (!targetPaneId && createdWorkspaceId) {
      const { stdout: snapStdout } = await execFn(bin, ['api', 'snapshot'], {
        timeout: 2000,
        maxBuffer: 4 * 1024 * 1024,
      });
      const snapParsed = JSON.parse(snapStdout || '{}');
      const panes = Array.isArray(snapParsed?.result?.snapshot?.panes)
        ? snapParsed.result.snapshot.panes
        : [];
      const match = panes.find((p) => String(p.workspace_id || '') === createdWorkspaceId);
      targetPaneId = String(match?.pane_id || '');
    }
    if (!targetPaneId) {
      return { ok: false, error: 'worktree created without pane_id for command' };
    }

    await execFn(bin, ['pane', 'run', targetPaneId, trimmedCommand], { timeout: 4000 });
    return { ok: true, workspaceId: createdWorkspaceId, paneId: targetPaneId };
  } catch (err) {
    return { ok: false, error: err?.message || 'worktree create failed' };
  }
}

async function fetchSnapshotForBackend(backend = DEFAULT_BACKEND, timeoutMs) {
  const pref = normalizeBackend(backend);
  if (pref === 'app') {
    return fetchAppSnapshot(timeoutMs);
  }
  if (pref === 'cli') {
    const cli = await fetchSnapshot(timeoutMs);
    return cli ? { ...cli, backend: 'cli' } : null;
  }
  const app = await fetchAppSnapshot(timeoutMs);
  if (app) return app;
  const cli = await fetchSnapshot(timeoutMs);
  return cli ? { ...cli, backend: 'cli' } : null;
}

function focusAgentForBackend(backend, paneId, terminalId = '', timeoutMs) {
  if (backend === 'app') return focusAppAgent(paneId, terminalId, timeoutMs);
  return focusAgent(paneId, timeoutMs);
}

function splitPaneForBackend(backend, opts, timeoutMs) {
  if (backend === 'app') return splitAppPane(opts, timeoutMs);
  return splitPane(opts, timeoutMs);
}

function closePaneForBackend(backend, paneId, timeoutMs) {
  if (backend === 'app') return closeAppPane(paneId, timeoutMs);
  return closePane(paneId, timeoutMs);
}

function createWorktreeForBackend(backend, opts, timeoutMs) {
  if (backend === 'app') return createAppWorktree(opts, timeoutMs);
  return createWorktree(opts, timeoutMs);
}

module.exports = {
  VALID_BACKENDS,
  DEFAULT_BACKEND,
  normalizeBackend,
  normalizeStatus,
  parseSnapshot,
  parseSnapshotState,
  sortAgents,
  fetchSnapshot,
  fetchAgents,
  focusAgent,
  splitPane,
  closePane,
  createWorktree,
  fetchSnapshotForBackend,
  focusAgentForBackend,
  splitPaneForBackend,
  closePaneForBackend,
  createWorktreeForBackend,
  resolveHerdrBin,
};
