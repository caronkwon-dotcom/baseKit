# 메뉴관리 Tree Grid UI 가이드

## 화면과 공통 기준

시스템관리 > 메뉴관리(`/system/menus`)는 공통코드관리의 PageHeader, SearchPanel, grid-toolbar, ActionButton, BaseKitMessage와 Grid CSS를 재사용한다. AG Grid Community에 평탄화한 계층 행을 전달하는 기존 TreeDataGrid 방식이며 Enterprise Tree Data로 전환하지 않았다.

- 제목 아래 검색영역에 메뉴명/메뉴 KEY 조건과 초기화·조회 버튼을 둔다. 조회는 DB 목록을 다시 읽고 이름/ID 일치 항목과 그 상위 경로를 표시한다.
- Grid 제목·전체/표시/변경 건수는 왼쪽, 추가·삭제·변경취소·저장은 오른쪽에 둔다. 저장은 가장 오른쪽 primary 버튼이다.
- 전체 펼침·전체 접기·형제 순서 보기와 최대 단계 안내는 두 번째 Toolbar 행에 둔다. 형제 순서 보기는 표시 방향만 바꾸며 DB 순서를 저장하지 않는다.
- Alert는 전체 Grid 아래 공통 메시지 영역에 표시한다. 미저장 변경 중 조회/초기화는 재조회와 적용 조건 변경을 차단하고 경고한다.
- 헤더 34px, 행 32px, 왼쪽 변경 상태 아이콘 30px 열과 고정 메뉴명 열을 사용한다. 메뉴명 열과 나머지 업무 열의 너비를 조절할 수 있다.
- 상시 표시하는 입력/선택기는 높이 24px·line-height 18px로 고정하고 셀 중앙에 정렬한다. 일반 입력/선택/스위치 열은 입력 자체가 테두리를 소유하므로 `basekit-editable-cell`을 부여하지 않는다. 커스텀 편집 열만 공통 셀 테두리를 사용하며 실제 입력을 포함하면 `::after`를 제거한다. 사용 여부는 `basekit-grid-switch-cell` 공통 정렬 클래스를 적용하고 내부 wrapper도 셀 높이를 채운다.
- 연결 프로그램은 `KEY · 프로그램명` 텍스트로 표시하며 입력 테두리를 그리지 않는다. 셀 전체 너비를 사용하는 flex 배치로 검색 버튼을 오른쪽에 고정한다. 프로그램 변경은 기존 검색 모달에서 선택하며 직접 입력하지 않는다. 폴더 행은 `-`만 표시하고 삭제 예정 행의 검색은 비활성화한다.
- 상위 메뉴 콤보 열은 표시하지 않는다. 계층의 상위 관계는 트리 들여쓰기로 읽고 기존 부모 KEY·추가/저장 계약은 유지한다. 우클릭 메뉴를 통한 상위 이동은 [검토 아이디어](ideas/menu-tree-context-move.md)이며 현재 기능으로 구현하지 않았다.
- 18px 단계별 들여쓰기·점선 가이드·접기 화살표·폴더/화면 SVG로 계층을 표현한다. 선택/추가/수정/삭제 색과 편집 입력은 기존 공통 Grid 스타일을 사용한다.
- 화면의 남은 높이를 Grid에 배분하고 Grid 내부에서 세로/가로 스크롤한다. 좁은 화면에서는 작업 버튼을 줄바꿈해 우측 정렬한다.

## 파일을 읽는 순서

| 파일 | 역할 |
| --- | --- |
| `frontend/src/pages/CodeManagePage.tsx` | 공통 제목·검색·Toolbar·Alert 배치 기준 |
| `frontend/src/pages/MenuManagePage.tsx` | 조회 조건, 메뉴/프로그램 열, 기존 DB API 저장, 페이지 하단 Alert |
| `frontend/src/components/treeDataGrid/TreeDataGrid.tsx` | 공통 Toolbar, 계층 렌더러, 펼침·접기, 선택·편집·검증·변경 상태 |
| `frontend/src/components/treeDataGrid/treeDataGrid.css` | 계층 아이콘·들여쓰기·작업 도구·좁은 화면 배치 |
| `frontend/src/pages/menuManage.css` | 메뉴 화면의 가용 높이·내부 스크롤, 프로그램 찾기 UI |
| `frontend/src/components/treeDataGrid/treeDataGridModel.ts` | 계층 평탄화, 상위 경로 포함 검색, 형제 정렬, 계층 검증(이번 변경 없음) |
| `frontend/src/components/treeDataGrid/useTreeDataGridState.ts` | 기존 공통 변경 상태 관리(이번 변경 없음) |
| `frontend/tests/menu-manage-selection.test.mjs` | 루트 추가·설정 상속·기존 저장 API 및 조회/초기화·미저장 보호 회귀 확인 |
| `docs/basekit-current-status.md` | 구현 범위와 검증 결과 |

## 다른 화면에서 사용하기

TreeDataGrid의 `title`, `nameHeader`로 제목을 지정한다. 화면이 별도 SearchPanel을 소유하면 적용한 문자열을 `searchQuery`로 전달한다. 이 속성을 생략하면 TreeDataGrid가 내부 공통 SearchPanel을 표시한다. `showValidationSummary={false}`는 소유 화면이 `onChange`의 `issues`를 공통 하단 Alert에 표시할 때 사용한다.

```tsx
<TreeDataGrid
  title="메뉴 목록"
  nameHeader="메뉴명"
  searchQuery={appliedSearch.keyword}
  showValidationSummary={false}
  initialRows={rows}
  fields={fields}
  columns={columns}
  getKey={(row) => row.MENU_KEY}
  onChange={setChange}
  onSave={saveRows}
/>
```

업무 필드는 SCREAMING_SNAKE_CASE로 유지한다. DB/API, 최대 3단계·폴더 부모·순환/중복 검증, 저장 변경 집합 계약은 기존 구현을 따른다. 같은 컴포넌트를 사용하는 개발자가이드 Tree Grid 데모에도 공통 Toolbar와 새 계층 표현이 적용된다. 문서센터는 기존 MD 자동 수집 방식으로 이 문서를 제공한다.

## 검수 순서

1. 메뉴관리에서 제목/검색/Grid 사이 간격, 우측 저장 버튼, 하단 Alert 위치를 공통코드관리와 비교한다.
2. 메뉴명/KEY로 조회하고 초기화해 전체 목록을 확인한다. 하위 항목 검색 시 상위 경로가 함께 보이는지 확인한다.
3. 폴더 접기/펼치기·전체 접기/펼침·형제 순서 보기, 메뉴명 고정 열과 업무 열 너비 조절을 확인한다.
4. 테스트 데이터로 최상위·하위·형제 추가, 편집·취소·검증 오류를 확인한다. 미저장 상태에서 조회해 변경이 유지되는지 확인한다.
5. DB 저장 검수는 승인된 테스트 환경에서 진행한다. 새 UI를 확인하기 위해 운영 메뉴를 추가/삭제하지 않는다.
6. 좁은 화면에서 버튼 줄바꿈과 Grid 내부 스크롤, 하단 Alert가 잘리지 않는지 확인한다.
