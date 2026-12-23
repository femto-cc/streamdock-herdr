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
  expect(decodeDataUri(img2.payload.image)).toMatch(/ALL[\s\S]*CLEAR/);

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
  expect(svg).toContain('#F97316');
  expect(svg).toContain('#FACC15');
  expect(svg).toContain('#2DD4BF');
  expect(svg).toContain('#EF4444');
  expect(svg).toContain('>1<');

  await controller.handleMessage({ event: 'keyDown', context: 'ctx-sum', payload: {} });
  expect(focused).toEqual(['p2']);
});

test('split pane tile splits focused pane with cwd and hunk preset, flashing OK then clearing', async () => {
  vi.useFakeTimers();
  try {
    const sent = [];
    const splitCalls = [];
    let snapshotCalls = 0;

    const controller = createPluginController({
      send: (msg) => sent.push(msg),
      fetchSnapshot: async () => {
        snapshotCalls += 1;
        return {
          agents: [],
          focus: {
            paneId: 'w2:p1',
            workspaceId: 'w2',
            tabId: 'w2:t1',
            cwd: '/Users/hpost/Code/streamdock-herdr',
            workspaceLabel: 'streamdock-herdr',
            isGitRepo: true,
          },
        };
      },
      splitPane: async (opts) => {
        splitCalls.push(opts);
        return { ok: true, paneId: 'w2:p9' };
      },
      feedbackMs: 500,
    });

    await controller.handleMessage({
      event: 'willAppear',
      action: 'cc.femto.streamdock.herdr.split',
      context: 'ctx-split',
      payload: { settings: { direction: 'right', preset: 'hunk', focus: true } },
    });
    await controller.refresh();

    const initialImg = sent
      .filter((m) => m.event === 'setImage' && m.context === 'ctx-split')
      .at(-1);
    expect(decodeDataUri(initialImg.payload.image)).toContain('HUNK');

    await controller.handleMessage({ event: 'keyDown', context: 'ctx-split', payload: {} });
    expect(splitCalls).toEqual([
      {
        paneId: 'w2:p1',
        direction: 'right',
        cwd: '/Users/hpost/Code/streamdock-herdr',
        focus: true,
        command: 'hunk diff --watch --wrap',
      },
    ]);
    expect(snapshotCalls).toBe(2);

    const okImg = sent.filter((m) => m.event === 'setImage' && m.context === 'ctx-split').at(-1);
    expect(decodeDataUri(okImg.payload.image)).toContain('OK');

    await vi.advanceTimersByTimeAsync(500);
    const clearedImg = sent
      .filter((m) => m.event === 'setImage' && m.context === 'ctx-split')
      .at(-1);
    expect(decodeDataUri(clearedImg.payload.image)).not.toContain('>OK<');
  } finally {
    vi.useRealTimers();
  }
});

test('split pane tile updates settings via didReceiveSettings and flashes ERR on failure or unfocused state', async () => {
  vi.useFakeTimers();
  try {
    const sent = [];
    let currentFocus = null;

    const controller = createPluginController({
      send: (msg) => sent.push(msg),
      fetchSnapshot: async () => ({ agents: [], focus: currentFocus }),
      splitPane: async () => ({ ok: false, error: 'boom' }),
      feedbackMs: 400,
    });

    await controller.handleMessage({
      event: 'willAppear',
      action: 'cc.femto.streamdock.herdr.split',
      context: 'ctx-split',
      payload: { settings: {} },
    });
    await controller.refresh();

    // Unfocused -> ERR flash
    await controller.handleMessage({ event: 'keyDown', context: 'ctx-split', payload: {} });
    let lastSvg = decodeDataUri(
      sent.filter((m) => m.event === 'setImage' && m.context === 'ctx-split').at(-1).payload.image,
    );
    expect(lastSvg).toContain('ERR');

    // Update settings to down + custom label, focus pane, trigger failing splitPane
    currentFocus = {
      paneId: 'w1:p1',
      workspaceId: 'w1',
      tabId: 'w1:t1',
      cwd: '/tmp',
      workspaceLabel: 'demo',
      isGitRepo: false,
    };
    await controller.refresh();
    await controller.handleMessage({
      event: 'didReceiveSettings',
      action: 'cc.femto.streamdock.herdr.split',
      context: 'ctx-split',
      payload: {
        settings: { direction: 'down', preset: 'custom', command: 'lazygit', label: 'GIT' },
      },
    });
    lastSvg = decodeDataUri(
      sent.filter((m) => m.event === 'setImage' && m.context === 'ctx-split').at(-1).payload.image,
    );
    expect(lastSvg).toContain('GIT');

    await controller.handleMessage({ event: 'keyDown', context: 'ctx-split', payload: {} });
    lastSvg = decodeDataUri(
      sent.filter((m) => m.event === 'setImage' && m.context === 'ctx-split').at(-1).payload.image,
    );
    expect(lastSvg).toContain('ERR');
  } finally {
    vi.useRealTimers();
  }
});

