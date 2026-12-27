import type { BatchChangeSet } from '../../../components/grid/gridRowState';
import type { LayoutSampleCondition, LayoutSampleRow } from './layoutSample.types';

const seedRows: LayoutSampleRow[] = Array.from({ length: 30 }, (_, index) => ({
  SAMPLE_ID: `SAMPLE_${String(index + 1).padStart(3, '0')}`,
  SAMPLE_NAME: `${index % 2 === 0 ? '공통' : '업무'} 레이아웃 샘플 ${index + 1}`,
  CATEGORY: index % 2 === 0 ? 'COMMON' : 'BUSINESS',
  SORT_ORDER: index + 1,
  USE_YN: index % 5 === 0 ? 'N' : 'Y',
}));

/** Each mounted page owns its repository. No DB, API or browser storage is used. */
export function createLayoutSampleRepository() {
  let savedRows = structuredClone(seedRows);
  return {
    search(condition: LayoutSampleCondition): LayoutSampleRow[] {
      const keyword = condition.keyword.trim().toLowerCase();
      return structuredClone(savedRows.filter(row =>
        (!keyword || `${row.SAMPLE_ID} ${row.SAMPLE_NAME}`.toLowerCase().includes(keyword)) &&
        (!condition.category || row.CATEGORY === condition.category) &&
        (!condition.useYn || row.USE_YN === condition.useYn),
      ));
    },
    save(changes: BatchChangeSet<LayoutSampleRow>) {
      const removed = new Set(changes.DELETED);
      const updates = new Map(changes.UPDATED.map(row => [row.SAMPLE_ID, row]));
      const next = [
        ...savedRows.filter(row => !removed.has(row.SAMPLE_ID)).map(row => updates.get(row.SAMPLE_ID) ?? row),
        ...changes.INSERTED,
      ].map(row => ({ ...row, SAMPLE_ID: row.SAMPLE_ID.trim(), SAMPLE_NAME: row.SAMPLE_NAME.trim() }));
      const ids = new Set<string>();
      for (const row of next) {
        if (ids.has(row.SAMPLE_ID)) throw new Error(`샘플 ID가 중복되었습니다: ${row.SAMPLE_ID}`);
        ids.add(row.SAMPLE_ID);
      }
      savedRows = structuredClone(next);
    },
  };
}
