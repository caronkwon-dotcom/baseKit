# 개발자가이드 — 일반조회형·그리드편집형 작성 순서

## 목적과 실행 범위

공통코드관리(`frontend/src/pages/CodeManagePage.tsx`)의 검색·버튼·Grid UI를 재사용해 새 화면을 작성한다. 개발자가이드 > 레이아웃 > **일반조회형 / 그리드편집형**에서 실행한다. 기존 검색 Type 1/2는 검색 단수·고급 조건 예제로 유지한다. 이번 예제는 단일 Grid 배치와 Inline Batch 편집에 집중한다.

데이터는 화면 인스턴스별 메모리 30건이다. DB/API/localStorage를 사용하지 않는다. 편집 저장 후 같은 화면에서 재조회하면 유지되지만, **다른 MDI 화면으로 이동하거나 탭 닫기·새로고침하면 초기화**된다. 현재 Workspace는 활성 화면만 렌더링하므로 탭 표시가 남아 있어도 화면 전환 시 메모리가 폐기된다. 두 샘플 사이에 데이터는 공유하지 않는다. ADMIN 역할은 기존 공통코드 예제와 같은 Frontend 데모 역할이며 운영 인증·인가를 대신하지 않는다.

## 1. 화면 유형과 샘플 선택

### 샘플 화면과 소스를 함께 보는 순서

개발자가이드 > 레이아웃에서 샘플을 열고 제목 옆 책 아이콘을 누른다. 두 레이아웃은 이 **개발 가이드**를 먼저 표시한다. 문서를 보면서 IDE에서 아래 파일을 열고 화면의 동작을 하나씩 실행해 본다. 사용자용 조회/저장 설명은 매뉴얼의 문서 종류를 사용자 매뉴얼로 바꾸면 볼 수 있다.

| 화면에서 실행할 동작 | IDE에서 따라갈 파일·위치 | 확인할 흐름 |
| --- | --- | --- |
| 일반조회형 첫 화면 | LayoutReadOnlyPage.tsx의 return, layoutSample.config.ts의 searchFields/columns | PageHeader → SearchPanel → BaseKitDataGrid 배치와 각 설정의 화면 위치 |
| 검색조건 입력 후 조회 | LayoutReadOnlyPage.tsx의 condition/searchedCondition/useMemo | 입력 상태와 실행한 조건을 분리하고 repository.search 결과를 Grid rows에 전달 |
| 초기화 | SearchPanel.tsx의 reset, Page의 onReset | 초기 검색조건을 입력값과 조회 결과에 함께 반영 |
| 편집형 행추가 | LayoutEditablePage.tsx의 toolbarActions, gridRowState.ts의 addGridRow | 신규 기본값 → grid.add → INSERTED 행 생성 |
| Cell 수정 | LayoutEditablePage.tsx의 editing.onChange, gridRowState.ts의 updateGridRow | 내부 행 ID로 값 수정 → UPDATED 상태와 변경분 생성 |
| 행삭제·변경취소 | LayoutEditablePage.tsx의 REMOVE_ROW/REVERT_CHANGES, gridRowState.ts | 선택 행 삭제 표시·신규 제거·원래 값 복원 |
| 저장 오류와 정상 저장 | LayoutEditablePage.tsx의 save, gridFieldValidation.ts, layoutSample.repository.ts의 save | 필드 검증 → ID 중복 검사 → 변경분 저장 → 마지막 실행 조건으로 재조회 |
| 새 업무 화면 만들기 | 아래 3~8단계 | Page/types/config/repository 작성 → Program/Menu/권한 등록 → 실행 검수 |

위 파일들의 전체 위치는 `frontend/src/features/devGuide/layouts/`, 공통 파일은 `frontend/src/components/common/`와 `frontend/src/components/grid/`다. 먼저 화면을 그대로 실행해 흐름을 확인한 뒤 새 업무 폴더에 복사하고 타입·검색조건·컬럼·repository 순서로 교체한다. 공통 컴포넌트 자체는 복사하지 않는다.

- 참고 파일: `frontend/src/features/devGuide/layouts/LayoutReadOnlyPage.tsx`, `LayoutEditablePage.tsx`.
- 수정 위치: 새 Feature의 Page 컴포넌트와 Program Key.
- 짧은 예제: `DEV_LAYOUT_READ`는 `toolbarActions={[]}`와 편집 미설정, `DEV_LAYOUT_EDIT`는 `editing`과 `toolbarActions`를 설정한다.
- 확인 방법: 조회 화면에는 행 작업 버튼이 없고 편집 화면에는 행추가·행삭제·변경취소·저장이 보여야 한다.