test('new worktree tile renders live current Herdr space and creates worktree on keyDown', async () => {
  vi.useFakeTimers();
  try {
    const sent = [];
    const wtCalls = [];
    let spaceName = 'web-logged-in';
    let spaceId = 'w1';

    const controller = createPluginController({
      send: (msg) => sent.push(msg),
      fetchSnapshot: async () => ({
        agents: [],
        focus: {
          paneId: `${spaceId}:p1`,
          workspaceId: spaceId,
          tabId: `${spaceId}:t1`,
          cwd: `/Users/hpost/Code/${spaceName}`,
          workspaceLabel: spaceName,
          isGitRepo: true,
        },
      }),
      createWorktree: async (opts) => {
        wtCalls.push(opts);
        return { ok: true, workspaceId: 'w99' };
      },
      feedbackMs: 500,
    });

    await controller.handleMessage({
      event: 'willAppear',
      action: 'cc.femto.streamdock.herdr.worktree',
      context: 'ctx-wt',
      payload: { settings: { base: 'main', focus: true } },
    });
    await controller.refresh();

    let svg = decodeDataUri(
      sent.filter((m) => m.event === 'setImage' && m.context === 'ctx-wt').at(-1).payload.image,
    );
    expect(svg).toContain('web');

    // Switch active space and refresh
    spaceName = 'fastly';
    spaceId = 'w4';
    await controller.refresh();
    svg = decodeDataUri(
      sent.filter((m) => m.event === 'setImage' && m.context === 'ctx-wt').at(-1).payload.image,
    );
    expect(svg).toContain('fastly');

    await controller.handleMessage({ event: 'keyDown', context: 'ctx-wt', payload: {} });
    expect(wtCalls).toEqual([
      {
        workspaceId: 'w4',
        cwd: '/Users/hpost/Code/fastly',
        base: 'main',
        command: '',
        focus: true,
        target: 'space',
      },
    ]);

    // Rapid re-press partway through feedbackMs extends the flash past the first deadline
    await vi.advanceTimersByTimeAsync(300);
    await controller.handleMessage({ event: 'keyDown', context: 'ctx-wt', payload: {} });
    await vi.advanceTimersByTimeAsync(300);
    svg = decodeDataUri(
      sent.filter((m) => m.event === 'setImage' && m.context === 'ctx-wt').at(-1).payload.image,
    );
    expect(svg).toContain('>OK<');
    await vi.advanceTimersByTimeAsync(250);
    svg = decodeDataUri(
      sent.filter((m) => m.event === 'setImage' && m.context === 'ctx-wt').at(-1).payload.image,
    );
    expect(svg).not.toContain('>OK<');

    // willDisappear during active feedback cleans up timer without rendering after removal
    await controller.handleMessage({ event: 'keyDown', context: 'ctx-wt', payload: {} });
    const countBeforeDisappear = sent.length;
    await controller.handleMessage({ event: 'willDisappear', context: 'ctx-wt', payload: {} });
    await vi.advanceTimersByTimeAsync(1000);
    expect(sent.length).toBe(countBeforeDisappear);
  } finally {
    vi.useRealTimers();
  }
});

