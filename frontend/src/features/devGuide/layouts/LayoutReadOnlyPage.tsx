import { useMemo, useState } from 'react';
import { PageHeader, SearchPanel } from '../../../components/common';
import BaseKitDataGrid from '../../../components/grid/BaseKitDataGrid';
import { columns, initialCondition, rowKey, searchFields } from './layoutSample.config';
import { createLayoutSampleRepository } from './layoutSample.repository';

export default function LayoutReadOnlyPage() {
  const [repository] = useState(createLayoutSampleRepository);
  const [condition, setCondition] = useState(initialCondition);
  const [searchedCondition, setSearchedCondition] = useState(initialCondition);
  const rows = useMemo(() => repository.search(searchedCondition), [repository, searchedCondition]);

  return <section className="page standard-grid-page">
    <PageHeader breadcrumbs={['개발자가이드', '레이아웃', '일반조회형']} description="검색 + 조회 Grid 표준. 화면별 메모리 샘플이며 DB/API와 연결되지 않습니다." />
    <SearchPanel rows={1} fields={searchFields} value={condition} initialValue={initialCondition}
      onValueChange={setCondition} onSearch={setSearchedCondition} onReset={setSearchedCondition} />
    <div className="standard-grid-workspace single-grid-workspace">
      <BaseKitDataGrid programKey="DEV_LAYOUT_READ" roleCode="ADMIN" title="샘플 목록"
        columns={columns} rows={rows} getRowKey={rowKey} toolbarActions={[]} />
    </div>
  </section>;
}