조회만 필요하면 일반조회형을 복사한다. 일괄 저장이 필요하면 그리드편집형을 복사한다. Master/Detail 업무는 이 샘플을 억지로 확장하지 않고 공통코드관리와 [ADR 027](decisions/027-master-detail-multi-grid-layout.md)을 참고한다.

## 2. 참고 파일과 읽는 순서

- 참고 파일: `CodeManagePage.tsx` → `layoutSample.types.ts` → `layoutSample.config.ts` → `layoutSample.repository.ts` → 선택한 Page.
- 수정 위치: 먼저 타입·컬럼·검색을 업무 용어로 교체한 뒤 Page 이벤트를 연결한다.
- 짧은 예제: `SAMPLE_ID` → `ITEM_ID`, `keyword` → `itemKeyword`처럼 데이터 계약과 UI 상태를 구분한다.
- 확인 방법: DB/API/Mock 데이터 필드는 SCREAMING_SNAKE_CASE, UI condition·handler는 camelCase로 유지한다.

공통 동작을 이해할 때는 `SearchPanel.tsx`, `ProgramDataGrid.tsx`, `BaseKitDataGrid.tsx`, `gridRowState.ts`, `gridFieldValidation.ts`, `basekitGrid.css` 순서로 읽는다. 이 파일들은 화면마다 복사하거나 수정하지 않는다.

## 3. 신규 화면 파일 구성

- 참고 파일: `frontend/src/features/devGuide/layouts/`의 다섯 TS/TSX 파일.
- 수정 위치: 업무 Feature 폴더 안에서 Page·types·config·repository를 작성한다.
- 짧은 예제:

```text
features/purchase/items/
  ItemPage.tsx           상태와 이벤트, 공통 컴포넌트 조립
  item.types.ts         조회조건과 Row 계약
  item.config.ts        초기조건, 검색필드, 컬럼
  item.repository.ts    조회·저장 경계
```

- 확인 방법: Page에서 Mock 배열이나 API 응답을 직접 가공하지 않고 repository를 통해 접근한다.

두 레이아웃은 동일 데이터 계약과 컬럼을 비교하므로 config·types·repository를 공유한다. 기존 검색 Type 2는 Page 안에 설정을 두는 방식도 보여준다. 한 화면에서만 쓰는 작은 설정을 반드시 별도 파일로 나눌 필요는 없고, 이번처럼 두 화면이 공유할 때 분리한다. 대규모 seed 데이터가 생기면 mock 파일로 분리한다.

## 4. 제목·검색·버튼·Grid 배치

- 참고 파일: 두 Page의 `return`, `frontend/src/styles.css`의 `standard-grid-*` / `single-grid-workspace`, 공통코드관리의 `PageHeader`와 `SearchPanel`.
- 수정 위치: breadcrumbs, description, Grid title과 workspace 내부 구성.
- 짧은 예제:

```tsx
<section className="page standard-grid-page">
  <PageHeader breadcrumbs={['구매', '품목조회']} description="품목을 조회합니다." />
  <SearchPanel rows={1} fields={searchFields} value={condition}
    initialValue={initialCondition} onValueChange={setCondition}
    onSearch={search} onReset={search} />
  <div className="standard-grid-workspace single-grid-workspace">
    <BaseKitDataGrid programKey="ITEM_LIST" roleCode="ADMIN"
      columns={columns} rows={rows} getRowKey={row => row.ITEM_ID}
      toolbarActions={[]} />
  </div>
</section>
```

- 확인 방법: 검색조건은 4열 기준·우측 조회/초기화, Grid 제목과 건수는 좌측·행 작업은 같은 Toolbar 우측에 배치된다. 편집형 메시지는 필요할 때만 Grid 아래 `grid-message-area`에 표시한다. 검색과 Grid 사이에는 빈 메시지 공간을 예약하지 않는다.

개별 버튼 JSX를 만들지 않는다. `SearchPanel`이 `ActionButton`을 사용하고 `BaseKitDataGrid`가 `ProgramDataGrid` Toolbar를 사용한다. 색상·테두리·선택·편집 상태는 `styles.css`와 `basekitGrid.css`의 공통 토큰을 그대로 따른다. 별도 스킨이나 인라인 색상을 적용하지 않는다. 헤더 34px·행 32px, 최소 편집 영역 180px, 가용 높이 채움과 Grid 내부 스크롤을 사용한다. `single-grid-workspace`는 배치만 담당하고 Grid 외관은 변경하지 않는다. 일반 DataTable의 288~416px 규칙([ADR 025](decisions/025-data-table-grid-layout-standard.md))과 구분해, 공통코드의 가용 높이 방식([ADR 027](decisions/027-master-detail-multi-grid-layout.md))을 단일 Grid에 적용한다.

