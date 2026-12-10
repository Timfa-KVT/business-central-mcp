// A hosted part's rows ride on the host's formId (DataLoaded / RowDelta) and ControlReference.formId
// (`refFormId`) names the part. Every part tree is rooted at `server:`, so two list parts both have a
// repeater at `server:c[0]`. Live (BC NUP, Servicelocatiekaart 11333009): the "Components" subpage came
// back with 0 rows because its rows were applied to the other part.
import { describe, it, expect } from 'vitest';
import { EventDecoder } from '../../src/protocol/event-decoder.js';
import { HANDLER_TYPES } from '../../src/protocol/handler-types.js';
import { PageContextRepository } from '../../src/protocol/page-context-repo.js';
import type { BCEvent } from '../../src/protocol/types.js';

const part = (id: string, caption: string) => ({
  t: 'lf', ServerId: id, IsSubForm: true, IsPart: true, Caption: caption,
  Children: [{ t: 'rc', Columns: [{ t: 'rcc', Caption: 'No.', ColumnBinder: { Name: 'c1' } }] }],
});

function makePage(): PageContextRepository {
  const repo = new PageContextRepository();
  repo.create('pc', 'R');
  const openEvents = [{
    type: 'FormCreated', formId: 'R', isReload: false,
    controlTree: { t: 'lf', ServerId: 'R', PageType: 1, Children: [{ t: 'fhc', Children: [part('L1', 'Entity Features'), part('L2', 'Components')] }] },
  }] as BCEvent[];
  repo.applyToPage('pc', openEvents);
  repo.registerDiscoveredChildForm('pc', { serverId: 'L1', caption: 'Entity Features', controlTree: part('L1', 'Entity Features'), isSubForm: true, isPart: true });
  repo.registerDiscoveredChildForm('pc', { serverId: 'L2', caption: 'Components', controlTree: part('L2', 'Components'), isSubForm: true, isPart: true });
  return repo;
}

const rowsOf = (repo: PageContextRepository, formId: string) => repo.get('pc')!.forms.get(formId)!.rows.get('server:c[0]') ?? [];

describe('rows of a part that shares its repeater path with another part', () => {
  it('decodes ControlReference.formId on DataLoaded and RowDelta', () => {
    const events = new EventDecoder().decode([{
      handlerType: HANDLER_TYPES.LogicalClientChange,
      parameters: ['R', [
        { t: 'DataRefreshChange', ControlReference: { controlPath: 'server:c[0]', formId: 'L2' }, CurrentRowOnly: false, RowChanges: [] },
        { t: 'DataRowInserted', ControlReference: { controlPath: 'server:c[0]', formId: 'L2' }, DataRowInserted: [0, { bookmark: 'b', cells: {} }] },
        { t: 'DataRowRemoved', ControlReference: { controlPath: 'server:c[0]', formId: 'L2' }, Bookmark: 'b' },
      ]],
    }]);
    expect(events.map(e => (e as { refFormId?: string }).refFormId)).toEqual(['L2', 'L2', 'L2']);
  });

  it('applies DataLoaded to the part named by refFormId, not to the first part', () => {
    const repo = makePage();
    repo.applyToPage('pc', [{
      type: 'DataLoaded', formId: 'R', refFormId: 'L2', controlPath: 'server:c[0]', currentRowOnly: false,
      rows: [{ DataRowInserted: [0, { bookmark: 'bk-1', cells: { c1: { stringValue: '10003778' } } }] }],
    } as BCEvent]);
    expect(rowsOf(repo, 'L2').map(r => r.bookmark)).toEqual(['bk-1']);
    expect(rowsOf(repo, 'L1')).toEqual([]);
  });

  it('applies a RowDelta to the part named by refFormId', () => {
    const repo = makePage();
    repo.applyToPage('pc', [{
      type: 'RowDelta', formId: 'R', refFormId: 'L2', controlPath: 'server:c[0]', op: 'insert', bookmark: 'bk-2', index: 0, cells: { c1: { stringValue: '1' } },
    } as BCEvent]);
    expect(rowsOf(repo, 'L2').map(r => r.bookmark)).toEqual(['bk-2']);
    expect(rowsOf(repo, 'L1')).toEqual([]);
  });

  it('without refFormId the old routing is unchanged', () => {
    const repo = makePage();
    repo.applyToPage('pc', [{
      type: 'DataLoaded', formId: 'R', controlPath: 'server:c[0]', currentRowOnly: false,
      rows: [{ DataRowInserted: [0, { bookmark: 'bk-3', cells: {} }] }],
    } as BCEvent]);
    expect(rowsOf(repo, 'L1').map(r => r.bookmark)).toEqual(['bk-3']);
  });
});
