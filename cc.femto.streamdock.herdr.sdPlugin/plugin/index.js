const WebSocket = require('ws');
const { fetchAgents: defaultFetchAgents, focusAgent: defaultFocusAgent } = require('./herdr');
const { createSlotManager } = require('./slots');
const { DEFAULT_STYLE, normalizeStyle, renderKey, renderTileDataUri } = require('./render');

const POLL_INTERVAL_MS = 750;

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

function createPluginController({
  send,
  fetchAgents = defaultFetchAgents,
  focusAgent = defaultFocusAgent,
}) {
  const slots = createSlotManager();
  const lastRenderKey = new Map();
  let lastAgents = null;
  let offline = false;
  let tileStyle = DEFAULT_STYLE;

  function renderContext(context) {
    const slot = slots.getSlot(context);
    if (!slot) return;
    const agent = offline ? null : slots.resolveAgent(context, lastAgents);
    const key = renderKey(agent, slot, offline, tileStyle);
    if (lastRenderKey.get(context) === key) return;
    lastRenderKey.set(context, key);
    send({
      event: 'setImage',
      context,
      payload: {
        image: renderTileDataUri(agent, slot, offline, tileStyle),
        target: 0,
      },
    });
  }

  function renderAll() {
    for (const [context] of slots.entries()) {
      renderContext(context);
    }
  }

  async function refresh() {
    const agents = await fetchAgents();
    if (agents === null) {
      offline = true;
      lastAgents = [];
    } else {
      offline = false;
      lastAgents = agents;
    }
    renderAll();
  }

  async function handleMessage(msg) {
    if (!msg?.event) return;
    const { event, context, payload } = msg;

    if (event === 'willAppear') {
      const { slot, reassigned } = slots.register(context, payload?.settings);
      if (reassigned) {
        send({ event: 'setSettings', context, payload: { slot } });
      }
      lastRenderKey.delete(context);
      if (lastAgents !== null) renderContext(context);
    } else if (event === 'didReceiveSettings') {
      const { slot, reassigned } = slots.updateSettings(context, payload?.settings);
      if (reassigned) {
        send({ event: 'setSettings', context, payload: { slot } });
      }
      lastRenderKey.delete(context);
      if (lastAgents !== null) renderContext(context);
    } else if (event === 'didReceiveGlobalSettings') {
      const nextStyle = normalizeStyle(payload?.settings?.style);
      if (nextStyle !== tileStyle) {
        tileStyle = nextStyle;
        if (lastAgents !== null) renderAll();
      }
    } else if (event === 'willDisappear') {
      slots.unregister(context);
      lastRenderKey.delete(context);
    } else if (event === 'keyDown') {
      if (offline || !lastAgents) return;
      const agent = slots.resolveAgent(context, lastAgents);
      if (agent?.paneId) {
        await focusAgent(agent.paneId);
      }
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

  const controller = createPluginController({ send });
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
  parseCliArgs,
  createPluginController,
  start,
};
