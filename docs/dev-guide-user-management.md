# 사용자관리 개발·운영 가이드

## 구현 범위

`시스템관리 → 사용자관리`(`/system/users`)에서 검색·초기화, 등록·수정·논리 삭제, 복수 역할 배정, 비밀번호 초기화, 잠금 해제, 강제 로그아웃을 제공한다. 앱 Top 우측 로그인으로 서버 세션을 시작한다. 로그인 후에는 실제 사용자명/로그인 ID와 로그아웃을 표시하며 해당 계정 버튼을 누르면 서버 세션을 종료한다. 옆 열쇠 버튼은 본인 비밀번호 변경이다. 사용자관리 안의 중복 로그인은 제거했다. 독립 창도 같은 계정 컨트롤을 사용한다. 회원가입 화면/API는 없다.

**시스템 관리자와 업무 역할은 별개다.** SYSTEM_ADMIN_YN은 계정관리 조치 자격이다. 시스템 관리자라도 업무 메뉴·프로그램 권한을 자동으로 받지 않는다. 기존 Top의 `PM 검수 admin` 데모 표시는 실제 서버 세션 사용자 표시로 교체했다. 전체 메뉴의 사용자별 DB 권한 전환은 다음 단계다. 상세 정책은 [ADR 046](decisions/046-user-accounts-and-server-sessions.md)을 따른다.

### 로그인 연결 오류 확인

인증 API는 `/api/auth/session`, `/api/auth/login`, `/api/auth/logout`, `/api/auth/password`다. Vite 설정의 `/api/auth` 프록시가 `/api/core`와 같은 백엔드를 가리켜야 한다. 이 경로가 빠져 로그인 전에 세션 조회가 Vite HTML/404를 받는 결함을 수정했다. 비밀번호를 바꾸거나 계정을 다시 만들기 전에 이 연결부터 확인한다. 설정 변경 후 프런트 서버도 재시작한다.

| 검수 환경 | 프런트 실행 | 백엔드 기본 포트 | 백엔드 실행 |
|---|---|---|---|
| COMMON | `npm run dev:common` / 5174 | 8081 | `npm run backend:run:local` |
| dev-pm | `npm run dev:dev-pm` / 5173 | 8080 | `npm run backend:run` |

외부 BASEKIT_BACKEND_URL이 있으면 프런트 설정을 재정의한다. 한 환경의 프런트와 다른 환경의 백엔드를 임의로 섞거나 다른 서버로 자동 재시도하지 않는다. dev-pm 로컬 HTTP에서는 서버 실행 터미널에 `BASEKIT_SESSION_COOKIE_SECURE=false`를 지정한다. 실제 운영 HTTPS의 Secure 기본값은 유지한다.

- `/api/auth/session`은 로그인 전에도 `SUCCESS=true`, `DATA.AUTHENTICATED=false`와 CSRF 정보를 반환해야 한다. HTML/404는 API 연결 문제이고, 502/503/504는 백엔드 연결 문제다.
- 401 로그인 오류는 계정·비밀번호·사용·잠금 상태를 확인한다. bootstrap 변수는 기존 관리자 비밀번호를 재설정하지 않는다.
- Top과 사용자관리는 AccountProvider의 세션을 함께 사용한다. 로그아웃/401 후에는 사용자 목록을 숨기고 오래된 조회 응답이 이전 계정 데이터를 다시 표시하지 못하게 한다.

## 1. DB 생성과 최초 관리자

V33을 Flyway로 적용한다. 개별 SQL 수동 실행으로 Flyway 이력을 건너뛰지 않는다. DB/객체 소유자는 `basekit`이어야 한다. PostgreSQL 접속 및 소유자 점검은 사용자 PC에서 다음과 같이 한다. 비밀번호는 프롬프트 또는 기존 안전한 접속 설정을 사용하고 명령/문서에 실제 값을 넣지 않는다.

```powershell
& 'C:\tool\pgsql\bin\psql.exe' -X -h 127.0.0.1 -p 5432 -U basekit -d basekit -c "SELECT current_user; SELECT tablename,tableowner FROM pg_tables WHERE schemaname='public' AND tableowner <> 'basekit';"
```

결과에 다른 소유자가 있으면 작업자가 변경하지 말고 DBA에게 확인한다. 운영 DB 사용자 설정인 BASEKIT_DB_USERNAME은 `basekit`을 사용한다. 기존 application.yml의 데이터소스 설정을 유지했다.

COMMON 터미널 `C:\dev\baseKit-work\common`에서 아래 순서로 실행한다. 이미 8081 서버가 있으면 해당 COMMON 서버를 정상 종료한 뒤 실행한다. 다른 작업 폴더 서버를 임의 종료하지 않는다.

