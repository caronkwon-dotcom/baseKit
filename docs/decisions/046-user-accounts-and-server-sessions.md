# ADR 046: 사용자 계정과 서버 세션, 시스템 관리자와 업무 권한 분리

- 일자: 2026-12-28
- 상태: 사용자 승인 범위의 1단계 구현. PostgreSQL 적용·실서버 로그인 검수 대기
- 선행: [권한 기준](../03-role-permission.md), [DB 소유자 ADR 040](040-db-object-owner-basekit.md)

## 현재 구조와 문제

사용자관리는 Mock 조회 화면이었다. 역할·프로그램·버튼그룹은 DB에 있지만 사용자와의 연결, 비밀번호와 로그인 세션은 없었다. ADMIN 역할이나 화면의 데모 admin 표시를 실제 인증으로 간주할 수 없다.

## 결정

1. 회원가입 없이 시스템 관리자가 계정을 생성한다. BSYUSER와 BSYUSERROLE을 추가하며 기존 BSYROLE을 재사용한다. 로그인 ID는 소문자로 정규화하고 변경·삭제 후 재사용을 금지한다.
2. SYSTEM_ADMIN_YN은 계정 관리의 보안 조치 자격이며 업무 Role과 독립적이다. 시스템 관리자도 메뉴·프로그램 권한을 따로 부여받는다. 최초 관리자 생성 시 역할·프로그램·버튼그룹 권한을 자동 부여하지 않는다. 기존 ADMIN 시드나 기존 권한을 삭제하거나 확대하지 않는다.
3. 비밀번호는 Spring Security PasswordEncoder의 Argon2id로 저장한다. 개별 salt, 19MiB 메모리, 반복 2, 병렬도 1이며 `{argon2id}` 접두사를 사용한다. Bouncy Castle의 검증된 구현을 사용하고 자체 알고리즘은 만들지 않는다. 저장 해시를 DTO/세션/로그로 내보내지 않는다.
4. 비밀번호 길이는 12~128자다. 초기·초기화 비밀번호는 반드시 변경해야 하며 현재 비밀번호 재사용을 거절한다. 변경주기는 사용자별 nullable 일수(기본 정책 상속), 0(주기 없음), 1~3650일이다. 전역 기본은 미확정 주기를 강제하지 않도록 0이며 환경변수로 변경한다. 만료일은 저장하지 않고 마지막 변경일에서 계산한다.
5. 로그인 실패는 연속 5회에 계정을 잠근다. 성공 시 실패 횟수를 0으로 초기화한다. 비밀번호 초기화와 계정 잠금 해제는 다른 조치다. 초기화 시 잠금을 자동 해제하지 않는다.
6. Spring Security 서버 HttpSession을 사용한다. 유휴 30분, 쿠키 전용·HttpOnly·SameSite=Lax, 운영 기본 Secure=true, common HTTP 개발 프로필만 Secure=false다. 로그인 성공 시 세션 ID를 회전하며 상태 변경은 세션 CSRF 토큰으로 보호한다. Redis는 다중 서버 배포 시 후속 결정한다.
7. 비밀번호 변경/초기화·역할/계정 수정·삭제·잠금 해제·강제 로그아웃은 AUTH_VERSION을 변경한다. 사용자/인증/역할관리 API에서 다음 요청 때 DB 버전·사용·삭제·잠금 상태를 확인해 기존 세션을 거절한다. 본인 비밀번호 변경은 현재 세션도 즉시 무효화한다.
8. 마지막 사용 가능한 시스템 관리자의 삭제·미사용·관리자 자격 해제를 막는다. 관리 작업은 BSYUSERGUARD의 단일 행을 DB 잠금으로 사용해 직렬화한다. 삭제·변경 가능한 업무 Role 행에 잠금 기준을 의존하지 않는다.
9. 최초 관리자는 BASEKIT_BOOTSTRAP_LOGIN_ID/PASSWORD/USER_NAME 환경변수로 한 번 생성한다. 시스템 관리자 이력이 있으면 재기동 시 초기화하거나 새 관리자를 만들지 않는다. SQL·소스·문서에 실제 자격증명을 저장하지 않는다.
10. 계정 생성/수정/삭제/초기화/잠금 해제/강제 로그아웃 성공 및 로그인 성공·실패는 BSYUSERAUDIT에 actor, target, action, result, time만 기록한다. 개인정보 조회 로그는 이번 범위에 포함하지 않는다.

## 이번 단계의 경계

- 2026-12-31 검수 보정: Top의 기존 데모 admin 표시와 사용자관리 내부 인증 UI를 앱 전역 AccountProvider로 통합한다. Top에서 실제 사용자명/ID를 표시하고 클릭하면 서버 로그아웃한다. 독립 창도 같은 컨트롤을 사용한다. `/api/auth` Vite 프록시 누락을 보정하며 인증·메뉴권한 정책 자체는 변경하지 않는다.

- USER_MGMT와 인증 API, 기존 역할관리 API만 새 서버 인증 정책을 적용한다. 계정 관리 API는 시스템 관리자 자격과 비밀번호 변경 완료를 검사한다. 화면 버튼의 정적 ADMIN 값은 사용하지 않는다.
- 전체 메뉴의 사용자별 DB 필터링, 업무 API의 `ROLE × PROGRAM × ACTION_CODE` 집행은 **후속 단계**다. 정적 메뉴와 기존 업무 API 정책은 그대로이며 Top 실제 세션 표시만으로 전체 업무 권한 적용 완료로 해석하지 않는다. 시스템 관리자 자격으로 업무 메뉴권한을 우회하는 코드는 추가하지 않는다.
- PASSWORD_RESET/ACCOUNT_UNLOCK/FORCE_LOGOUT을 독립 Action으로 등록했다. 후속 권한관리에서는 시스템 관리자 자격과 별도로 프로그램/Action 허용을 모두 확인한다. 현재는 해당 계정관리 기능을 일반 역할 사용자에게 위임하지 않는다.
- 세션 저장소 외부화, 로그인 시도 IP별 제한·운영 비밀번호 유출목록 검사·개인정보 열람 감사는 별도 정책/후속 작업이다.
- 역할관리 API는 기존 권한 저장 기능의 보안을 위해 함께 보호한다. 역할관리 화면 이용 전 사용자관리에서 관리자 로그인을 해야 한다.

## 근거

- [Spring Security 6.5 Password Storage](https://docs.spring.io/spring-security/reference/6.5/features/authentication/password-storage.html)
- [OWASP Password Storage](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html)

## 영향 범위와 확인

사용자관리 화면/API/서비스/저장소, 신규 V33 migration, 보안 의존성과 세션 설정, 역할 API의 CSRF 클라이언트를 변경한다. 공통 Grid는 선택적인 runtime actionPermission 입력만 추가하며 기존 화면은 정적 권한 기본 동작을 유지한다. 검증과 실행 순서는 [사용자관리 가이드](../dev-guide-user-management.md)를 따른다.
