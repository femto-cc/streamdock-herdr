import { expect, test, vi } from 'vitest';
import {
  createPluginController,
  parseCliArgs,
} from '../cc.femto.streamdock.herdr.sdPlugin/plugin/index.js';

test('parseCliArgs parses StreamDock CLI flags', () => {
  const args = parseCliArgs([
    'node',
    'index.js',
    '-port',
    '28196',
    '-pluginUUID',
    'uuid-123',
    '-registerEvent',
    'registerPlugin',
    '-info',
    '{"application":{}}',
  ]);
  expect(args).toEqual({
    port: '28196',
    pluginUUID: 'uuid-123',
    registerEvent: 'registerPlugin',
    info: '{"application":{}}',
  });
});

test('controller assigns slot, sends setSettings, and caches setImage across unchanged refreshes', async () => {
  const sent = [];
  const sampleAgents = [
    {
      paneId: 'w1:p1',
      workspaceId: 'w1',
      tabId: 'w1:t1',
      agent: 'omp',
      status: 'WAIT',
      focused: false,
      project: 'streamdock-herdr',
      title: 'omp',
    },
  ];

  const controller = createPluginController({
    send: (msg) => sent.push(msg),
    fetchAgents: async () => sampleAgents,
    focusAgent: async () => true,
  });

  controller.handleMessage({
    event: 'willAppear',
    context: 'ctx-1',
    payload: { settings: {} },
  });

  expect(sent).toHaveLength(1);
  expect(sent[0].event).toBe('setSettings');
  expect(sent[0].payload).toEqual({ slot: 1 });

  await controller.refresh();
  expect(sent).toHaveLength(2);
  expect(sent[1].event).toBe('setImage');
  expect(sent[1].context).toBe('ctx-1');
  expect(sent[1].payload.image.startsWith('data:image/svg+xml;base64,')).toBe(true);

  // Second refresh with identical state should not resend setImage
  await controller.refresh();
  expect(sent).toHaveLength(2);
});

test('keyDown focuses occupied agent and is a no-op on empty slot', async () => {
  const focused = [];
  const controller = createPluginController({
    send: () => {},
    fetchAgents: async () => [
      {
        paneId: 'w4:p1',
        workspaceId: 'w4',
        tabId: 'w4:t1',
        agent: 'claude',
        status: 'RUN',
        focused: false,
        project: 'fastly',
        title: '',
      },
    ],
    focusAgent: async (paneId) => {
      focused.push(paneId);
      return true;
    },
  });

  controller.handleMessage({
    event: 'willAppear',
    context: 'ctx-1',
    payload: { settings: { slot: 1 } },
  });
  controller.handleMessage({
    event: 'willAppear',
    context: 'ctx-2',
    payload: { settings: { slot: 2 } },
  });
  await controller.refresh();

  await controller.handleMessage({ event: 'keyDown', context: 'ctx-1', payload: {} });
  await controller.handleMessage({ event: 'keyDown', context: 'ctx-2', payload: {} });

  expect(focused).toEqual(['w4:p1']);
});

test('didReceiveGlobalSettings switches tile style and re-renders visible slots', async () => {
  const sent = [];
  const controller = createPluginController({
    send: (msg) => sent.push(msg),
    fetchAgents: async () => [
      {
        paneId: 'w1:p1',
        workspaceId: 'w1',
        tabId: 'w1:t1',
        agent: 'omp',
        status: 'DONE',
        focused: false,
        project: 'perf-review',
        title: '',
      },
    ],
    focusAgent: async () => true,
  });

  controller.handleMessage({
    event: 'willAppear',
    context: 'ctx-1',
    payload: { settings: { slot: 1 } },
  });
  await controller.refresh();
  const imagesBefore = sent.filter((m) => m.event === 'setImage');
  expect(imagesBefore).toHaveLength(1);

  await controller.handleMessage({
    event: 'didReceiveGlobalSettings',
    payload: { settings: { style: 'flood' } },
  });
  const imagesAfter = sent.filter((m) => m.event === 'setImage');
  expect(imagesAfter).toHaveLength(2);
  expect(imagesAfter[0].payload.image).not.toBe(imagesAfter[1].payload.image);
});

function decodeDataUri(uri) {
  return Buffer.from(uri.slice('data:image/svg+xml;base64,'.length), 'base64').toString('utf8');
}

test('triage tile focuses top WAIT/ERR agent and renders ALL CLEAR when none need attention', async () => {
  const sent = [];
  const focused = [];
  let currentAgents = [
    { paneId: 'w1:p1', agent: 'omp', status: 'WAIT', focused: false, project: 'alpha', title: '' },
    { paneId: 'w1:p2', agent: 'claude', status: 'ERR', focused: false, project: 'beta', title: '' },
    { paneId: 'w1:p3', agent: 'codex', status: 'RUN', focused: false, project: 'gamma', title: '' },
  ];

  const controller = createPluginController({
    send: (msg) => sent.push(msg),
    fetchAgents: async () => currentAgents,
    focusAgent: async (paneId) => {
      focused.push(paneId);
      return true;
    },
  });

  await controller.handleMessage({
    event: 'willAppear',
    action: 'cc.femto.streamdock.herdr.triage',
    context: 'ctx-triage',
    payload: { settings: {} },
  });
  await controller.refresh();

  const img1 = sent.filter((m) => m.event === 'setImage').at(-1);
  const svg1 = decodeDataUri(img1.payload.image);
  expect(svg1).toContain('alpha');
  expect(svg1).toContain('1/2');

  await controller.handleMessage({ event: 'keyDown', context: 'ctx-triage', payload: {} });
  expect(focused).toEqual(['w1:p1']);

  currentAgents = [
    { paneId: 'w1:p3', agent: 'codex', status: 'RUN', focused: false, project: 'gamma', title: '' },
  ];
  await controller.refresh();
  const img2 = sent.filter((m) => m.event === 'setImage').at(-1);
  expect(decodeDataUri(img2.payload.image)).toContain('ALL CLEAR');

  await controller.handleMessage({ event: 'keyDown', context: 'ctx-triage', payload: {} });
  expect(focused).toEqual(['w1:p1']);
});