```powershell
$env:BASEKIT_BOOTSTRAP_LOGIN_ID = Read-Host '최초 관리자 로그인 ID (영문/숫자 등 3~100자)'
$env:BASEKIT_BOOTSTRAP_USER_NAME = Read-Host '관리자 이름'
$taskBootstrapSecret = Read-Host '임시 비밀번호 (12~128자)' -AsSecureString
try {
  $env:BASEKIT_BOOTSTRAP_PASSWORD = [System.Net.NetworkCredential]::new('', $taskBootstrapSecret).Password
  npm run backend:run:local
} finally {
  Remove-Item Env:BASEKIT_BOOTSTRAP_PASSWORD -ErrorAction SilentlyContinue
  Remove-Item Env:BASEKIT_BOOTSTRAP_LOGIN_ID -ErrorAction SilentlyContinue
  Remove-Item Env:BASEKIT_BOOTSTRAP_USER_NAME -ErrorAction SilentlyContinue
  $taskBootstrapSecret.Dispose()
}
```

서버가 정상 기동하면 V33 테이블 생성 후 최초 관리자 한 명을 만든다. 기존 시스템 관리자 이력이 있으면 재기동 시 비밀번호를 초기화하거나 다른 관리자를 만들지 않는다. 최초 로그인 후 임시 비밀번호를 바꾸고 다시 로그인한다. 역할 연결은 비어 있으며 메뉴/프로그램 권한은 생성하지 않는다. 후속 재기동에서는 bootstrap 변수를 설정하지 않는다.

```sql
SELECT version, description, success
FROM flyway_schema_history WHERE version='33';
SELECT tablename, tableowner FROM pg_tables
WHERE schemaname='public' AND tablename IN ('bsyuser','bsyuserrole','bsyuseraudit','bsyuserguard');
SELECT login_id, system_admin_yn, password_change_required_yn
FROM bsyuser WHERE del_yn='N';
-- PASSWORD_HASH는 검수 결과/보고서/스크린샷으로 출력하지 않는다.
```

common 프로필 포트는 기존 **8081**을 유지한다. `npm run dev:common`은 기존 5174로 접속한다. 운영은 HTTPS와 기본 Secure 쿠키를 사용한다. common의 HTTP 개발 설정을 운영에 사용하지 않는다. PostgreSQL 실제 적용 여부는 기동 로그와 위 쿼리로 확인한다. H2 migration 성공과 구분한다.

## 2. 사용자 작성과 계정 조치

1. 관리자 로그인 → Grid 우측 `등록` → 로그인 ID/사용자명/초기 비밀번호 입력 → 저장한다. 초기 비밀번호 확인 값이 같아야 한다.
2. 역할은 기존 BSYROLE에서 복수 선택한다. Ctrl/Shift를 이용해 선택·해제한다. 시스템 관리자 자격과 별개다. 미사용·삭제 역할의 기존 배정은 일반 수정 때 유실하지 않으며 신규 배정은 거절한다.
3. 로그인 ID는 소문자로 정규화하며 수정하지 않는다. 삭제는 논리 삭제이며 같은 ID를 재사용하지 않는다.
4. 변경주기는 빈 값=서버 기본, 0=정기 변경 없음, 양수=일수다. 기본값은 BASEKIT_PASSWORD_CHANGE_CYCLE_DAYS(기본 0)로 설정한다. 초기·초기화 강제 변경은 0이어도 적용한다.
5. 연속 오류 5회에 잠긴다. `비밀번호 초기화`는 관리자 입력 임시 비밀번호로 바꾸고 기존 세션을 만료시키며 다음 로그인에서 변경하게 한다. `잠금 해제`는 잠금·오류 횟수만 해제한다. 임시 비밀번호는 안전한 별도 경로로 전달하며 저장 후 화면에서 다시 조회할 수 없다.
6. `강제 로그아웃`은 인증 버전을 올린다. 다음 사용자/인증/역할 API 요청에 기존 세션을 거절한다. 역할·계정 정보 수정, 삭제, 비밀번호 변경도 기존 세션을 만료시킨다. 본인 정보를 수정했다면 다시 로그인한다.
7. 마지막 사용 가능한 시스템 관리자의 삭제/미사용/관리자 자격 해제는 서버가 거절한다. 실패 횟수 잠금은 보안 정책상 예외 없이 적용되므로 운영에서는 복구 담당 관리자 두 명 이상을 확보한다.

## 3. 테이블·개인정보 정의

