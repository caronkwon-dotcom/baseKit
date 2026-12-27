import type { UseYn } from '../../../types';

export interface LayoutSampleRow {
  SAMPLE_ID: string;
  SAMPLE_NAME: string;
  CATEGORY: string;
  SORT_ORDER: number;
  USE_YN: UseYn;
}

export interface LayoutSampleCondition {
  keyword: string;
  category: string;
  useYn: '' | UseYn;
}
