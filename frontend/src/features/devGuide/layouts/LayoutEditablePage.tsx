import { useEffect, useState } from 'react';
import { BaseKitMessage, PageHeader, SearchPanel, type BaseKitMessageType } from '../../../components/common';
import BaseKitDataGrid from '../../../components/grid/BaseKitDataGrid';
import { findGridValidationIssue, gridValidationIssueMessage } from '../../../components/grid/gridFieldValidation';
import { useGridRowState } from '../../../components/grid/gridRowState';
import { columns, initialCondition, rowKey, searchFields } from './layoutSample.config';
import { createLayoutSampleRepository } from './layoutSample.repository';
import type { LayoutSampleCondition } from './layoutSample.types';

export default function LayoutEditablePage() {
  const [repository] = useState(createLayoutSampleRepository);
  const [condition, setCondition] = useState(initialCondition);
  const [searchedCondition, setSearchedCondition] = useState(initialCondition);
  const [selected, setSelected] = useState(new Set<string>());
  const [message, setMessage] = useState<{ type: BaseKitMessageType; text: string } | null>(null);
  const grid = useGridRowState(rowKey);
  const { replace } = grid;

  useEffect(() => {
    const timer = window.setTimeout(() => replace(repository.search(initialCondition)), 0);
    return () => window.clearTimeout(timer);
  }, [replace, repository]);

  useEffect(() => {
    const guard = (event: BeforeUnloadEvent) => {
      if (!grid.dirty) return;
      event.preventDefault();
      event.returnValue = '';
    };
    const navigation = (event: Event) => {
      if (grid.dirty && !window.confirm('미저장 변경사항이 사라집니다. 화면을 이동하시겠습니까?')) event.preventDefault();
    };
    window.addEventListener('beforeunload', guard);
    window.addEventListener('basekit:before-program-change', navigation);
    return () => {
      window.removeEventListener('beforeunload', guard);
      window.removeEventListener('basekit:before-program-change', navigation);
    };
  }, [grid.dirty]);

  const search = (next: LayoutSampleCondition) => {
    if (grid.dirty && !window.confirm('미저장 변경사항이 사라집니다. 계속하시겠습니까?')) return;
    setCondition(next);
    setSearchedCondition(next);
    grid.replace(repository.search(next));
    setSelected(new Set());
    setMessage({ type: 'info', text: '조회가 완료되었습니다.' });
  };

  const save = () => {
    const issue = findGridValidationIssue([...grid.changeSet.INSERTED, ...grid.changeSet.UPDATED], columns);
    if (issue) { setMessage({ type: 'warn', text: gridValidationIssueMessage(issue) }); return; }
    try {
      repository.save(grid.changeSet);
      grid.replace(repository.search(searchedCondition));
      setSelected(new Set());
      setMessage({ type: 'info', text: '이 화면의 메모리에 저장했습니다. 화면 이동·탭 닫기·새로고침 시 초기 데이터로 돌아갑니다.' });
    } catch (error) {
      setMessage({ type: 'error', text: error instanceof Error ? error.message : '저장하지 못했습니다.' });
    }
  };

  return <section className="page standard-grid-page">
    <PageHeader breadcrumbs={['개발자가이드', '레이아웃', '그리드편집형']} description="검색 + Inline Batch 편집 Grid 표준. 저장은 화면 메모리에만 반영되며 화면 이동·탭 닫기·새로고침 시 초기화됩니다." />
    <SearchPanel rows={1} fields={searchFields} value={condition} initialValue={initialCondition}
      onValueChange={setCondition} onSearch={search} onReset={search} />
    <div className="standard-grid-workspace single-grid-workspace">
      <BaseKitDataGrid programKey="DEV_LAYOUT_EDIT" roleCode="ADMIN" title="샘플 편집 목록"
        columns={columns} rows={grid.rows} getRowKey={row => row.__GRID_ROW_ID} getRowState={grid.getState}
        selectedRowKeys={selected} onSelectedRowKeysChange={setSelected}
        editing={{ keys: columns.map(column => column.key), onChange: (row, key, value) => grid.update(row.__GRID_ROW_ID, current => ({ ...current, [key]: key === 'SORT_ORDER' && value !== '' ? Number(value) : value })) }}
        toolbarActions={[
          { actionCode: 'ADD_ROW', label: '행추가', onClick: () => grid.add({ SAMPLE_ID: '', SAMPLE_NAME: '', CATEGORY: 'COMMON', SORT_ORDER: 0, USE_YN: 'Y' }) },
          { actionCode: 'REMOVE_ROW', label: '행삭제', tone: 'danger', disabled: !selected.size, onClick: () => { grid.remove(selected); setSelected(new Set()); } },
          { actionCode: 'REVERT_CHANGES', label: '변경취소', disabled: !grid.hasChanges(selected), onClick: () => { grid.revert(selected); setSelected(new Set()); } },
          { actionCode: 'SAVE', label: '저장', tone: 'primary', disabled: !grid.dirty, onClick: save },
        ]} />
      {message && <div className="grid-message-area"><BaseKitMessage type={message.type} message={message.text} /></div>}
    </div>
  </section>;
}
