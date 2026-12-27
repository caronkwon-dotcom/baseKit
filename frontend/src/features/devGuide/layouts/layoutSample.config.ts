import type { DataTableColumn, SearchFieldConfig } from '../../../components/common';
import type { LayoutSampleCondition, LayoutSampleRow } from './layoutSample.types';

export const initialCondition: LayoutSampleCondition = { keyword: '', category: '', useYn: '' };
export const searchFields: SearchFieldConfig<LayoutSampleCondition>[] = [
  { key: 'keyword', label: '샘플', placeholder: 'ID / 이름' },
  { key: 'category', label: '분류', controlType: 'select', options: [{ value: '', label: '전체' }, { value: 'COMMON', label: '공통' }, { value: 'BUSINESS', label: '업무' }] },
  { key: 'useYn', label: '사용 여부', controlType: 'select', options: [{ value: '', label: '전체' }, { value: 'Y', label: '사용' }, { value: 'N', label: '미사용' }] },
];

export const columns: DataTableColumn<LayoutSampleRow>[] = [
  { key: 'SAMPLE_ID', header: '샘플 ID', width: 160, editPolicy: 'insert-only', render: row => row.SAMPLE_ID,
    fieldDefinition: { key: 'SAMPLE_ID', label: '샘플 ID', dataType: 'STRING', controlType: 'TEXT', displayType: 'TEXT', required: true, maxLength: 30 } },
  { key: 'SAMPLE_NAME', header: '샘플명', flex: 1, minWidth: 180, render: row => row.SAMPLE_NAME,
    fieldDefinition: { key: 'SAMPLE_NAME', label: '샘플명', dataType: 'STRING', controlType: 'TEXT', displayType: 'TEXT', required: true, maxLength: 100 } },
  { key: 'CATEGORY', header: '분류', width: 120, render: row => row.CATEGORY,
    fieldDefinition: { key: 'CATEGORY', label: '분류', dataType: 'STRING', controlType: 'SELECT', displayType: 'TEXT', required: true, options: [{ value: 'COMMON', label: '공통' }, { value: 'BUSINESS', label: '업무' }] } },
  { key: 'SORT_ORDER', header: '정렬', width: 90, render: row => row.SORT_ORDER,
    fieldDefinition: { key: 'SORT_ORDER', label: '정렬', dataType: 'NUMBER', controlType: 'NUMBER', displayType: 'NUMBER', required: true } },
  { key: 'USE_YN', header: '사용', width: 72, render: row => row.USE_YN,
    fieldDefinition: { key: 'USE_YN', label: '사용', dataType: 'STRING', controlType: 'SWITCH', displayType: 'BOOLEAN', required: true, options: [{ value: 'Y', label: '사용' }, { value: 'N', label: '미사용' }] } },
];

export const rowKey = (row: LayoutSampleRow) => row.SAMPLE_ID;
