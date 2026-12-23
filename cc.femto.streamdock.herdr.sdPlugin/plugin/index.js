const WebSocket = require('ws');
const {
  DEFAULT_BACKEND,
  normalizeBackend,
  fetchSnapshotForBackend,
  focusAgentForBackend,
  splitPaneForBackend,
  closePaneForBackend,
  createWorktreeForBackend,
} = require('./herdr');
const { createSlotManager } = require('./slots');
const {
  DEFAULT_STYLE,
  normalizeStyle,
  renderKey,
  renderTileDataUri,
  renderSummaryKey,
  renderSummaryDataUri,
  renderWorkflowKey,
  renderWorkflowDataUri,
} = require('./render');

const POLL_INTERVAL_MS = 750;
const ACTION_SLOT = 'cc.femto.streamdock.herdr.slot';
const ACTION_TRIAGE = 'cc.femto.streamdock.herdr.triage';
const ACTION_OVERFLOW = 'cc.femto.streamdock.herdr.overflow';
const ACTION_SUMMARY = 'cc.femto.streamdock.herdr.summary';
const ACTION_SPLIT = 'cc.femto.streamdock.herdr.split';
const ACTION_WORKTREE = 'cc.femto.streamdock.herdr.worktree';
const HUNK_DIFF_COMMAND = 'hunk diff --watch --wrap';
const DEFAULT_LONG_PRESS_MS = 450;
const DEFAULT_DOUBLE_PRESS_MS = 300;
const DEFAULT_FEEDBACK_MS = 900;
const DEFAULT_FLASH_STEP_MS = 260;
const FLASH_STATUSES = new Set(['WAIT', 'DONE', 'ERR']);

function parseCliArgs(argv) {
  const out = {};
  for (let i = 2; i < argv.length; i += 1) {
    const flag = argv[i];
    if (flag === '-port') out.port = argv[++i];
    else if (flag === '-pluginUUID') out.pluginUUID = argv[++i];
    else if (flag === '-registerEvent') out.registerEvent = argv[++i];
    else if (flag === '-info') out.info = argv[++i];
  }
  return out;
}

function resolveAction(action) {
  if (
    action === ACTION_TRIAGE ||
    action === ACTION_OVERFLOW ||
    action === ACTION_SUMMARY ||
    action === ACTION_SPLIT ||
    action === ACTION_WORKTREE
  ) {
    return action;
  }
  return ACTION_SLOT;
}

function normalizeSplitSettings(settings) {
  const s = settings && typeof settings === 'object' ? settings : {};
  const direction = s.direction === 'down' ? 'down' : 'right';
  const preset = s.preset === 'hunk' || s.preset === 'custom' ? s.preset : 'shell';
  const customCommand = String(s.command || '').trim();
  const effectiveCommand =
    preset === 'hunk' ? HUNK_DIFF_COMMAND : preset === 'custom' ? customCommand : '';
  const focus = s.focus !== false;
  const label = String(s.label || '').trim();
  return {
    kind: 'split',
    direction,
    preset,
    command: effectiveCommand,
    focus,
    label,
  };
}

function normalizeWorktreeSettings(settings) {
  const s = settings && typeof settings === 'object' ? settings : {};
  return {
    kind: 'worktree',
    base: String(s.base || '').trim(),
    command: String(s.command || '').trim(),
    focus: s.focus !== false,
    target: s.target === 'tab' ? 'tab' : 'space',
  };
}

function getTriageAgents(agents) {
  if (!Array.isArray(agents)) return [];
  return agents.filter((a) => a.status === 'WAIT' || a.status === 'ERR');
}

function getFleetCounts(agents) {
  const counts = { wait: 0, run: 0, done: 0, err: 0, idle: 0, total: 0 };
  if (!Array.isArray(agents)) return counts;
  counts.total = agents.length;
  for (const agent of agents) {
    if (agent.status === 'WAIT') counts.wait += 1;
    else if (agent.status === 'RUN') counts.run += 1;
    else if (agent.status === 'DONE') counts.done += 1;
    else if (agent.status === 'ERR') counts.err += 1;
    else counts.idle += 1;
  }
  return counts;
}

