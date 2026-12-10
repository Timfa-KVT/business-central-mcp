// The tree column of a list (IndentationControls) arrives as `{ type: 'treeNode', children: { <binder>: <cell> } }`
// under the column's own binder name. It used to read as null (live: "Equipment Type Description" on the
// Components subpage of the Servicelocatiekaart, "Equipment Type" in the Equipment Types dialog).
import { describe, it, expect } from 'vitest';
import { mapRowCellKeys } from '../../src/protocol/row-mapping.js';
import type { RepeaterColumn, RepeaterRow } from '../../src/protocol/types.js';

describe('treeNode cells', () => {
  const cols = [
    { controlPath: 'server:c[0]/co[0]', caption: 'Equipment Type Description', type: 'rcc', columnBinderName: 'treenode' },
    { controlPath: 'server:c[0]/co[1]', caption: 'Component No.', type: 'rcc', columnBinderName: 'Component No.' },
  ] as RepeaterColumn[];

  it('uses the value of the child cell under the caption of the tree column', () => {
    const rows = [{ bookmark: 'b1', cells: {
      treenode: { type: 'treeNode', children: { '203618047_c101': { stringValue: 'EPG 250 - 649 KVA', canInvoke: true } }, showExpandCollapse: true },
      'Component No.': { stringValue: '10003778' },
    } }] as RepeaterRow[];
    expect(mapRowCellKeys(rows, cols)).toEqual([{ bookmark: 'b1', cells: { 'Equipment Type Description': 'EPG 250 - 649 KVA', 'Component No.': '10003778' } }]);
  });

  it('an empty tree node stays null and other cells are unchanged', () => {
    const rows = [{ bookmark: 'b1', cells: { treenode: { type: 'treeNode', children: {} }, 'Component No.': '1' } }] as RepeaterRow[];
    expect(mapRowCellKeys(rows, cols)).toEqual([{ bookmark: 'b1', cells: { 'Equipment Type Description': null, 'Component No.': '1' } }]);
  });
});