test('workflow tiles ignore duplicate presses while an operation is still in flight', async () => {
  const sent = [];
  let resolveWt;
  let calls = 0;

  const controller = createPluginController({
    send: (msg) => sent.push(msg),
    fetchSnapshot: async () => ({
      agents: [],
      focus: {
        paneId: 'w1:p1',
        workspaceId: 'w1',
        tabId: 'w1:t1',
        cwd: '/tmp/repo',
        workspaceLabel: 'repo',
        isGitRepo: true,
      },
    }),
    createWorktree: () => {
      calls += 1;
      return new Promise((resolve) => {
        resolveWt = resolve;
      });
    },
  });

  await controller.handleMessage({
    event: 'willAppear',
    action: 'cc.femto.streamdock.herdr.worktree',
    context: 'ctx-wt',
    payload: { settings: {} },
  });
  await controller.refresh();

  const first = controller.handleMessage({ event: 'keyDown', context: 'ctx-wt', payload: {} });
  const second = controller.handleMessage({ event: 'keyDown', context: 'ctx-wt', payload: {} });
  expect(calls).toBe(1);

  resolveWt({ ok: true, workspaceId: 'w2' });
  await Promise.all([first, second]);
  expect(calls).toBe(1);
});

test('long pressing Split Pane closes the pane it opened, short tap splits, and refresh prunes closed panes', async () => {
  vi.useFakeTimers();
  try {
    const sent = [];
    const splitCalls = [];
    const closeCalls = [];
    let livePaneIds = ['w2:p1'];

    const controller = createPluginController({
      send: (msg) => sent.push(msg),
      fetchSnapshot: async () => ({
        agents: [],
        paneIds: livePaneIds,
        focus: {
          paneId: 'w2:p1',
          workspaceId: 'w2',
          tabId: 'w2:t1',
          cwd: '/Users/hpost/Code/streamdock-herdr',
          workspaceLabel: 'streamdock-herdr',
          isGitRepo: true,
        },
      }),
      splitPane: async (opts) => {
        splitCalls.push(opts);
        const created = `w2:p${splitCalls.length + 8}`;
        livePaneIds = [...livePaneIds, created];
        return { ok: true, paneId: created };
      },
      closePane: async (paneId) => {
        closeCalls.push(paneId);
        livePaneIds = livePaneIds.filter((id) => id !== paneId);
        return { ok: true };
      },
      longPressMs: 450,
      feedbackMs: 500,
    });

    await controller.handleMessage({
      event: 'willAppear',
      action: 'cc.femto.streamdock.herdr.split',
      context: 'ctx-split',
      payload: { settings: { direction: 'right', preset: 'hunk', focus: true } },
    });
    await controller.refresh();

    // First tap splits immediately (no tracked pane yet) -> opens w2:p9
    await controller.handleMessage({ event: 'keyDown', context: 'ctx-split', payload: {} });
    await controller.handleMessage({ event: 'keyUp', context: 'ctx-split', payload: {} });
    expect(splitCalls).toHaveLength(1);
    expect(closeCalls).toEqual([]);

    // After feedback clears, open-pane indicator dot is rendered on the tile
    await vi.advanceTimersByTimeAsync(500);
    let lastSvg = decodeDataUri(
      sent.filter((m) => m.event === 'setImage' && m.context === 'ctx-split').at(-1).payload.image,
    );
    expect(lastSvg).toContain('cx="126" cy="18"');

    // Long press (>= 450ms) closes w2:p9 without triggering another split
    await controller.handleMessage({ event: 'keyDown', context: 'ctx-split', payload: {} });
    await vi.advanceTimersByTimeAsync(450);
    await controller.handleMessage({ event: 'keyUp', context: 'ctx-split', payload: {} });
    expect(closeCalls).toEqual(['w2:p9']);
    expect(splitCalls).toHaveLength(1);

    // Next tap splits immediately -> opens w2:p10
    await controller.handleMessage({ event: 'keyDown', context: 'ctx-split', payload: {} });
    await controller.handleMessage({ event: 'keyUp', context: 'ctx-split', payload: {} });
    expect(splitCalls).toHaveLength(2);

    // Short tap (< 450ms) while w2:p10 is open still splits on keyUp -> opens w2:p11
    await controller.handleMessage({ event: 'keyDown', context: 'ctx-split', payload: {} });
    await vi.advanceTimersByTimeAsync(150);
    await controller.handleMessage({ event: 'keyUp', context: 'ctx-split', payload: {} });
    expect(splitCalls).toHaveLength(3);
    expect(closeCalls).toEqual(['w2:p9']);

    // Manual close in Herdr prunes tracked pane on refresh and clears the dot
    livePaneIds = ['w2:p1'];
    await vi.advanceTimersByTimeAsync(500);
    await controller.refresh();
    lastSvg = decodeDataUri(
      sent.filter((m) => m.event === 'setImage' && m.context === 'ctx-split').at(-1).payload.image,
    );
    expect(lastSvg).not.toContain('cx="126" cy="18"');
  } finally {
    vi.useRealTimers();
  }
});