function createPluginController({
  send,
  fetchAgents,
  fetchSnapshot,
  focusAgent,
  splitPane,
  closePane,
  createWorktree,
  longPressMs = DEFAULT_LONG_PRESS_MS,
  doublePressMs = DEFAULT_DOUBLE_PRESS_MS,
  feedbackMs = DEFAULT_FEEDBACK_MS,
  flashStepMs = DEFAULT_FLASH_STEP_MS,
  marqueeStepMs = 55,
  marqueeBatchSize = 2,
  canSendMarquee = () => true,
}) {
  let backendPref = DEFAULT_BACKEND;
  let activeBackend = 'cli';

  const loadSnapshot =
    fetchSnapshot ||
    (fetchAgents
      ? async () => {
          const agents = await fetchAgents();
          return agents === null ? null : { agents, focus: null };
        }
      : () => fetchSnapshotForBackend(backendPref));

  const runFocusAgent = (agent) => {
    if (!agent?.paneId) return Promise.resolve(false);
    if (focusAgent) return focusAgent(agent.paneId);
    return focusAgentForBackend(
      agent.backend || activeBackend,
      agent.paneId,
      agent.terminalId || '',
    );
  };

  const runSplitPane = (opts) =>
    splitPane ? splitPane(opts) : splitPaneForBackend(activeBackend, opts);

  const runClosePane = (paneId) =>
    closePane ? closePane(paneId) : closePaneForBackend(activeBackend, paneId);

  const runCreateWorktree = (opts) =>
    createWorktree ? createWorktree(opts) : createWorktreeForBackend(activeBackend, opts);
  const slots = createSlotManager();
  const actionsByContext = new Map();
  const settingsByContext = new Map();
  const feedbackByContext = new Map();
  const inFlightByContext = new Set();
  const openedPaneByContext = new Map();
  const splitPressByContext = new Map();
  const overflowStateByContext = new Map();
  const lastRenderKey = new Map();
  const prevStatusByPaneId = new Map();
  const flashStateByPaneId = new Map();
  let hasInitializedStatuses = false;
  let lastAgents = null;
  let lastFocus = null;
  let offline = false;
  let tileStyle = DEFAULT_STYLE;
  let marqueeEnabled = false;
  const marqueeTickByContext = new Map();
  let marqueeCursor = 0;
  let marqueeTimer = null;

  function isMarqueeActive() {
    return tileStyle === 'jumbo' || marqueeEnabled;
  }

  function getMarqueeTick(context) {
    return marqueeTickByContext.get(context) || 0;
  }

  function stepMarqueeBatch() {
    if (offline || !canSendMarquee()) return;
    const candidates = [];
    for (const [ctx, action] of actionsByContext.entries()) {
      if (action !== ACTION_SUMMARY && action !== ACTION_SPLIT) {
        candidates.push(ctx);
      }
    }
    if (candidates.length === 0) return;
    const count = Math.min(marqueeBatchSize, candidates.length);
    for (let i = 0; i < count; i += 1) {
      const idx = marqueeCursor % candidates.length;
      marqueeCursor = (idx + 1) % candidates.length;
      const ctx = candidates[idx];
      marqueeTickByContext.set(ctx, (marqueeTickByContext.get(ctx) || 0) + 1);
      renderContext(ctx);
    }
  }

  function syncMarqueeTimer() {
    const shouldRun = isMarqueeActive() && actionsByContext.size > 0;
    if (shouldRun && !marqueeTimer) {
      marqueeTimer = setInterval(stepMarqueeBatch, marqueeStepMs);
    } else if (!shouldRun && marqueeTimer) {
      clearInterval(marqueeTimer);
      marqueeTimer = null;
      marqueeTickByContext.clear();
      marqueeCursor = 0;
    }
  }

  function clearPaneFlash(paneId) {
    const entry = flashStateByPaneId.get(paneId);
    if (entry) {
      for (const timer of entry.timers) clearTimeout(timer);
      flashStateByPaneId.delete(paneId);
    }
  }

  function triggerPaneDoubleFlash(paneId) {
    if (!paneId) return;
    clearPaneFlash(paneId);
    const entry = { lit: true, timers: [] };
    flashStateByPaneId.set(paneId, entry);

    const schedule = (delayMs, lit, final = false) => {
      const timer = setTimeout(() => {
        if (flashStateByPaneId.get(paneId) !== entry) return;
        if (final) {
          flashStateByPaneId.delete(paneId);
        } else {
          entry.lit = lit;
        }
        renderAll();
      }, delayMs);
      entry.timers.push(timer);
    };

    // Pulse 1 ON (0ms) -> OFF (1x) -> Pulse 2 ON (2x) -> OFF/clear (3x)
    schedule(flashStepMs, false);
    schedule(flashStepMs * 2, true);
    schedule(flashStepMs * 3, false, true);
  }

  function isPaneFlashing(paneId) {
    return Boolean(paneId && flashStateByPaneId.get(paneId)?.lit);
  }

  function clearFeedbackTimer(context) {
    clearTimeout(feedbackByContext.get(context)?.timer);
    feedbackByContext.delete(context);
  }

  function clearSplitPress(context) {
    clearTimeout(splitPressByContext.get(context)?.longPressTimer);
    splitPressByContext.delete(context);
  }

  async function executeSplit(context) {
    if (inFlightByContext.has(context) || !actionsByContext.has(context)) return;
    if (offline || !lastFocus?.paneId) {
      triggerFeedback(context, 'err');
      return;
    }
    const config = normalizeSplitSettings(settingsByContext.get(context));
    inFlightByContext.add(context);
    let result;
    try {
      result = await runSplitPane({
        paneId: lastFocus.paneId,
        direction: config.direction,
        cwd: lastFocus.cwd || '',
        focus: config.focus,
        command: config.command,
      });
    } finally {
      inFlightByContext.delete(context);
    }
    if (result?.ok && result.paneId && actionsByContext.has(context)) {
      openedPaneByContext.set(context, result.paneId);
    }
    triggerFeedback(context, result?.ok ? 'ok' : 'err');
    if (result?.ok) await refresh();
  }

  async function executeCloseOpenedPane(context, paneId) {
    if (inFlightByContext.has(context) || !actionsByContext.has(context)) return;
    inFlightByContext.add(context);
    let result;
    try {
      result = await runClosePane(paneId);
    } finally {
      inFlightByContext.delete(context);
    }
    if (result?.ok) {
      openedPaneByContext.delete(context);
    }
    triggerFeedback(context, result?.ok ? 'ok' : 'err');
    if (result?.ok) await refresh();
  }

  function triggerFeedback(context, status) {
    if (!actionsByContext.has(context)) return;
    clearFeedbackTimer(context);
    const timer = setTimeout(() => {
      feedbackByContext.delete(context);
      if (actionsByContext.has(context)) {
        renderContext(context);
      }
    }, feedbackMs);
    feedbackByContext.set(context, { status, timer });
    renderContext(context);
  }

  function getMaxSlot() {
    let max = 0;
    for (const [, slot] of slots.entries()) {
      if (slot > max) max = slot;
    }
    return max;
  }

  function getOverflowAgents() {
    if (!Array.isArray(lastAgents)) return [];
    return lastAgents.slice(getMaxSlot());
  }

  function getOrCreateOverflowState(context) {
    let state = overflowStateByContext.get(context);
    if (!state) {
      state = {
        index: 0,
        longPressTimer: null,
        pendingClickTimer: null,
        longPressFired: false,
        doublePressConsumed: false,
      };
      overflowStateByContext.set(context, state);
    }
    return state;
  }

  function clearOverflowTimers(state) {
    if (!state) return;
    if (state.longPressTimer) {
      clearTimeout(state.longPressTimer);
      state.longPressTimer = null;
    }
    if (state.pendingClickTimer) {
      clearTimeout(state.pendingClickTimer);
      state.pendingClickTimer = null;
    }
  }

  function resolveOverflowAgent(context) {
    const list = getOverflowAgents();
    const state = getOrCreateOverflowState(context);
    if (list.length === 0) {
      state.index = 0;
      return { agent: null, index: 0, total: 0, hasHiddenAlert: false };
    }
    const index = state.index % list.length;
    state.index = index;
    const hasHiddenAlert = list.some(
      (a, i) => i !== index && (a.status === 'WAIT' || a.status === 'ERR'),
    );
    return { agent: list[index], index, total: list.length, hasHiddenAlert };
  }

  function advanceOverflow(context) {
    const list = getOverflowAgents();
    if (list.length <= 1) return;
    const state = getOrCreateOverflowState(context);
    state.index = (state.index + 1) % list.length;
    renderContext(context);
  }

  function sendImageIfChanged(context, key, image) {
    if (lastRenderKey.get(context) === key) return;
    lastRenderKey.set(context, key);
    send({
      event: 'setImage',
      context,
      payload: {
        image,
        target: 0,
      },
    });
  }

  function renderContext(context) {
    const action = actionsByContext.get(context);
    if (!action) return;

    if (action === ACTION_TRIAGE) {
      const waiting = offline ? [] : getTriageAgents(lastAgents);
      const agent = waiting[0] ?? null;
      const options = {
        mode: 'triage',
        badge: waiting.length > 0 ? `1/${waiting.length}` : '',
        alert: waiting.length > 1,
        flash: !offline && isPaneFlashing(agent?.paneId),
        marquee: isMarqueeActive(),
        marqueeTick: getMarqueeTick(context),
      };
      const key = renderKey(agent, 0, offline, tileStyle, options);
      sendImageIfChanged(context, key, renderTileDataUri(agent, 0, offline, tileStyle, options));
      return;
    }

    if (action === ACTION_OVERFLOW) {
      const { agent, index, total, hasHiddenAlert } = offline
        ? { agent: null, index: 0, total: 0, hasHiddenAlert: false }
        : resolveOverflowAgent(context);
      const options = {
        mode: 'overflow',
        badge: total > 0 ? `${index + 1}/${total}` : '',
        alert: hasHiddenAlert,
        flash: !offline && isPaneFlashing(agent?.paneId),
        marquee: isMarqueeActive(),
        marqueeTick: getMarqueeTick(context),
      };
      const key = renderKey(agent, 0, offline, tileStyle, options);
      sendImageIfChanged(context, key, renderTileDataUri(agent, 0, offline, tileStyle, options));
      return;
    }

    if (action === ACTION_SUMMARY) {
      const counts = offline ? null : getFleetCounts(lastAgents);
      const key = renderSummaryKey(counts, offline, tileStyle);
      sendImageIfChanged(context, key, renderSummaryDataUri(counts, offline, tileStyle));
      return;
    }

    if (action === ACTION_SPLIT) {
      const config = normalizeSplitSettings(settingsByContext.get(context));
      const feedback = feedbackByContext.get(context)?.status || '';
      const state = {
        ready: !offline && Boolean(lastFocus?.paneId),
        hasOpenedPane: !offline && openedPaneByContext.has(context),
        feedback,
      };
      const key = renderWorkflowKey(config, state, offline, tileStyle);
      sendImageIfChanged(context, key, renderWorkflowDataUri(config, state, offline, tileStyle));
      return;
    }

    if (action === ACTION_WORKTREE) {
      const config = normalizeWorktreeSettings(settingsByContext.get(context));
      const feedback = feedbackByContext.get(context)?.status || '';
      const state = {
        ready: !offline && Boolean(lastFocus?.workspaceId || lastFocus?.cwd),
        workspaceLabel: offline ? '' : lastFocus?.workspaceLabel || '',
        feedback,
        marquee: isMarqueeActive(),
        marqueeTick: getMarqueeTick(context),
      };
      const key = renderWorkflowKey(config, state, offline, tileStyle);
      sendImageIfChanged(context, key, renderWorkflowDataUri(config, state, offline, tileStyle));
      return;
    }

    const slot = slots.getSlot(context);
    if (!slot) return;
    const agent = offline ? null : slots.resolveAgent(context, lastAgents);
    const slotOptions =
      (!offline && isPaneFlashing(agent?.paneId)) || isMarqueeActive()
        ? {
            flash: !offline && isPaneFlashing(agent?.paneId),
            marquee: isMarqueeActive(),
            marqueeTick: getMarqueeTick(context),
          }
        : null;
    const key = renderKey(agent, slot, offline, tileStyle, slotOptions);
    sendImageIfChanged(
      context,
      key,
      renderTileDataUri(agent, slot, offline, tileStyle, slotOptions),
    );
  }

  function renderOverflowContexts() {
    for (const [ctx, action] of actionsByContext.entries()) {
      if (action === ACTION_OVERFLOW) renderContext(ctx);
    }
  }

  function renderAll() {
    for (const context of actionsByContext.keys()) {
      renderContext(context);
    }
  }

  async function refresh() {
    const snapshot = await loadSnapshot();
    if (snapshot === null) {
      offline = true;
      lastAgents = [];
      lastFocus = null;
    } else {
      offline = false;
      if (snapshot.backend) activeBackend = snapshot.backend;
      lastAgents = Array.isArray(snapshot.agents) ? snapshot.agents : [];
      lastFocus = snapshot.focus || null;
      if (Array.isArray(snapshot.paneIds)) {
        const livePanes = new Set(snapshot.paneIds);
        for (const [ctx, openedId] of openedPaneByContext.entries()) {
          if (!livePanes.has(openedId)) {
            openedPaneByContext.delete(ctx);
          }
        }
      }

      const seenPaneIds = new Set();
      for (const agent of lastAgents) {
        if (!agent?.paneId) continue;
        seenPaneIds.add(agent.paneId);
        const prev = prevStatusByPaneId.get(agent.paneId);
        if (hasInitializedStatuses && prev !== agent.status && FLASH_STATUSES.has(agent.status)) {
          triggerPaneDoubleFlash(agent.paneId);
        }
        prevStatusByPaneId.set(agent.paneId, agent.status);
      }
      for (const paneId of prevStatusByPaneId.keys()) {
        if (!seenPaneIds.has(paneId)) {
          prevStatusByPaneId.delete(paneId);
          clearPaneFlash(paneId);
        }
      }
      hasInitializedStatuses = true;
    }
    renderAll();
  }

  async function focusCurrentOverflow(context) {
    if (offline || !lastAgents) return;
    const { agent } = resolveOverflowAgent(context);
    if (agent?.paneId) {
      await runFocusAgent(agent);
    }
  }

  async function handleMessage(msg) {
    if (!msg?.event) return;
    const { event, context, payload } = msg;

    if (event === 'willAppear') {
      const action = resolveAction(msg.action);
      actionsByContext.set(context, action);
      if (action === ACTION_SLOT) {
        const { slot, reassigned } = slots.register(context, payload?.settings);
        if (reassigned) {
          send({ event: 'setSettings', context, payload: { slot } });
        }
      } else if (action === ACTION_OVERFLOW) {
        getOrCreateOverflowState(context);
      } else if (action === ACTION_SPLIT || action === ACTION_WORKTREE) {
        settingsByContext.set(context, payload?.settings || {});
      }
      lastRenderKey.delete(context);
      marqueeTickByContext.delete(context);
      syncMarqueeTimer();
      if (lastAgents !== null) {
        renderContext(context);
        if (action === ACTION_SLOT) renderOverflowContexts();
      }
    } else if (event === 'didReceiveSettings') {
      const action = actionsByContext.get(context) || resolveAction(msg.action);
      if (action === ACTION_SLOT) {
        const { slot, reassigned } = slots.updateSettings(context, payload?.settings);
        if (reassigned) {
          send({ event: 'setSettings', context, payload: { slot } });
        }
      } else if (action === ACTION_SPLIT || action === ACTION_WORKTREE) {
        settingsByContext.set(context, payload?.settings || {});
      }
      lastRenderKey.delete(context);
      if (lastAgents !== null) {
        renderContext(context);
        if (action === ACTION_SLOT) renderOverflowContexts();
      }
    } else if (event === 'didReceiveGlobalSettings') {
      const nextStyle = normalizeStyle(payload?.settings?.style);
      const nextMarquee = Boolean(payload?.settings?.marquee);
      const nextBackend = normalizeBackend(payload?.settings?.backend);
      const styleOrMarqueeChanged = nextStyle !== tileStyle || nextMarquee !== marqueeEnabled;
      const backendChanged = nextBackend !== backendPref;
      if (styleOrMarqueeChanged || backendChanged) {
        tileStyle = nextStyle;
        marqueeEnabled = nextMarquee;
        backendPref = nextBackend;
        marqueeTickByContext.clear();
        marqueeCursor = 0;
        syncMarqueeTimer();
        if (backendChanged) {
          await refresh();
        } else if (lastAgents !== null) {
          renderAll();
        }
      }
    } else if (event === 'willDisappear') {
      const action = actionsByContext.get(context);
      actionsByContext.delete(context);
      settingsByContext.delete(context);
      clearFeedbackTimer(context);
      clearSplitPress(context);
      openedPaneByContext.delete(context);
      slots.unregister(context);
      const overflowState = overflowStateByContext.get(context);
      if (overflowState) {
        clearOverflowTimers(overflowState);
        overflowStateByContext.delete(context);
      }
      lastRenderKey.delete(context);
      marqueeTickByContext.delete(context);
      syncMarqueeTimer();
      if (action === ACTION_SLOT && lastAgents !== null) {
        renderOverflowContexts();
      }
    } else if (event === 'keyDown') {
      if (offline || !lastAgents) return;
      const action = actionsByContext.get(context) || resolveAction(msg.action);

      if (action === ACTION_TRIAGE) {
        const agent = getTriageAgents(lastAgents)[0];
        if (agent?.paneId) await runFocusAgent(agent);
        return;
      }

      if (action === ACTION_SUMMARY) {
        const triage = getTriageAgents(lastAgents)[0];
        const target = triage || lastAgents[0];
        if (target?.paneId) await runFocusAgent(target);
        return;
      }

      if (action === ACTION_SPLIT) {
        if (inFlightByContext.has(context)) return;
        const openedPaneId = openedPaneByContext.get(context);
        if (openedPaneId) {
          clearSplitPress(context);
          const pressState = { longPressFired: false, longPressTimer: null };
          pressState.longPressTimer = setTimeout(() => {
            pressState.longPressTimer = null;
            pressState.longPressFired = true;
            executeCloseOpenedPane(context, openedPaneId).catch(() => {});
          }, longPressMs);
          splitPressByContext.set(context, pressState);
          return;
        }
        await executeSplit(context);
        return;
      }

      if (action === ACTION_WORKTREE) {
        if (inFlightByContext.has(context)) return;
        if (!lastFocus?.workspaceId && !lastFocus?.cwd) {
          triggerFeedback(context, 'err');
          return;
        }
        const config = normalizeWorktreeSettings(settingsByContext.get(context));
        inFlightByContext.add(context);
        let result;
        try {
          result = await runCreateWorktree({
            workspaceId: lastFocus.workspaceId || '',
            cwd: lastFocus.cwd || '',
            base: config.base,
            command: config.command,
            focus: config.focus,
            target: config.target,
          });
        } finally {
          inFlightByContext.delete(context);
        }
        triggerFeedback(context, result?.ok ? 'ok' : 'err');
        if (result?.ok) await refresh();
        return;
      }

      if (action === ACTION_OVERFLOW) {
        const state = getOrCreateOverflowState(context);
        if (state.pendingClickTimer) {
          clearTimeout(state.pendingClickTimer);
          state.pendingClickTimer = null;
          state.doublePressConsumed = true;
          state.longPressFired = false;
          advanceOverflow(context);
          return;
        }
        state.longPressFired = false;
        state.doublePressConsumed = false;
        clearTimeout(state.longPressTimer);
        state.longPressTimer = setTimeout(() => {
          state.longPressTimer = null;
          state.longPressFired = true;
          advanceOverflow(context);
        }, longPressMs);
        return;
      }

      const agent = slots.resolveAgent(context, lastAgents);
      if (agent?.paneId) {
        await runFocusAgent(agent);
      }
    } else if (event === 'keyUp') {
      const action = actionsByContext.get(context) || resolveAction(msg.action);
      if (action === ACTION_SPLIT) {
        const pressState = splitPressByContext.get(context);
        if (!pressState) return;
        clearTimeout(pressState.longPressTimer);
        splitPressByContext.delete(context);
        if (pressState.longPressFired) return;
        await executeSplit(context);
        return;
      }
      if (action !== ACTION_OVERFLOW) return;
      const state = overflowStateByContext.get(context);
      if (!state) return;

      if (state.longPressTimer) {
        clearTimeout(state.longPressTimer);
        state.longPressTimer = null;
      }
      if (state.longPressFired || state.doublePressConsumed) {
        state.longPressFired = false;
        state.doublePressConsumed = false;
        return;
      }
      if (offline || !lastAgents) return;

      const list = getOverflowAgents();
      if (list.length <= 1) {
        await focusCurrentOverflow(context);
        return;
      }

      state.pendingClickTimer = setTimeout(() => {
        state.pendingClickTimer = null;
        focusCurrentOverflow(context).catch(() => {});
      }, doublePressMs);
    }
  }

  return {
    handleMessage,
    refresh,
  };
}