| 테이블 | 역할 | 주요 컬럼 |
|---|---|---|
| BSYUSER | 사용자와 인증 상태 | USER_ID, LOGIN_ID, USER_NAME, EMAIL, DEPARTMENT_NAME, USE_YN, SYSTEM_ADMIN_YN |
| BSYUSER | 비밀번호 정책 | PASSWORD_HASH, PASSWORD_CHANGED_AT, PASSWORD_CHANGE_CYCLE_DAYS, PASSWORD_CHANGE_REQUIRED_YN |
| BSYUSER | 잠금·세션 | LOGIN_FAIL_COUNT, LOCKED_YN, LOCKED_AT, LAST_LOGIN_AT, AUTH_VERSION |
| BSYUSER | 공통 이력 | DEL_YN, REG_DT/BY, MOD_DT/BY |
| BSYUSERROLE | 복수 역할 연결 | USER_ID + ROLE_ID, REG_DT/BY |
| BSYUSERAUDIT | 계정 보안 이벤트 | EVENT_ID, ACTOR_ID, TARGET_USER_ID, ACTION_CODE, RESULT_CODE, REG_DT |
| BSYUSERGUARD | 동시 관리자 변경 보호용 단일 잠금 행 | GUARD_ID=1 (계정·권한 데이터와 독립) |

| 컬럼 | DATA_CLASS | MASK_TYPE 정의 | 향후 개인정보 열람 로그 |
|---|---|---|---|
| LOGIN_ID | PERSONAL | LOGIN_ID | 대상 |
| USER_NAME | PERSONAL | NAME | 대상 |
| EMAIL | PERSONAL | EMAIL | 대상 |
| DEPARTMENT_NAME | NORMAL | NONE | 정책 확정 후 결정 |
| PASSWORD_HASH | SECRET | 화면 표시 금지 | 값 자체 기록 금지 |

이 분류는 문서와 DB 컬럼 COMMENT로 정의했다. 실제 마스킹·개인정보 열람 로그는 아직 구현하지 않았다. 현재 Grid는 관리 권한 안에서 ID/이름/이메일을 표시한다. API의 UserData에는 PASSWORD_HASH/AUTH_VERSION이 없고 세션에는 해시/비밀번호/업무 권한이 없다. BSYUSERAUDIT는 개인정보 조회 이력을 대체하지 않는다.

## 4. 소스를 따라가는 순서와 파일별 역할

| 파일 | 역할·연결 |
|---|---|
| frontend/meta/programs.json, actions.json | 기존 USER_MGMT 경로 유지, 초기화/잠금 해제/강제 로그아웃 Action 추가. 역할 자동 허용은 추가하지 않음 |
| frontend/src/pages/UserManagePage.tsx | DB 공통 검색/Grid/계정관리 폼/메시지. Top 공유 세션 사용, 페이지 중복 인증 UI 제거 |
| frontend/src/features/auth/AccountProvider.tsx, accountContext.ts | 앱 전역의 실제 세션·로그인·강제 비밀번호 변경·로그아웃과 만료 동기화 |
| frontend/src/features/auth/AccountControls.tsx | Top의 실제 사용자명/ID 클릭 로그아웃과 비밀번호 변경 버튼 |
| frontend/src/components/Header.tsx, main.tsx, layouts/standalone/StandaloneShell.tsx | 공통/독립 창 계정 컨트롤과 루트 provider 연결 |
| frontend/src/styles.css | 기존 Top 안에서 계정 버튼의 공통 색/크기/정렬만 보정 |
| frontend/vite.config.ts | 누락됐던 /api/auth를 환경별 기존 백엔드 프록시에 연결 |
| frontend/src/services/accountApi.ts | 사용자/인증 DTO, same-origin 세션 쿠키, 매 변경 요청 전 CSRF 토큰 조회, 응답 오류 처리 |
| frontend/src/services/roleApi.ts | 기존 역할 API의 요청을 동일 CSRF 클라이언트로 연결 |
| frontend/src/components/common/ProgramDataGrid.tsx | 선택형 actionPermission으로 실행 중 권한을 전달받음. 기존 화면의 정적 권한 기본값 보존 |
| backend/.../core/user/UserController.java | 사용자 CRUD, 역할 선택 옵션, 초기화/잠금 해제/강제 로그아웃 REST |
| backend/.../core/user/UserSaveRequest.java, UserData.java | 입력 검증과 공개 응답 분리. 초기 비밀번호는 생성 요청만 허용 |
| backend/.../core/user/UserService.java | 트랜잭션, ID 정규화, 정책·잠금·세션 버전·마지막 관리자·bootstrap·감사 |
| backend/.../core/user/UserRepository.java | JDBC 조회와 DB 잠금/감사 저장. 내부 인증용 Account와 공개 UserData 분리 |
| backend/.../core/user/UserSession.java | 비밀번호 없는 서버 세션 Principal |
| backend/.../core/user/UserSecurityConfiguration.java | Argon2id, 세션 로그인·로그아웃, CSRF, 사용자/역할 API 관리자 검사, 인증 버전 검사 |
| backend/.../core/user/AuthController.java | 세션 정보·CSRF 조회, 현재 비밀번호 검증 후 변경과 로그아웃 |
| backend/.../core/user/UserBootstrap.java | 서버 환경변수 기반 최초 관리자 1명 생성, 재기동 초기화 금지 |
| backend/pom.xml | Spring Security/Bouncy Castle 의존성 |
| backend/src/main/resources/application.yml, application-common.yml | 세션 30분, 쿠키·기본 변경주기, 기존 COMMON 8081 보존 |
| database/migration/V33__user_accounts.sql | 업무 3개 테이블 + 동시성 보호 1개 테이블·제약·인덱스·개인정보 분류 COMMENT, 비밀번호 시드 없음 |
| backend/.../UserAccountIntegrationTest.java | 인증·CSRF·개인정보 응답 제외·계정 정책·세션 폐기 통합 회귀 |
| backend/.../DocumentNumberMigrationTest.java | 기존 V32 재실행 검증 유지, 최종 migration 버전 V33으로 갱신 |
| backend/src/test/.../LlmFileTestControllerTest.java, StandardDesignLlmControllerTest.java, HealthControllerTest.java | 기존 컨트롤러 단독 테스트에서 새 라이브러리의 자동 기본 보안 필터를 제외. 새 계정 보안은 실제 앱 컨텍스트의 통합 테스트로 별도 검증 |
| frontend/tests/account-api.test.mjs | CSRF 순서·쿠키·payload·필터 인코딩·오류 처리 회귀 |
| frontend/tests/auth-proxy.test.mjs | COMMON/dev-pm 프록시 설정 및 실제 Vite→검수 백엔드의 쿠키/CSRF/로그인/로그아웃 전달 |
| frontend/tests/shell-account.test.mjs | Top 실제 계정·로그아웃, 공유 세션/강제 변경, 오래된 응답 차단·로그아웃 즉시 목록 숨김 |
| frontend/src/features/manuals/defaultManuals.ts | 사용자관리 아이콘의 기본 사용/개발 MD 등록. 기존 서버 문서가 있으면 우선 |
| frontend/src/features/manuals/defaults/USER_MGMT.USER.md | 운영자용 사용 매뉴얼 |
| docs/decisions/046-user-accounts-and-server-sessions.md | 확정 정책과 단계 경계 |
| 이 문서, docs/basekit-current-status.md | 개발/실행/검수 가이드와 실제 검증 현황 |