test('agent slot flashes twice when transitioning into DONE or WAIT, but not on initial load', async () => {
  vi.useFakeTimers();
  try {
    const sent = [];
    let status = 'WAIT';

    const controller = createPluginController({
      send: (msg) => sent.push(msg),
      fetchAgents: async () => [
        { paneId: 'w1:p1', agent: 'omp', status, focused: false, project: 'herdr', title: '' },
      ],
      flashStepMs: 150,
    });

    await controller.handleMessage({
      event: 'willAppear',
      action: 'cc.femto.streamdock.herdr.slot',
      context: 'ctx-1',
      payload: { settings: { slot: 1 } },
    });

    // Initial refresh in WAIT does NOT flash
    await controller.refresh();
    const initialSvg = decodeDataUri(
      sent.filter((m) => m.event === 'setImage' && m.context === 'ctx-1').at(-1).payload.image,
    );
    expect(initialSvg).not.toContain('fill-opacity="0.72"');

    // Transition WAIT -> RUN -> DONE triggers 2x flash (ON -> OFF -> ON -> OFF)
    status = 'RUN';
    await controller.refresh();
    status = 'DONE';
    await controller.refresh();

    const getLastSvg = () =>
      decodeDataUri(
        sent.filter((m) => m.event === 'setImage' && m.context === 'ctx-1').at(-1).payload.image,
      );

    // Pulse 1 ON
    expect(getLastSvg()).toContain('fill-opacity="0.72"');
    // Pulse 1 OFF
    await vi.advanceTimersByTimeAsync(150);
    expect(getLastSvg()).not.toContain('fill-opacity="0.72"');
    // Pulse 2 ON
    await vi.advanceTimersByTimeAsync(150);
    expect(getLastSvg()).toContain('fill-opacity="0.72"');
    // Pulse 2 OFF
    await vi.advanceTimersByTimeAsync(150);
    expect(getLastSvg()).not.toContain('fill-opacity="0.72"');
  } finally {
    vi.useRealTimers();
  }
});

