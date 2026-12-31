# BaseKit 현재 상태와 WBS

## Top 실제 계정·로그아웃 통합과 인증 프록시 누락 보정 (2026-12-31)

- 사용자 검수에서 페이지 옆 로그인과 Top의 데모 admin 표시가 달랐고, bootstrap 실행 후에도 로그인이 일반 오류로 실패했다. 원인은 Vite 프록시에 `/api/auth`가 없어서 세션 조회/로그인 요청이 백엔드로 전달되지 않는 결함이었다. `/api/core`와 같은 환경별 backendUrl에 `/api/auth`를 추가했다. COMMON 5174→8081, dev-pm 5173→8080의 기존 포트 기준은 유지하며 다른 서버로 자동 우회하지 않는다.
- AccountProvider/accountContext를 앱 루트에 연결했다. Top Header와 독립 창은 공통 AccountControls로 실제 사용자명/ID와 클릭 로그아웃을 제공하고, 열쇠 버튼에서 본인 비밀번호를 변경한다. 기존 PM 검수/admin 고정 표시 및 UserManagePage 안의 중복 로그인·로그아웃·비밀번호 변경 UI를 제거했다. 사용자관리 CRUD와 초기화 기능은 유지하며 동일 세션을 구독한다. 로그인 완료 시 메뉴권한을 자동 부여하는 처리는 추가하지 않았다.
- 로그아웃/사용자 변경 시 User Grid를 즉시 숨기고 요청 버전으로 이전 조회 응답의 재표시를 차단한다. API 401은 공통 세션 갱신으로 전달한다. 프록시 HTML/404, 백엔드 502/503/504, 네트워크 실패를 구분해 메시지를 표시하며 실제 비밀번호/토큰을 오류에 포함하지 않는다. 기존 인증 API·DB·V33 migration은 변경하지 않았다.
- 변경 파일: frontend/vite.config.ts(인증 프록시), main.tsx(공통 provider), components/Header.tsx 및 layouts/standalone/StandaloneShell.tsx(Top 계정), features/auth/AccountProvider.tsx·accountContext.ts·AccountControls.tsx(신규 공통 세션/폼/계정 컨트롤), pages/UserManagePage.tsx(세션 공유/중복 UI 제거/조회 취소), services/accountApi.ts(오류 분류/만료 알림), styles.css(계정 버튼 정렬/긴 이름 생략). account-api.test.mjs 확장 및 auth-proxy.test.mjs/shell-account.test.mjs를 추가했고 ADR 046·사용자관리 가이드/기본 매뉴얼도 일치시켰다.
- 검증: Frontend 259 pass, Backend 전체 183건 중 164 pass·19 skip·실패/오류 0. build/lint/diff check 통과. 실제 Vite 서버와 별도 검수 HTTP 백엔드로 session/login/logout 경로·쿠키·CSRF 헤더·form 전달을 검증했다. 컴포넌트 회귀에서는 Top 실제 사용자/로그아웃, 강제 변경, 세션 만료 재조회, 늦은 응답 무시와 로그아웃 즉시 Grid 숨김을 확인했다. 이는 사용자 실계정 인증 성공과 구분한다.
- 실브라우저에서 기존 5174 페이지의 오래된 데모 admin과 Failed to fetch를 확인했다. 새로고침에서는 연결 거부가 발생했다. COMMON Vite를 별도 기동해 ready까지 확인했으나 브라우저 환경에서는 재접속되지 않아 실화면 보정/실계정 로그인·로그아웃 검수 성공으로 표시하지 않는다. 해당 검수용 프로세스는 종료했다. 실제 비밀번호 입력·변경, 잠금 해제·DB 계정 재생성은 하지 않았다.
- 기준 ai-common dd0d975625d87706a31fc8fe238c3d8716ff3933. 기존 사용자 AGENTS.md·개인 workspace는 보존한다. 이전 기능은 PR #78 / dev-pm 27503070a2b2efcc435f9c6600482e343d0e2d55로 통합된 것을 확인했고 로컬 COMMON도 dd0d975까지 정리된 상태다. 이번 보정은 앞서 승인한 사용자관리 게시·dev-pm에서 검수하는 흐름으로 후속 게시하며 원격 결과와 로컬 Git 쓰기 제한은 PR/완료 보고에서 구분한다. workroom CURRENT는 과거 recovery 작업이므로 현재 사용자 지시와 구분하고, 쓰기 권한 밖인 workroom을 임의 다른 경로에 대신 만들지 않는다.
- 다음 검수: 보정본으로 사용자 PC의 프런트 서버를 재시작한다. dev-pm은 5173/8080, COMMON은 5174/8081로 맞춘 후 Top 로그인→실제 ID 표시→ID 클릭 로그아웃→사용자 목록 즉시 숨김→재로그인·본인 비밀번호 변경을 확인한다. `/api/auth/session`의 JSON 응답 확인 전 계정이나 비밀번호를 다시 초기화하지 않는다.

## 사용자관리·계정 DB·서버 세션 (2026-12-31, 로컬 구현 / PostgreSQL 적용 대기)

- 통합 승인 갱신: 사용자가 사용자관리와 앞선 트리 수정의 ai-common 게시 및 dev-pm 병합 후 검수를 지시했다. 이전 로컬 전용/트리 실화면 검수 전 병합 보류 지시 대신 이 승인을 적용한다. AGENTS.md·개인 workspace는 게시 대상에서 제외한다. 로컬 Git index.lock 쓰기는 계속 거부돼 GitHub 연결 도구로 작업 branch에 게시하고 기존 PR #78로 통합하며, 원격 성공과 로컬 HEAD/index 미동기화를 별도로 보고한다. PostgreSQL 적용 및 실서버 검수 대기는 유지한다.

- 사용자 승인: 공통 표준의 사용자관리와 DB 생성, 회원가입 없는 로그인/서버 세션, 최초 관리자 환경변수 생성. 추가 결정은 시스템 관리자도 업무 메뉴·프로그램 권한을 별도로 부여받는 것이다. SYSTEM_ADMIN_YN과 BSYUSERROLE을 분리했고 bootstrap은 Role/Program/ButtonGroup 허용을 자동 생성하지 않는다. 기존 정적 ADMIN 시드/데모 메뉴는 유지했으며 전체 권한 적용 완료로 표시하지 않는다.
- Mock UserManagePage를 DB API 기반 읽기 Grid + 공통 등록/수정 FormModal로 교체했다. 검색/초기화, 복수 역할, 변경주기, 오류/잠금 상태, 비밀번호 초기화, 잠금 해제, 강제 로그아웃과 로그인/본인 비밀번호 변경을 제공한다. PageHeader/SearchPanel/BaseKitDataGrid/ActionButton/BaseKitMessage와 기존 standard-grid/single-grid CSS를 재사용하며 화면 전용 CSS를 추가하지 않았다. Grid 타이틀/건수 좌측, 버튼 우측, Alert 하단 공통 영역이다.
- V33은 BSYUSER/BSYUSERROLE/BSYUSERAUDIT와 관리자 동시 변경 보호용 BSYUSERGUARD를 생성한다. LOGIN_ID 정규화/고유성·논리 삭제 후 재사용 금지, 개인정보 컬럼 COMMENT를 정의했다. 기존 메뉴/프로그램 DB 시드나 소유권을 변경하지 않는다. `basekit` 소유자 확인 쿼리는 가이드에 포함했다.
- Spring Security + Bouncy Castle Argon2id, 서버 HttpSession(유휴 30분/쿠키 전용/HttpOnly/SameSite/운영 Secure), 로그인 세션 ID 회전, CSRF, 초기 비밀번호 변경, 오류 5회 잠금, 버전 기반 기존 세션 거절을 구현했다. 사용자/인증/역할 API만 새 정책을 적용하며 다른 기존 엔드포인트/Principal 계약을 변경하지 않는다. 사용자관리의 관리자 자격 검사는 이번 계정관리 범위이고 `ROLE × PROGRAM × ACTION_CODE` 전체 집행/DB 메뉴 필터링은 다음 단계다. 역할 API는 로그인한 시스템 관리자만 사용하며 roleApi도 CSRF 요청으로 연결했다.
- 마지막 사용 가능한 시스템 관리자 삭제·미사용·자격 해제 차단, 계정 보안 이벤트 기록, 미사용 Role 기존 배정 보존을 검증했다. 개인정보 열람 로그·실제 마스킹은 미구현이며 분류 정의만 완료했다. RESET/UNLOCK은 구분하며 초기화가 잠금을 자동 해제하지 않는다.
- 문서: [ADR 046](decisions/046-user-accounts-and-server-sessions.md), [사용자관리 개발·운영 가이드](dev-guide-user-management.md)에 파일별 설명·개인정보 정의·실행/소유자/검수 순서와 단계 경계를 기록했다. USER_MGMT 기본 사용/개발 MD를 아이콘의 기존 defaultManuals 등록 방식에 연결했다. 기존 매뉴얼 서버 권한을 우회하지 않으며 문서센터는 docs를 자동 수집한다.
- 검증: 전체 backend:test 183건 중 164 pass/19 skip/실패·오류 0, Frontend 250 pass, build/lint/diff check 통과. 보안 추가에 따른 기존 MVC 단독 테스트 3개의 자동 기본 필터 영향을 분리했고, 사용자 보안은 실제 앱 SecurityFilterChain을 통과하는 통합 테스트 12건으로 검증한다. 마지막 guard 변경 후 UserAccountIntegrationTest 12건 + DocumentNumberMigrationTest 1건, 합계 13건 표적 회귀도 통과했고 V33 H2 전체 migration·단일 guard 행 생성을 확인했다. 문서 연결 후 최종 build/lint 및 Frontend 250건도 재통과했다. 기존 xlsx/bundle 크기 경고는 유지된다.
- 실제 UI: 5174 `/baseKit/#/system/users`에서 새 사용자 목록/검색/Grid/하단 메시지 및 로그인 팝업을 열어 확인했다. 새 인증 API를 제공하는 실서버 로그인은 확인하지 못했다. PostgreSQL 127.0.0.1:5432 접속은 3초 timeout으로 소유자/적용 여부 확인 불가였으며 실제 PostgreSQL DB 생성 완료로 보고하지 않는다. 관리자 환경변수 설정 후 COMMON 8081 재기동과 V33/소유자 조회, 최초 비밀번호 변경/재로그인/계정 조치 실화면 검수가 필요하다.
- 작업 기준: C:\dev\baseKit-work\common / ai-common / HEAD efb92c123897b267a67b8fd54590f3b1b7432a96. 기존 AGENTS.md와 개인 workspace 변경을 보존했다. fetch는 공유 FETCH_HEAD 쓰기 거부로 실패했고 작업 branch 동기화/commit/push/PR/merge는 수행하지 않았다. GitHub 비교에서 dev-pm과 공통 merge-base ea9107289ef741d04af68ac94d3826754554e2fe 이후 이력 차이를 확인했으며 이번 신규 기능을 dev-pm 반영으로 표시하지 않는다.
- workroom CURRENT.md는 과거 BK-COMMON-RECOVERY-001을 가리켜 현재 채팅의 사용자관리 승인과 구분했다. 지정 workroom은 쓰기 허용 경로 밖이므로 task/report를 임의 다른 경로에 생성하지 않았다. 제품 문서는 승인된 정책과 구현 현황이며 미승인 workroom 설계서를 제품에 옮긴 것이 아니다.
- 다음 작업: 가이드 1절대로 사용자 PC에서 DB 소유자를 점검하고 bootstrap 환경변수로 COMMON 서버를 재기동한다. 실서버 최초 로그인/비밀번호 변경/계정 CRUD/초기화/잠금/강제 로그아웃을 검수한 뒤 별도 승인 범위에서 DB 메뉴·프로그램·Action 권한을 연결한다. SD-lite 작업은 이번 범위에 포함하지 않았다.

## Tree Grid 포커스 이탈 재현·열 정의 안정화 (2026-12-28, 실화면 검증 대기)

- 사용자 재검수에서 기존 문제가 지속됐다. 5174 메뉴관리에서 시스템관리 하위 행을 추가하고 pressSequentially('abc')를 수행한 결과 값은 a, document.activeElement는 INPUT이 아닌 DIV로 바뀌는 것을 실제 재현했다. 각 검수용 행은 변경취소했고 서버 저장은 하지 않았다. 이전 PR #77의 렌더러 식별자 검사만으로 포커스 보존을 보장할 수 없었다.
- 설치된 AG Grid의 defaultColDef 변경 리스너가 열 정의를 재생성하는 경로를 확인했다. TreeDataGrid.tsx의 columnDefs가 getState/소유 화면의 inline 선택 콜백 변경을 따라 재생성되고 defaultColDef 객체/modules 배열도 매 렌더마다 새로 생성되는 구조를 보강했다.
- 편집 가능 여부는 렌더링 행의 __TREE_STATE에서 읽는다. 소유 화면의 최신 선택 콜백은 layout effect로 ref에 반영하고 고정된 선택 핸들러에서 호출한다. 기본 열 설정/modules는 외부 상수로, 행 ID/정렬/행 클릭/행 스타일/기동 콜백도 안정된 참조로 전달한다. 입력의 즉시 변경 상태 반영·저장·취소·계층 동작은 유지한다.
- tree-data-grid-editing.test.mjs의 React 모사를 실제 의존성 비교 방식으로 보강했다. 부모가 매 렌더마다 새 onRowSelect를 전달하고 상태 콜백이 바뀌어도 타이핑 중 columnDefs/defaultColDef/modules/행 ID/정렬/선택/스타일 콜백과 렌더러 참조가 유지되는지 검사한다. menu-manage-selection.test.mjs 및 개발 가이드도 갱신했다. 제품 변경 파일은 위 3개 코드/테스트와 가이드·이 현황 문서 5개다.
- 검증: build/lint/git diff --check 통과, Frontend 246 pass, Backend 171건 중 152 pass·19 skip·실패/오류 0(기존 Byte Buddy agent 선로드). 실행 중인 5174 재검수에서는 여전히 증상이 보였다. 소스에 임시 DOM 진단 표식을 추가하고 새로고침해도 표식이 없는 것을 확인해 실행 서버가 새 소스를 제공하지 않는 상태를 구분했다. 표식은 확인 직후 제거했다. 별도 최종 빌드 preview 5185는 기동됐으나 브라우저 접속 시간 초과로 실화면 검증이 막혔으며 해당 임시 프로세스는 종료했다. COMMON 개발 서버 재시작과 새 소스 적용 후 검수가 필요하며 수정 후 포커스 보존 성공으로 표시하지 않는다.
- 기존 승인 범위로 ai-common에 보강 커밋과 PR을 게시하되, 이번에는 최신 소스가 실제 5174에 반영된 후 연속 입력/포커스 확인 전 dev-pm 병합을 보류한다. 로컬 index.lock/FETCH_HEAD 쓰기가 거부되므로 사용자 PC에서 작업 파일을 보존하는 검증용 Git 정리 명령 실행이 필요하다. 기준 로컬/원격 ai-common ea9107289ef741d04af68ac94d3826754554e2fe이며 AGENTS.md·개인 workspace는 보존한다.

## 메뉴 연속 입력·프로그램 컬럼 분리·폰트 및 정렬 확인 (2026-12-28)

- 하위 추가 후 한 글자만 입력되는 원인: 행 상태/선택 콜백이 바뀔 때 columnDefs 안의 익명 cellRenderer 함수도 바뀌었다. AG Grid React가 서로 다른 컴포넌트로 처리할 수 있는 구조를 확인하고 TreeDataGridCellRenderers.tsx에 메뉴명/일반 셀/상태 렌더러를 고정 컴포넌트로 분리했다. 최신 row와 콜백은 cellRendererParams로 전달한다. 내부 행 ID·계층·변경 집합 계약은 유지한다.
- 프로그램 KEY(우측 검색 버튼)와 프로그램명을 별도 텍스트 컬럼으로 표시한다. 검색 선택 시 두 값을 갱신하고 폴더 전환 시 둘 다 비운다. PROGRAM_NAME은 화면 파생 값이며 서버 저장 payload에는 포함하지 않는다. 메뉴 API/DB 스키마는 변경하지 않았다.
- 일반/Tree Grid 테마는 모두 12px이나 Tree 상시 입력·프로그램 표시 11px, 상속 안내 10px가 별도 적용돼 작게 보이는 차이가 있었다. Tree 입력과 메뉴 셀 값은 테마 폰트를 상속하도록 보정하고 셀 검색 버튼은 공통 버튼 기준 11px로 맞췄다. 공통 Grid 전체의 입력 CSS는 변경하지 않았다.
- 데이터 출처 분석: 메뉴관리 목록은 /api/core/menus → BSYMENU DB 조회다. 상단/사이드 메뉴는 sidebarMenuSource.ts의 VITE_SIDEBAR_MENU_SOURCE로 별도 선택하며 기본 STATIC(메타 JSON+모듈 메뉴)이다. 저장소 common/dev-pm 설정에 DB 지정은 없으며 외부 실행 환경의 override 여부는 별도 확인 대상이다. 이번 작업은 메뉴 소스를 DB로 전환하지 않았다.
- 정렬은 CHAR가 아닌 숫자다. SQL 정의 SORT_ORDER INTEGER와 부모별 ORDER BY, Tree Number 비교 및 DB 런타임 변환기의 숫자 비교를 확인했다. 같은 부모의 2/10/100과 동일값 KEY 순서에 대한 회귀를 추가했고 표시 버튼에 현재 오름/내림 방향과 형제 정렬 설명을 보완했다. 전체 트리 행 숫자가 단순 오름차순으로 나열되는 규칙은 아니다.
- 변경 파일: MenuManagePage.tsx(컬럼/파생 이름), menuManage.css(텍스트 폰트), TreeDataGrid.tsx(고정 렌더러 연결/정렬 방향 안내), TreeDataGridCellRenderers.tsx(신규), treeDataGrid.css(입력 폰트 상속), menu-manage-selection.test.mjs(분리/표시 이름의 API 제외), treeDataGridModel.test.mjs(숫자 정렬), tree-data-grid-editing.test.mjs(신규 연속 입력/렌더러 식별자), 개발 가이드와 이 현황 문서. 직전 PR #76 범위 및 사용자 AGENTS.md·workspace 변경은 보존한다.
- 검증: build/lint/git diff --check 통과, Frontend 246 pass. 신규 하위 행의 한글/영문/숫자 누적 값과 렌더러 식별자 유지 및 부모 KEY 보존을 검증했다. 이는 단위 회귀이며 실제 브라우저의 IME·포커스 검수와 구분한다. Backend 171건 중 152 pass·19 skip·실패/오류 0(기존 Byte Buddy agent 선로드). 폰트 보정 후 최종 build/lint도 통과했다.
- 원격 제품 기준은 PR #76의 f0048283a9c7ae646c8b093580d7d3376684815e, 로컬 ai-common HEAD는 4af9d77843453fc0aceb49da25221f1b82ac61f7로 직전 원격 반영/로컬 정리를 구분한다. 공유 Git 쓰기 제한 때문에 원격 게시와 로컬 HEAD/index 갱신은 별도다. 기존 메뉴 UI 통합 승인 범위로 후속 게시하며 결과/SHA는 후속 PR에 남긴다. 다음 검수는 최신 dev-pm에서 하위 추가 후 연속 입력·한글 조합, 프로그램 분리/검색 선택, 폰트와 형제 숫자 정렬을 확인하는 것이다.

## 메뉴 연결 프로그램 텍스트·검색 정렬 및 상위 메뉴 열 숨김 (2026-12-28)

