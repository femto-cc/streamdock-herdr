const { execFile } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const DEFAULT_TIMEOUT_MS = 3000;
const ACTION_TIMEOUT_MS = 10000;

const STATUS_PRIORITY = {
  WAIT: 0,
  ERR: 1,
  RUN: 2,
  DONE: 3,
  IDLE: 4,
};

function resolveHerdrAppBin() {
  if (process.env.HERDR_APP_BIN) return process.env.HERDR_APP_BIN;
  const home = os.homedir();
  const candidates = [
    path.join(home, '.local/bin/herdr-app'),
    '/Applications/Herdr.app/Contents/MacOS/Herdr',
    '/opt/homebrew/bin/herdr-app',
    '/usr/local/bin/herdr-app',
  ];
  for (const candidate of candidates) {
    try {
      fs.accessSync(candidate, fs.constants.X_OK);
      return candidate;
    } catch {
      // try next candidate
    }
  }
  return 'herdr-app';
}

function normalizeAppStatus(raw) {
  const s = String(raw || '').toLowerCase();
  if (s === 'waiting' || s === 'needs_input' || s === 'input' || s === 'blocked' || s === 'wait') {
    return 'WAIT';
  }
  if (s === 'running' || s === 'working' || s === 'active' || s === 'busy' || s === 'run') {
    return 'RUN';
  }
  if (s === 'done' || s === 'completed' || s === 'finished') {
    return 'DONE';
  }
  if (s === 'error' || s === 'failed' || s === 'crashed' || s === 'err') {
    return 'ERR';
  }
  return 'IDLE';
}

function projectNameFromFolder(folder) {
  if (!folder) return 'agent';
  const base = path.basename(String(folder).replace(/\/+$/, ''));
  return base || 'agent';
}

function parseAppSnapshot(lsPayload, statusPayload = null) {
  const spaces = lsPayload?.spaces;
  if (!Array.isArray(spaces)) return null;

  const focusedPane = statusPayload?.focused_pane || null;
  const focusedSpaceId = statusPayload?.space || null;
  const focusedTabId = statusPayload?.tab || null;
  const focusedAgent = statusPayload?.agent || null;

  const agents = [];
  const paneIds = [];
  let activeSpace = null;

  for (const space of spaces) {
    if ((focusedSpaceId && space?.id === focusedSpaceId) || (!activeSpace && space?.active)) {
      activeSpace = space;
    }
    const tabs = Array.isArray(space?.tabs) ? space.tabs : [];
    for (const tab of tabs) {
      const terminals = Array.isArray(tab?.terminals) ? tab.terminals : [];
      for (const term of terminals) {
        if (term?.pane) paneIds.push(term.pane);
        const isAgent = Boolean(term?.app);
        if (!isAgent) continue;

        const focused =
          Boolean(focusedPane && term.pane === focusedPane) ||
          Boolean(focusedAgent && term.terminal === focusedAgent);
        agents.push({
          paneId: term.pane || term.terminal,
          terminalId: term.terminal || '',
          agent: String(term.app || 'agent').toLowerCase(),
          status: normalizeAppStatus(term.status),
          focused,
          project: term.name || space.name || projectNameFromFolder(space.folder),
          title: tab.name || '',
          workspaceId: space.id || '',
          cwd: space.folder || '',
          backend: 'app',
        });
      }
    }
  }

  agents.sort((a, b) => {
    const pDiff = (STATUS_PRIORITY[a.status] ?? 99) - (STATUS_PRIORITY[b.status] ?? 99);
    if (pDiff !== 0) return pDiff;
    if (a.focused !== b.focused) return a.focused ? -1 : 1;
    const projDiff = a.project.localeCompare(b.project);
    if (projDiff !== 0) return projDiff;
    return a.paneId.localeCompare(b.paneId);
  });

  const focus = activeSpace
    ? {
        paneId: focusedPane,
        workspaceId: activeSpace.id || focusedSpaceId,
        workspaceLabel: activeSpace.name || projectNameFromFolder(activeSpace.folder),
        tabId: focusedTabId,
        cwd: activeSpace.folder || '',
        paneIds,
        backend: 'app',
      }
    : {
        paneId: focusedPane,
        workspaceId: focusedSpaceId,
        workspaceLabel: '',
        tabId: focusedTabId,
        cwd: '',
        paneIds,
        backend: 'app',
      };

  return { agents, focus, backend: 'app' };
}

function runCmd(bin, args, timeoutMs = DEFAULT_TIMEOUT_MS) {
  return new Promise((resolve) => {
    execFile(
      bin,
      args,
      { timeout: timeoutMs, maxBuffer: 4 * 1024 * 1024 },
      (err, stdout, stderr) => {
        if (err) {
          resolve({ ok: false, stdout: stdout || '', stderr: stderr || err.message });
          return;
        }
        resolve({ ok: true, stdout: stdout || '', stderr: stderr || '' });
      },
    );
  });
}

async function fetchAppSnapshot(timeoutMs = DEFAULT_TIMEOUT_MS) {
  const bin = resolveHerdrAppBin();
  const [lsRes, statusRes] = await Promise.all([
    runCmd(bin, ['ls'], timeoutMs),
    runCmd(bin, ['status'], timeoutMs),
  ]);
  if (!lsRes.ok) return null;
  try {
    const lsPayload = JSON.parse(lsRes.stdout);
    const statusPayload = statusRes.ok ? JSON.parse(statusRes.stdout) : null;
    return parseAppSnapshot(lsPayload, statusPayload);
  } catch {
    return null;
  }
}