test('overflow cycler focuses on short press and advances on double press and long press', async () => {
  vi.useFakeTimers();
  try {
    const sent = [];
    const focused = [];
    const agents = [
      {
        paneId: 'p1',
        agent: 'omp',
        status: 'WAIT',
        focused: false,
        project: 'slot-one',
        title: '',
      },
      {
        paneId: 'p2',
        agent: 'claude',
        status: 'RUN',
        focused: false,
        project: 'extra-a',
        title: '',
      },
      {
        paneId: 'p3',
        agent: 'codex',
        status: 'WAIT',
        focused: false,
        project: 'extra-b',
        title: '',
      },
    ];

    const controller = createPluginController({
      send: (msg) => sent.push(msg),
      fetchAgents: async () => agents,
      focusAgent: async (paneId) => {
        focused.push(paneId);
        return true;
      },
      longPressMs: 400,
      doublePressMs: 250,
    });

    await controller.handleMessage({
      event: 'willAppear',
      action: 'cc.femto.streamdock.herdr.slot',
      context: 'ctx-slot-1',
      payload: { settings: { slot: 1 } },
    });
    await controller.handleMessage({
      event: 'willAppear',
      action: 'cc.femto.streamdock.herdr.overflow',
      context: 'ctx-over',
      payload: { settings: {} },
    });
    await controller.refresh();

    const overflowImages = () =>
      sent.filter((m) => m.event === 'setImage' && m.context === 'ctx-over');

    expect(decodeDataUri(overflowImages().at(-1).payload.image)).toContain('extra-a');
    expect(decodeDataUri(overflowImages().at(-1).payload.image)).toContain('1/2');

    // Short press -> focuses extra-a after doublePressMs
    await controller.handleMessage({ event: 'keyDown', context: 'ctx-over', payload: {} });
    vi.advanceTimersByTime(100);
    await controller.handleMessage({ event: 'keyUp', context: 'ctx-over', payload: {} });
    expect(focused).toEqual([]);
    await vi.advanceTimersByTimeAsync(250);
    expect(focused).toEqual(['p2']);

    // Double press -> advances to extra-b without focusing
    await controller.handleMessage({ event: 'keyDown', context: 'ctx-over', payload: {} });
    vi.advanceTimersByTime(50);
    await controller.handleMessage({ event: 'keyUp', context: 'ctx-over', payload: {} });
    vi.advanceTimersByTime(100);
    await controller.handleMessage({ event: 'keyDown', context: 'ctx-over', payload: {} });
    vi.advanceTimersByTime(50);
    await controller.handleMessage({ event: 'keyUp', context: 'ctx-over', payload: {} });
    await vi.advanceTimersByTimeAsync(300);

    expect(focused).toEqual(['p2']);
    expect(decodeDataUri(overflowImages().at(-1).payload.image)).toContain('extra-b');
    expect(decodeDataUri(overflowImages().at(-1).payload.image)).toContain('2/2');

    // Long press -> wraps back to extra-a without focusing on keyUp
    await controller.handleMessage({ event: 'keyDown', context: 'ctx-over', payload: {} });
    vi.advanceTimersByTime(400);
    await controller.handleMessage({ event: 'keyUp', context: 'ctx-over', payload: {} });
    await vi.advanceTimersByTimeAsync(300);

    expect(focused).toEqual(['p2']);
    expect(decodeDataUri(overflowImages().at(-1).payload.image)).toContain('extra-a');
    expect(decodeDataUri(overflowImages().at(-1).payload.image)).toContain('1/2');
  } finally {
    vi.useRealTimers();
  }
});

test('fleet summary renders status counts and focuses top waiting/error agent on keyDown', async () => {
  const sent = [];
  const focused = [];
  const agents = [
    { paneId: 'p1', agent: 'omp', status: 'RUN', focused: false, project: 'one', title: '' },
    { paneId: 'p2', agent: 'claude', status: 'WAIT', focused: false, project: 'two', title: '' },
    { paneId: 'p3', agent: 'codex', status: 'DONE', focused: false, project: 'three', title: '' },
    { paneId: 'p4', agent: 'gemini', status: 'ERR', focused: false, project: 'four', title: '' },
  ];

  const controller = createPluginController({
    send: (msg) => sent.push(msg),
    fetchAgents: async () => agents,
    focusAgent: async (paneId) => {
      focused.push(paneId);
      return true;
    },
  });

  await controller.handleMessage({
    event: 'willAppear',
    action: 'cc.femto.streamdock.herdr.summary',
    context: 'ctx-sum',
    payload: { settings: {} },
  });
  await controller.refresh();

  const img = sent.filter((m) => m.event === 'setImage' && m.context === 'ctx-sum').at(-1);
  const svg = decodeDataUri(img.payload.image);
  expect(svg).toContain('WAIT');
  expect(svg).toContain('RUN');
  expect(svg).toContain('DONE');
  expect(svg).toContain('ERR');
  expect(svg).toContain('4 AGENTS');

  await controller.handleMessage({ event: 'keyDown', context: 'ctx-sum', payload: {} });
  expect(focused).toEqual(['p2']);
});