## 5. 타입·검색조건·컬럼 정의

- 참고 파일: `layoutSample.types.ts`, `layoutSample.config.ts`.
- 수정 위치: Row, Condition, initialCondition, searchFields, columns.
- 짧은 예제:

```ts
interface ItemRow { ITEM_ID: string; ITEM_NAME: string }
const initialCondition = { keyword: '' };
const searchFields = [{ key: 'keyword' as const, label: '품목명' }];
// columns의 각 항목은 DataTableColumn<ItemRow> 계약을 따른다.
const nameColumn = {
  key: 'ITEM_NAME', header: '품목명', flex: 1,
  render: (row: ItemRow) => row.ITEM_NAME,
  fieldDefinition: {
    key: 'ITEM_NAME', label: '품목명', dataType: 'STRING' as const,
    controlType: 'TEXT' as const, displayType: 'TEXT' as const,
    required: true, maxLength: 100,
  },
};
```

- 확인 방법: 초기조건이 모든 검색 key를 포함해야 한다. 필수·길이·숫자·선택값 제약은 fieldDefinition에 선언하며 API/DB 계약과 맞춘다. ID는 `editPolicy: 'insert-only'`로 신규 행에서만 변경한다.

## 6. 조회와 초기화 연결

- 참고 파일: 조회 Page의 condition / searchedCondition / useMemo, 편집 Page의 search, repository.search.
- 수정 위치: 입력 상태와 실행한 검색조건을 구분하고 repository 호출을 연결한다.
- 짧은 예제:

```tsx
const [condition, setCondition] = useState(initialCondition);
const [searchedCondition, setSearchedCondition] = useState(initialCondition);
const rows = useMemo(() => repository.search(searchedCondition), [repository, searchedCondition]);
// SearchPanel: onSearch={setSearchedCondition}, onReset={setSearchedCondition}
```

- 확인 방법: 입력만 바꿔서는 결과가 바뀌지 않고 조회 시 반영된다. 초기화 시 조건과 결과 모두 초기 상태로 돌아온다. 공백·대소문자·0건을 검수한다.

편집형은 미저장 변경을 확인한 뒤 `grid.replace`한다. 취소하면 기존 편집 행을 보존한다. SearchPanel은 초기화 시 입력 상태를 먼저 바꾸지만 실제 적용한 조건은 searchedCondition에 유지되므로 저장 후에는 마지막으로 실행한 조건으로 재조회한다. 실제 API 연결 시 repository를 비동기로 교체하고 loading·오류 처리를 추가한다.

## 7. 편집형 변경 상태·추가·삭제·검증·저장

- 참고 파일: `LayoutEditablePage.tsx`의 grid / save / toolbarActions, 공통 `gridRowState.ts`, `gridFieldValidation.ts`.
- 수정 위치: 신규 기본값, editing.onChange, 저장 payload, 업무별 검증.
- 짧은 예제:

```tsx
const grid = useGridRowState(rowKey);
const issue = findGridValidationIssue(
  [...grid.changeSet.INSERTED, ...grid.changeSet.UPDATED], columns,
);
if (issue) { /* BaseKitMessage로 gridValidationIssueMessage(issue) 표시 후 return */ }
// 검증 후 repository.save(grid.changeSet); 성공 시 grid.replace(재조회 결과)
```

- 확인 방법: 신규는 INSERTED, 수정은 UPDATED, 기존 삭제는 DELETED로 표시된다. 신규 행 삭제는 즉시 제거된다. 선택 후 변경취소하면 신규/수정을 되돌리며, 삭제 취소는 삭제 직전 상태로 복귀한다. 저장 성공 전에는 정상 상태로 확정하지 않는다.

필수·최대 길이·숫자·허용된 선택값은 공통 검증을 재사용한다. 공통 Cell 검증은 잘못된 입력을 거부하고 오류 테두리를 표시한다. 신규 필수값이 비어 있으면 저장 시 메시지로 안내한다. repository는 조회조건 밖의 데이터까지 포함해 trim 후 ID 중복을 검사하고, 실패 시 전체 저장을 적용하지 않는다. 저장은 현재 변경분만 반영해 조회되지 않은 기존 데이터를 보존한다.