- 사용자 검수 요청에 따라 연결 프로그램은 KEY·이름 텍스트와 우측 고정 검색 버튼으로 정리했다. 기존 값은 span 텍스트였으나 커스텀 편집 셀 프레임 때문에 입력창처럼 보였다. menuManage.css에서 해당 셀 ::after를 제거하고 전체 너비 flex/버튼 margin-left:auto를 적용했다. 기존 검색 모달 선택·저장 흐름과 삭제 행의 비활성화는 유지한다.
- MenuManagePage.tsx에서 상위 메뉴 콤보 열을 표시하지 않도록 했다. PARENT_MENU_KEY 데이터·트리 필드 매핑·하위/형제 추가·계층 검증·저장 payload는 유지한다. [상위 이동 컨텍스트 메뉴 아이디어](ideas/menu-tree-context-move.md)는 IDEA로 기록했으며 우클릭 이벤트/이동 기능/API는 구현하지 않았다.
- dev-guide-menu-tree-grid.md에 표시 기준을 추가했고 menu-manage-selection.test.mjs에서 텍스트/검색 버튼 렌더링·폴더/삭제 행 동작·상위 열 미표시와 부모 KEY 보존을 확인했다. 이번 제품 파일은 페이지/CSS/회귀 테스트/개발 가이드/아이디어/현황 문서 6개다. 기존 AGENTS.md·개인 workspace는 보존한다.
- 검증: build/lint/git diff --check 통과, Frontend 244 pass. Backend 171건 중 152 pass·19 skip·실패/오류 0(기존 Byte Buddy agent 선로드). 기존 xlsx import/bundle 경고 유지. 5174 브라우저의 DB 메뉴 목록은 열렸으나 상위 콤보가 있는 이전 소스여서 이번 보정의 시각 검수 성공으로 표시하지 않는다. 서버 데이터 변경은 하지 않았다.
- 기준은 ai-common 4af9d77843453fc0aceb49da25221f1b82ac61f7이며 원격 dev-pm은 앞선 보정과 파일 차이가 없음을 GitHub 연결 도구로 확인했다. fetch는 공유 FETCH_HEAD 쓰기 거부로 실패했다. 앞서 승인한 메뉴 UI commit/push/dev-pm 통합 범위로 제품 변경만 원격 게시하며 실제 결과와 SHA는 후속 PR을 따른다. 로컬 HEAD/index 정리와 PM 작업 폴더 최신화는 별도로 확인한다.
- 다음 검수: 최신 dev-pm 반영 후 연결 프로그램 텍스트의 무테두리 표시, 여러 텍스트 길이에서 검색 버튼 우측 정렬, 상위 열 숨김 및 기존 계층을 확인한다. 검색 모달을 열고 취소/프로그램 선택 후 테스트 환경 저장을 검수한다.

## Tree Grid 입력 겹침·사용 스위치 정렬 보정 (2026-12-27, 로컬)

- 후속 화면 확인: 실제 Edge 검수 URL은 localhost:5173/baseKit/#/system/menus이며 dev-pm 작업 폴더 CSS에는 입력 높이/중복 프레임/스위치 중앙 정렬 보정이 없었다. 직전 로컬 수정과 검수 화면 반영을 구분한다. 메뉴유형·정렬순서 등 일반 입력/선택/스위치 열은 basekit-editable-cell 자체를 부여하지 않도록 보강하고, 앞서 승인한 메뉴 UI의 ai-common → dev-pm 반영 범위로 게시한다. 현재 CDP 연결 실패로 수정 후 화면 측정은 미완료이며 PM은 최신 dev-pm을 받아 새로고침해야 한다.
- 사용자 후속 검수: 입력 자체의 border와 공통 편집 셀 ::after border가 겹치고, 입력이 AG Grid 행의 line-height를 상속하며 사용 여부 wrapper가 높이를 채우지 않는 문제를 확인했다. 기존 브라우저에서 입력 높이 약 34.6px(행 32px), 스위치 중앙 오차 -6.8px를 측정했다.
- TreeDataGrid.tsx에서 toggle 열에 공통 basekit-grid-switch-cell 정렬 클래스를 부여했다. treeDataGrid.css에서 입력/선택기 높이 24px·line-height 18px, 셀/렌더러 수직 중앙 정렬, 스위치 wrapper 높이 100%를 적용했다. 입력/스위치를 포함한 편집 셀의 중복 ::after만 충분한 CSS 우선순위로 제거하고 다른 Grid의 공통 스타일은 유지한다. dev-guide-menu-tree-grid.md에도 기준을 보완했다.
- 검증: build/lint/git diff --check 통과, Frontend 243 pass. Backend 171건 중 152 pass·19 skip·실패/오류 0(기존 Byte Buddy agent 선로드). 수정 전 증상은 실제 브라우저에서 측정했으나 브라우저가 이전 CSS를 표시했고 새로고침 후 CDP 시간 초과로 수정 후 시각 검수는 미완료다. 검수용으로 만든 미저장 행은 취소했으며 서버 저장은 하지 않았다.
- 기준: 로컬 ai-common HEAD f8ae0b8db1e707dbb42a1b0434ff7849d994cf96로 앞선 로컬 정리가 반영된 것을 확인했다. 앞선 UI 변경은 PR #74/원격 dev-pm 93203a65e8244ea806e91c2b1ab2106c8ad31b24에 통합됐으며 이번 입력 보정은 별도 로컬 변경이다. AGENTS.md·개인 workspace는 보존했고 이번 보정의 commit/push/merge는 수행하지 않았다. 다음 검수는 최신 보정본을 실행해 입력 테두리와 높이, 사용 스위치 중앙 정렬을 확인하는 것이다.

## 메뉴관리 공통 UI·Tree Grid 디자인 정리 (2026-12-27, ai-common 로컬 구현)

- 후속 사용자 승인: 이 변경을 ai-common에 commit/push하고 dev-pm으로 통합하여 PM 환경에서 검수한다. 기존 AGENTS.md·개인 workspace는 제외한다. 로컬 staging은 index.lock 쓰기 거부로 실패해 GitHub 연결 도구로 제품 변경만 원격 커밋/PR을 생성한다. 원격 결과와 SHA는 해당 PR을 기준으로 하며 로컬 HEAD/index 정리는 별도로 확인한다.
- 서버 실행 시도: COMMON Frontend 5174는 이미 사용 중이어서 중복 실행이 차단됐다. local/common Backend 8081은 localhost:5432 PostgreSQL 연결 실패로 종료됐다. Windows 서비스/CIM 조회와 loopback HTTP 확인도 권한/시간 초과 제한이 있어 PM 환경에서 실행 상태와 DB 연결을 검수한다. 임시 H2로 실제 메뉴 데이터를 대체하지 않았다.
- 사용자 요청에 따라 메뉴관리를 공통 PageHeader → SearchPanel → Grid Toolbar/목록 → 하단 Alert 구조로 정리했다. 제목/건수는 왼쪽, 추가·삭제·변경취소·저장은 오른쪽이며 저장은 우측 끝 primary다. 펼침/접기/형제 순서 보기 도구는 별도 Toolbar 행으로 배치했다.
- TreeDataGrid는 기존 AG Grid Community 계층 평탄화 방식을 유지했다. 18px 단계 들여쓰기·점선 가이드·SVG 화살표/폴더/화면 아이콘, 30px 공통 변경 상태 열과 메뉴명 고정 열을 적용했다. 공통 34px 헤더/32px 행, 선택/편집/상태 스타일을 재사용한다. 메뉴 화면은 남은 높이를 Grid에 배분하고 내부 스크롤하며 좁은 화면에서 작업 버튼을 줄바꿈한다.
- 메뉴명/KEY 검색과 초기화는 DB 목록 재조회 후 계층 필터에 적용한다. 미저장 변경 중에는 조회/적용 조건 변경을 차단하고 하단 경고를 표시한다. 기존 추가·편집·삭제·검증·부분 저장/재조회 및 최상위 실행 설정 API 계약은 유지했다. DB/API/migration은 변경하지 않았다. 공유 컴포넌트를 사용하는 Tree Grid 데모에도 새 Toolbar와 계층 디자인이 적용된다.
- 변경 파일: MenuManagePage.tsx(검색/열/메시지), menuManage.css(가용 높이), TreeDataGrid.tsx(공통 Toolbar/계층 렌더링/선택적 검색 props), treeDataGrid.css(계층 스타일), menu-manage-selection.test.mjs(검색/초기화/미저장 보호 회귀), [메뉴 Tree Grid 개발 가이드](dev-guide-menu-tree-grid.md)(파일 역할·공통 기준·재사용·검수 순서), 이 현황 문서. 기존 AGENTS.md와 개인 workspace 변경은 보존했다.
- 검증: build/lint/git diff --check 통과, Frontend 243/243 pass. Backend 171건 중 152 pass·19 skip·실패/오류 0(기존 Byte Buddy agent를 시작 시 로드). 기존 xlsx import 및 bundle 크기 경고는 유지된다. 브라우저 CDP 연결은 Page.navigate/Emulation.setFocusEmulationEnabled 시간 초과로 실패했으므로 실제 화면 클릭·크기별 시각 검수·실DB 저장은 미완료다.
- 기준: 로컬 ai-common HEAD 8381febd2d8c934a03ea41d6816e55fce5f9d643, 로컬 origin/dev-pm 3cf9cd6908920e769d9be7d4a69c9e5c33a32e69. 앞선 제품 변경의 원격 통합과 사용자가 완료한 로컬 정리는 이번 UI 변경과 구분한다. 이번 변경은 commit/push/PR/merge하지 않았다. fetch는 공유 Git FETCH_HEAD 쓰기 거부로 실패해 로컬 추적 참조를 최신으로 보장하지 않는다. 지정 workroom 보고서 폴더는 쓰기 거부로 별도 보고서 저장이 불가했다.
- 다음 검수: 시스템관리 > 메뉴관리 새로고침 후 공통코드관리와 배치를 비교하고 폴더 접기/펼침, 검색/초기화, 테스트 데이터 편집/취소/저장, 작은 화면 스크롤을 확인한다.

## 이번 변경 원격 반영 승인·검증 (2026-12-27)

- 사용자가 현재 작업의 ai-common Push와 dev-pm Merge를 승인했다. 대상은 레이아웃 샘플 2종·개발 가이드·파일 기반 매뉴얼 관리와 관련 문서/검증 코드다. 기존 사용자 AGENTS.md·개인 workspace 및 운영 매뉴얼 파일은 제외한다.
- 최종 재검증: build/lint/git diff --check 통과, Frontend 241 pass, Backend 171건 중 152 pass·19 skip·실패/오류 0. Backend 테스트는 기존 Byte Buddy agent를 시작 시 로드했다.
- 로컬 공유 Git의 FETCH_HEAD/index.lock 쓰기가 거부되어 staging/commit/push를 로컬 CLI에서 수행할 수 없다. GitHub 연결 도구로 원격 ai-common이 로컬 HEAD 9df01279c42515a4ff9fb5f8a0617209394edca0와 같고 dev-pm과 파일 차이가 없음을 확인했다. 기존 ai-common의 검증된 변경만 원격 커밋으로 반영하고 PR을 통해 통합하는 절차를 사용한다. 로컬 refs/index/worktree는 자동 갱신되지 않으므로 원격 완료와 로컬 동기화를 구분한다. 원격 실행 결과와 SHA는 해당 PR에 기록한다.

## Program별 MD 매뉴얼 관리 (2026-12-27, ai-common 로컬 구현)

- 샘플 개발 가이드 실파일 등록: `docs/dev-guide-layout-samples.md`에 화면 동작 → 소스 파일/함수 → 처리 흐름 표를 보완하고 DEV_LAYOUT_READ/DEV_LAYOUT_EDIT의 DEVELOPER 매뉴얼로 전체 내용을 등록했다. 저장 폴더 `backend/data/manuals`에 두 MD와 catalog.json을 생성했으며 원본과 각각 19,316 bytes 내용이 동일함을 확인했다. 기존 catalog가 없는 상태에서만 신규 등록했고 운영 파일은 Git 제외 대상이다. 두 샘플의 책 아이콘은 DEVELOPER를 먼저 연다. 실제 일반조회형 아이콘에서 개발 가이드와 소스 따라가기 표가 표시되는 것을 확인했다. 현재 브라우저는 Backend 연결 실패로 배포 기본 문서를 표시했으므로 서버 수정본 API 재열람 성공과 구분한다.

- 사용자 UI 검수 보정: 편집 패널 안에 있던 Alert를 목록/편집 영역 아래의 공통 `multi-grid-message-area`로 이동했다. 편집 제목/버튼은 기존 `grid-toolbar`·`grid-heading-group`·`grid-actions` 구조와 ActionButton을 재사용하며 버튼은 우측 정렬, 저장은 우측 끝 primary로 배치했다. 모달의 문서 종류 선택 영역과 분리해 관리 화면만 수정했다.
- 해당 배치 보정 후 열린 매뉴얼관리 브라우저에서 DOM/화면을 확인했다. 목록과 편집 Toolbar 모두 높이 38px, Alert는 전체 패널 하단 이후의 32px 영역에 위치하며 작업 버튼은 우측 끝에 정렬된다. 기존 서버 연결 실패 메시지는 여전히 표시되므로 이 확인은 배치 검수이며 저장 API 성공 검수는 아니다.

- 사용자 승인 설계에 따라 시스템관리 > 매뉴얼관리(`MANUAL_MGMT`, `/system/manuals`)와 제목 옆 책 아이콘의 공통 모달을 연결했다. Workspace/StandaloneShell의 현재 Program Context를 사용하므로 개별 Page에서 클릭 함수를 복제하지 않는다. 기존 레이아웃 샘플·AGENTS.md·개인 workspace 변경은 보존했다.
- Program별 USER/DEVELOPER 문서를 관리한다. 공통코드관리 USER와 일반조회형/그리드편집형 USER/DEVELOPER 기본 문서를 제공한다. 관리 화면은 검색·미등록 포함 목록·새 문서·MD 가져오기·원문 편집·미리보기·서버 저장·변경취소·MD 내려받기를 지원한다. 서버 연결 실패 시 최신본 확인 실패를 표시하고 파일 편집·다운로드만 허용하며 서버 저장은 비활성화한다.
- 본문/연결 정보를 위한 DB 테이블이나 migration은 추가하지 않았다. 기본 MD는 배포 소스, 운영 수정본은 `BASEKIT_MANUAL_STORAGE_PATH`(기본 Backend 작업 폴더의 `data/manuals`)로 분리했다. history에 불변 MD 버전을 저장하고 catalog.json을 원자적으로 교체한다. 이전 버전 보존·EXPECTED_VERSION 충돌 검사·경로/크기 검증을 구현했다. 단일 프로세스 저장소이며 여러 서버 동시 쓰기는 지원하지 않는다.
- Backend API는 익명 접근을 기본 거부한다. 실제 로그인 Provider는 아직 없어 Principal의 `PROGRAM:MANUAL_VIEW` / `MANUAL_MGMT:MANUAL_EDIT` 역할 매핑은 배포 통합 과제로 명시했다. Frontend는 기존 공통코드 화면과 동일한 ADMIN 데모 역할이다. 명시적으로 켠 common/local loopback 검수만 예외 허용하며 운영 기본값은 false다. Host 인증/window-access 검사는 재도입하지 않았다.
- [ADR 045](decisions/045-file-based-program-manuals.md)와 [실행·검수 가이드](dev-guide-program-manuals.md)에 저장·권한·한계·파일/API 연결을 기록했다. ADR 006은 AI 후속 검토 상태를 유지하고 이번 파일 관리 기반 문서로 연결했다. 개발 가이드의 Repository MD 링크도 매뉴얼 안에서 읽는다. raw HTML 실행과 외부 이미지 로드는 허용하지 않는다.
- 검증: build/lint/git diff --check/메뉴 실행 카탈로그 검사 통과, Frontend 전체 241 pass(API 404 fallback/403·오류 보존·저장 버전 전송·안전한 Markdown 렌더링 포함). Backend 전체 170건 중 실패/오류 0·19 skip(151 pass), 기존 환경의 Byte Buddy attach 문제를 피하기 위해 설치된 agent를 테스트 프로세스 시작 시 로드했다. 이후 추가한 HTTP JSON 계약 테스트까지 포함해 매뉴얼 서비스/권한/HTTP 계약 6건을 별도 재실행했고 모두 통과했다. PostgreSQL 실DB 검증은 미수행이다.
- 실행 상태: 기존 5174 Vite 서버가 사용 중이므로 새 Frontend 프로세스는 시작하지 못했고 기존 프로세스는 종료하지 않았다. 8081 Backend는 명시적인 H2 datasource와 test/common·로컬 검수 플래그로 기동 성공 로그를 확인했다. `scripts/run-manual-review.ps1`로 동일한 격리 검수 환경을 재실행할 수 있다. 이 서버의 업무 데이터는 메모리 DB라 재시작 시 초기화되고 매뉴얼 파일은 유지된다.
- 실제 UI 클릭·해상도별 시각 검수는 미완료다. Edge 창은 확인했으나 창 활성화/제어가 실패했고, 도구에서 loopback HTTP 직접 접근도 timeout이다. 서버 기동 로그·테스트를 실제 브라우저 검수 성공으로 표시하지 않는다.
- Git fetch는 공유 FETCH_HEAD 쓰기 거부로 실패했으며 branch 동기화/commit/push/PR/merge는 수행하지 않았다. HEAD `9df01279c42515a4ff9fb5f8a0617209394edca0`와 로컬 origin/dev-pm `da1a5e654e7eb71494cd8fddb36ba21882176853` 기준이며 원격 최신이라고 보장하지 않는다. 기존 workroom CURRENT.md는 복구 작업 이력으로 보존했다. reports 폴더 쓰기 probe도 거부되어 별도 workroom 보고서는 저장하지 못했다.
- 다음 검수: 기존 COMMON 화면을 새로고침하고 시스템관리 > 매뉴얼관리 및 레이아웃 제목 옆 아이콘을 확인한다. 문서 수정·저장·아이콘 재열람·Backend 재시작 후 파일 유지·충돌 처리를 사용자 화면에서 확인한다. 새 기능 개발이나 commit/push는 별도 지시 전까지 진행하지 않는다.

## 레이아웃 샘플 2종·작성 가이드 (2026-12-27, ai-common 로컬 구현)

- 사용자 화면 검수 후 간격 보정: 편집형의 상단 빈 메시지 예약 영역을 제거했다. 메시지는 존재할 때만 Grid 아래에 표시해 검색과 Grid 사이에는 공통 SearchPanel의 기본 4px 간격만 유지한다. 공통 CSS와 다른 화면은 변경하지 않았다.

- 사용자 승인 범위: 일반조회형(검색/조회 Grid), 그리드편집형(검색/Inline Batch Grid), 개발자가이드 > 레이아웃 메뉴 및 MD 작성 가이드. 기존 검색 Type 1/2와 사용자 변경 `AGENTS.md`, `basekit-ai.code-workspace`를 보존했다. Commit/Push/PR/Merge/branch 동기화는 수행하지 않았다.
- 공통코드관리의 PageHeader, SearchPanel, BaseKitDataGrid/ProgramDataGrid, ActionButton, gridRowState, gridFieldValidation, basekitGrid.css를 재사용했다. 단일 Grid의 가용 높이·내부 스크롤 배치만 single-grid-workspace로 추가했다. Grid 업무 기능과 기존 외관은 변경하지 않았다.
- Program `DEV_LAYOUT_READ` / `DEV_LAYOUT_EDIT`, 경로 `/dev-guide/layouts/read` / `/dev-guide/layouts/edit`, STATIC 메뉴·ADMIN Action 권한·Core Component 연결과 서버 메뉴 실행 카탈로그를 등록했다. DB 메뉴 모드에서는 별도 DB 등록이 필요하며 이번 작업은 DB/API/migration을 추가하지 않았다.
- 데이터는 화면 인스턴스별 30건 메모리다. 저장 후 같은 화면 재조회는 유지되며 화면 이동·탭 닫기·새로고침 시 초기화된다. 현재 Workspace가 활성 Page만 렌더링하는 동작을 따른다. 편집 상태는 검색·초기화·MDI 이동 시 확인하며 beforeunload를 연결했다. 저장은 필수·길이·숫자·선택값 검증과 조회조건 밖 데이터까지 ID 중복 검사 후 전체 반영한다.
- [작성 가이드](dev-guide-layout-samples.md)에 9단계(참고 파일/수정 위치/예제/확인 방법), 전체 신규·수정 파일의 역할, 공통 재사용 구분과 공통코드 기준 체크리스트를 기록했다. 기존 검색 가이드에서 링크하며 문서센터의 기존 MD 자동 수집을 사용한다. production bundle에 해당 문서 경로 포함을 확인했다.
- 검증: build/lint 통과, Frontend 238/238 통과(신규 repository 회귀 4건 포함), 메뉴/Program/권한 계약 확인, 실행 카탈로그 검사와 git diff --check 통과. 기존 xlsx 동적/정적 import 및 큰 bundle 경고는 남아 있다.
- Backend: 기본 `npm run backend:test`는 Byte Buddy 동적 attach named pipe 접근 거부로 정지해 중단했다. 설치된 byte-buddy-agent 1.17.8을 `-DargLine=-javaagent:<로컬 jar>`로 미리 로드하여 동일 Maven test suite를 재실행한 결과 BUILD SUCCESS, 165건 중 실패/오류 0·skip 19(146 pass). 저장소 테스트 설정은 바꾸지 않았다. PostgreSQL 실DB 검증은 수행하지 않았다.
- 실제 UI 검수는 미완료: Vite 기동 메시지는 확인했으나 localhost/127.0.0.1 HTTP 접근이 시간 초과했고 Browser 연결도 실패했다. 로컬 Edge는 최소화 상태, 대체 Windows 제어도 실행 환경 연결 실패로 진행할 수 없었다. 메뉴 클릭·MDI·실제 Cell 편집·화면 크기별 스크롤·문서센터 링크 클릭은 성공으로 표시하지 않는다.
- 작업 기준: HEAD `9df01279c42515a4ff9fb5f8a0617209394edca0`, 로컬 origin/dev-pm `da1a5e654e7eb71494cd8fddb36ba21882176853`. 로컬 비교는 0 ahead/1 behind, 파일 차이 없음(통합 merge commit만 차이). fetch는 공유 Git의 FETCH_HEAD 쓰기 거부, ls-remote는 DNS 실패로 최신 원격 참조는 확인하지 못했다. GitHub 연결 도구의 `repo:caronkwon-dotcom/baseKit is:pr is:open head:ai-common` 검색 결과는 0건이다. 원격 최신 또는 이번 변경의 dev-pm 반영 완료로 판단하지 않는다.
- workroom의 기존 CURRENT.md는 BK-COMMON-RECOVERY-001 이력이며 이번 사용자 지시를 별도 승인 범위로 적용했다. 지정 reports 폴더의 쓰기 probe가 접근 거부되어 TASK/보고서/CURRENT 갱신은 미수행이다. 미승인 작업지시·중간 설계 문서를 제품 Repository에 넣지 않았다.
- 다음 작업: 로컬 실행 가능한 환경에서 `npm run dev:common`으로 개발자가이드 > 레이아웃의 두 화면 및 문서센터 가이드를 시각 검수하고, workroom 쓰기 가능한 환경에서 이번 작업 이력을 별도 기록한다. Commit/Push/PR은 별도 사용자 승인 전까지 수행하지 않는다.

