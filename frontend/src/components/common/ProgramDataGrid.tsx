import { useMemo, useState } from 'react';
import { COMMON_ACTIONS, type ActionCode } from '../../constants/actionCodes';
import { hasAction, metadataRepository, programByKey } from '../../repositories/metadataRepository';
import type { ProgramKey } from '../../types/adminShell';
import DataTable, { type DataTableColumn, type DataTableProps } from './DataTable';
import type { ReactNode } from 'react';
import ActionButton, { type ActionButtonDisplay, type ActionButtonDisplayMode, type ActionButtonTone } from './ActionButton';
import { useUiPreferences } from '../../preferences/useUiPreferences';
import { canUseGridAction } from './gridActionPermission';

const GRID_ACTION_CODES = [
  COMMON_ACTIONS.CREATE,
  COMMON_ACTIONS.UPDATE,
  COMMON_ACTIONS.DELETE,
  COMMON_ACTIONS.EXCEL_DOWNLOAD,
] as const;

export interface GridMetric {
  label: string;
  value: number;
  tone?: 'default' | 'accent' | 'danger';
}
export interface GridActionContext<T> {
  rows: T[];
  selectedRows: T[];
}

export type GridActionHandlers<T> = Partial<
  Record<ActionCode, (context: GridActionContext<T>) => void>
>;
export interface GridToolbarAction<T> { actionCode: ActionCode; label: string; tone?: ActionButtonTone; disabled?: boolean | ((context: GridActionContext<T>) => boolean); onClick: (context: GridActionContext<T>) => void; }

export interface ProgramDataGridProps<T> {
  renderTable?: (props: DataTableProps<T>) => ReactNode;
  programKey: ProgramKey;
  roleCode: string;
  /** Trusted runtime permission supplied by the owning screen; static metadata remains the default. */
  actionPermission?: (actionCode: ActionCode) => boolean;
  title?: string;
  metrics?: GridMetric[];
  actionHandlers?: GridActionHandlers<T>;
  toolbarActions?: GridToolbarAction<T>[];
  toolbarOptions?: ReactNode;
  toolbarLayout?: 'single-row' | 'two-row';
  buttonDisplay?: ActionButtonDisplay | ActionButtonDisplayMode;
  columns: DataTableColumn<T>[];
  rows: T[];
  getRowKey: (row: T) => string;
  emptyMessage?: string;
  selectable?: boolean;
  scrollSample?: boolean;
  selectedRowKeys?: Set<string>;
  onSelectedRowKeysChange?: (keys: Set<string>) => void;
  onRowClick?: (row: T) => void;
  getRowClassName?: (row: T) => string;
  enabledActions?: ActionCode[];
}

export default function ProgramDataGrid<T>({
  programKey,
  roleCode,
  actionPermission,
  title,
  metrics = [],
  actionHandlers = {},
  toolbarActions,
  toolbarOptions,
  toolbarLayout = 'single-row',
  buttonDisplay,
  columns,
  rows,
  getRowKey,
  emptyMessage,
  selectable = true,
  scrollSample = false,
  enabledActions,
  selectedRowKeys: controlledSelectedRowKeys,
  onSelectedRowKeysChange,
  onRowClick,
  getRowClassName,
  renderTable = (tableProps) => <DataTable {...tableProps} />,
}: ProgramDataGridProps<T>) {
  const { preferences } = useUiPreferences();
  const [internalSelectedRowKeys, setInternalSelectedRowKeys] = useState<Set<string>>(new Set());
  const selectedRowKeys = controlledSelectedRowKeys ?? internalSelectedRowKeys;
  const setSelectedRowKeys = onSelectedRowKeysChange ?? setInternalSelectedRowKeys;
  const program = programByKey[programKey];
  const actionNames = useMemo(
    () => new Map(metadataRepository.getActions().map((action) => [action.actionCode, action.actionName])),
    [],
  );
  const menuName = metadataRepository.getMenuNameByProgram(programKey);
  const resolvedTitle = title ?? `${menuName ?? program.programName} 목록`;
  const canUseAction = (actionCode: ActionCode) =>
    canUseGridAction(actionCode, program.actionCodes, (code) => actionPermission ? actionPermission(code) : hasAction(roleCode, programKey, code));
  const visibleActions = GRID_ACTION_CODES
      .filter((actionCode) => !enabledActions || enabledActions.includes(actionCode))
      .filter(canUseAction);
  const visibleToolbarActions = toolbarActions?.filter((action) => canUseAction(action.actionCode));
  const selectedRows = rows.filter((row) => selectedRowKeys.has(getRowKey(row)));
  const resolvedButtonDisplay = buttonDisplay === 'icon' || buttonDisplay === 'ICON_ONLY'
    ? 'ICON_ONLY'
    : buttonDisplay === 'text' || buttonDisplay === 'ICON_TEXT'
      ? 'ICON_TEXT'
      : preferences.buttonDisplayMode;

  return (
    <section className={scrollSample ? 'program-data-grid scroll-sample' : 'program-data-grid'} aria-label={resolvedTitle}>
      <div className={`grid-toolbar${toolbarLayout === 'two-row' || toolbarOptions ? ' two-row' : ''}`}>
        <div className="grid-heading-group">
          <h2 title={resolvedTitle}>{resolvedTitle}</h2>
          <span className="grid-total">총 <strong>{rows.length}</strong>건</span>
          {metrics.map((metric) => (
            <span key={metric.label} className={`grid-metric ${metric.tone ?? 'default'}`}>
              {metric.label} <strong>{metric.value}</strong>건
            </span>
          ))}
        </div>
        <div className="grid-actions" aria-label="목록 기능">
          {visibleToolbarActions ? visibleToolbarActions.map((action) => {
            const context = { rows, selectedRows };
            const disabled = typeof action.disabled === 'function' ? action.disabled(context) : action.disabled;
            return <ActionButton key={`${action.actionCode}:${action.label}`} actionCode={action.actionCode} label={action.label} tone={action.tone} displayMode={resolvedButtonDisplay} disabled={disabled} onClick={() => action.onClick(context)} />;
          }) : visibleActions.map((actionCode) => {
            const actionName = actionNames.get(actionCode) ?? actionCode;
            const iconOnly = actionCode === COMMON_ACTIONS.EXCEL_DOWNLOAD;
            return (
              <ActionButton key={actionCode} actionCode={actionCode} label={actionName} displayMode={iconOnly ? 'ICON_ONLY' : resolvedButtonDisplay} tone={actionCode === COMMON_ACTIONS.DELETE ? 'danger' : 'default'} onClick={() => actionHandlers[actionCode]?.({ rows, selectedRows })} />
            );
          })}
        </div>
        {(toolbarLayout === 'two-row' || toolbarOptions) && <div className="grid-toolbar-options">{toolbarOptions}</div>}
      </div>
      {renderTable({ columns, rows, getRowKey, emptyMessage, selectedRowKeys: selectable ? selectedRowKeys : undefined, onSelectedRowKeysChange: selectable ? setSelectedRowKeys : undefined, onRowClick, getRowClassName })}
    </section>
  );
}