공통코드와 같은 `ADD_ROW / REMOVE_ROW / REVERT_CHANGES / SAVE` 순서를 사용한다. 검색·초기화와 MDI 이동·활성 탭 닫기 시 미저장 확인을 수행하고 새로고침은 beforeunload로 보호한다. 단, 저장된 샘플도 화면 전환 시 초기화되는 데모 수명은 그대로다. 서버 저장으로 전환할 때는 인증된 역할·서버 검증·동시 수정 정책을 실제 API와 함께 적용한다.

## 8. Program·Menu·권한 등록

- 참고 파일: `frontend/meta/programs.json`, `menus.json`, `role-program-actions.json`, `frontend/src/config/programRegistry.tsx`, `frontend/src/types/adminShell.ts`.
- 수정 위치: 새 Program·경로·컴포넌트 매핑, Core 키, 메뉴 부모/깊이, ADMIN 샘플 권한.
- 짧은 예제:

```json
{ "ROLE_CODE": "ADMIN", "PROGRAM_KEY": "DEV_LAYOUT_EDIT", "ACTION_CODE": "SAVE", "ALLOW_YN": "Y" }
```

- 확인 방법: Program의 actionCodes와 권한의 ACTION_CODE가 일치해야 Toolbar 버튼이 표시된다. 메뉴는 개발자가이드(1) > 레이아웃(2) > 화면(3)으로 연결하고, 한 Program을 중복 등록하지 않는다. 메뉴에서 실행하고 MDI 탭과 Hash 경로가 일치하는지 확인한다.

이 샘플은 기존 검색 샘플과 같은 명시적 Core 등록을 사용한다. 자동 수집 index.ts의 `program` export 방식과 동시에 등록하면 중복 오류가 난다. Menu는 탐색, Program은 실행·MDI·권한, Action은 내부 행위다([ADR 007](decisions/007-program-action-permission-metadata.md), [ADR 010](decisions/010-program-data-grid-and-actions.md)).

메뉴를 바꾼 뒤 `node scripts/generate-menu-execution-catalog.mjs`를 실행해 서버 실행 카탈로그를 갱신한다. 이 파일은 새 업무 API가 아니다. 기본 STATIC 메뉴에서 즉시 실행할 수 있다. `VITE_SIDEBAR_MENU_SOURCE=DB`를 별도로 사용하는 환경은 DB 메뉴·프로그램 등록도 필요하며, 이 작업은 DB를 변경하지 않는다.

## 9. 실행 및 검수

- 참고 파일: 루트 package.json, frontend/.env.common, 이 문서의 체크리스트.
- 수정 위치: 업무 기능 변경 후 해당 범위 검증과 상태 문서.
- 짧은 예제:

```powershell
npm run dev:common
npm run build
npm run lint
npm run backend:test
npm run test --prefix frontend
git diff --check
```

- 확인 방법: `http://127.0.0.1:5174/baseKit/`에서 개발자가이드 > 레이아웃을 선택한다. 직접 경로는 `#/dev-guide/layouts/read`, `#/dev-guide/layouts/edit`다. 문서센터 > 개발샘플에서 이 문서 제목으로 검색한다. Vite 문서 플러그인이 docs의 MD를 자동 수집하므로 DocumentCenterPage 수정은 필요 없다. MD 내 상대 .md 링크도 기존 문서 뷰어가 처리한다.

## 파일별 책임과 연결

아래 경로는 Repository 루트 기준이다. 신규 화면마다 작성할 파일과 공통 재사용 파일을 구분한다.

| 신규 파일 | 역할·연결 |
| --- | --- |
| frontend/src/features/devGuide/layouts/LayoutReadOnlyPage.tsx | 검색 상태와 조회 결과를 조립. config·repository → 공통 Header/Search/Grid |
| frontend/src/features/devGuide/layouts/LayoutEditablePage.tsx | 행 상태·선택·추가/삭제/취소·검증/저장·이동 보호. config·repository → 공통 Grid/Message |
| frontend/src/features/devGuide/layouts/layoutSample.types.ts | 두 샘플의 Row·검색조건 계약 |
| frontend/src/features/devGuide/layouts/layoutSample.config.ts | 공용 검색조건·컬럼·fieldDefinition·업무 key |
| frontend/src/features/devGuide/layouts/layoutSample.repository.ts | 30건 seed, 화면별 메모리 조회, 변경분 적용과 전체 ID 중복 검증 |
| frontend/tests/layout-sample.test.mjs | 검색·저장 원자성·필터 밖 데이터 보존·인스턴스 격리 회귀 검증 |
| docs/dev-guide-layout-samples.md | 사람이 따라 만드는 순서, 파일 설명, 문서센터 자동 수집 대상 |

