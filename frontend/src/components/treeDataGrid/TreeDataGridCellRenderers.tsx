import type { ReactNode } from 'react';
import type { ICellRendererParams } from 'ag-grid-community';
import { RowStateIcon } from '../grid/gridCellComponents';
import type { GridRowState } from '../grid/gridRowState';
import type { TreeDataGridColumn } from './TreeDataGrid';
import type { TreeDataGridFields } from './treeDataGridModel';

export type TreeViewRow<T> = T & {
  __GRID_ROW_ID: string;
  __TREE_ID: string;
  __TREE_NODE_ID: string;
  __TREE_DEPTH: number;
  __TREE_HAS_CHILDREN: boolean;
  __TREE_EXPANDED: boolean;
  __TREE_ORDER: number;
  __TREE_STATE: string;
};

type RenderField<T extends Record<string, unknown>> = (column: TreeDataGridColumn<T>, row: TreeViewRow<T>, value: unknown) => ReactNode;

// Keep component identities stable across row updates so React preserves focused inputs.
export function TreeStateCellRenderer<T>(params: ICellRendererParams<TreeViewRow<T>>) {
  const status = params.data?.__TREE_STATE as GridRowState | undefined;
  return status && status !== 'NORMAL' ? <RowStateIcon state={status} /> : null;
}

export function TreeFieldCellRenderer<T extends Record<string, unknown>>(params: ICellRendererParams<TreeViewRow<T>> & {
  column: TreeDataGridColumn<T>;
  renderField: RenderField<T>;
}) {
  return params.data ? params.renderField(params.column, params.data, params.value) : null;
}

export function TreeNameCellRenderer<T extends Record<string, unknown>>(params: ICellRendererParams<TreeViewRow<T>> & {
  fields: TreeDataGridFields;
  nameHeader: string;
  renderField: RenderField<T>;
  onToggle: (id: string) => void;
}) {
  const row = params.data;
  if (!row) return params.value;
  const { fields, nameHeader } = params;
  const type = String(row[fields.nodeTypeField]);
  const nameColumn: TreeDataGridColumn<T> = { field: fields.nameField as keyof T & string, headerName: nameHeader, editor: 'text' };
  return <div className="tree-grid-name-cell">
    <span className="tree-grid-indent" aria-hidden="true">{Array.from({ length: row.__TREE_DEPTH - 1 }, (_, depth) => <span key={depth} />)}</span>
    {row.__TREE_HAS_CHILDREN ? <button type="button" className={`tree-grid-expander${row.__TREE_EXPANDED ? ' expanded' : ''}`} aria-label={`${row.__TREE_EXPANDED ? '접기' : '펼치기'} ${String(row[fields.nameField])}`} aria-expanded={row.__TREE_EXPANDED} onClick={(event) => { event.stopPropagation(); params.onToggle(row.__TREE_NODE_ID); }}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 5 7 7-7 7" /></svg></button> : <span className="tree-grid-expander-placeholder" />}
    <span className={`tree-grid-node-icon ${type === 'FOLDER' ? 'folder' : 'leaf'}`} role="img" aria-label={type === 'FOLDER' ? '폴더' : '화면'}><svg viewBox="0 0 24 24" aria-hidden="true">{type === 'FOLDER' ? <path d={row.__TREE_EXPANDED ? 'M3 8V5h7l2 3h9M3 8h18l-3 12H3z' : 'M3 6h7l2 3h9v11H3z'} /> : <path d="M5 3h9l5 5v13H5zM14 3v6h5M8 13h8M8 17h6" />}</svg></span>
    {params.renderField(nameColumn, row, params.value)}
  </div>;
}
