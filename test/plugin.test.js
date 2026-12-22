import { expect, test } from 'vitest';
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
