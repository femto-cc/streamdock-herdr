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

function parseSnapshot(jsonText) {
  const parsed = JSON.parse(jsonText);
  const rawAgents = parsed?.result?.snapshot?.agents;
  if (!Array.isArray(rawAgents)) return [];
  return rawAgents.map((item) => ({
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

async function fetchAgents(execFn = execFileAsync) {
  try {
    const { stdout } = await execFn(resolveHerdrBin(), ['api', 'snapshot'], {
      timeout: 2000,
      maxBuffer: 4 * 1024 * 1024,
    });
    return sortAgents(parseSnapshot(stdout));
  } catch {
    return null;
  }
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

module.exports = {
  normalizeStatus,
  parseSnapshot,
  sortAgents,
  fetchAgents,
  focusAgent,
  resolveHerdrBin,
};