## 2026-11-06 SD 프로젝트 마스터 PostgreSQL 이전 P1 — 로컬 구현·검증

프로젝트 관리가 브라우저 localStorage만 읽어 브라우저마다 목록이 달랐던 문제를 해결하기 위해 프로젝트 마스터(BSDPROJ, V26)와 기존 PROJECT_ID 백필(V27), 프로젝트 API(목록·상세·등록·수정·삭제, 낙관적 잠금, 하위 데이터가 있으면 삭제 차단·없으면 논리 삭제)를 구현했다. 프로젝트 관리 화면과 프로젝트 선택 창은 서버 목록만 사용하고 서버 연결 실패 시 오류를 표시한다(목업·저장소 대체 없음). 그룹 확정·AI 분석 스냅샷의 프로젝트명은 서버 마스터에서 조회한다(없으면 기존 동작). 브라우저 저장소의 기존 프로젝트·인력 정보는 읽지도 지우지도 않는다. [ADR 039](decisions/039-sd-project-master-postgresql.md).

SD 테이블·컬럼 코멘트: `V28__sd_table_comments.sql`로 BSD* 31개 테이블·250개 컬럼에 코멘트(논리명 | Full Name | 설명)를 추가했고(구조 변경 없음) `SdTableCommentTest`가 누락을 검출한다. Schema Catalog에는 BSDPROJ만 등록했으며 나머지는 Alias 중복·공통 컬럼 규칙 때문에 설계자 결정 대기 상태다. [ADR 039](decisions/039-sd-project-master-postgresql.md) 추가 결정 참조.

V28 적용 시 29개 테이블이 postgres 소유라 42501로 실패했다(원인 미확인). DB 객체 소유자는 basekit으로 통일하고 테이블 생성·복원은 basekit 계정으로 한다. [ADR 040](decisions/040-db-object-owner-basekit.md). PM의 소유권 이전 후 V28 재적용 대기.

TASK SD-SCREEN-001: 화면 설계 메뉴를 프로그램 목록(왼쪽)·UI 설계(오른쪽) Master/Detail로 구현했다. 설계는 BSDSCRN(V29)에 프로그램당 1건 저장하고 서버 검증·낙관적 잠금·초안/확정 상태를 둔다. AI 초안은 Backend 경유로 검증한 결과만 화면에 채우며 자동 저장하지 않는다. 프로그램 대장은 독립 프로그램 SD_PROGRAM_REGISTER(V30 시드, 메뉴 "프로그램 대장")로 분리했다. H2 통합·프런트 순수 로직 테스트와 임시 H2 서버 브라우저 검증(1280px)을 마쳤고, PostgreSQL 적용과 실제 회사 LLM 응답은 미검증이다. [ADR 041](decisions/041-sd-screen-design-menu.md).

TASK SD-SCREEN-002: 설계에 기능 요건(FUNCTION_SPECS)·검색 규칙·읽기전용을 추가하고(DESIGN_JSON SCHEMA_VERSION 2, migration 없음) 화면에 "기능 요건" 탭과 상세 편집 모달을 구현했다. 저장된 설계를 단일 정적 HTML 설계서(현업 검토 Part A + 개발 지시서 Part B)로 내려받는 "설계서 출력" 버튼(SD_SCREEN_DOC_EXPORT)을 추가했다. AI 초안은 기능 요건도 만들며 근거에 없는 요구사항 ID는 제거하고 경고한다. 서버·프런트 테스트와 임시 H2 서버 브라우저 검증(편집·저장·AI 초안·출력 파일 직접 열기)을 마쳤고, PostgreSQL 적용과 실제 회사 LLM 응답은 미검증이다. 백엔드를 먼저 배포한다. [ADR 042](decisions/042-sd-screen-design-document-and-function-specs.md).

