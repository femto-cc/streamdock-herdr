const { execFile } = require('node:child_process');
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

  if (!focusedPaneId && !focusedWorkspaceId) {
    return { agents, focus: null };
  }

  const panes = Array.isArray(snapshot.panes) ? snapshot.panes : [];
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
    const { agents, focus } = parseSnapshotState(stdout);
    return {
      agents: sortAgents(agents),
      focus,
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

function tokenizeCommand(commandStr) {
  const input = String(commandStr || '').trim();
  if (!input) return [];
  const tokens = [];
  let current = '';
  let quote = null;
  let escaping = false;

  for (let i = 0; i < input.length; i += 1) {
    const ch = input[i];
    if (escaping) {
      current += ch;
      escaping = false;
      continue;
    }
    if (ch === '\\' && quote !== "'") {
      escaping = true;
      continue;
    }
    if (quote) {
      if (ch === quote) {
        quote = null;
      } else {
        current += ch;
      }
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
      continue;
    }
    if (/\s/.test(ch)) {
      if (current.length > 0) {
        tokens.push(current);
        current = '';
      }
      continue;
    }
    current += ch;
  }

  if (escaping) current += '\\';
  if (current.length > 0) tokens.push(current);
  return tokens;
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
    const tokens = tokenizeCommand(command);

    if (tokens.length > 0) {
      if (!newPaneId) {
        return { ok: false, error: 'pane split did not return a pane_id' };
      }
      await execFn(resolveHerdrBin(), ['pane', 'run', newPaneId, ...tokens], { timeout: 4000 });
    }

    return { ok: true, paneId: newPaneId };
  } catch (err) {
    return { ok: false, error: err?.message || 'split failed' };
  }
}

async function createWorktree(
  { workspaceId = '', cwd = '', base = '', focus = true } = {},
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
    const { stdout } = await execFn(resolveHerdrBin(), args, { timeout: 10000 });
    const parsed = JSON.parse(stdout || '{}');
    const createdWorkspaceId = String(parsed?.result?.workspace?.workspace_id || '');
    return { ok: true, workspaceId: createdWorkspaceId };
  } catch (err) {
    return { ok: false, error: err?.message || 'worktree create failed' };
  }
}

module.exports = {
  normalizeStatus,
  parseSnapshot,
  parseSnapshotState,
  sortAgents,
  fetchSnapshot,
  fetchAgents,
  focusAgent,
  tokenizeCommand,
  splitPane,
  createWorktree,
  resolveHerdrBin,
};