| 수정 파일 | 역할·연결 |
| --- | --- |
| frontend/meta/programs.json | 두 Program의 이름·경로·Action·수정 범위 |
| frontend/meta/menus.json | 레이아웃 Folder와 두 화면 메뉴 |
| frontend/meta/role-program-actions.json | 두 샘플의 ADMIN Action 허용 |
| frontend/src/config/programRegistry.tsx | Program Key → 실제 React Page 매핑 |
| frontend/src/types/adminShell.ts | Core Program 키 선언 |
| frontend/src/styles.css | single-grid-workspace의 높이·수축·내부 스크롤 배치. 외관 중복 없음 |
| backend/src/main/resources/menu-execution-catalog.json | 메뉴 소속 실행 허용 목록. 생성 스크립트 산출물 |
| docs/dev-guide-search-sample-type-1.md | 기존 검색 예제와 새 레이아웃 예제의 목적 구분·링크 |
| docs/dev-guide-search-sample-type-2.md | 기존 고급 검색 예제와 새 편집 예제의 목적 구분·링크 |
| docs/basekit-current-status.md | 구현·검증 결과와 제한 및 다음 검수 항목 |

| 수정 없이 재사용할 파일 | 담당 규칙 |
| --- | --- |
| frontend/src/components/common/PageHeader.tsx | Breadcrumb·설명·공통 헤더 |
| frontend/src/components/common/SearchPanel.tsx | 검색 4열·조회/초기화·좁은 폭 배치 |
| frontend/src/components/common/ActionButton.tsx | 버튼 외관·아이콘·접근성 |
| frontend/src/components/common/ProgramDataGrid.tsx | 제목·건수·Toolbar 위치와 Role×Program×Action 노출 |
| frontend/src/components/grid/BaseKitDataGrid.tsx | 공통 AG Grid 테마·행 선택·편집 요청 |
| frontend/src/components/grid/basekitGrid.css | 헤더·행·셀·선택·편집·오류·변경 상태 외관 |
| frontend/src/components/grid/gridRowState.ts | 변경 추적과 BatchChangeSet |
| frontend/src/components/grid/gridFieldValidation.ts | 공통 필드 검증과 사용자 메시지 |
| frontend/src/features/devGuide/documentCenter/DocumentCenterPage.tsx | Vite가 수집한 MD 목록·뷰어·상대 문서 링크 |
| frontend/vite.config.ts | docs 자동 수집과 dev-guide 문서의 개발샘플 분류 |

## 공통코드관리 기준 체크리스트

- [ ] PageHeader와 SearchPanel을 재사용하고 기존 스킨을 별도 덮어쓰지 않는다.
- [ ] 조회/초기화는 검색영역 우측에 있고 Grid 행 작업은 Toolbar 우측이다.
- [ ] 제목·총 건수는 Toolbar 좌측에 있다.
- [ ] BaseKitDataGrid와 basekitGrid.css를 사용해 헤더 34px·행 32px·편집 테두리·선택/변경 색상을 공유한다.
- [ ] 검색과 Grid 사이에 빈 메시지 공간이 없고, 메시지는 발생 시 Grid 아래에 표시된다.
- [ ] Grid는 가용 높이를 사용하고 데이터 30건은 내부 세로 스크롤한다. 좁은 폭은 내부 가로 스크롤한다.
- [ ] 일반조회형은 검색·초기화·0건 조회, 편집형은 추가·수정·삭제·취소·저장·검증을 확인한다.
- [ ] 중복 ID 실패 시 다른 변경이 부분 저장되지 않는다.
- [ ] 다른 메뉴에서 MDI 두 화면을 열고 전환·활성 탭 닫기 시 미저장 확인을 검수한다.
- [ ] 저장·초기화의 샘플 메모리 범위가 화면 안내와 일치한다.
- [ ] 문서센터에서 가이드를 열고 ADR·기존 샘플 가이드 링크를 확인한다.

관련 검색 배치 세부 규약은 [ADR 009](decisions/009-search-panel-layout-and-feature-structure.md), 기존 검색 예제는 [Type 1](dev-guide-search-sample-type-1.md)과 [Type 2](dev-guide-search-sample-type-2.md)를 참고한다. 이 문서는 기존 ADR의 권한이나 운영 API 정책을 변경하지 않는다.
