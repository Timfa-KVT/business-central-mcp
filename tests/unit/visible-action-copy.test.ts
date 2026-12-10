// A modal list dialog (live: "Equipment Types", page 11332894, IsModal/IsTaskDialog)
// renders the AL action "Process" twice with the same ControlIdentifier: a hidden
// copy in the invisible CommandBar (server:c[0]/c[0]/c[1]/c[0]) and the visible
// ActionBar button (server:c[3]/c[0]). Invoking the hidden copy did nothing; the
// visible one is what the user clicks.
import { describe, it, expect, vi } from 'vitest';
import { ActionService } from '../../src/services/action-service.js';
import { PageContextRepository } from '../../src/protocol/page-context-repo.js';
import { ok } from '../../src/core/result.js';
import type { BCEvent } from '../../src/protocol/types.js';

const logger = { debug: () => {}, info: () => {}, warn: () => {}, error: () => {} };
const process = (extra: Record<string, unknown>) => ({ t: 'ac', Caption: 'Process', DesignName: 'Process', ControlIdentifier: '00aced1e-042f', ...extra });

function makeService(children: unknown[]) {
  const repo = new PageContextRepository();
  repo.create('pc:1', 'D1');
  repo.applyToPage('pc:1', [{
    type: 'FormCreated', formId: 'D1', isReload: false,
    controlTree: { t: 'lf', ServerId: 'D1', PageType: 9, IsModal: true, Children: children },
  } as BCEvent]);
  const invoke = vi.fn().mockResolvedValue(ok([]));
  return { service: new ActionService({ invoke, invokeSequence: invoke } as any, repo, logger), invoke };
}

const dialogTree = [
  { t: 'gc', Name: 'CommandBar', Visible: false, Children: [
    { t: 'gc', Caption: '&Actions', Visible: false, Children: [
      { t: 'gc', Caption: 'Home', Children: [] },
      { t: 'gc', Caption: 'Page', Visible: false, Children: [process({ Visible: false }), { t: 'ac', Caption: 'Refresh', SystemAction: 30, Visible: false }] },
    ] },
  ] },
  { t: 'rc', Caption: 'Group', Columns: [] },
  { t: 'filc', Caption: 'Sub Entity List' },
  { t: 'gc', Name: 'ActionBar', MappingHint: 'ACTIONBAR', Children: [process({}), { t: 'ac', Caption: 'Close', SystemAction: 350 }] },
];

describe('duplicate action captions', () => {
  it('invokes the visible ActionBar copy, not the hidden CommandBar copy', async () => {
    const { service, invoke } = makeService(dialogTree);
    const res = await service.executeAction('pc:1', 'Process');
    expect(res.ok).toBe(true);
    expect(invoke).toHaveBeenCalledTimes(1);
    expect(invoke.mock.calls[0]![0]).toMatchObject({ type: 'InvokeAction', formId: 'D1', controlPath: 'server:c[3]/c[0]', systemAction: 0 });
  });

  it('keeps the first match when only one copy exists (even if hidden)', async () => {
    const { service, invoke } = makeService([dialogTree[0]]);
    await service.executeAction('pc:1', 'Process');
    expect(invoke.mock.calls[0]![0]).toMatchObject({ controlPath: 'server:c[0]/c[0]/c[1]/c[0]' });
  });
});