async function focusAppAgent(paneId, terminalId = '', timeoutMs = DEFAULT_TIMEOUT_MS) {
  if (!paneId && !terminalId) return false;
  const bin = resolveHerdrAppBin();
  const args = terminalId
    ? ['do', 'agent.focus', '--terminal', String(terminalId)]
    : ['do', 'pane.focus', '--pane', String(paneId)];
  const res = await runCmd(bin, args, timeoutMs);
  return res.ok;
}

async function splitAppPane(
  { paneId, direction = 'right', command = '' },
  timeoutMs = ACTION_TIMEOUT_MS,
) {
  const bin = resolveHerdrAppBin();
  const dir = direction === 'down' ? 'down' : 'right';
  const beforeSnap = await fetchAppSnapshot(DEFAULT_TIMEOUT_MS);
  const beforePanes = new Set(beforeSnap?.focus?.paneIds || []);

  const args = ['do', 'pane.split', '--direction', dir];
  if (paneId) args.push('--pane', String(paneId));
  const trimmedCmd = String(command || '').trim();
  if (trimmedCmd) {
    args.push('--argv', JSON.stringify(['sh', '-lc', trimmedCmd]));
  }

  const res = await runCmd(bin, args, timeoutMs);
  if (!res.ok) return { ok: false, error: res.stderr || 'pane.split failed' };

  let newPaneId = null;
  try {
    const parsed = JSON.parse(res.stdout);
    newPaneId = parsed?.pane || parsed?.pane_id || parsed?.result?.pane || null;
  } catch {
    // stdout may be empty; diff live panes below
  }

  if (!newPaneId) {
    const afterSnap = await fetchAppSnapshot(DEFAULT_TIMEOUT_MS);
    const afterPanes = afterSnap?.focus?.paneIds || [];
    newPaneId = afterPanes.find((id) => !beforePanes.has(id)) || afterSnap?.focus?.paneId || null;
  }

  return { ok: true, paneId: newPaneId };
}

async function closeAppPane(paneId, timeoutMs = ACTION_TIMEOUT_MS) {
  if (!paneId) return { ok: false, error: 'missing paneId' };
  const bin = resolveHerdrAppBin();
  const res = await runCmd(bin, ['do', 'pane.close', '--pane', String(paneId)], timeoutMs);
  return res.ok ? { ok: true } : { ok: false, error: res.stderr || 'pane.close failed' };
}

function resolveAppWorktreesDir(appHome = process.env.HERDR_APP_HOME) {
  const home = os.homedir();
  const configDir = appHome || path.join(home, '.config/herdr-app');
  const settingsPath = path.join(configDir, 'settings.json');
  let rawDir = path.join(home, '.herdr/worktrees');
  try {
    const settings = JSON.parse(fs.readFileSync(settingsPath, 'utf8'));
    if (typeof settings?.worktrees?.directory === 'string' && settings.worktrees.directory.trim()) {
      rawDir = settings.worktrees.directory.trim();
    }
  } catch {
    // use default ~/.herdr/worktrees
  }
  if (rawDir === '~') return home;
  if (rawDir.startsWith('~/')) return path.join(home, rawDir.slice(2));
  return rawDir;
}

async function createAppWorktree(
  { workspaceId = '', cwd = '', base = '', focus = true, target = 'space', command = '' },
  timeoutMs = ACTION_TIMEOUT_MS,
) {
  if (!cwd) return { ok: false, error: 'missing workspace folder' };
  const topRes = await runCmd(
    'git',
    ['-C', String(cwd), 'rev-parse', '--show-toplevel'],
    timeoutMs,
  );
  if (!topRes.ok || !topRes.stdout.trim()) {
    return { ok: false, error: topRes.stderr || 'not a git repository' };
  }
  const repoRoot = topRes.stdout.trim();
  const repoName = path.basename(repoRoot);
  const worktreesDir = resolveAppWorktreesDir();

  const stamp = new Date().toISOString().replace(/[-:T]/g, '').slice(0, 14);
  const branchName = `wt-${stamp}`;
  const wtPath = path.join(worktreesDir, repoName, branchName);
  fs.mkdirSync(path.dirname(wtPath), { recursive: true });

  const gitArgs = ['-C', repoRoot, 'worktree', 'add', '-b', branchName, wtPath];
  if (String(base || '').trim()) {
    gitArgs.push(String(base).trim());
  }
  const addRes = await runCmd('git', gitArgs, timeoutMs);
  if (!addRes.ok) {
    return { ok: false, error: addRes.stderr || 'git worktree add failed' };
  }

  const bin = resolveHerdrAppBin();
  const useTab = target === 'tab' && Boolean(workspaceId);
  const doArgs = useTab
    ? ['do', 'tab.new', '--space', String(workspaceId), '--folder', wtPath]
    : ['do', 'space.new', '--folder', wtPath];
  if (focus === false) {
    doArgs.push('--focus', 'false');
  }
  const trimmedCmd = String(command || '').trim();
  if (trimmedCmd) {
    doArgs.push('--argv', JSON.stringify(['sh', '-lc', trimmedCmd]));
  }

  const openRes = await runCmd(bin, doArgs, timeoutMs);
  if (!openRes.ok) {
    return { ok: false, error: openRes.stderr || 'herdr-app open worktree failed' };
  }
  return { ok: true, path: wtPath, branch: branchName };
}

module.exports = {
  resolveHerdrAppBin,
  normalizeAppStatus,
  parseAppSnapshot,
  fetchAppSnapshot,
  focusAppAgent,
  splitAppPane,
  closeAppPane,
  resolveAppWorktreesDir,
  createAppWorktree,
};