`backend/.../core/user`의 실제 루트는 `backend/src/main/java/com/caron/basekit/core/user`다. 테스트 루트는 `backend/src/test/java/com/caron/basekit/core/user`다. 문서센터는 docs Markdown 자동 수집 방식으로 이 가이드/ADR을 읽는다. 아이콘 기본 문서는 기존 매뉴얼 API의 읽기 권한을 통과해야 한다. 시스템 관리자라는 이유로 매뉴얼 권한을 우회하지 않는다.

## 5. 공통 표준 준수와 검수

| 항목 | 적용 |
|---|---|
| 제목·검색 | PageHeader + SearchPanel, 검색/초기화 위치는 공통 CSS |
| Grid | BaseKitDataGrid → ProgramDataGrid, 기존 12px/행·헤더/선택 스타일 |
| Grid 버튼 | 제목/건수 좌측, 공통 ActionButton 우측 같은 타이틀 행 |
| 편집 | 목록은 읽기 전용, 공통 FormModal + standard-form-grid로 입력 |
| Alert | Grid 아래 공통 multi-grid-message-area, 팝업 오류는 해당 팝업 안 |
| 높이·스크롤 | standard-grid-page/workspace + single-grid-workspace, 새 전용 CSS 없음 |
| 권한 | 사용자관리 버튼은 실제 세션 자격 사용. 정적 roleCode='ADMIN'으로 우회하지 않음 |

기본 검증은 `npm run build`, `npm run lint`, `npm run backend:test`, `git diff --check`다. 프런트 회귀는 `npm run test --prefix frontend`다. 사용자계정 테스트는 H2에서 V1~V33을 실제 적용하고 Spring Security 필터/MockMvc를 통과한다. H2 성공은 PostgreSQL 적용이나 실브라우저 로그인 성공을 뜻하지 않는다.

실화면 검수는 관리자 환경변수로 서버를 기동한 후 로그인→초기 비밀번호 변경→재로그인, 등록→검색/초기화→수정→초기화→잠금 해제→강제 로그아웃, 일반 사용자 접근 거절을 확인한다. 화면 크기를 바꿔 제목/버튼/하단 메시지와 Grid 스크롤을 확인한다. 실제 운영 계정에 오류 5회나 삭제를 시험하지 말고 전용 검수 계정을 사용한다.
