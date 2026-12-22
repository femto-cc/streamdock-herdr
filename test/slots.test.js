import { expect, test } from 'vitest';
import { createSlotManager } from '../cc.femto.streamdock.herdr.sdPlugin/plugin/slots.js';

test('auto-assigns sequential 1-based slots when settings have no slot', () => {
  const mgr = createSlotManager();
  expect(mgr.register('ctx-a', {})).toEqual({ slot: 1, reassigned: true });
  expect(mgr.register('ctx-b', {})).toEqual({ slot: 2, reassigned: true });
  expect(mgr.register('ctx-c', {})).toEqual({ slot: 3, reassigned: true });
});

test('preserves valid persisted slot when unused', () => {
  const mgr = createSlotManager();
  expect(mgr.register('ctx-a', { slot: 4 })).toEqual({ slot: 4, reassigned: false });
  expect(mgr.getSlot('ctx-a')).toBe(4);
});

test('self-heals duplicate slot collisions from copy-pasted keys', () => {
  const mgr = createSlotManager();
  expect(mgr.register('ctx-a', { slot: 2 })).toEqual({ slot: 2, reassigned: false });
  expect(mgr.register('ctx-b', { slot: 2 })).toEqual({ slot: 1, reassigned: true });
  expect(mgr.register('ctx-c', { slot: 2 })).toEqual({ slot: 3, reassigned: true });
});

test('unregister frees slot for subsequent registrations', () => {
  const mgr = createSlotManager();
  mgr.register('ctx-a', { slot: 1 });
  mgr.register('ctx-b', { slot: 2 });
  mgr.unregister('ctx-a');
  expect(mgr.register('ctx-c', {})).toEqual({ slot: 1, reassigned: true });
});

test('resolveAgent maps 1-based slot to sorted agent list or null', () => {
  const mgr = createSlotManager();
  mgr.register('ctx-a', { slot: 1 });
  mgr.register('ctx-b', { slot: 3 });

  const agents = [{ paneId: 'w1:p1' }, { paneId: 'w2:p1' }];
  expect(mgr.resolveAgent('ctx-a', agents)).toEqual({ paneId: 'w1:p1' });
  expect(mgr.resolveAgent('ctx-b', agents)).toBeNull();
});
