import readManual from './defaults/DEV_LAYOUT_READ.USER.md?raw';
import editManual from './defaults/DEV_LAYOUT_EDIT.USER.md?raw';
import codeManual from './defaults/COMMON_CODE_MGMT.USER.md?raw';
import layoutGuide from '../../../../docs/dev-guide-layout-samples.md?raw';
import type { ManualDocument, ManualKind } from './manual.types';

export function defaultManual(program: string, kind: ManualKind): ManualDocument | undefined {
  const layout = program === 'DEV_LAYOUT_READ' || program === 'DEV_LAYOUT_EDIT';
  if (layout) return { PROGRAM_KEY: program, KIND: kind, TITLE: kind === 'DEVELOPER' ? '레이아웃 샘플 작성 가이드' : `${program === 'DEV_LAYOUT_READ' ? '일반조회형' : '그리드편집형'} 사용 매뉴얼`, CONTENT: kind === 'DEVELOPER' ? layoutGuide : program === 'DEV_LAYOUT_READ' ? readManual : editManual, VERSION: '', MODIFIED_AT: '', SOURCE: 'DEFAULT' };
  if (program === 'COMMON_CODE_MGMT' && kind === 'USER') return { PROGRAM_KEY: program, KIND: kind, TITLE: '공통코드관리 사용 매뉴얼', CONTENT: codeManual, VERSION: '', MODIFIED_AT: '', SOURCE: 'DEFAULT' };
  return undefined;
}