BK-SD-PROJECT-UI-001: 프로젝트 관리를 공통 MasterDetailMultiGrid로 바꿨다가(PR #61·#62) 기존 목록·상세 워크스페이스의 폭 조절·목록 접기·목록 위 검색이 사라져 PM 지적으로 되돌렸다. 현재는 기존 ProjectListDetailWorkspace를 유지하고 진입 흐름만 바꿨다: 첫 목록 화면 없이 컨텍스트 프로젝트 → 첫 행 → 0건이면 신규로 바로 열린다. 목록에 기간 컬럼을 추가하고, 하단 빈 영역은 프로젝트 관리 표 래퍼에 행 구분선을 이어 그려 보완했다(공유 컴포넌트·styles.css 미수정). 임시 H2 서버로 컨텍스트/0건/오류 진입, 미저장 가드, 신규·저장·삭제, 접기·폭 조절·검색 토글을 확인했다. 프로젝트 멤버는 계속 브라우저 localStorage에 저장된다. [ADR 043](decisions/043-sd-project-management-master-detail.md).

BK-SD-REQ-TRACE-001: 프로젝트 선택 팝업에서 상태 콤보가 버튼에 가려지던 문제를 수정했고(1280/1440/1920 재현·확인), 연관정보 탭 안내 문구를 실제 동작에 맞게 정정했다. 요구사항 추적 조회 API(trace, trace-summary)와 프로그램·화면 설계 목록의 재검토 필요 표시 키(REVIEW_REQUIRED_YN)를 백엔드에 추가했다(DB 변경 없음, 읽을 때 계산). 재검토 필요는 첨부 추가·삭제만 바뀐 경우를 대상에서 제외하고 본문 변경 리비전(요구사항 이력 기준)만 비교한다. 연관정보 탭 실데이터, 목록 추적 상태 컬럼·필터, 재검토 배지 화면은 PM 목업 확인 후 구현한다. 관련 메뉴 탭 숨김도 목업 확인 후 함께 진행한다. [ADR 044](decisions/044-sd-requirement-traceability.md).

검증: 백엔드 H2 통합 테스트, 프런트 테스트·build·lint, 브라우저(모의 API). **PostgreSQL에서 V26·V27은 실행하지 못했다**(공유 DB 미변경). 임시 DB에서 `BASEKIT_PG_PROJECT_REVIEW=true`로 `ProjectPostgresTest`를 실행해 확인해야 한다. 배포는 백엔드(V26·V27)를 먼저 한다.

미완료: 브라우저 저장소 데이터 이전 도구(P2), 프로젝트 인력 서버 전환(P3), 서버 테이블 프로젝트 FK(P4), WBS·DB 설계(P5), 사용자 DB 연동.

## 2026-11-04 SD 프로그램 분석 V1 — 기존 대장 비교 (group-programs-v0.3) 로컬 구현·검증

STEP 03 프로그램 목록 분석이 프로젝트의 기존 프로그램 대장을 읽어 LLM 입력에 포함하고, 프로그램별 재사용(REUSE)·변경(CHANGE)·신규(NEW) 판단과 근거를 받는다. 서버가 기존 프로그램 ID를 검증하며, 잘못된 판단은 NEW로 고치지 않고 "검토 필요"로 표시해 등록을 차단한다. REUSE/CHANGE와 기존 프로그램 일부가 누락된 분석의 신규 등록은 차단하고, NEW 채택 직전에 현재 대장을 다시 조회해 이름 중복(차단)·분석 이후 등록(확인 필요)·유사 이름(안내)을 확인한다. 요구사항 전수 커버리지를 서버가 단언하고 AI 응답 누락 미분류를 구분한다. v0.1/v0.2 결과는 변경하지 않고 "대장 비교 미수행"으로 표시한다. DB migration 없음. [ADR 038](decisions/038-sd-program-ledger-comparison.md).

검증: 프런트·백엔드 테스트, build, lint, diff check. 실제 LLM 호출과 실제 토큰 측정은 하지 않았다. 입력·출력 한도는 속성(기본 미설정)으로 두고 측정 후 확정한다. 문자 수 기준 크기 측정표는 ADR 038 구현 보고에 있다.

미완료: 기존 프로그램 자동 수정, REUSE 요구사항 연결, 벡터 검색, 프로그램 제외·삭제 API, 프로그램 단위 기준(통합 vs 세분)의 실사용 보정, 화면 설계 메뉴·DB 설계.

## 2026-11-03 SD STEP 03 프로그램 목록 — 로컬 구현·검증

그룹 관리 STEP 03을 "프로그램 목록"으로 바꿨다. STEP 02의 그룹 구성·요구사항 내용을 입력으로 AI가 프로그램 후보를 제안하고, 사용자가 선택해 기존 프로그램 대장에 등록한다. 신규 분석 유형 GROUP_PROGRAMS(group-programs-v0.1), 입력에 사용자 포함 사유 추가, 응답 검증(입력 외 ID 제거·근거 없는 프로그램 제외·미분류 보존), V25(분석 유형 CHECK 확장), 기존 후보 조회·채택 API 확장, STEP 03 화면(후보 카드·미분류·이 그룹의 등록 프로그램 목록)을 구현했다. 기존 GROUP_DESIGN은 접힌 참고 영역으로 보존한다. [ADR 037](decisions/037-sd-group-program-list.md).

검증: 프런트 테스트·build·lint·diff check, 백엔드 분석·프로그램 통합 테스트(H2, V25 적용 포함). 실제 LLM 호출, 공유 PostgreSQL의 V25 적용, 신규 분석 실행은 하지 않았다. 브라우저는 읽기 전용으로 확인하고 신규 분석 결과는 응답 주입으로 렌더링만 확인했다.

프롬프트 v0.2: 실사용에서 기능 단위 목록이 나와 프로그램 정의를 명확히 했다(업무 대상 단위 통합, 명사형 이름, 유형 화면·배치·연동·보고서). 유형은 출처 분석 후보에서 읽으며 migration이 없다. 화면 설계는 유형이 화면인 프로그램이 대상이다.

미완료: 프로그램 제외·삭제 API, 30건 초과 그룹 분할, 화면 설계 메뉴(HTML UI)와 DB 설계는 별도 단계. 추천 분석(GROUP_RECOMMENDATION) 실행 위치는 미결정.

## 2026-10-31 노트북 이전을 위한 sd-work 원격 보존

사용자의 원격 반영 지시에 따라 미커밋 프로그램 대장 V1을 저장했다. 공통 V22 원문은 선행 의존성 commit `623a616`, SD 제품 코드·테스트·V23은 별도 commit `3f3d49e`로 분리했다. 공통 V22는 origin/common-work의 0af3ca3과 동일한 Git blob이며 기존 적용 원문·checksum을 유지한다. 문서는 제품 코드와 별도 commit으로 관리한다. [새 노트북 재개 및 데이터 이전 범위](sd-program-register-handoff.md)를 따른다.

원격 보존 전 build/lint 통과, Frontend136/136·Backend94건 중82통과/12조건skip/실패0·diff검사 통과. 외부 DB 테스트 환경변수를 제거한 격리 H2 테스트이며 공유 DB/서버 변경은 수행하지 않았다. backend/data/ 및 DB 백업·로컬 환경설정은 Git 대상에서 제외하고 원본을 보존한다. PR40은 기존 읽기 전용 설계 검토 범위이며 이번 작업의 새 PR/merge/rebase/새 branch/worktree는 없다. dev-pm 반영은 PM의 별도 선택 통합 단계다. 푸시 결과와 최종 HEAD는 이번 Codex 채팅의 이전 결과 보고서로 확인한다.


## 2026-10-27 프로그램 대장 공유 환경 최종 실측 검증

사용자의 공유 V23 적용·8083 전환·실제 화면 검증 승인을 받고 재확인했을 때 이미 공유V23 success(checksum1137077725,23:04:45)와 신규8083/PID8992(sd,23:04:42기동)가 존재했다. 이번 턴에서 migration재실행·서버종료/재시작을 하지 않았다. 적용·기동 주체는 확인하지 못했다. 공통V22 checksum-1664499172/원문/설치일 보존,공유Flyway23개validate성공/current23/pending0. 실제FE5176→BE8083→공유5432/basekit TCP·API 연결 확인. 원본 시작 콘솔 로그는 미확보이며 실행경로/profile/OpenAPI 신규5개method·HTTP/DB·별도validate로그로 확인했다.

기존 적용 전 전체백업196344바이트의SHA256동일/보관 확인,UI검증직전 V23+기존AI2건 포함 추가 전체백업198411바이트(SHA256 E3D272D18F116732778FC2B1F6893362419E02D4B658CBE7EB0673D54D27E6BD)생성/archive목록검증. 실제5176 Edge에서 미등록 과거분석GA-5ff749652b644a799e264d6eb0c75145의 화면설계생성기 선택등록→명칭/설명편집저장→새로고침유지,수동추가→새로고침유지,이미채택후보checkbox비활성,직접중복POST409/데이터불변 확인. 기존2건 완전보존하며 검증용2건을 추가해 최종프로그램4/근거3건. 검증용AI SDPG-bf8df36a-622a-4dc9-8135-84c7b8165167(VERSION2),수동 SDPG-5293c924-8b25-4899-a6de-cb226d77e4a1은 삭제하지 않았다.

검증전후 나머지43개테이블 전체해시동일. 그룹19/분석43/요구사항163,원본입력/응답JSON·이력·공통Program/Role 불변.5176/8083직접의health·그룹·분석이력·프로그램목록·후보조회모두200.이번코드변경은이현황기록뿐이며직전build/lint/frontend136/backend82pass12skip결과와최종diff검사통과를유지한다.기존backend/data/·Shell/CSS·모든미커밋변경보존. sd-work/HEAD/origin-dev-pm21e8cc0,commit/push/새PR/merge/rebase/새branch/worktree없음.실패/복구실행없음.백업·HTTP·DB해시·화면증빙은현재Codex채팅outputs/BaseKit-SD-live-final-result.md에정리했다.


## 2026-10-27 프로그램 대장 migration 충돌 해소·전체 백업 복원 검증 — 공유 적용 승인 대기

사용자 승인 범위는 migration 번호 정리와 실제 공유 DB 전체 백업·격리 PostgreSQL 복원/검증이다. 미적용 프로그램 대장 migration은 본문 변경 없이 V23으로 이동했다. 공통 V22__create_role.sql은 common-work 원본과 SHA256 동일한 사본을 SD 실행 리소스에 제공했으며 Flyway checksum -1664499172를 유지한다. 공통 선행 migration 의존성으로 별도 관리하며 SD 제품 commit/PR에 임의 혼입하지 않는다. 기존 적용 migration/공유 이력 수정·삭제·repair 없음.

실제 localhost:5432/basekit 전체 custom backup 196344바이트(SHA256 8A804523F18639DF0CC2C2FCC7DF2F6391A13A2D5182966F53BD949CE70AFB45)를 별도 127.0.0.1:55433 클러스터에 복원했다. 복원 직후 public 45테이블 컬럼·행 수·내용 SHA256이 공유 원본과 모두 일치. 격리 backend8123에서 Flyway23개 validate, V22→V23 한 건만 적용(checksum1137077725), 기존 V22 checksum 일치. startup EndpointCollector가 BSYENDP 115건 MOD_DT를 갱신하고 신규 프로그램 API5건을 추가하는 기존 동작을 별도 확인했다. 나머지 업무 데이터는 불변이다.

격리 FE5198→BE8123→PostgreSQL55433의 실제 Edge에서 지정 GROUP_DESIGN 후보 선택→등록→이름/설명 저장→새로고침 유지·수동 추가·중복 체크박스 비활성 확인. 실제 HTTP 중복 채택409/구버전 편집409 및 거부 전후 데이터 동일. 프로그램2/근거1은 격리본에만 존재. 기존 그룹19/분석43/요구사항163과 원본 JSON, 공통 Program/Role 포함41테이블 해시 불변; 공유 원본45테이블도 검증 전후 동일. frontend136/136, backend94중82통과/12조건skip/실패0, build/lint/diff검사 통과. 기존 xlsx/번들 크기 경고 유지.

공유 DB V23 적용 및8083 전환은 미승인·미수행. 최종 점검 시 기존8083/PID10460 종료·포트미청취를 관찰했으며 이번 작업의 종료/재시작 조작은 없다. 현재 격리 검증 서버만 정상이다. 다음 단계는 사용자 검증 결과 확인과 명시 승인 후 적용 직전 재백업·공유 DB/Flyway/번호 재확인→V23 적용→8083 전환→5176 실제 화면 재검증이다. backend/data/·기존 작업 보존, sd-work21e8cc0 유지, commit/push/PR/merge/rebase/새branch/worktree 없음. 검증 보고서와 백업은 이번 Codex 채팅 outputs에 보관한다.


## 2026-10-27 프로젝트별 프로그램 대장 V1 — 로컬 구현·검증

PR40 병합 후 sd-work/dev-pm 기준 21e8cc0에서 구현했다. 기존 화면 설계 상단에 프로그램 대장을 연결하고 기존 화면/LLM 도구는 접힘 영역에 보존한다. 지정 그룹·GROUP_DESIGN 이력의 programCandidates 선택 등록, 수동 추가, 명칭/설명 저장, UUID PROGRAM_ID, 프로젝트 격리, 낙관적 편집 버전, 같은 분석 후보 DB 중복 제약을 제공한다. 분석 당시 요구사항 ID/Revision/원문 snapshot과 그룹/분석/그룹 버전을 별도 프로그램 근거로 저장한다. 원본 분석·그룹·이력은 수정하지 않는다. 공통 Shell/CSS·메뉴 등록·AI 재실행 없음.

BSDGPROG/BSDGPREQ 재사용, V22 추가 migration과 /api/standard-design/projects/{project}/programs API를 구현했다. 기존 분석 생성 프로그램도 조회한다. 성공한 GROUP_DESIGN의 programCandidates만 이번 채택 대상이며 과거 screenCandidates는 자동 채택하지 않는다. 근거 미제공은 미제공으로 표시하고 입력에 없는 근거는 채택을 거부한다.

실제 PostgreSQL 분석을 읽기 전용 복사한 격리 H2 8110/프런트5197에서 후보 등록→편집→새로고침 유지, 수동 추가, 중복 선택 차단, 이전 이력 전환, 근거 Rev/당시 본문/원본 분석 링크를 확인했다. PostgreSQL V22 문법/수동 다건/중복 제약/근거 Rev는 임시 테이블 트랜잭션 롤백으로 통과했다. frontend136/136, backend94건 중82통과·조건12skip·실패0, build/lint/diff 검사 통과. 원본 서버와 격리 서버의 지정 분석 REQUEST_JSON/RESPONSE_RAW_JSON 동일함을 API로 재확인했다. 공유 PostgreSQL V22 적용과 기존 8083 재기동은 미수행이므로 기존 5176 서버에 이 기능의 저장 경로는 아직 배포되지 않았다. 검증 서버 데이터는 격리 메모리 DB이며 프로세스 종료 시 사라진다. backend/data 보존, commit/push/새 PR/dev-pm 통합 미수행. 다음 반복은 PM 검토 후 개발 DB V22 반영·새 백엔드 전환 및 UI 고도화다.

## 2026-10-27 설계 초안 검토 HTML v2 디자인 이식

첨부 HTML을 직접 읽고 브라우저 렌더와 비교해 독립 검토 화면 전용 CSS/카드/컨텍스트/요약/sticky 탐색/근거 Rev/원본 접힘을 이식했다. 기존 실제 API/DTO/adapter/입력 스냅샷·URL·복귀를 유지했다. 시안 단독 헤더·합성 안내·샘플은 제품에 넣지 않았다. 공통 Shell·CSS·메뉴·툴바·DB 불변. 1920/1440/390 전체·상세 비교와 이력 전환·직접 URL·오류·근거·복귀 확인. 390 본문366px/내부 넘침0이나 공통 Shell 최소폭1280의 전체 가로 스크롤은 남는다. 프런트133/133, build/lint/diff, 격리 H2 backend78통과/12skip. 기존 PR40 갱신 대상이며 PM 병합 전. [검증 및 차이](sd-design-review-html-v2.md).

## 2026-10-27 설계 초안 검토 1차 — 지정 분석 읽기 전용 워크스페이스

기존 그룹 분석 본문의 성공 GROUP_DESIGN 이력에서 독립 /standard-design/design-review로 진입한다. 프로젝트·그룹·분석 ID를 URL에 고정해 직접 진입·새로고침·버전 선택·동일 분석 복귀를 지원한다. 기존 SD/Window Shell과 메뉴·화면 설계는 유지한다. 기존 DTO/adapter 및 부작용 없는 analyses/menu-draft·상세 GET을 재사용하고, 분석 입력 스냅샷의 근거 이름·Rev·본문과 현재 Rev 차이를 표시한다. 기존 analyses GET의 만료 상태 갱신은 변경하지 않으며 새 검토에서는 호출하지 않는다. 설계 편집/저장/확정·새 DB 모델 없음.

프런트133/133, build/lint/diff 통과. 격리 H2 백엔드78통과/12skip. 실제 Edge에서 두 분석 선택·새로고침·본문 링크·복귀·기존 탭·실패 이력·프로젝트 불일치·기본/Window Shell 확인. 개발 PostgreSQL 읽기 전용 SELECT로 전후 그룹19/분석41/요구사항163 및 전체 그룹·분석 행 해시 불변 확인. 실제 RUNNING0건으로 실행 중·권한 오류·빈 필드는 자동 테스트 검증. backend/data 보존. sd-work의 검토용 변경이며 dev-pm 통합 없음. 다음 단계는 원본 분석과 분리한 Draft 식별/버전/근거/사용자 판단/확정 권한 계약 확정. [구현·필드·검증 상세](sd-design-review-phase1.md).


## 2026-10-22 사용자 HTML 기준 review2 이식 — 최종 시각 인수 보류

첨부 ai-grouping-design-v2.html 전체 소스/해시 확인 후 review2를 해당 토큰·380px sticky 목록·16px 간격·15px 문서형 본문·블루 AI 근거로 교체했다. 업무 프로세스·설계 의견·개별 포함 사유를 원문과 함께 유지한다. 실제 기존 검토 상태·등록 선택만 연결하며 공통 셸/버튼/원본/기존 검토/backend는 보존했다. 제품 SHA52d8443. 프런트126/126·build/lint/diff, H2 backend78통과/12skip. Edge1920/1440/390 및 이력/비교/선택/펼침 회귀 확인. 실제 DB 저장/등록/확정 없음. file:// 기준본 브라우저 접근은 보안 정책으로 차단되어 HTML 대 React 나란히 시각 비교는 미완료이며 완료 인수로 표시하지 않는다. 공통 셸 최소 폭1280은 유지. PR39 Draft·PM 병합 전. 상세 sd-ai-grouping-content-review.md.


## 2026-10-22 AI 그룹핑-2 별도 디자인 시안

review2 전용 컴포넌트/CSS와 URL 분기를 추가했다. 기존 original/review 본문·공통 CSS 불변. 30:70 압축 목록, 네이비/블루·굵은 제목, 20px 등록 체크, 사유 강조, 독립 요구사항 컨테이너/흰색 4항목 상세, 전체/개별 다중 펼침 제공. Workspace는 선택적 버전 표기만 추가하며 기존 동작 불변. 프런트126/126·build/lint/diff, 백엔드78통과/12skip. 실제 Edge 세 URL/그룹·이력·비교·등록 선택/키보드/390px 검수. 본문 넘침0, 기존 공통 셸 전체 가로 스크롤은 보존 조건으로 유지. 실제 DB 쓰기/새 AI 호출/실확정 없음. 상세 sd-ai-grouping-content-review.md. sd-work, PR #39 후속, dev-pm 통합 없음.


## 2026-10-22 PR #39 요구사항 컨테이너·전체 펼침

신규 본문에서 요구사항별 테두리/간격과 내부 배경/구분선을 적용하고 제목 옆 전체 펼치기·접기를 추가했다. 개별 펼침과 일괄 제어를 함께 지원하며 다른 그룹으로 전환 시 모두 접힌다. 원문/이력/등록·확정 로직 불변. 프런트123/123, build/lint/diff, 백엔드78통과/12skip. 실제 Edge5176 및390px에서 개별·전체·그룹전환 초기화 검증, 서버 쓰기 없음. 상세 검수 문서 참조.

## 2026-10-22 PR #39 후속 본문 가독성 개선

신규 ProjectGroupingReview와 전용 CSS에서 탐색/AI 사유/원문 계층을 구분하고 native 다중 펼침과 키보드 포커스를 유지했다. 그룹 설명 DTO가 없어 등록된 내용 없음 표시. 원본·공통·DB/API·등록 로직 불변. frontend122/122, build/lint/diff, backend78통과/12skip/실패0. 실제 Edge5176 원본/신규·그룹 전환·다중 펼침·이력 비교·등록 활성화 및390px 본문 검수 완료. 서버 쓰기 없음. 공통 셸1280px 최소 폭에 따른 전체 가로 스크롤과 검수용 미저장 새로고침 확인창 후 복귀는 미완료. [상세 검수](sd-ai-grouping-content-review.md). PR #39 Draft 유지, dev-pm 통합 없음.
## 2026-10-22 Issue #38 AI 그룹핑 원본/신규 본문 분리

기존 AI 그룹핑-1 원본 본문을 독립 보존하고 grouping=review URL에서 30:70 추천 목록/상세와 요구사항 다중 행 펼침을 제공한다. 기존 INPUT 원문 스냅샷과 AI_DRAFT/DRAFT 사유만 표시하며 공통 껍데기/CSS, 메뉴, 인증, DB/API 계약은 유지했다. 프런트122/122·build/lint/diff 통과, 백엔드90건 중78통과/12skip/실패0. 실제 브라우저 원본/신규·이력 선택/비교·다중 펼침·등록 대상 활성화 확인. 미저장 이동 확인창 이후 자동 제어 중단으로 확인창 해제 후 복귀/좁은 화면 검수는 미완료이며 실제 DB 저장/확정은 수행하지 않았다. [범위·필드·검증 상세](sd-ai-grouping-content-review.md). dev-pm 직접 통합 없음.


## 2026-10-20 AI 그룹핑 진입을 요구사항 그룹관리로 이동

요구사항관리의 AI 그룹핑 버튼과 연결 래퍼를 요구사항 그룹관리 상단으로 옮겼다. 기존 ProjectGroupingWorkspace를 재사용하며 현재 프로젝트의 폐기되지 않은 요구사항 수를 전달한다. 그룹관리 로딩 완료 후 진입하고, 프로젝트가 바뀌면 이전 프로젝트의 그룹핑 화면을 숨긴다. 복귀 문구를 '요구사항 그룹관리로'로 변경하고 복귀 시 그룹 목록·요구사항을 다시 조회한다. 기존 그룹 상세 편집 상태는 마운트한 채 보존한다. 그룹핑 분석·초안 저장·검토·등록 API는 변경하지 않았다.

프런트119/119, build/lint/diff 통과. backend90건 중78통과·외부조건12skip. 실제 Edge5176에서 Basekit SD 설계 프로젝트의 그룹관리 → AI 그룹핑 → 기존 이력(요구사항22건·추천5개) 조회 → 그룹관리 복귀와 요구사항관리의 버튼 제거를 확인했다. 신규 AI 호출이나 실제 등록·저장은 검증에서 수행하지 않았다. backend/data 보존, dev-pm 직접 통합 없음.

## 2026-10-20 Host 확인 제거 · 로그인 시 재설계

사용자 결정으로 임시 Host 확인을 제거했다. `/api/core/window-access`와 WindowAccessController/Policy, EndpointPermissionProvider 및 MVC 실행 차단 interceptor를 삭제하고 메뉴 실행 설정 API의 Host/Principal 필수 조건도 제거했다. 다음 명시적 사용자 지시 전까지 Host 확인을 다시 추가하지 않는다. 로그인 구현 시 INNER/WINDOW/API 인증·권한을 새로 설계한다. Program–Endpoint·버튼 그룹 메타데이터, 순수 판정 규칙, 메뉴 설정의 루트/enum 검증은 유지한다. 현재는 로그인·서버 권한 집행 완료 상태가 아니다.

Window는 등록된 루트·프로그램·활성 컴포넌트를 확인해 즉시 렌더링한다. 기존 BASEKIT/LINEAR 디자인은 설정 목록에서 읽고 조회 실패 시 BASEKIT으로 표시하며 진입을 차단하지 않는다. 메뉴 빌더의 프로젝트 쿼리가 MDI 이전 경로에 붙는 최초 마운트 경합도 수정했다. 실제 Edge localhost:5176에서 좌측 메뉴 → 기존 빌더 URL과 Window URL 모두 Host 확인 없이 표시되고 project=SDP-001이 전달되는 것을 확인했다. 당시 연결 백엔드는 프로젝트 조회가 실패해 실제 후보 재생성은 미검증이며, 프런트 진입 검증과 API 격리 테스트를 구분한다. 기존 DB·backend/data는 변경하지 않았다. PR #36은 이미 병합되었고 이번 변경은 같은 sd-work의 새 PR로 검토한다.

검증: 프런트 119/119, build/lint/diff 통과. 백엔드 clean test 90건 중78통과·외부조건12skip, 실패0. 제거된 Host 강제 검사 전용 테스트6건을 제외했으며 common+production 혼합 프로필에서도 설정 조회/저장·공통 API가 Host 확인 없이 처리되는 회귀 테스트를 유지했다. 프런트는 설정 대기/실패 중 즉시 렌더링·LINEAR 디자인·잘못된 경로 차단·INNER 최초 진입 경합을 검증한다. 제한 환경의 Java attach 파이프 오류로 첫 실행은 중단하고 제한 밖에서 동일한 격리 H2 테스트를 재실행해 통과했다.

## 2026-10-18 SD 메뉴 설계 정식 진입

SD Module Manifest에 메뉴 설계(SD_MENU_DESIGN)를 등록했다. 좌측 순서는 요구사항 관리 → 요구사항 그룹 관리 → 메뉴 설계 → 기존 화면 설계이며 프로젝트 메뉴관리는 별도 유지한다. 기존 독립 `/standard-design/prototypes/menu-builder` 경로와 같은 컴포넌트를 사용한다. INNER는 기존 독립 경로, WINDOW는 기존 Shell의 `/window/STANDARD_DESIGN/SD_MENU_DESIGN`으로 실행된다. project 쿼리를 우선하고 없으면 선택된 SD 프로젝트를 전달하며, 컨텍스트가 없으면 빌더에서 선택한다. 그룹 분석의 새 창 링크는 같은 독립 경로에 해당 그룹의 PROJECT_ID를 전달하고 읽기 쉬운 액션으로 표시한다. 메뉴 설계는 브라우저 초안 편집이며 실제 메뉴 확정·등록은 미연결이다. COMMON 인증/권한/실행 설정 코드는 변경하지 않았다. 새 Manifest 항목에 필요한 생성 카탈로그만 갱신했다.

검증: frontend 115/115, build/lint/diff 통과. backend 96건 중84통과·12skip. 실제 Edge localhost:5176에서 메뉴 순서·버튼 노출, 프로젝트 쿼리 전달, 샘플 편집/Undo/Redo를 확인했다. 현재 실행 중인 8083 백엔드는 구버전으로 새 WINDOW 프로그램 접근과 menu-draft API를 제공하지 않아 WINDOW 전체 진입·실제 후보 생성·그룹 분석 진입 브라우저 완료는 미검증이다. 최신 SD 백엔드 재기동 후 PM 재검수가 필요하다. 자동 테스트로 Manifest 등록/카탈로그/프로젝트 우선순위·미선택/쿼리 보존을 검증했다. 기존 DnD·Depth 제한·근거·초안 저장 코드와 backend/data는 보존했다.


## 2026-10-18 실제 그룹 분석 기반 메뉴 초안 V1

독립 Menu Builder에 프로젝트 선택/분석 초안 만들기/프로젝트별 브라우저 저장·복원/샘플 분리/미저장 편집 보호를 연결했다. 실제 GROUP_DESIGN의 프로그램·기존 화면 후보를 근거 검증 후 그룹 폴더 아래 배치한다. 이전 버전/재검토 분석은 경고와 버전 표시를 유지하는 참고 초안이며 AI 새 계층 생성·메뉴 등록·매핑 저장은 미연결이다. 기존 메뉴 관계는 참고만 하며 원본을 변경하지 않는다. 그룹 분석 화면에 진입 링크를 추가했다.

기존 분석 목록 GET의 만료 갱신을 피하는 전용 SELECT 목록 경로를 추가했다. frontend112/112, build/lint/diff 통과. backend96건 중84통과/외부조건12skip. 실제 PostgreSQL 읽기 전용 서버8106/Edge5193에서 실제 후보 생성·출처·편집·Undo/Redo·DnD·저장복원·갱신취소·프로젝트 격리·빈 결과 검증. SD30개 테이블의 검증 전후 건수/전체 행 해시 동일. 기존 Menu Builder는 f9d3f69로 별도 보존했고 backend/data는 미추적 보존. 상세 [V1 계약과 검증](sd-menu-analysis-draft-v1.md). 실제 확정·서버저장·AI 계층 생성·대량 브라우저 부하는 후속 범위다.

## 2026-10-18 독립 AI 메뉴 빌더 UI 프로토타입

PR #35 병합 확인 후 기존 sd-work를 origin/dev-pm 75f0d19로 fast-forward 동기화했다. 독립 경로 `/baseKit/#/standard-design/prototypes/menu-builder`에서 예시 메뉴 13건의 트리 드래그 정렬·부모 변경·자손 동반, 최대3Depth/자기·후손 이동 차단, 보조 이동 버튼, 이름·설명·유형 편집, Undo/Redo, 초기화와 명시적 브라우저 로컬 저장을 제공한다. 기존 SD 토큰을 사용하며 모바일에서는 상세 패널을 아래로 배치한다. DB/API/AI 호출과 실제 메뉴 등록은 연결하지 않았고 기존 메뉴관리·요구사항·Revision 소스는 수정하지 않았다.

실행: SD 디렉토리에서 `npm run dev:sd -- --host 127.0.0.1 --port 5192`, 위 경로로 접속한다. 백엔드 실행 불필요. 저장은 현재 origin의 localStorage 전용 키이며 서버 저장이 아니다. Undo 이력은 현재 화면 세션에만 보존된다.

검증: frontend108/108(추가6건, 300메뉴 계층 이동 포함), build/lint 통과(기존 xlsx/chunk 경고). backend:test95건 중83통과/외부조건12skip, 격리 H2 사용. 실제 Edge에서 이름 변경/Undo/Redo/브라우저 저장 후 새로고침, 자손 동반 DnD 정렬·부모 변경,4Depth·후손 아래 드롭 차단, 보조 들여쓰기/내어쓰기, 초기화 확인. 390px 가로 넘침 없음, 콘솔 error0. 수백 메뉴의 실제 브라우저 부하·보조기기 낭독은 미검증. commit/push/후속PR 생성은 미수행, 기존 미추적 backend/data/ 보존.


## 2026-10-31 COMMON Role 관리 로컬 작업 보존 및 오류 수정

미커밋 RoleManagePage와 roleApi를 common-work에 보존한다. Role CRUD 및 Program/ButtonGroup 권한 조회·전체 저장을 기존 /api/core/roles 계약에 연결한다. Effect 본문의 동기 상태 갱신을 초기 상태와 역할 선택 이벤트로 이동하여 lint 오류 2건을 해결했다. 역할 변경 시 이전 권한을 초기화하고 오래된 조회 응답을 무시하며, 권한 조회 실패·조회 중에는 저장을 차단한다. 저장 중 역할 전환을 막고 ButtonGroup 조회 실패를 빈 목록으로 숨기지 않아 불완전한 권한 목록 저장을 방지한다.

실제 컴포넌트 Effect·핸들러 기반 회귀 4건(기본 거부, 오래된 응답/조회 실패, 저장 중 역할 유지, ButtonGroup 조회 실패)을 추가했다. 기존 메뉴 선택 테스트는 DB 메뉴 API·useMemo·현재 상태 구조에 맞게 fixture를 수정하고, 목록 조회 완료 후 저장된 실행 설정 및 하위 상속을 확인한다. 메뉴 제품 코드는 변경하지 않았다.

build/lint 및 frontend 106건 통과. backend:test는 외부 DB 환경변수를 제거한 격리 H2에서 95건 중83통과·외부 조건12skip·실패0. diff check 통과. 기존 xlsx import·번들 크기 경고 유지. 실제 브라우저 Role CRUD/권한 저장 및 운영 Host 권한 집행은 이번에 검증하지 않았다. 실제 DB migration·서버 재시작·dev-pm 통합은 수행하지 않았다. .env-check-tmp.txt는 보존하고 commit에서 제외한다. workroom CURRENT.md가 없어 사용자 직접 오류 수정·commit/push 지시를 적용했다.

## 2026-10-18 SD Revision 실제 개발 PostgreSQL 검증 완료

개발 PostgreSQL localhost:5432/basekit의 V21 성공 이력 및 정상 Flyway validate/migrate 확인. 현재 코드 8098/Edge 5188에서 Revision 초안 생성·저장·확정·취소, 첨부 ID/저장 키 승계·미리보기, 전체 논리 폐기·감사 이력, 그룹 REVIEW_REQUIRED/기존 검토 근거 보존 검증 완료. JDBC 변경 뒤 MyBatis 같은 세션의 오래된 projection 조회를 findOne flushCache로 최소 보완했다.

실제 PostgreSQL 롤백 통합 6건 포함 전체 backend 95건(89통과/조건6skip), frontend102/build/lint/diff 통과. V21 적용 후 기준과 최종 기존 SD 30개 테이블 전체 행 해시/건수 동일. 기존 요구사항161·그룹12·프로젝트 그룹핑2·그룹 분석39 및 관련 근거 보존. V21 적용 직전 전체 행 해시는 미수집이다. 전용 REV-REVIEW-20261018의 테스트 요구사항2건은 논리 폐기, 그룹1건/첨부1개/이력은 검증 근거로 보존한다.

COMMON 구버전 8099 기동/조회/생성/저장 성공. 구버전 쓰기는 Revision 정책을 우회할 수 있어 dev-pm PM 검토·병합 후 COMMON/SD 동일 새 빌드 전환·재기동 필요. 기존 SD8083은 신규 Revision 조회500, 새8098은200이며 원래 프로세스는 보존했다. dev-pm 직접 통합 없음. 상세 [실제 PostgreSQL 검증 기록](sd-revision-postgres-verification.md). 아래 이전 '적용 전' 항목은 당시 이력이다.
## 2026-10-18 SD 요구사항 Revision·폐기·첨부 이력

기존 sd-work에 변경 사유 필수의 작성중 Revision/저장/확정/취소, 실제 참조 기반 직접 수정 잠금, 버전별 첨부 연결, 전체 요구사항 폐기 감사, 그룹 REVIEW_REQUIRED 및 기존 근거 보존, 이력 비교 UI를 구현했다. 공통 UI 변경 없이 기존 FormModal/첨부 미리보기를 재사용했다. V21은 추가 테이블과 현행 첨부 연결만 만들며 기존 업로드·그룹·AI snapshot은 수정하지 않는다. 상세 정책/적용 경계는 [ADR 036](decisions/036-sd-requirement-revision-lifecycle.md).

격리 H2 전체 backend 87건(81 통과/외부 DB 6 skip), 추가 업그레이드·HTTP 검증을 포함한 Revision 통합 8건 통과. frontend 102건, build/lint 통과. 실제 별도 5187→8097 H2 화면에서 초안 생성/저장→현행 Rev 1 유지→Rev 2 확정→Rev 3 취소→전체 폐기, 사유/이력 비교/첨부 미리보기/읽기전용을 검증했다. 그룹 멤버1건과 검토 Rev1 snapshot 원문은 유지, 상태만 REVIEW_REQUIRED 확인. 공유 PostgreSQL은 읽기 전용으로 V20, 요구사항161·그룹12·이력12·첨부0·프로젝트 그룹핑2건이 작업 전후 동일함을 확인했다.

공유 PostgreSQL V21 적용, 기존 서버 재시작, dev-pm/COMMON 통합은 수행하지 않았다. PostgreSQL 실적용 및 운영 Host 검수는 후속 단계다. 취소/제외된 파일도 근거 보존을 위해 실체를 삭제하지 않는다.

## 2026-10-18 SD 프로젝트 전체 요구사항 AI 그룹핑

요구사항 관리의 전체 분석 워크스페이스, 목록/2열 카드, 편집·이동·추가·제외·합치기·나누기·미분류 배치·승인/보류·서버 초안/이력을 구현했다. PROJECT_GROUPING은 기존 그룹 분석과 분리하고 V19에 입력 snapshot/분할 RAW/사용자 초안/등록 근거를 보존한다. 승인한 선택 그룹만 기존 그룹관리 DRAFT로 생성하며 등록 중복·요구사항 변경·버전 충돌을 차단한다.

실제 회사 LLM + PostgreSQL에서 22건→추천 6그룹/미분류0 초안 생성. 실제 PostgreSQL DRAFT 등록/구성/근거/멱등 검증은 롤백하여 기존 요구사항22건·그룹1건 snapshot 동일 확인. frontend102 통과, backend81건 중75통과/조건6skip 및 PostgreSQL opt-in1통과, build/lint/diff 통과. 실제 Edge 목록/카드·편집 공유·재진입·상세 선택과 분할55→55 확인. sd 단독 프로필의 기존 Host 판정 때문에 인증 수정 없이 dev,sd로 8083 실행. 운영 Host/대규모 부하/좁은 화면은 미검증. [상세 계약과 검증](sd-project-grouping.md).

## 2026-10-18 PostgreSQL 단일 개발 DB 및 프로젝트 조회 복구

최신 dev-pm 병합 이후 COMMON 5174→8081과 SD 5176→8083 모두 common/sd 프로필로 로컬 PostgreSQL 5432에 연결되어 동일 프로젝트 요구사항을 조회했다. 화면에서 SDP-001만 보인 원인은 프로젝트 컨텍스트가 localStorage의 초기 mock SDP-001만 사용하고, PostgreSQL 요구사항의 실제 PROJECT_ID 집합을 가져오지 않았기 때문이다. BSDRREQ의 distinct PROJECT_ID를 읽기 전용으로 제공하는 프로젝트 참조 API와 컨텍스트 선택기 연동을 추가했다. 프로젝트 기본정보 테이블은 현재 DB migration에 없어 프로젝트 ID 외 이름·고객 정보는 브라우저에 저장된 기존 메타데이터만 표시하며, 새 ID는 ID 자체를 이름으로 보여준다.

local 실행 profile의 H2 파일 URL, Maven 런타임 H2 프로필, H2 전용 실행 문구를 제거하고 backend:run:local도 PostgreSQL common 설정을 쓰도록 정리했다. 테스트용 H2는 격리 단위·통합 검증에만 남겼다. 실제 DB migration이나 DML을 실행하지 않았고, 실행 서버 재시작 시 기존 ApplicationReady 작업이 DB를 기록할 수 있어 live 서버 재시작은 수행하지 않았다.

## 2026-10-18 COMMON 단독 프로필 1Depth 실행 복구

로그인 없는 개발환경 판정에 common 프로필이 누락되어 실제 5174→8081 common 단독 실행에서 Host 인증 403이 발생했다. common을 개발환경으로 인정하여 기존 1Depth INNER/WINDOW 설정 조회·저장과 독립 창 검사를 로그인 없이 지원한다. local 프로필 추가 및 datasource 변경 없음. Host 인증 연동은 사용자 결정에 따라 2차 사업으로 유보하며 기존 prod/production 제한과 원본 소속·WINDOW 설정 검사를 유지한다.

common 단독 프로필의 격리 H2 통합 검증에서 설정 저장·조회와 WINDOW 접근 성공, INNER 복귀 후 독립 접근 거부를 확인했다. backend 75건 중 70 통과/외부 PostgreSQL 5 skip, build/lint 통과. 실제 PostgreSQL DDL/DML 및 기존 서버 재시작은 수행하지 않았다. 기존 서버 시작 이벤트에 EndpointCollector 기록 및 분석 상태 UPDATE가 있어 DB 무변경 제약상 실행 반영은 보류한다. 기존 .env-check-tmp.txt 보존.

## 2026-10-18 COMMON 로그인 없는 1Depth 실행 복구

WINDOW/메뉴 실행 설정에만 추가된 Host Principal 요구와 LocalTestAuthProvider 때문에 로그인 없는 COMMON에서 403 및 독립 창 접근 차단이 발생했다. 임시 테스트 Provider·로그인 UI/안내를 제거하고 local/dev/test에서 실제 Provider와 Principal이 모두 없는 경우 기존 INNER와 같은 개발 실행을 허용했다. 실제 Provider의 프로그램/SAVE 검사, 원본 소속·WINDOW 설정 확인, prod/production 및 비개발 배포 차단은 유지한다. 컨트롤러 TODO와 ADR-035에 공통 로그인 시 INNER/WINDOW 정책 통합 경계를 명시했다. 신규 인증/SSO/DB/SD 화면 개발 없음.

실제 Edge 5174→8081의 local,common loopback 및 격리 H2 memory DB에서 1Depth SD 선택·WINDOW/LINEAR 저장·새로고침 조회·하위 읽기 전용 상속, SD 전용 창 ID 재사용, WBS 동일 창 전환, BASEKIT/LINEAR 셸 적용 확인. 시스템관리 INNER/BASEKIT 기본값 및 사용자관리 MDI 유지 확인. 개발자가이드 3Depth 검색 샘플 WINDOW 실행→2Depth 문서센터 동일 창 전환, INNER 복귀 후 독립 URL 차단 확인. 최종 검수 설정 SD WINDOW/LINEAR, SYS·DEV_GUIDE INNER/BASEKIT. memory 검수 설정은 서버 종료 시 소멸하며 실제 PostgreSQL·운영 배포는 미수행.

build/lint 및 frontend 90건 통과. backend:test 및 clean test 75건(70 통과, 외부 DB 조건 5 skip) 통과. diff check 통과. 기존 .env-check-tmp.txt 보존. common-work 유지, 원격 dev-pm 63bcb8e 확인만 수행, 신규 branch/worktree/merge/TASK/PLAN 없음.

## 2026-10-17 COMMON 메뉴 실행 회귀 수정

설정 API 장애 때 AppLayout의 executionSettingsReady가 false로 남아 모든 프로그램 실행을 차단했다. COMMON 5174의 실제 설정 요청은 HTTP 403(Host 인증 연결 필요), 사용자 로그는 백엔드 ECONNREFUSED였다. 준비 상태의 전역 차단을 제거하여 로딩/장애/미설정에서 원본 JSON·Manifest의 INNER/BASEKIT을 유지한다. 재조회 중에는 마지막 정상 설정을 보존하고 오래된 응답은 무시한다. WINDOW는 정상 수신한 명시 설정만 적용하며 서버 권한 정책은 변경하지 않았다. 잘못된 성공 응답도 검증하여 거부한다.

실제 Edge 5174에서 설정 실패 안내를 표시한 채 시스템관리 사용자관리, 개발자가이드 검색 샘플, Standard Design 프로젝트 화면 실행 확인. 격리 H2 8095/프런트 5185에서 V18 및 미설정 기본값, 메뉴관리 WINDOW 저장, LINEAR/BASEKIT 독립 셸, 동일 창 재사용, 새로고침 확인. 기존 8081의 인증 없는 WINDOW 요청은 HTTP 403 유지. 기존 DB 및 서버는 변경하지 않았다. 실제 PostgreSQL 마이그레이션과 운영 Host 연결은 미검증이다.

build/lint, 프런트 87건, 백엔드 75건(70 통과/5 외부 DB skip), diff check 통과. 클릭 및 연결 프로그램의 로딩/실패 회귀와 재조회 실패 시 기존 WINDOW 보존 테스트 포함. common-work에서 기존 .env-check-tmp.txt 보존. CURRENT.md 부재이며 사용자 직접 지시에 따라 별도 TASK/PLAN 승인 없이 수행했다. 원격 dev-pm은 기존 기준 63bcb8e로 확인했고 통합하지 않았다.

## 2026-10-17 COMMON 1Depth 실행 설정·독립 셸

common-work에서 기존 JSON/Module Manifest를 원본으로 유지하고 V18 BSMEXCFG의 1Depth 실행 설정을 runtime에 결합했다. 하위 상속 및 기본 INNER/BASEKIT, 메뉴관리 저장, WINDOW 고정 창 재사용, 독립 URL과 BASEKIT/LINEAR 셸을 구현했다. 운영은 Host Principal/Provider 및 일반 API Endpoint 매핑 부재 시 차단한다. 개발 WINDOW 우회는 dev/local + 명시적 opt-in에만 적용한다. 실제 Host 인증 인프라는 미구현 상태이며 운영 통합이 필요하다.

파일 소유권을 나눈 A/B/C 병렬 구현 후 통합 검증했다. frontend build/lint/82 tests 통과, backend 75건 중 70 pass/5 외부 DB skip, 실패 0. 별도 H2 memory/포트 브라우저에서 저장·상속·MDI·창 재사용·두 디자인·새로고침·직접 URL 거부 확인. 실제 PostgreSQL/운영 Host는 미검증. [ADR 035](decisions/035-menu-execution-and-standalone-shell.md), [검증 상세](common-menu-execution-verification.md). dev-pm merge/운영 배포는 수행하지 않는다.

## 2026-10-17 SD 분석 탭 문서형 보고서 UX

분석 유형·실행과 실행 이력·새로고침을 인접 배치하고 안내를 축약했다. 짧은 응답 테스트는 접힌 연결 진단으로 분리했다. SD 전용 GroupAnalysisReport가 기존 Adapter의 검증된 표시 결과를 제목→요약→업무영역→프로세스 후보→프로그램 후보→검토 의견 순서로 렌더링한다. 추천은 ID·사유 행으로 표시하고 공통 UI 버튼·FormField·메시지·색상 토큰을 재사용했다. 원본 JSON/Snapshot/HTTP와 실행 상세는 접힌 상세에 보존한다. COMMON은 수정하지 않았고 로딩·빈 결과·텍스트 fallback은 기존 공통 뷰어를 사용한다. 객체형 검토 의견은 키 대신 문자열 내용을 표시하고 전체 원본을 보존한다.

프로세스 설명에 명시된 화살표·줄바꿈만 단계로 표시한다. 현재 응답 계약에는 단계 관계와 별도 기능 목록이 없어 설명·목적을 그대로 표시하며 후보 간 순서는 추론하지 않는다. 업무 모드는 사용자 확인에 따라 다음 설계 범위로 제외했다. DB/API/자동 그룹핑/후보 확정 로직은 변경하지 않았다. 검증 결과는 아래 계약 문서에 기록한다.

## 2026-10-17 SD 분석 탭 COMMON 뷰어 연동

요구사항그룹관리의 상세/실행/이력 조회 결과를 adaptGroupAnalysis → LlmResultViewer로 연결했다. SD 표시 projection으로 요약·섹션·카드·근거를 구성하며 COMMON 소스, DB, 분석 실행/추천 선택/그룹 상태 API는 변경하지 않았다. 원본 JSON/Snapshot 상세 보존, 비검증 추천 RAW 복구 금지, 텍스트·파싱 실패 경고·빈 결과·실행 중 처리를 검증했다.

build/lint 및 frontend 85건 통과(추가 통합 3건), backend 68건 중 63 통과/외부 조건 5 skip, 실패 0. 기존 xlsx import 및 대형 chunk 경고 유지. 실제 5176/8083의 SDP-001 → 반품프로세스 → 분석에서 저장된 추천 GA-fa9941eacc7e4f04b32b26e996b7ef22(3건), 설계 GA-cdd0ab6b40e849d99326bdbdfb1e5f7d(요약/후보/근거)를 브라우저 확인했다. 새 LLM 호출·업무 데이터 저장은 수행하지 않았다. 스크린샷 확인은 완료했으나 도구의 파일 쓰기 EPERM으로 이미지 파일 저장은 미완료다. 사람 수정/확정 후 설계 DB 반영은 범위 밖이다.

## 2026-10-17 SD 그룹 분석 표시 Adapter

GROUP_DESIGN 최신/기존 구조와 GROUP_RECOMMENDATION 검증 결과를 SD 내부 표시 모델로 변환하는 순수 Adapter를 추가했다. 원문·입력 Snapshot을 보존하고 누락 필드/잘린 JSON/잘못된 타입을 경고로 방어한다. 그룹 상태·실행 이력·추천 선택 API와 UI는 유지했다. COMMON Props 확정 후 연결 및 SD UI 최종 통합은 남아 있다. [SD 데이터 계약](sd-group-analysis-adapter.md). Frontend 67건(Adapter 6건 포함), build/lint 통과. Backend 65건 중 60통과/외부 조건 5 skip, 실패 0. 기존 build 대형 chunk 경고만 존재. DB/COMMON/최종 UI 수정과 브라우저 통합 검수는 수행하지 않았다.


## 2026-10-13 PostgreSQL Analysis 근거 조회 500 수정

실제 SD PostgreSQL에서 그룹 보완 실행 SUCCESS 이후 Analysis 추가 모달 목록/상세가 500을 반환했다. RequirementAnalysisSourceService의 CREATED_AT Object 직접 캐스팅이 원인이다. PostgreSQL JDBC 비지정 조회는 java.sql.Timestamp, H2 검수는 OffsetDateTime을 반환해 기존 테스트에서 누락되었다. JDBC getObject(1, OffsetDateTime.class) 타입 지정 조회로 수정했다. 동일 PostgreSQL/실제 기존 실행 GA-b715da8ae18c42a18796bcb4108ad4e1을 별도 8105 검수 서버에서 목록/상세 HTTP 200 및 추천 5건 조회 확인. DB/데이터/프론트 변경 없음. backend 59통과/5 skip, diff check 통과. 기존 8083 서버는 실행 설정 보존을 위해 중지하지 않았으며 사용자 백엔드 재시작 후 적용된다.


## 2026-10-13 UUID 호환 수정 및 그룹 보완 재검증

프론트 UUID 생성을 공통 createUuid로 통합했다. 격리 H2 + 모의 LLM HTTP 브라우저에서 보완 3회, 그룹 3→5건 저장, 실행 간 누적 선택, 근거 연결, 5건 재분석, 설계 회귀, 추천 중복 차단을 확인했다. RAW/독립 이력 보존 및 console error 0. frontend build/lint/61건, backend 59통과/5 skip. DB/API 변경 없음. 회사 LLM/운영 PostgreSQL은 미검증. [재검증 상세 보고](sd-group-recommendation-recheck.md).


## 2026-10-13 그룹 보완 Analysis V0

그룹 밖 프로젝트 요구사항을 후보로 전달하는 GROUP_RECOMMENDATION을 추가했다. V17로 기존 GROUP_DESIGN과 구분하고 검증된 recommendedRequirements/원문 사유를 저장한다. 추가 모달은 보완 실행만 조회하며 누적 선택·사람의 저장·Analysis 근거 연결을 유지한다. 기존 설계 이력과 독립 추천 모델은 유지한다. frontend build/lint/56건, backend 64건(5 외부 DB skip) 통과. 격리 모의 LLM 브라우저에서 그룹 3→5건 저장·근거·중복 차단 확인. 실제 회사 LLM/운영 PostgreSQL과 대량 입력은 후속 검수. [계약·검증 보고](sd-group-recommendation-v0.md).

## 2026-10-13 SD 그룹 분석 흐름 및 추천 조회 수정

확정 전에 DRAFT 분석·수정·재분석을 반복하고 사람이 최종 확정하는 흐름으로 정정했다. REVIEW_REQUIRED에서도 분석 가능하며 원본 변경 시 DRAFT는 유지하고 확정 이후에는 기존 재검토 전환을 유지한다. 현재 저장 버전의 불변 Snapshot과 독립 실행 이력을 보존하며 공통 BaseTabs로 기본정보/분석을 전환한다.

추가 모달의 누락 원인은 독립 추천 BSDRANLS/BSDRARIT만 조회하고 그룹 분석 BSDRGANL은 조회하지 않았던 저장 모델 불일치다. 읽기 전용 analysis-sources API가 두 모델의 동일 프로젝트 실행을 projection으로 조회하며 V0 후보의 입력 근거 ID와 원문 명칭·설명을 표시한다. V16 BSDRGREV로 그룹 개요 출처를 별도 저장한다. 모달의 누적 선택 및 동일 Requirement 근거 합산을 유지한다.

Frontend 56건, build/lint, Backend 62건(57통과/외부 PostgreSQL 조건 5 skip), diff check 검증. 분리 H2 memory DB + 로컬 모의 LLM의 5186/8093 브라우저에서 DRAFT 실행/재실행/이력 보존, 탭 초안 유지, 미저장 실행 제한, 실행별 원문 사유, 2실행 누적 선택 및 그룹 저장/확정/원본 근거 재조회 확인. console error 0. 운영 PostgreSQL 적용과 실제 회사 LLM 연결, 인증 Host grant는 별도 통합 검수 사항이며 이번 단위에서 수행하지 않았다. 기존 5176 실행 서버는 보존했다. 상세 변경/한계는 [분석 흐름 수정 보고](sd-group-analysis-flow-fix.md)를 따른다.


이 문서는 새 작업자와 GPT Work가 실제 Repository 상태를 빠르게 파악하기 위한 기준 문서다. 특정 날짜나 과거 작업 branch가 아니라 최신 `dev-pm`과 열린 PR을 기준으로 갱신한다.

## 2026-10-07 SD 등록 버튼 검수 반영

목록의 신규 그룹 버튼을 제거하고 페이지 상단 공통 그룹 기능 영역 첫 버튼을 등록으로 통일했다. 같은 검수 단위에서 수정/추가/삭제 예정 행을 공통 상태 스타일로 연결하고 삭제 표시 후 상단 저장에 일괄 반영하도록 조정했다. 저장은 변경 여부와 무관하게 활성화하며 처리 중/읽기전용만 비활성화한다. Frontend 56건, Backend 46통과/5 skip, build/lint 및 브라우저 검수 통과. 0건 상태에서도 표시하며 기존 초안/미저장 보호 로직을 유지한다. 별도 sd-work commit/push 단위.

## 2026-10-07 SD 추가 UI 검수 반영

저장/확정/삭제를 페이지 최상단 공통 버튼 영역으로 이동하고 그룹/요구사항 관리의 공통 SearchPanel inline 배치를 통일했다. 공통 FormModal Footer 슬롯을 통해 미저장 그룹 변경의 변경 버리고 이동도 하단 버튼 줄로 이동했다. build/lint, Frontend 55건, Backend 51건(46통과/5 skip), 실제 브라우저 배치 검수·console error 0. 실데이터 저장 없이 검수했다. 별도 sd-work commit/push 단위이며 [상세 검수 보고](sd-requirement-group-ui-review.md)의 추가 검수 반영 절을 따른다.

## 2026-10-07 SD 요구사항 그룹 UI 표준 재정렬

sd-work에서 공통 Form Label 좌측 정렬, 공통 MasterDetail 내용 높이/전체 Empty 슬롯, 공통 Grid Small Action 표현을 보정하고 그룹 화면에 첫 행 선택·기본 접힌 SearchPanel·상단 Toolbar·공통 포함 사유 editor·Checkbox 다중 행 삭제를 적용했다. 기존 origin/dev-pm a2c6088은 이미 포함되어 있어 신규 기준 통합은 필요 없었다. 상세 파일·검증·잔여 범위는 [UI 검수 보고](sd-requirement-group-ui-review.md)를 따른다. build/lint, Frontend 55건, Backend 51건(46 통과/5 외부 DB skip), diff check 통과. 실제 브라우저는 격리 H2 memory DB에서 검수했다. 이번 단위는 sd-work commit/push로 종결하며 추가 검수는 별도 작업이다.

## 1. 프로젝트 단계

BaseKit은 Frontend Prototype을 기반으로 Spring REST와 실제 DB Foundation을 함께 확장하는 Full Stack 단계다. Admin Shell과 공통 관리 화면 패턴을 유지하면서 시스템 공통 V1의 API·DB 계약을 구체화한다.

목표는 여러 SI 프로젝트에서 반복 사용할 수 있는 다음 기반이다.

- 표준 Architecture
- 공통 Infrastructure/Business Foundation
- 개발 생산성 기준
- 코드와 문서가 함께 유지되는 작업 방식

현재는 **Level 1: 시스템 공통 Foundation** 단계다. 초급 개발자도 가이드와 규약을 따르면 일관된 화면과 코드를 만들 수 있고, 개발자 변경에도 프로젝트 스타일이 흔들리지 않는 기반을 목표로 한다.

## 2026-10-05 최종 dev-pm 통합 및 실행 검수 완료

사용자 승인으로 COMMON(`a928069`), DESIGN(`f2d156e`), SD(`7233375`)의 최종 작업을 dev-pm에 통합했다. 제품 통합 커밋은 `15c3805`이며, 오늘 종결 범위에는 DESIGN 문서·검수 기록도 포함한다. 기존 COMMON과 DESIGN 제품 UI 변경은 보존했다. 이전 Copilot 작업 트리의 Excel 구현은 현행 SD와 동일하여 재적용하지 않았고, 해당 미커밋 파일과 복구용 stash는 보존했다.

요구사항 목록 내용 컬럼 제거, 요구사항명 전체폭, 요구유형·상태 동일 행, 기본정보 설계 의견, AI 분석 탭 제거/구현 KEEP을 5173 실제 화면에서 확인했다. dev-pm 백엔드를 clean 재빌드·재실행하여 8080 health UP, PostgreSQL 기존 V11 및 11개 migration 검증, 요구사항 10건 조회와 DESIGN_OPINION 응답을 확인했다. 실데이터 수정·삭제는 수행하지 않았다.

통합본 build/lint, Frontend 회귀 53건, Backend H2 46건(41건 통과·외부 PostgreSQL 조건 5건 skip), git diff --check 통과. 브라우저 console error 0. 검수 주소: `http://localhost:5173/baseKit/#/standard-design/requirements`. 상세 범위와 남은 미검증 사항은 [오늘 작업 종결 보고](releases/2026-10-05-dev-pm-closeout.md)를 따른다. remote push와 main 승격은 수행하지 않았다. 아래 개별 작업 기록은 당시 검증 이력이다.

## DESIGN 선택 반영 운영 및 Endpoint 정렬 완료 (2026-10-05)

기준 dev-pm b28dc96 → design-work 현행화. 사용자 승인한 최소 공통 옵션 슬롯·공유 Detail Toolbar track으로 Endpoint Select를 Toolbar에 통합했다. Chrome 6조합에서 header 차이 0px, 빈 목록·너비 변경 유지, build/lint 및 Backend 42건(5 skip) 통과. 기능/API/DB/권한 의미 변경 없음. 제품 UI 파일 4개만 dev-pm에 cherry-pick하며 이번 문서/검수 스크립트/측정은 DESIGN 내부 산출물로 design-work에 유지한다. 아래 이전 작업 기록은 과거 이력이다.

## DESIGN 역할 정정 및 프로그램관리 UI 보정 (2026-10-05)

최신 dev-pm a928069를 포함한 design-work에서 DESIGN 문서를 재검토하고 실제 UI 표현 수정 책임을 명시했다. [역할 기준](design/DESIGN-role.md), [검토 결과](design/grid-status-type-badge/DESIGN-grid-badge-review.md). 상태 compact semantic Badge, 유형 neutral label, 공통 Toolbar Select 스타일 및 긴 Title/Action 표현 보정은 직접 적용했다. API/DB/권한/업무 매핑은 유지했다.

Chrome 실제 제품/fixture 검수: 1920/1440/1280 × 두 버튼 모드, row/header 32/34px·Badge 20px·Select 28px, JS 오류 0. Endpoint 옵션은 아직 Toolbar 밖이며 좌우 header 차이 36px로 미통과. [COMMON 옵션 삽입 계약 요청](design/grid-status-type-badge/COMMON-Endpoint-toolbar-request.md)을 분리했고, 공통 확장 후 DESIGN이 배치와 재검수를 마무리해야 한다. Endpoint 보정 전체 완료 판정은 보류한다. 사용자가 잔여 항목을 인지한 상태에서 design-work push 및 dev-pm merge를 승인했으며, 이번 UI 보정과 문서를 통합한다. COMMON 확장과 DESIGN 재검수는 후속 작업으로 유지한다. build/lint/Backend test(42건, 실패 0·외부 PostgreSQL 조건 5건 skip) 통과.

## 2. 코드까지 구현 완료
- Flyway V9 리소스 충돌 로컬 수정 (2026-10-05): Maven은 `backend/src/main/resources`와 `database/migration`을 모두 classpath에 복사한다. 공유 디렉터리의 `V9__create_sd_analysis.sql`은 backend의 V10과 동일한 SQL이므로 해당 구버전 파일만 Maven 복사 대상에서 제외했다. 기존 SQL/적용 이력을 수정하지 않았으며, 로컬 PostgreSQL에서 기존 V9 검증 후 V10 신규 적용, `mvnw.cmd clean spring-boot:run` 및 8080 health `UP` 확인. Frontend build/lint, Backend test 42건(실패 0, 오류 0, 외부 PostgreSQL 조건 5건 skip), `git diff --check` 통과. 작업 브랜치 `fix/flyway-v9-resource-collision`; 사용자의 기존 V9→V10 파일 변경과 함께 유지해야 한다.

- COMMON-002 (`common-work`): Program 표준 Grid 60:40 / 40:60 resizable Master/Detail, Program별 버튼 권한 그룹 DB 저장, Spring MVC Endpoint 자동수집·ACTIVE/STALE 상태, 다대다 Program 연결과 UNMAPPED 조회. 서버 권한 정책과 Host 인증 Provider 연결 계약 및 HTTP interceptor 검증 구현. 기본 실행에는 인증 Provider가 없으므로 운영 사용자 권한 집행 연결은 미완료다. Menu/Role/SD 확장은 제외. Frontend build/lint 통과, Backend 34건 중 29건 통과·외부 PostgreSQL 조건 5건 skip, 브라우저 1440×900·1280×800 검증. [ADR-033](decisions/033-program-endpoint-button-groups.md) · [RESULT](tasks/common/COMMON-002-RESULT.md)
- Worktree 공통 실행 프로필: Spring dev-pm/common/design/sd와 Vite mode로 5173~5176 / 8080~8083 고정 포트 제공. DB 설정과 API proxy 경로 유지. 실행 명령은 README의 Worktree 실행 프로필 참고.

- Standard Design Requirement Intake V1: Backend canonical Requirement·Menu 관계·Attachment (Flyway V5), 명시적 LocalStorage 이관, Project List-Detail 재사용, 복수 메뉴·파일·이미지 Preview. 프로젝트/메뉴 원본은 기존 구조와 논리 참조하며 OCR/LLM은 미구현. [ADR-031](decisions/031-requirement-intake-backend-boundary.md)
- 공통 `BaseFileUpload` V1: native input/drag & drop, 다중 파일, 정책 기반 사전검증, 파일별 진행률·취소·재시도·삭제, bounded concurrency와 XHR multipart transport. Requirement Attachment에 첫 적용. [ADR-032](decisions/032-base-file-upload-component.md) · [인계 보고서](base-file-upload-v1-handoff.md)
- Standard Design Project Menu V1: 프로젝트별 LEVEL/SINGLE 분류 방식, Project Menu CRUD REST/Flyway V7, Requirement의 별도 Project Menu 관계(BSDRRPML), 기존 시스템 MENU_KEYS 보존, Excel 진입점만 제공. 재귀 트리·Parser·AI 기능은 미구현.

- Standard Design Requirement Excel Import (2026-10-05, dev-pm 통합 완료): 공통 Excel Import를 재사용한 요구사항 양식·검증·저장 연결. 분석 V1은 별도 구현 후 KEEP하며 후속 그룹 분석에서 재사용한다. 기존 [Excel 인계 문서](sd-requirement-llm-handoff.md)는 당시 범위 기록이며 현행 분석·화면 상태는 ADR 033과 오늘 종결 보고를 따른다. 실제 회사 LLM 검증은 미완료.

Requirement Intake 검증: 신규 H2 API 통합 테스트와 Frontend build/lint 통과. 기존 전체 Backend 테스트 22건은 신규 통합 테스트 추가 전에 통과했으며 이 실행에서 연결된 Supabase PostgreSQL에 Flyway V5가 적용되었다. 추가 변경 후 전체 Backend 재실행은 외부 DB 변경 위험으로 자동 승인 검토가 거부되어 보류했고, 신규 대상 테스트만 H2로 재검증했다. 화면은 프로젝트 Context 선택 후 `요구사항 관리` 메뉴에서 확인한다.

- `frontend/`, `backend/`, `database/` Full Stack Repository 구조
- Java 21 + Spring Boot 3.5 기반 Backend Foundation
- JPA/Hibernate + MyBatis 혼용 기반과 Flyway Migration 경로
- 공통 API 성공·오류 응답과 Validation 예외 처리
- `/api/health`, Actuator Health, OpenAPI/Swagger UI
- Codespaces Java + Node + PostgreSQL 개발환경과 포트 전달
- Frontend·Backend를 함께 검증하는 GitHub Actions
- Maven Wrapper 기반의 OS 공통 Backend 실행과 PostgreSQL 없는 로컬 Spring Boot 스모크 프로필
- Core DB 상태 API와 REST → Service → MyBatis → H2 → Flyway V1 Marker 자동 통합검증
- Supabase PostgreSQL 17.6에서 Flyway V1 적용과 Core MyBatis Marker 조회 통합검증
- Flyway V2 `BSYCDGP`·`BSYCMCD`, JPA Schema 검증, MyBatis CRUD와 공통코드 REST API
- 공통코드관리 화면의 Backend 실데이터 조회 연결과 중복 Mock·타입 제거
- 공통코드관리 표준 CRUD 화면: 코드그룹 Master 선택, 공통코드 Detail 조회, 권한 기반 등록·수정·삭제, 공통 Form Modal, 즉시 목록 갱신과 사용자 오류 메시지
- 공통 DataTable/Grid 규격: 288px 기본 최소 높이, 416px 최대 높이 내부 Scroll, Header 34px, Row 32px, fixed/min/flex 컬럼 폭과 말줄임·전체값 Tooltip
- 공통코드 그룹별 동적 업무속성 기반: DATA/CONTROL/DISPLAY TYPE 분리, `BSYCADF` 정의·`BSYCAVL` 값, `FieldDefinition` Adapter와 공유 Metadata Grid/Form Renderer
- 공통 Master-Detail Multi-Grid 표준: 40:60 좌우 분할, Detail 38:62 상하 분할, 가용 Workspace 높이 기반 Grid와 고정 Message Area
- 공통 ActionButton: 동일 Action Code를 Icon + Text 또는 Icon Only로 렌더링하고, neutral compact token을 사용
- 공통 ActionButton 개인화: `UiPreferences` Adapter/Provider 기반 `ICON_TEXT`·`ICON_ONLY` 즉시 반영과 LocalStorage 유지, Skin Accent Save/Search/Danger semantic token
- 공통 `BaseKitMessage`: INFO/WARN/ERROR/SUCCESS 상태를 공통 icon·semantic token으로 표시하고 공통코드관리 32px 하단 Message Area에 적용
- 공통코드관리 AG Grid Inline Batch CRUD 1차: 코드그룹·속성정의·공통코드의 INSERTED/UPDATED/DELETED 상태 추적, 삭제 예정 표시와 배치 트랜잭션 저장 API
- 공통 AG Grid Metadata Editor/Validation: `FieldDefinition` 기반 NUMBER·SWITCH·SELECT·COLOR Editor 선택, REQUIRED·허용값 검증과 저장 차단, Header Pencil 제거

- React + Vite + TypeScript
- Compact 한 줄 Header / 1Depth Top / 2~3Depth Sidebar / Workspace 기반 Admin Shell
- Sidebar 전체 열기·닫기와 2Depth GROUP Accordion
- MDI Tab 열기, 전환, 개별·현재 외·전체 업무 Tab 닫기, 목록 및 이전·다음 이동
- Compact 업무 UI
- 사용자관리, 메뉴관리, 공통코드관리 Mock 화면
- 검색 Page Type 1 개발자 샘플
- 설정 기반 검색 Control 자동 생성과 공통 Action Rail
- 검색조건 1~5단 Layout, 조건 수 Guard와 첫 1단 유지 접기
- 개발자가이드 검색영역 1~5단 시각 검수 전환
- 검색 샘플 `types/config/mock/repository/page` 책임 분리
- Page 중심 구조와 실제 3단 검색을 적용한 Search Sample Type 2
- `frontend/meta/*.json` 기반 Metadata Repository
- Program Component Registry
- `ROLE × PROGRAM × ACTION_CODE` 계약과 `hasAction()` 기반
- Program/Menu/Action 참조 및 메뉴 최대 3Depth 검증
- GitHub Pages main 배포
- dev-pm 대상 PR 자동 build
- 행정안전부 공공표준용어 13,176건 조회·검색·페이징과 항목별 정제 Workbench
- 공공표준 원본과 BaseKit 정제 결과 분리
- 로컬 개발환경 `frontend/meta/term-curation.json` 안전 저장 및 정적 배포 브라우저 임시저장·JSON 내보내기
- 단어관리와 도메인관리 JSON Prototype
- 등록 단어 조합, 마지막 도메인 단어 Guard와 논리명·물리명·도메인 자동 미리보기
- 단어 신규등록·수정검토·검수완료 상태와 등록 전 유사어 검사
- 행정안전부 공통표준단어 3,284건 원본 반입과 용어 13,176건 약어 기반 자동 분리
- 용어 완전분리 12,523건과 미매칭 653건 구분
- 프로그램 선택 시 Sidebar 자동 닫기
- 표준데이터관리 2Depth 아래 단어·도메인·표준용어 3Depth 구성
- 용어 조합 단어 Drag & Drop 및 좌우 순서 변경
- 1Depth 클릭 2~3Depth 레이어 메뉴, 햄버거 클릭 좌측 Sidebar, 프로그램 선택 시 자동 닫기와 Sidebar Pin 고정·해제
- 기본·그린 스킨 선택과 핵심 색상 5개 Color Picker 기반 개인화·브라우저 저장
- 업무용 최적 1920×1080, 설계 기준 1440×900, 최소 1280×800 및 1280~1439px 노트북·태블릿 가로 반응형 기준
- 개발·검수 사이트 검색 `noindex` 적용, 공개 데이터·대표 AI 수집 봇 robots 정책 정의(도메인 루트 적용은 배포 환경 과제)
- 고객 용어집 전환 시 변경 대상·수정 상태·영향 프로그램·재테스트 증적을 관리하는 Impact Register 아이디어 승인
- 전체 사전 선행 정제 대신 기능 개발에 사용되는 단어·용어부터 검수하고 배포 시 APPROVED를 요구하는 점진 정제 정책 확정
- Hibernate/JPA는 Schema·DDL 초안, MyBatis는 업무 SQL, 운영은 승인된 Migration을 사용하며 관계 등급별로 물리 FK를 선택하는 정책 확정
- Header 알림 Badge 영역과 알림 count 표시 계약
- 시스템관리 > 테이블관리 메타데이터 조회 화면: 시스템 공통 V1 테이블 목록, 컬럼 정의, PK/FK, 필수 여부, 도메인과 용어 검토 상태 표시
- `frontend/meta/schema-tables.json` 기반 시스템 공통 V1 Schema Catalog Prototype
- 7자리 테이블명 `B + 모듈 2자리 + 테이블 코드 4자리`와 마지막 4자리 고정 SQL Alias 규칙
- 공통 감사 컬럼 `REG_DT`, `REG_BY`, `MOD_DT`, `MOD_BY`와 사용·논리삭제 `USE_YN`, `DEL_YN` 규칙
- Schema Catalog 공통 컬럼 자동 합성과 Frontend/Backend 공통 Base Entity 계약
- 공통 AA가 관리하는 `basekit-core`·`basekit-system-starter`를 업무 프로젝트에 임베드하고 필요 시 빈 Host로 실행하는 배포 Architecture 결정
- 개발자가이드 > BaseKit 문서센터에서 README와 docs Markdown 자동 수집·검색·상태별 조회
- `docs/releases` 기반 개발 반영 공지와 실제 샘플 프로그램 검수 동선 분리
- Product Module이 메뉴·프로그램·권한·Component를 소유하는 최소 Module Manifest와 Host Registry
- Standard Design 첫 Product Module의 프로젝트 관리·고객 표준 관리·화면 설계 Skeleton
- Standard Design 등록 제거 상태에서 BaseKit Core 단독 Production Build 검증
- Standard Design 회사 LLM Backend 경유 연결 Port/Adapter와 화면 설계 임시 연결 점검 UI
- 회사 LLM HTTP Client를 단순 요청 Factory로 고정하여 Windows 기동 시 JDK Client 자동구성 의존 제거
- Standard Design 화면 설계에서 회사 LLM에 직접 질문하고 단일 응답을 확인하는 저장 없는 Prompt Panel
- Standard Design 원본 CSV 기반 read-only 표준용어집 Adapter/API와 목록·상세 조회 화면
- Standard Design LLM 표준용어 추천 PoC: 후보 제한 context와 원본 상세 ID 재검증
- Standard Design LLM 추천 응답의 canonical CSV 재조립과 자유서술 표준정보 hallucination 차단
- Standard Design DA Design Lifecycle 1차: 프로젝트 Context, 계층 WBS, 요구사항 중심 WBS·화면·테이블 추적성, 화면/필드 및 DB 테이블/컬럼 계약, Schema Catalog 참조와 CRUD UI Skeleton
- Standard Design DA Lifecycle UI 표준화 Phase 1: Project/WBS/Requirement/Screen/DB 화면에 공통 Master-Detail Multi-Grid, 32px Message Area, retained Project Context, CRUD Toolbar와 Screen Field/DB Column Detail Grid 적용
- Standard Design 프로젝트 관리 Reference UX Phase 2: LIST 100%, 기본 30/70 resizable List-Detail, splitter 기반 목록 접기/펼치기와 Detail 100%, 검색·조회결과·선택 유지, compact ID, 저장 전 신규·SIMPLE_COPY 초안, 의미 있는 상태 메시지와 내부 scroll 적용. 현재 기준 branch에는 공통 List-Detail workspace가 없으므로 Module 내부 구성으로만 구현. 사용자 승인으로 dev-pm 통합, UI 및 자동 검증 완료([인계 보고서](project-reference-handoff.md))
- Standard Design Lifecycle Program의 Hash 경로 동기화: 기존 MDI 메뉴 진입과 새로고침 후 프로젝트·WBS·요구사항·화면·DB 설계 화면 복원
- Standard Design 프로젝트 관리 List-Detail UX: 프로젝트명 직접 상세 열기, LIST/DETAIL/DETAIL_EXPANDED 분리, 왼쪽 Working Set 검색/목록 유지, 상세 Mini Search Dialog, 조회 조건·결과·선택 유지, 신규·수정·복사·삭제 흐름 정리

## 3. 문서만 설계 완료

- 시스템 공통 V1 DB 구조 Draft: 회사·조직·직무·사용자·계정, 내부/공급업체 사용자 배정과 역할·프로그램·액션 권한 경계. UI Catalog까지 구현했으며 실제 DDL·Migration은 미구현
- Maven Artifact 분리, 내부 Repository 발행과 소비자 샘플 프로젝트
- Grid, Uploader, Editor, PDF Adapter
- 조직·법인·사용자 예외 및 데이터 범위 권한
- AI 메뉴 매뉴얼
- Business Object Lifecycle
- Internal/External Approval Provider
- Callback 멱등성, Status Query, Reconciliation
- Notification, Audit, Interface, Event Outbox

Lifecycle 문서는 `docs/basekit-business-object-lifecycle-architecture.md`에 Draft로 관리한다.

## 4. 코드와 문서 또는 목표의 불일치

- `hasAction()` 기반은 있으나 로그인 사용자 Context와 버튼 자동 제어는 연결되지 않았다.
- 회사관리, 역할관리, 시스템설정 Page 파일 일부는 존재하지만 현재 Program Registry와 메뉴에 연결되지 않았다.
- 실제 Backend 권한 검증이 없으므로 Frontend 권한만으로 보안을 보장할 수 없다.
- 표준용어 정제 결과는 JSON 단계이며 DB 저장, 동시 편집, 세부 변경 이력은 아직 없다.

## 5. 아직 결정 필요

- 로그인 사용자/역할 Context
- 버튼 숨김, 비활성화, 읽기전용 정책
- Backend 권한 검증과 데이터 범위 권한
- Lifecycle ERD, 동시성, Projection, Outbox, Version
- 외부결재 취소·회수 및 Callback 보안
- 공공표준 용어의 BaseKit 채택 기준과 기존 `PERMISSION` 등 명명 충돌 처리
- 채택 용어의 `terms.json`·`domains.json` 승격 승인 절차
- 동일한 마지막 단어에 복수 도메인이 연결될 때 도메인 선택 규칙
- 용어 조합 결과의 승인·등록·폐기·영향 분석 Workflow
- Schema Catalog의 REVIEW 용어 확정 및 승인된 Flyway DDL 승격 절차
- `SYST`, `SYCO`, `IUAS`, `VUAS`, `RPAC` 테이블 코드 가독성 최종 검토
- 삭제 복구·물리 파기 예외·감사값 입력 책임·동시성 Version은 시스템 공통 구현 후 일괄 검토
- Starter 실행 모드, Migration 소유자와 Scheduler 중복 실행 방지 방식
- Screen Field와 DB Column의 명시적 연결 계약 및 검증 정책
- 회사 LLM 실환경 URL·인증정보 주입 후 Connectivity 검수

## 6. Git 및 PR 상태 확인

작업 시작 시 문서에 적힌 branch 이름을 그대로 믿지 말고 다음을 실행한다.

```powershell
git fetch origin --prune
git status
git branch -a
gh pr list --repo caronkwon-dotcom/baseKit
```

작업 흐름은 `feature → dev-pm → 로컬 검수·승인 → main`이다. 자세한 기준은 ADR 008을 따른다.

## 7. 우선순위 WBS

프로젝트는 원칙적으로 주 1회 주말 작업을 기준으로 운영한다. 매 작업 시작 시 이번 주 목표와 완료 기준을 정하고, 종료 시 현재 상태와 다음 작업을 갱신한다. 새로운 아이디어가 들어오면 `docs/ideas/`에 먼저 기록하고 영향과 긴급성을 검토해 우선순위를 조정한다.

### WBS 0. 복구·문서 영속화

목표: PC와 대화 기록을 잃어도 GitHub clone만으로 작업을 재개한다.

완료 기준:

- AGENTS, README, 복구 가이드, 현재 상태, ADR 일치
- Node.js와 검증 명령 명시
- 중요 Context가 Repository에 보존됨

### WBS 1. 메뉴 3Depth UI

선행조건: Metadata Repository와 최대 Depth 검증 완료.

범위:

- 1Depth Top Menu
- 2~3Depth Left Sidebar
- 활성·열림 상태
- 4Depth Guard 검증
- MDI 동작 유지

완료 상태:

- 1Depth Top Menu와 선택 영역별 Sidebar 구현
- 2Depth GROUP Accordion과 3Depth Program 구현
- Sidebar Toggle과 작은 화면 Overlay 구현
- Home 고정, MDI 목록·이동·일괄 닫기 구현
- Drag & Drop 순서 변경은 사용성 검증 후 별도 후보로 유지

### WBS 2. 로그인 권한 Context

범위:

- 로그인 사용자와 역할 Mock Context
- `hasAction(programKey, actionCode)` UI 계약
- 공통 Action 설정과 버튼 제어
- Backend 검증 경계 문서화

### WBS 3. 시스템관리 기준 화면

범위:

- 회사, 역할·권한, 시스템설정 연결
- 공통 Search/Grid/Detail 패턴
- Mock Repository와 향후 REST Adapter 경계

### WBS 4. Business Object Lifecycle V1 설계 확정

범위:

- V1 ERD
- Transaction과 동시성
- Projection과 History
- Internal Approval
- Event/Outbox 결정

설계 승인 후에만 구현 WBS를 시작한다.

### WBS 3-1. 표준용어·도메인 Foundation

범위:

- 공공표준용어 원본 조회와 정제 상태 관리
- BaseKit 물리명, 도메인, 별칭과 검토 메모 관리
- 단어·용어·도메인 관리 모델 및 검증 규칙
- 논리명 기반 컬럼 설계와 DDL 생성으로 단계적 확장

현재 상태:

- 용어 정제 List View와 JSON 저장 Prototype 구현
- 단어·도메인 관리와 용어 조합 Guard Prototype 구현
- 채택 승격, 기존 용어 자동 분해, DDL 생성은 후속 작업

### WBS 5. 공통 Starter 배포 경계

범위:

- 현재 시스템 공통 V1의 공개 API·SPI·내부 구현 경계 정의
- 임베드 Starter와 선택형 빈 Host의 동일 Artifact 사용
- Migration·Scheduler·관리 API 중복 실행 Guard
- 내부 Maven Repository 발행과 고정 Version 적용 절차
- 소비자 샘플 프로젝트를 통한 Patch·영향범위·회귀검증 확인

현재 상태:

- 배포 Architecture와 단계적 적용 순서 확정
- 현재 단일 Repository를 유지하며 시스템 공통 V1 계약을 먼저 완성
- 통합 Frontend Portal과 상용 UI 라이선스 전략은 후속 아이디어로 분리

### WBS 6. Product Module Foundation

목표: BaseKit Core를 유지하면서 Product Module이 자기 화면과 Metadata를 독립적으로 소유한다.

완료 상태:

- `ApplicationModule` Manifest와 Host Module Registry 구현
- Standard Design 초기 3개 화면을 Module Manifest로 등록
- 중앙 Program 목록은 BaseKit Core 프로그램만 관리
- Module 등록 제거 후 BaseKit 단독 Build 검증

다음 범위:

- Screen Field-to-Column 수동 연결과 검증 정책
- 설계 대상 시스템의 Menu·Role·Program Metadata와 BaseKit Runtime 권한의 명확한 분리

## 8. 다음 추천 작업

### dev-pm 반영: AG Grid 입력 길이·YN 표시 보정

- Schema Catalog의 문자열 길이를 `FieldDefinition.maxLength`로 전달하고 Grid 편집 중 현재/최대 길이를 표시한다.
- 최대 길이 초과 입력과 붙여넣기는 Cell Editor에서 차단하며 Backend 검증은 최종 방어선으로 유지한다.
- 길이 검증 오류는 사용자용 필드명 메시지로 변환하고 YN Switch Cell의 말줄임과 최소 폭을 보정한다.
- 이번 변경은 `feature/ag-grid-input-ux-length-switch`에서 검증한 뒤 dev-pm에 통합했다.

### dev-pm 반영: AG Grid Community 1차 PoC

- 코드관리 3개 Grid에만 AG Grid Community 36.2.0 Wrapper/Adapter 적용. FieldDefinition·MetadataForm·Backend/DB 계약과 기존 Grid 보존.
- 20/500/2,000행 동적 컬럼·스크롤, 선택·정렬·Resize, 독립 Inline Editing Fixture 검수 완료.
- Build/TypeScript/Lint, Backend 21 tests, Adapter 검사 통과. 상세 결과와 화면 캡처는 [PoC 보고서](poc/ag-grid-community-poc.md) 참고.
- dev-pm에 PoC를 반영했으며, 전면 채택 또는 다른 화면 Migration은 결정·구현하지 않았다.
- 다음 작업: PoC 결과를 기준으로 전체 채택 여부와 후속 화면 Migration 범위를 결정한다.
### 진행 중: PROGRAM 관리 DB화

- `BSYPROG` Flyway V4, JPA Schema Validate, MyBatis CRUD와 REST API 구현
- DB PROGRAM과 Frontend Component Registry 책임 분리
- 공통코드 Option Source와 `FieldDefinition / MetadataForm / ProgramDataGrid` 재사용
- MENU·ROLE·PERMISSION DB화는 이번 범위에서 제외

Standard Design의 `Screen Design Schema v0.1`을 정의하되 상세 UI 구현 전에 설계 대상, 화면 구조, 검색·그리드·상세·Action Metadata와 Version 경계를 확정한다. BaseKit 시스템 공통 V1 DDL·Backend 연결은 독립 WBS로 유지한다.

연말까지의 목표는 Level 1 시스템 Foundation의 핵심 규약, 기준 화면, 개발자 가이드와 Frontend 공통 구조를 실제 다음 SI 프로젝트에서 시작점으로 사용할 수 있는 수준까지 확보하는 것이다. 주간 목표는 이 목표에 기여하는 작은 검증 단위로 나눈다.

## 9. 갱신 규칙

- 기능 PR이 `dev-pm`에 병합될 때 관련 상태를 갱신한다.
- 완료된 작업은 WBS에서 제거하지 않고 구현 완료 영역으로 이동한다.
- 일시적인 로그, 대화 원문, 특정 작업자 지시는 기록하지 않는다.
- PR 번호는 진행 중 확인에 꼭 필요한 경우만 일시적으로 기록한다.
- 미구현 아이디어는 구현·설계 완료 항목과 섞지 않고 `docs/ideas/`에서 상태별로 관리한다.
- 아이디어가 승인되면 관련 ADR, Architecture 문서와 WBS로 이동한다.
- 주간 작업 종료 시 완료 내용, 남은 문제, 다음 주 목표를 갱신한다.

## Grid 공통화 2차 작업 (2026-09-27, dev-pm 반영)

`codex/grid-commonization-phase-2`는 `dev-pm` `24db386`에서 시작해 `0d4367f`에 통합했다. `BaseKitDataGrid`가 행 상태 저장소의 추가·선택 행 삭제를 권한 적용되는 Grid Toolbar Action으로 연결하는 `batchActions` 계약을 제공하고, 선택 행이 없을 때 삭제 Action을 비활성화한다. L1R2 Master Grid 샘플은 이 계약을 사용한다. Frontend build/lint와 `git diff --check`를 통과했다. Backend 테스트는 Backend 변경이 없고 이 환경에서 외부 DB 연결 가능성이 있어 실행하지 않았다. 실제 UI 검수는 수행하지 않았다. 작업 시작 당시 있던 검색 가이드 변경, 첨부 데이터, 별도 미추적 파일은 이 기능과 무관하여 별도로 보존한다.

## Grid Row State CSS 공통화 보완 (2026-09-27)

`BaseKitDataGrid`는 `GridRowState`를 `NORMAL / INSERTED / UPDATED / DELETED` 표준 행 class로 변환하고 사용자 class 및 `currentRowKey` class와 함께 적용한다. `CodeManagePage`의 중복 상태 class 매핑은 제거했으며 기존 `basekitGrid.css` 디자인은 변경하지 않았다. Frontend 테스트 38건, build, lint, `git diff --check`를 통과했다. L1R2 브라우저 확인에서 선택 상태가 INSERTED/DELETED 배경을 덮지 않았고 DELETED 취소선·아이콘, 현재행과 상태 class 공존, 신규 행 삭제 정책을 확인했다. CodeManagePage는 공통 경로 및 회귀 테스트로 확인했으며 실제 Backend 데이터가 필요한 화면 조작은 수행하지 않았다.

## Project Working Set 후속 검수 (2026-09-20)

`feature/project-working-set-search`에서 `fe55992` 기반 후속 초안 `5bef92f`를 보존하고 Mini Search/Working Set 개선을 마무리했다. 이번 변경은 dev-pm 미통합이다. 중복 context 제거, 좌우 action 분리, 조회 스냅샷 유지, FormModal 재사용, 상세 저장 후 작업 집합 유지가 구현됐다. build/lint, Project 회귀 9개, grid assertion 18개, backend 22개 통과. 실제 UI 주요 흐름 확인; 삭제 확인창 이후 브라우저 제어 제한과 미검증 오류 주입 범위는 [인계 보고서](project-reference-handoff.md)에 기록했다.

Project Working Set 후속 변경은 2026-09-20 사용자 명시 승인으로 dev-pm 통합한다. 공통 버튼 설정 79f224b를 보존하여 함께 검증했으며 UI 미확인 범위는 인계 보고서를 따른다.

## Project Inline Search 후속 개선 (2026-09-20, feature 검수 대기)

`feature/project-inline-search`는 dev-pm `9b0eff5` 기준이다. 중앙 검색 Dialog를 왼쪽 Inline Search로 교체하고 폼 label/input을 좌우로 통일했다. 상세 identity와 검색 결과를 분리하며 결과 밖 기존 상세 저장은 Working Set에 추가하지 않는다. 버튼 label 표시는 Project 화면에서만 명시한다. build/lint, Project 11개, grid 18개, backend 22개 통과. 실제 UI 검증 범위와 native confirm 도구 제한은 [후속 보고서](project-inline-search-verification.md)를 참고한다. 이번 변경은 dev-pm 미통합이다.

## Project Foundation / Shared Project Context (2026-09-23, feature 검수 대기)

`feature/da-project-foundation`은 최신 `origin/dev-pm` `2e48aacc`에서 시작했다. Project 기본정보에 필수 시작/종료일과 기간 검증을 추가하고, USER와 분리된 MEMBER 프로필 및 프로젝트별 PROJECT_MEMBER 투입정보를 browser localStorage 기반 Reference로 구현했다. WBS, Requirements, Screen Design, DB Design에 PageHeader Project Context 선택기를 제공하고, 컨텍스트가 없으면 진입 전 선택을 요구한다. Project Management는 선택 프로젝트가 없을 때도 진입 가능하다. DB/API Migration은 없다. 상세 정책은 [ADR-031](decisions/031-standard-design-project-foundation-and-context.md)을 따른다. 자동 검증은 frontend build/lint, frontend regression 15개, backend 22개 통과. 브라우저에서는 프로젝트 상세와 멤버 등록, context guard에서 프로젝트 선택 후 WBS 표시를 확인했다. 빈 프로젝트 저장소 상태, 다중 프로젝트 context 전환, 좁은 뷰포트 세부 접근성은 추가 검수 대상으로 남긴다.

## Project Foundation UI Fix (2026-09-23, feature 검수 대기)

`feature/da-project-foundation-ui-fix`는 최신 `origin/dev-pm` `03179a2`에 미병합 상태였던 Project Foundation feature를 보존 병합한 뒤 UI 검수 누락만 보완했다. WBS, Requirements, Screen Design, DB Design의 compact Project Context selector와 조회/등록/저장/삭제 Action을 PageHeader 우측 한 영역으로 정렬하고 본문의 별도 Action 행을 제거했다. Project Search Dialog는 기존 Project 검색 조건과 filter 함수를 재사용한다. 브라우저에서 Project 날짜/Member Grid, Member 추가, 2개 프로젝트 context 전환, 4개 SD 화면 context 유지, context 없는 직접 진입 Guard와 취소 시 기존 화면 유지를 확인했다. 프로젝트 전환 뒤 이전 Member 선택 ID가 남는 회귀도 함께 수정했다.

후속 UI 정리에서는 Project List의 `신규`, Detail의 `신규/복사/저장/삭제`를 PageHeader 우측으로 이동했다. Detail Master는 `프로젝트 목록 (N건) / 검색`과 Working Set Grid를 유지하고, 검색은 LIST와 동일한 Inline Search를 Grid 상단에서 펼치거나 접는다. Project Context 선택에만 공통 Project Search Dialog를 사용한다. Project 기본정보는 3열 compact form과 2행 설명으로 줄였고 Project Member Grid가 남은 높이를 사용한다. WBS, Requirements, Screen Design, DB Design Header의 상시 설명문도 제거했다. 모델, Repository, 저장 및 Context/Guard 로직은 변경하지 않았다.

## UI-03 HIGH 위험 보정 (2026-09-24, dev-pm 반영)

`codex/ui03-high-risk`는 `origin/dev-pm` `ffa806a` 기준으로 공통 Grid의 기본/사용자 지정 Toolbar Action에 동일한 `ROLE × PROGRAM × ACTION_CODE` 필터를 적용하고, 공통코드관리의 행추가·행삭제·변경취소·저장 권한을 명시한다. 우측 속성정의·공통코드는 저장한 Dataset만 재조회하여 다른 Grid의 미저장 변경을 유지한다. dev-pm에 반영됐으며 UI-03 Catalog 승격은 아직 하지 않았다. Frontend build/lint, 관련 테스트 18개, Backend 테스트 22개와 격리 Mock API 브라우저 저장·변경취소 검증을 통과했다.

## Compact Business UI Density (2026-09-24, dev-pm 반영)

`codex/compact-business-ui-density`는 `origin/dev-pm` `ffa806a`에서 시작한 독립 변경이다. 공통 PageHeader와 SearchPanel의 세로 여백, 검색 Control 높이(30px), Workspace 간격만 조정한다. 공통코드관리 1440×900 화면에서 PageHeader 24.8→26px, SearchPanel 55.6→41.6px, 첫 Grid 시작 위치 177.2→158.4px로 측정했다. Grid CRUD, 40:60/38:62 비율, Toolbar와 Message Area 높이는 변경하지 않았다. dev-pm에 반영됐다.

## Ultra Compact Density (2026-09-25, dev-pm 반영)

`codex/ultra-compact-density`는 `origin/dev-pm` `191f871`에서 시작했다. 공통 Top Navigation, PageHeader, SearchPanel과 문서센터 Toolbar의 상단 밀도만 조정한다. 1440×900 공통코드관리 기준 Top Navigation 46→42px, PageHeader 26→24px, SearchPanel 41.6→35.6px, 검색 Control 30→26px이며 첫 Grid 시작 위치는 158.4→145.4px이다. 문서센터 Toolbar는 38→36px, 본문 높이는 734→743px이다. Grid Row/Inline Editor와 Message Area는 유지한다. `d08718c`에서 dev-pm에 반영됐다.

## UI-03 Reference Source 정리 (2026-09-26, feature 검수 대기)

`feature/ui03-reference-source-standardization`은 `origin/dev-pm` `bc7b7b6` 기준이다. 공통코드관리 AG Grid의 ColDef 생성 경로를 Production `BaseKitDataGrid → gridColumnAdapter.toGridColumns`로 단일화하고 `GridEditing<T>`와 동적 Metadata 컬럼 Key 계약을 공유한다. 저장 Payload Mapper와 JSX 명명을 정리했으며, 운영 화면에서 사용하지 않는 `MetadataAgGrid`는 PoC 영역으로 격리했다. Production Adapter 회귀 테스트와 기존 Grid 테스트를 통과했지만, UI-03 Catalog 최종 승격은 PM 승인 전이다. 동적 속성별 `maxLength`는 현재 정의 Type·DTO·DB Schema에 없으므로 임의 길이 규칙을 추가하지 않았다.

## 공통 Excel Import V1 (2026-09-30, codex-work 검수 대기)

`frontend/src/components/common/excel`에 업무 독립적인 Excel Template 생성, `.xlsx/.xls` 첫 Sheet 파싱, Header/필수값/빈 Row 검증, 업무별 Row Validation·Mapping callback, Preview Grid, 정상/오류 건수 표시를 구현했다. UI는 기존 `FormModal`과 `DataTable`을 재사용하며 Import 전에는 저장 callback을 호출하지 않는다. Header 오류 또는 Row 오류가 있으면 Import를 막고, 오류가 없는 유효 Row만 `mapRow → onImport`로 전달한다. 업무 화면에서는 `ExcelImport`에 `columns`, `validateRow`, `mapRow`, `onImport`만 연결한다.

추가 dependency는 `xlsx`이며, Template은 정적 `/public` 파일이 아니라 Column Definition으로 동적 생성한다. Requirement 화면/API/DTO는 연결하지 않았다.
## Program Discovery 기반 프로그램 관리 V1 (2026-09-30, codex-work 검수 대기)

기존 `programDiscovery`, Module Manifest, Core Registry와 읽기 전용 `BSYPROG` 조회를 병합해 Source/DB 상태(`AVAILABLE`, `NEW`, `MISSING_SOURCE`)를 표시하는 프로그램 관리 V1을 구현했다. 화면은 공통 `MasterDetailMultiGrid`의 stacked 모드로 Program Grid 상단·Action Grid 하단을 배치하고, `ProgramDataGrid`, `BaseKitDataGrid`, `useGridRowState`, 공통 Editable Cell/YN Switch/Message Area를 재사용한다. Program의 Registry 필드와 Action의 운영 편집 필드는 Inline Batch 상태(`UPDATED`) 및 변경취소를 지원하며, Program 저장은 기존 `programApi.update`를 사용한다. Action Registry 저장 API는 현재 계약에 없어 별도 API를 추가하지 않았다. Program과 Action은 Source 기준으로 목록화하며 COMMON/CUSTOM Action을 동일한 `ACTION_KEY` 계약으로 표시한다. DB에만 존재하는 Program은 삭제하지 않고 `MISSING_SOURCE`로 유지한다. Role 권한 UI와 Endpoint Enforcement는 범위에 포함하지 않았다.

## Menu V2 Backend Foundation (2026-10-03, codex-work 검수 대기)

`BSYMENU` Flyway V7과 JPA Schema Validate Entity, MyBatis CRUD/Tree Mapper, REST Controller, Service Validation, 도메인 예외 처리와 H2 통합 테스트를 구현했다. `MENU_LEVEL`은 저장하지 않고 Tree 응답에서 계산하며, Phase 1은 FOLDER/PAGE만 허용한다. FOLDER는 Program을 가질 수 없고 PAGE는 활성 `BSYPROG`를 필수로 참조한다. 기존 `frontend/meta/menus.json` Seed, MenuManagePage DB 연결, Runtime 전환, Role/Permission은 범위에 포함하지 않았다. H2 기반 전체 Backend 테스트와 Menu 통합 테스트를 통과했으며, 외부 PostgreSQL은 기존 V7 Migration checksum 불일치로 별도 검증이 보류되었다.

## 2026-10-05 COMMON SD Excel 지원

기존 columns/validateRow/mapRow/onImport 계약 유지. 파싱·반영 잠금, Preview 초기화, Header/행 오류 분리, 물리 Excel 행 번호, 선택 title/submitLabel/disabled 및 FormModal submitDisabled를 보완했다. 상세 계약과 검증은 [SD Excel COMMON 인계](sd-excel-common-handoff.md) 참고. Frontend build/lint 및 42건 테스트, 외부 DB 환경변수를 제거한 Backend 30건(5 skip)이 통과했다. SD 업무 로직·LLM Client·시스템 Program/Runtime/권한 변경은 없다. Modal focus와 실화면 SD/LLM 연결은 후속 검증 범위다.

## SD 요구사항 분석 V1 (2026-10-05, dev-pm 통합 완료)
- 구현: Flyway V9, `standarddesign/analysis` 백엔드(분석·후보·확정·생성 API), `RequirementAnalysisPanel` 4단계 UX, STALE·버전 충돌·생성 멱등성. 결정은 `docs/decisions/033-sd-requirement-analysis-v1.md`.
- 검증: 백엔드 전체 테스트(H2) 통과, Frontend lint/build/node test 46건 통과.
- 미검증: 실제 회사 LLM(`COMPANY_LLM_*` 미설정), 승인 DB(PostgreSQL), 브라우저 수동 검수.
- 후속 필수: Requirement 단위 Lock과 OWNER/LOCK OWNER 분리, `SD_*` 테이블 명칭 확정, 사용자 승인된 Program 메뉴 연결 정책.

## SD V1 리뷰 보완 (B01/B02/R01/R02/R04)

구현 완료·dev-pm 통합. 상세는 ADR 033 '리뷰 보완' 참조. 실제 LLM·분석 파이프라인의 PostgreSQL 통합 검증은 미완료.

## 요구사항 화면 정리 인수인계 (2026-10-05, dev-pm 통합 완료)

- 기존 sd / sd-work에서 Copilot 미커밋 변경을 보존하며 진행. 신규 branch/worktree 및 commit/push/merge 없음.
- 목록 DESCRIPTION 컬럼 제거, 요구사항명 전체 폭 및 요구유형+상태 같은 줄 배치 적용.
- 상세 AI 분석 탭과 import/렌더 연결만 제거. RequirementAnalysisPanel, backend/API/상태/테스트 구현은 KEEP하며 후속 요구사항 그룹 분석에서 재사용 예정. 신규 그룹 분석 기능은 구현하지 않음.
- 설계 의견: 기본정보 PROCESS_DESCRIPTION 아래에 입력을 연결하고 BSDRREQ.DESIGN_OPINION 및 기존 Requirement 조회/저장 API를 최소 확장. V11은 최신 분석 스냅샷 의견을 초기값으로 이관하며 BSDAAREQ 원본은 보존. 이전 클라이언트의 누락/null 의견은 수정 시 현재 값을 유지하고 빈 문자열은 명시적 삭제로 처리. 의견 변경은 기존 MOD_DT 버전 검사에 반영됨. 향후 그룹 분석은 이 필드를 입력으로 연결할 예정이며 이번 작업에서 분석 계약은 변경하지 않음.
- 검증: frontend build/lint 통과, 분석·Excel 단위 테스트 11건 통과, 전체 backend H2 test 프로필 42건(실행 37건 통과, 5건 skip), git diff --check 통과. 설계 의견 생성/수정/조회/목록/지우기 및 기존 클라이언트 호환 테스트 추가. 실제 브라우저 시각 검증·실제 PostgreSQL 적용·실제 LLM 검증은 미실행.
## SD dev-pm 최신화 및 backend 재빌드 (2026-10-05)

- sd-work에서 dev-pm/origin/dev-pm a928069을 fast-forward 병합. 기존 Copilot/요구사항 화면 정리 미커밋 작업은 stash 후 apply로 보존. 복구용 stash는 유지함. 신규 branch/worktree 및 push 없음.
- Flyway 오류 원인: DB 이력 V9=공통 endpoint permission(1801662515), V10=SD 분석(-488513351)에 비해 sd 파일 번호가 달랐음. backend와 database 폴더를 V9 공통 / V10 분석 / V11 설계 의견으로 통일. 기존 V9/V10 SQL 본문 및 DB 이력은 수정하지 않음.
- clean package + H2 test 프로필: BUILD SUCCESS, 46건 중 41건 통과/5건 skip. frontend build/lint 통과. 실제 PostgreSQL 시작 및 V11 적용은 이 검증에서 수행하지 않음.

## SD 요구사항 그룹 관리 V1 (2026-10-06, sd-work 구현 완료·통합 전)

- origin/dev-pm d1124d1을 기존 sd-work에 fast-forward한 기준으로 구현. 신규 branch/worktree, dev-pm 직접 개발/merge, design-work 전체 이관 없음.
- 독립 Requirement 추천 결과 저장·조회(V12)와 그룹 master/N:M 구성/복수 Analysis 근거, Requirement 폐기·Revision 이력(V13), 그룹 CRUD/확정/재확정 API와 제품 화면 구현.
- Requirement DELETE는 사용자 지시에 따라 폐기이며 대표 ID/첨부/메뉴 관계/그룹 구성/근거를 보존한다. 변경·폐기 시 포함 그룹 REVIEW_REQUIRED. 사용자가 영향 검토 후 구성 조정 또는 그대로 재확정.
- 기존 BaseKit Grid/Form/Modal/Toolbar/CSS 재사용. 직접 선택+여러 추천 실행 선택을 수동 병합한다. Requirement 상세는 포함 그룹 조회/이동만 제공한다. 그룹 분석/설계·Program 생성·LLM 실행 제외.
- Backend H2 51건 중 46건 실행 통과/5 skip, frontend 55건 통과, build/lint/diff check 통과. 격리 memory DB의 실제 브라우저에서 직접/Analysis 혼합·폐기·재검토·재확정·연관 이동·미저장 이탈 검수.
- 실제 PostgreSQL migration/다중 서버 동시성/인증 Host endpoint grant는 별도 통합 검수. 좁은 화면은 기존 최소 폭/가로 스크롤 유지.
- 제품 commit: foundation d9430c548898bafbce8d85457af0e015c3ca5f1f, 그룹 V1 4223a801e2875f720a49bc009086e743f5d1f950. sd-work push만 수행하며 dev-pm merge는 별도 통합 단계다.
- 상세: docs/sd-requirement-group-v1-progress.md 및 ADR 034.
## SD 그룹 통합 후 오류 점검 (2026-10-06)

이전 8080 dev-pm 백엔드를 최신 코드로 재시작하여 그룹 API 404 복구. PostgreSQL V13까지 migration 검증 및 5173 proxy API 200 확인. Grid CREATE 버튼 중복 React key는 sd-work a2c6088에서 1줄 수정, build/lint와 브라우저 콘솔 error 0 확인. 사용자 승인으로 수정 commit a2c6088만 로컬 dev-pm에 fast-forward 통합 완료. 5173 실제 화면 정상 빈 목록과 콘솔 error 0 재검증.

## 공모전 브리핑 메뉴 원복 (2026-10-15)

- 기존 sd-work에서 임시 SYS/DEV_GUIDE 루트 필터와 주석을 제거하여 숨김 이전 메뉴 트리를 정확히 복구했다.
- 원본 메뉴 설정, 기능, 하위 메뉴, 라우트, 권한 및 다른 1Depth 메뉴는 변경하지 않았다. 신규 branch/worktree 없음.
- 검증: frontend build/lint 및 git diff --check 통과. backend 64건 중 59 통과/5 skip/실패 0. 5176 실제 브라우저에서 시스템관리·개발자가이드·Standard Design 1Depth 노출 확인. 메뉴 공급 코드는 숨김 직전 f2bdd6a^와 동일. 기존 bundle 크기 경고 유지. 그룹 목록 조회 실패 안내가 있어 브라우저 검증은 메뉴 노출 범위로 한정.

## 요구사항 검증 fixture 격리 (2026-10-16)

- 문구점 데이터 출처: 저장소 외부 UI 검증 스크립트의 SDP-002 고정 복사. 5건/전용 그룹을 DEMO-OVERVIEW-UI-20261009로 격리, 실제 22건 보존. 스키마 변경 없음.
- 신규 프로젝트 UUID로 ID 재사용 방지, 폐기 항목 기본 숨김/포함 선택, 프로젝트 ID 누락 400, 선택 프로젝트 폐기 방어. 기존 sd-work만 사용.
- frontend build/lint/61 tests, backend 60 pass/5 skip. 실제 새 프로젝트 0건→등록1건, API 폐기204/Y, 일반 프로젝트 문구점0 확인. 브라우저 confirm 제어 제한 및 PM 배포 미수행.
- 상세 원인/복구 SQL/검증/제한: docs/sd-requirement-fixture-isolation.md.

## 프로젝트 선택명과 그룹 빈 상세 화면 (2026-10-16)

- 프로젝트 선택란에는 프로젝트명만 표시하고 ID는 tooltip 및 선택 대화상자에서 확인한다. UUID가 이름을 밀어내던 표시 문제를 수정했다.
- 그룹 조회 0건이면 미저장 빈 그룹 기본정보/포함 Requirement 영역을 자동으로 연다. 마지막 그룹 삭제 후에도 빈 작성 화면을 유지한다. 서버 조회 실패는 오류 안내를 유지하면서 빈 폼을 제공한다. 빈 초안은 DB에 자동 저장하지 않는다.
- 조회 완료 후 그룹 목록의 이전 loading overlay가 남는 현상은 프로젝트/조회 완료 상태 변경 때 해당 Grid를 재생성하여 해결했다.
- 검증: build/lint/diff-check 통과, 그룹 frontend tests 3 통과, backend 60 통과/5 skip. 실제 5176 화면에서 Basekit SD 설계 이름, 그룹 0건 안내, 우측 그룹명/설명/구성 Grid 노출 확인. DB/API 계약 변경 없음.

## 요구사항 그룹 좌우 크기 조절·접기 (2026-10-16)

- 그룹관리의 좌우 레이아웃을 요구사항 등록에서 사용하는 ProjectListDetailWorkspace로 통일했다. 초기 목록 비율은 기존 40%를 유지한다.
- 분할선 드래그/방향키 너비 조절, Home 초기화, 목록 접기/펼치기를 동일하게 제공한다. 다시 펼치면 조절한 비율을 보존하며 기존 그룹 초안/분석 UI를 유지한다. DB/API 변경 없음.
- build/lint/diff-check 및 프론트 14건 통과. 실제 브라우저에서 40→42% 조절, 접기 시 우측 입력 유지, 펼치기 후 42% 복원 확인.
- 백엔드 전체 65건 중 60 통과/5 skip, 실패 0.

## 그룹관리 그리드 기본 높이 복구 (2026-10-16)

- 분할 레이아웃 교체로 master-detail-multi-grid 전용 높이 규칙이 빠져 기본 288px 그리드로 되돌아간 회귀를 수정했다.
- 그룹관리 범위에 기존 height:100%, flex 및 최소 그리드 높이 180px 규칙을 동일하게 복구했다. 공통 그리드 기본 크기와 다른 화면은 변경하지 않는다.
- 실제 5176 화면에서 목록/상세 영역 하단 638px 대비 양쪽 그리드 하단 637px(테두리 1px) 정렬 확인. 접기/펼치기 및 40% 비율 유지 확인. build/lint/diff-check 통과.
- backend 60 통과/5 skip, 실패 0.

## LLM 파일·검색 테스트 PoC (2026-10-16, feature 검수 대기)

개발자가이드 `LLM 파일·검색 테스트`(`DEV_LLM_FILE_TEST`, `/api/dev-guide/v1/llm-files`)를 추가했다. 기존 회사 LLM 설정은 chat completions만 정의하므로 회사 LLM 파일 API는 `/capabilities`가 `/files`·`/models`를 실제 probe한 결과로만 표시한다(미확인 시 지원으로 표시하지 않음). 파일 보관·검색은 **BaseKit 서버 메모리(PoC, 재시작 시 소멸, 10MB, PROJECT_ID 경계)** 대안이며 회사 LLM 기능이 아니다. 질의는 서버 키워드 검색 구간만 회사 LLM chat에 전송하고, 비교용으로 원문 전체 전송 모드를 제공한다. 실제 회사 LLM 환경에서의 측정 결과는 아직 없으며 SD 요구사항 그룹화는 구현하지 않았다.

## COMMON 로컬 테스트 인증 및 메뉴 편집 복구 (2026-10-17, common-work)

실제 Host 전체 연동은 공모전 이후로 보류했다. 명시적 opt-in·32자 이상 자격·local,common 전용·127.0.0.1:8081 바인딩을 강제하는 COMMON_REVIEWER 세션 Provider를 구현했다. 메뉴 설정 MENU_MGMT × SAVE와 DOCUMENT_CENTER/LYT_L1R2 실행만 허용하며 업무 API는 차단한다. 익명 WINDOW/설정 우회를 제거하고 행 선택을 API 성공과 분리했다. 실제 5174/8081 격리 H2 브라우저에서 저장·상속·INNER MDI·WINDOW 재사용·두 셸·새로고침·직접 URL 및 권한 거부를 확인했다. 운영 Host/PostgreSQL 적용은 미완료다. 실행 절차와 상세 경계는 [로컬 테스트 인증](common-local-test-auth.md)을 따른다.

## 공통 채번관리 (BK-COMMON-REQ-001, 2026-11-08 UI 변경)

Flyway V32에 RULE 버전, 범위·기간 Counter, 전역 고유 발급번호와 멱등 Ledger를 추가했다. 관리자 CRUD·사용 중지·미리보기·이력 API와 내부 `DocumentNumberService` 예약/완료/폐기 계약을 구현했다. 발급 예약은 독립 `REQUIRES_NEW` 트랜잭션으로 먼저 커밋하며, 업무 저장 rollback에도 번호를 재사용하지 않는다. 실제 업무별 컬럼·저장 use case 연결은 해당 업무의 별도 범위로 남긴다.

시스템관리 > 채번관리 화면을 Master/Detail에서 단일 전체폭 편집 Grid로 바꿨다. 신규 행, 셀 수정, 저장·취소, 조회/재조회, 비소비 미리보기, 읽기 전용 발급 이력 팝업을 제공한다. 발급된 RULE의 출력 형식 컬럼은 잠긴다. Migration 및 Backend 계약은 변경하지 않았다.

2026-11-08 동시 작업 정리에서 TreeDataGrid 구문 오류와 Hook lint 위반을 고치고 MenuManagePage 테스트 하네스를 `useCallback`과 TreeDataGrid 구성에 맞췄다. Frontend build/lint 통과, 전체 테스트 228 pass, 채번 Backend 관련 테스트 8 pass. PostgreSQL 검증용 `BASEKIT_DB_URL`은 미설정이다. 실 DB RULE 목록/API 연결은 확인하지 못했으며 V32는 RULE 데이터를 seed하지 않아 비어 있는 초기 DB에서 0건은 정상이다. Headless 브라우저 캡처는 `C:\dev\baseKit-workroom\common\reports\BK-COMMON-REQ-001-UI.png`; Backend가 기동되지 않은 상태에서 촬영되어 API 오류 문구가 보인다.

## BK-COMMON 메뉴관리 UX 및 채번 저장 보완 (2026-11-10, ai-common 미커밋)

기존 TreeDataGrid를 유지하며 Name 열을 고정하고 너비·가로 스크롤을 조정했다. 최상위 메뉴 실행 설정 패널을 제거하고 실행 유형·디자인 유형을 최상위 행의 인라인 컬럼으로 옮겼다. 하위 메뉴에는 1Depth 상속을 표시하며, 기존 메뉴 API와 메뉴 실행 설정 API 계약은 유지했다. TreeDataGrid의 다른 소비 화면은 회귀 검증 대상이므로 공통 그리드 동작은 변경하지 않았다.

채번관리 RULE KEY는 신규 행에서 기본 Grid 편집기를 쓰지 않고 입력 DOM 값을 타이핑 중 유지한다. 포커스가 빠질 때 행 상태에 값을 반영하며, 그리드 행 키와 상태 조회 콜백도 안정화했다. 신규 등록과 기존 RULE 수정 API 경로는 Frontend 회귀 테스트로 확인한다. Backend 격리 H2 통합 테스트는 수정 응답, 목록 재조회와 DB 값을 확인한다.

검증: Frontend 전체 231 pass, build/lint 통과, `git diff --check` 통과. Backend 전체 격리 H2 154건 0 실패·19 skip; 수정/DB 재조회 통합 테스트 8건 0 실패. 실제 Edge에서 `PROJECT_TEST` 연속 입력 12자 동안 입력 DOM 및 포커스 유지, blur 후 행 상태 반영을 확인했다. 메뉴 레이아웃은 모의 API 응답으로 1920px/1366px에서 Name 고정, 헤더·셀 정렬, 가로 스크롤 및 실행/디자인 유형 선택을 확인했다. 로컬 Backend가 연결되지 않아 브라우저에서 신규·수정 저장 API와 DB 재조회·새로고침 영속성은 미검증이다. 운영 PostgreSQL 미검증, DB Migration/스키마 변경 없음. Commit·Push·PR은 하지 않았다. 기존 미커밋 `AGENTS.md` 및 workspace는 변경·staging하지 않았다.
