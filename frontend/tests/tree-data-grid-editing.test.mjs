import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import ts from 'typescript';

function editingHarness() {
  const slots = []; let cursor = 0; let layoutEffects = [];
  const root = { MENU_KEY: 'ROOT', MENU_NAME: 'Root', PARENT_MENU_KEY: null, MENU_TYPE_CODE: 'FOLDER', SORT_ORDER: 0, __GRID_ROW_ID: 'ROOT' };
  const child = { MENU_KEY: '', MENU_NAME: '', PARENT_MENU_KEY: 'ROOT', MENU_TYPE_CODE: 'PAGE', SORT_ORDER: 1, __GRID_ROW_ID: 'NEW_0' };
  const initialRows = [root, child]; let trackedRows = initialRows;
  const react = {
    useState(initial) { const slot = cursor++; if (!(slot in slots)) slots[slot] = typeof initial === 'function' ? initial() : initial; return [slots[slot], next => { slots[slot] = typeof next === 'function' ? next(slots[slot]) : next; }]; },
    useRef(initial) { const slot = cursor++; if (!(slot in slots)) slots[slot] = { current: initial }; return slots[slot]; },
    useMemo(fn, deps) {
      const slot = cursor++;
      const old = slots[slot];
      if (!old || old.deps.length !== deps.length || deps.some((value, index) => !Object.is(value, old.deps[index]))) slots[slot] = { deps, value: fn() };
      return slots[slot].value;
    },
    useCallback(fn, deps) { return react.useMemo(() => fn, deps); },
    useEffect() {}, useLayoutEffect(fn) { layoutEffects.push(fn); },
  };
  const jsx = (type, props) => ({ type, props });
  const gridComponent = () => null;
  const updateField = (id, field, value) => { trackedRows = trackedRows.map(row => row.__GRID_ROW_ID === id ? { ...row, [field]: value } : row); };
  const updateRow = (id, change) => { trackedRows = trackedRows.map(row => row.__GRID_ROW_ID === id ? { ...row, ...change(row) } : row); };
  const idle = () => {};
  const cache = new Map();
  const load = file => {
    if (cache.has(file)) return cache.get(file);
    const exports = {}; cache.set(file, exports);
    const require = id => {
      if (id === 'react') return react;
      if (id === 'react/jsx-runtime') return { jsx, jsxs: jsx };
      if (id === 'ag-grid-react') return { AgGridReact: gridComponent };
      if (id === 'ag-grid-community') return { AllCommunityModule: {}, themeQuartz: { withParams: () => ({}) } };
      if (id.endsWith('.css')) return {};
      if (id.includes('useTreeDataGridState')) return { useTreeDataGridState: () => ({
        trackedRows, rows: trackedRows, changeSet: { INSERTED: [trackedRows[1]], UPDATED: [], DELETED: [] }, dirty: true,
        getState: id => id === 'NEW_0' ? 'INSERTED' : 'NORMAL', updateField,
        addRow: idle, updateRow, removeRows: idle, cancel: idle, accept: idle,
      }) };
      if (id.includes('gridCellComponents')) return { MetadataSwitch: () => null, RowStateIcon: () => null };
      if (id.includes('/common/')) return { __esModule: true, default: () => null };
      const base = resolve(dirname(file), id);
      const dependency = [base + '.ts', base + '.tsx'].find(existsSync);
      if (!dependency) throw new Error(`Unexpected dependency ${id}`);
      return load(dependency);
    };
    const source = ts.transpileModule(readFileSync(file, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX } }).outputText;
    vm.runInNewContext(source, { exports, require, requestAnimationFrame() {} }, { filename: file });
    return exports;
  };
  const component = load(fileURLToPath(new URL('../src/components/treeDataGrid/TreeDataGrid.tsx', import.meta.url))).default;
  const fields = { idField: 'MENU_KEY', parentIdField: 'PARENT_MENU_KEY', nameField: 'MENU_NAME', nodeTypeField: 'MENU_TYPE_CODE', sortField: 'SORT_ORDER', nodeTypes: ['FOLDER', 'PAGE'] };
  const columns = [{ field: 'MENU_KEY', headerName: 'MENU KEY', editor: 'text' }, { field: 'SORT_ORDER', headerName: '정렬', editor: 'number' }];
  const walk = node => !node || typeof node !== 'object' ? [] : [node, ...[node.props?.children].flat(Infinity).flatMap(walk)];
  const render = () => {
    cursor = 0; layoutEffects = [];
    const result = walk(component({ initialRows, fields, columns, getKey: row => row.MENU_KEY, onRowSelect: () => {} })).find(node => node.type === gridComponent).props;
    layoutEffects.forEach(effect => effect());
    return result;
  };
  const editor = (grid, field) => {
    const column = grid.columnDefs.find(item => item.field === field);
    const row = grid.rowData.find(item => item.__GRID_ROW_ID === 'NEW_0');
    const rendered = column.cellRenderer({ ...column.cellRendererParams, data: row, value: row[field] });
    return { column, input: walk(rendered).find(node => node.type === 'input') };
  };
  return { render, editor };
}

test('new child inputs keep their renderer identity and accumulate Korean, Latin and numeric edits', () => {
  for (const [field, text] of [['MENU_NAME', '신규하위메뉴ABC'], ['MENU_KEY', 'CHILD_123'], ['SORT_ORDER', '123']]) {
    const h = editingHarness(); let grid = h.render();
    const initialColumns = grid.columnDefs;
    const initialDefaults = grid.defaultColDef;
    const initialModules = grid.modules;
    const initialRowId = grid.getRowId;
    const initialSort = grid.postSortRows;
    const initialClick = grid.onRowClicked;
    const renderer = h.editor(grid, field).column.cellRenderer;
    h.editor(grid, field).input.props.onFocus(); grid = h.render();
    const focusedRowClass = grid.getRowClass;
    let value = '';
    for (const letter of text) {
      value += letter;
      const before = h.editor(grid, field);
      before.input.props.onChange({ target: { value } });
      grid = h.render();
      const after = h.editor(grid, field);
      assert.equal(grid.columnDefs, initialColumns, `${field} must not reset column definitions during typing`);
      assert.equal(grid.defaultColDef, initialDefaults, 'default column settings must stay stable');
      assert.equal(grid.modules, initialModules, 'grid modules must stay stable');
      assert.equal(grid.getRowId, initialRowId, 'row identity callback must stay stable');
      assert.equal(grid.postSortRows, initialSort, 'typing must not replace the post-sort callback');
      assert.equal(grid.onRowClicked, initialClick, 'row selection callback must stay stable');
      assert.equal(grid.getRowClass, focusedRowClass, 'typing must not replace row styling callbacks');
      assert.equal(after.column.cellRenderer, renderer, `${field} must not replace its mounted input renderer`);
      assert.equal(after.input.props.value, value);
      assert.equal(grid.rowData.find(row => row.__GRID_ROW_ID === 'NEW_0').PARENT_MENU_KEY, 'ROOT');
    }
  }
});