function start(argv = process.argv) {
  const { port, pluginUUID, registerEvent } = parseCliArgs(argv);
  if (!port || !pluginUUID || !registerEvent) {
    console.error('Missing required StreamDock CLI arguments (-port, -pluginUUID, -registerEvent)');
    process.exit(1);
  }

  const ws = new WebSocket(`ws://127.0.0.1:${port}`);
  const send = (payload) => {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(payload));
    }
  };

  const controller = createPluginController({
    send,
    canSendMarquee: () => ws.readyState === WebSocket.OPEN && ws.bufferedAmount < 32768,
  });
  let timer = null;

  ws.on('open', () => {
    send({ event: registerEvent, uuid: pluginUUID });
    send({ event: 'getGlobalSettings', context: pluginUUID });
    controller.refresh();
    timer = setInterval(() => {
      controller.refresh();
    }, POLL_INTERVAL_MS);
  });

  ws.on('message', (data) => {
    try {
      const msg = JSON.parse(String(data));
      controller.handleMessage(msg);
    } catch {
      // ignore malformed host messages
    }
  });

  ws.on('close', () => {
    clearInterval(timer);
    process.exit(0);
  });
}

if (require.main === module) {
  start();
}

module.exports = {
  ACTION_SPLIT,
  ACTION_WORKTREE,
  normalizeSplitSettings,
  normalizeWorktreeSettings,
  parseCliArgs,
  createPluginController,
  start,
};