test('jumbo style advances marquee scroll ticks for long project names and stops when switched away', async () => {
  vi.useFakeTimers();
  try {
    const sent = [];
    const controller = createPluginController({
      send: (msg) => sent.push(msg),
      fetchSnapshot: async () => ({
        agents: [
          {
            paneId: 'w1:p1',
            agent: 'omp',
            status: 'WAIT',
            focused: false,
            project: 'streamdock-herdr',
          },
        ],
        focus: { paneId: 'w1:p1', workspaceId: 'w1', workspaceLabel: 'streamdock-herdr', cwd: '' },
      }),
      marqueeStepMs: 100,
    });

    await controller.handleMessage({
      event: 'willAppear',
      action: 'cc.femto.streamdock.herdr.slot',
      context: 'slot-1',
      payload: { coordinates: { row: 0, column: 0 } },
    });
    await controller.refresh();

    await controller.handleMessage({
      event: 'didReceiveGlobalSettings',
      payload: { settings: { style: 'jumbo' } },
    });
    const countAfterSwitch = sent.filter((m) => m.event === 'setImage').length;

    // Advance past the 10-tick start hold so the marquee moves
    await vi.advanceTimersByTimeAsync(1200);
    const countAfterScroll = sent.filter((m) => m.event === 'setImage').length;
    expect(countAfterScroll).toBeGreaterThan(countAfterSwitch);

    // Switching to herdr with marquee enabled continues scrolling
    await controller.handleMessage({
      event: 'didReceiveGlobalSettings',
      payload: { settings: { style: 'herdr', marquee: true } },
    });
    const countAfterHerdrMarquee = sent.filter((m) => m.event === 'setImage').length;
    await vi.advanceTimersByTimeAsync(1200);
    expect(sent.filter((m) => m.event === 'setImage').length).toBeGreaterThan(
      countAfterHerdrMarquee,
    );

    // Disabling marquee stops marquee updates
    await controller.handleMessage({
      event: 'didReceiveGlobalSettings',
      payload: { settings: { style: 'herdr', marquee: false } },
    });
    const countAfterHerdr = sent.filter((m) => m.event === 'setImage').length;
    await vi.advanceTimersByTimeAsync(1200);
    expect(sent.filter((m) => m.event === 'setImage').length).toBe(countAfterHerdr);
  } finally {
    vi.useRealTimers();
  }
});

test('worktree tile forwards Open In target (space vs tab) to createWorktree', async () => {
  const calls = [];
  const controller = createPluginController({
    send: () => {},
    fetchSnapshot: async () => ({
      agents: [],
      focus: {
        paneId: 'p1',
        workspaceId: 'sp1',
        workspaceLabel: 'streamdock-herdr',
        cwd: '/Users/hpost/Code/streamdock-herdr',
        paneIds: ['p1'],
      },
      backend: 'app',
    }),
    createWorktree: async (opts) => {
      calls.push(opts);
      return { ok: true };
    },
  });

  await controller.handleMessage({
    event: 'willAppear',
    action: 'cc.femto.streamdock.herdr.worktree',
    context: 'wt-1',
    payload: { settings: { target: 'tab', base: 'main', focus: false } },
  });
  await controller.refresh();
  await controller.handleMessage({
    event: 'keyDown',
    action: 'cc.femto.streamdock.herdr.worktree',
    context: 'wt-1',
  });

  expect(calls).toEqual([
    {
      workspaceId: 'sp1',
      cwd: '/Users/hpost/Code/streamdock-herdr',
      base: 'main',
      command: '',
      focus: false,
      target: 'tab',
    },
  ]);
});

test('worktree tile forwards trimmed command from settings to createWorktree', async () => {
  const calls = [];
  const controller = createPluginController({
    send: () => {},
    fetchSnapshot: async () => ({
      agents: [],
      focus: {
        paneId: 'p1',
        workspaceId: 'sp1',
        workspaceLabel: 'streamdock-herdr',
        cwd: '/Users/hpost/Code/streamdock-herdr',
        paneIds: ['p1'],
      },
      backend: 'app',
    }),
    createWorktree: async (opts) => {
      calls.push(opts);
      return { ok: true };
    },
  });

  await controller.handleMessage({
    event: 'willAppear',
    action: 'cc.femto.streamdock.herdr.worktree',
    context: 'wt-cmd',
    payload: { settings: { base: 'main', command: '  omp  ', focus: true, target: 'space' } },
  });
  await controller.refresh();
  await controller.handleMessage({
    event: 'keyDown',
    action: 'cc.femto.streamdock.herdr.worktree',
    context: 'wt-cmd',
  });

  expect(calls).toEqual([
    {
      workspaceId: 'sp1',
      cwd: '/Users/hpost/Code/streamdock-herdr',
      base: 'main',
      command: 'omp',
      focus: true,
      target: 'space',
    },
  ]);
});
