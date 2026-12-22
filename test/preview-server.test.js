import { expect, test } from 'vitest';
import { isAllowedWorkflowRequest, resolveWorkflowPreset } from '../scripts/preview-server.js';

test('resolveWorkflowPreset only allows fixed server-side workflow IDs', () => {
  expect(resolveWorkflowPreset('split-right')).toEqual({
    kind: 'split',
    direction: 'right',
    command: '',
    focus: true,
  });
  expect(resolveWorkflowPreset('hunk-diff')).toEqual({
    kind: 'split',
    direction: 'right',
    command: 'hunk diff --watch --wrap',
    focus: true,
  });
  expect(resolveWorkflowPreset('new-worktree')).toEqual({
    kind: 'worktree',
    focus: true,
  });
  expect(resolveWorkflowPreset('arbitrary-cmd')).toBeNull();
  expect(resolveWorkflowPreset('')).toBeNull();
});

test('isAllowedWorkflowRequest rejects cross-origin, bad host, or non-JSON requests', () => {
  const port = 4847;
  expect(
    isAllowedWorkflowRequest(
      {
        headers: {
          host: '127.0.0.1:4847',
          origin: 'http://127.0.0.1:4847',
          'content-type': 'application/json',
        },
      },
      port,
    ),
  ).toBe(true);

  expect(
    isAllowedWorkflowRequest(
      {
        headers: {
          host: '127.0.0.1:4847',
          origin: 'https://evil.example',
          'content-type': 'application/json',
        },
      },
      port,
    ),
  ).toBe(false);

  expect(
    isAllowedWorkflowRequest(
      {
        headers: {
          host: '127.0.0.1:4847',
          origin: 'http://127.0.0.1:4847',
          'content-type': 'text/plain',
        },
      },
      port,
    ),
  ).toBe(false);

  expect(
    isAllowedWorkflowRequest(
      {
        headers: {
          host: 'evil.example:4847',
          'content-type': 'application/json',
        },
      },
      port,
    ),
  ).toBe(false);
});
