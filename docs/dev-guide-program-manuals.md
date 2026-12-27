# 개발자가이드 — 파일 기반 프로그램 매뉴얼

## 화면 확인

1. COMMON Frontend `http://127.0.0.1:5174/baseKit/`를 연다.
2. 시스템관리 > 매뉴얼관리에서 프로그램과 문서 종류(USER/DEVELOPER)를 선택한다.
3. 제목과 MD 원문을 입력하거나 MD 가져오기를 사용한다. 오른쪽 미리보기로 확인한다.
4. 저장은 서버의 별도 폴더에 파일을 남긴다. MD 내려받기는 사용자 PC에 파일을 다운로드한다.
5. 개발자가이드 > 레이아웃 > 일반조회형/그리드편집형의 제목 옆 책 아이콘을 누른다. 사용자 매뉴얼과 개발 가이드를 선택해서 읽는다.

기본 문서는 공통코드관리 USER, 두 레이아웃 USER/DEVELOPER를 제공한다. 다른 프로그램은 목록에 미등록으로 표시되고 새 문서를 작성할 수 있다. 새 문서는 선택한 프로그램/종류의 내용을 비우는 동작이며 저장 전까지 기존 파일을 변경하지 않는다.

## Backend 실행과 저장 폴더

매뉴얼은 새 Backend API를 사용하므로 기존 Backend가 실행 중이면 새 코드로 재시작해야 한다. 기존 COMMON PostgreSQL 환경을 사용한다면 해당 환경의 터미널에서 다음처럼 시작한다.

```powershell
$env:BASEKIT_MANUAL_LOCAL_REVIEW_ENABLED = 'true'
node scripts/run-backend-maven.mjs spring-boot:run '-Dspring-boot.run.profiles=common'
```

이 옵션은 로컬 검수용이다. 운영에서는 false로 두고 인증된 Principal의 Program/Action 역할을 연결한다. 상세 규약은 [ADR 045](decisions/045-file-based-program-manuals.md)를 따른다.

공유 PostgreSQL을 사용하지 않는 검수는 `scripts/run-manual-review.ps1`을 실행한다. 명시적인 H2 메모리 DB와 8081/loopback을 사용한다. **이 검수 서버의 업무 데이터는 재시작하면 사라지며, 매뉴얼 파일은 유지된다.** 8081을 이미 사용하는 서버가 있으면 종료하거나 설정을 바꾸기 전에 사용자가 어떤 서버인지 확인한다. 기존 프로세스를 스크립트가 종료하지 않는다.

서버 폴더는 `BASEKIT_MANUAL_STORAGE_PATH`로 지정한다. 기본은 `backend/data/manuals`(Backend가 backend 디렉토리에서 기동될 때)이며 Git에서 제외된다.

```text
catalog.json
history/
  DEV_LAYOUT_READ__USER/
    <VERSION>.md
  DEV_LAYOUT_READ__DEVELOPER/
    <VERSION>.md
```

catalog에는 Program/종류/제목/파일/버전/수정시각을 기록하고 본문은 MD에만 저장한다. 저장 시 새 MD를 기록하고 catalog를 원자적으로 교체한다. 지난 MD는 남아 있다. 같은 저장 폴더를 여러 서버 프로세스가 동시에 쓰는 구성은 지원하지 않는다.

## 연결과 API

| 항목 | 역할 |
| --- | --- |
| PageHeader + manualContext | 제목 옆 아이콘에서 현재 Program의 open 함수 호출 |
| Workspace / StandaloneShell + ManualProvider | 활성 Program Context와 공통 모달 제공 |
| defaultManuals.ts + defaults/*.md | 기본 사용자 문서 연결. 개발 가이드는 기존 docs MD 원본을 import |
| ManualManagePage.tsx | 프로그램·종류별 목록, 제목/본문 편집, 미리보기, 파일 가져오기/내려받기 |
| ManualMarkdown.tsx | HTML 실행 없는 Markdown 표시, Repository MD 내부 링크 |
| manualApi.ts / manual.types.ts | API·다운로드와 대문자 데이터 계약 |
| ManualController / ManualService | 권한·검수 범위, 파일 경로, 저장·백업·동시 수정 확인 |
| frontend/meta/*.json / programRegistry / adminShell | MANUAL_MGMT 메뉴·Program·ADMIN Action 등록 |

| API | 기능 |
| --- | --- |
| GET /api/core/manuals | 서버 수정본 목록. 기본본과 미등록 Program은 Frontend가 합성 |
| GET /api/core/manuals/{PROGRAM_KEY}/{USER 또는 DEVELOPER} | 서버 수정본. 404일 때 배포 기본본 사용 |
| PUT /api/core/manuals/{PROGRAM_KEY}/{USER 또는 DEVELOPER} | TITLE/CONTENT/EXPECTED_VERSION 저장 |

현재 Frontend 역할은 기존 샘플과 동일한 ADMIN 데모 역할이다. 운영 로그인 역할 자동 연결 완료로 표시하지 않는다. 서버는 익명 요청을 기본 거부한다. 403/서버 오류를 404로 바꾸지 않는다. 서버 최신본 확인이 불가능하면 이를 표시하고 기본 문서·파일 편집·내려받기만 허용한다. 저장 버튼은 비활성화된다.

## 검수 체크리스트

관리 화면의 제목/버튼은 기존 Grid Toolbar 구조와 ActionButton을 재사용한다. 제목은 좌측, 작업 버튼은 우측(저장은 마지막 primary)이며 Alert는 목록·편집 영역 아래의 공통 메시지 영역에 표시한다. 편집 제목과 본문 사이에 Alert를 배치하지 않는다.

- [ ] 레이아웃 책 아이콘에서 USER/DEVELOPER 두 종류를 열고 닫는다.
- [ ] 미등록 Program의 새 문서를 작성하고 미리보기를 확인한다.
- [ ] 1MB 이하 MD 가져오기와 MD 내려받기를 확인한다.
- [ ] 정상 서버 연결에서 저장하고 다른 화면의 책 아이콘에서 최신 수정본을 다시 읽는다.
- [ ] Backend 재시작 후 같은 수정본을 읽고 history에 이전 MD가 남는지 확인한다.
- [ ] 두 브라우저에서 같은 버전을 읽은 후 순차 저장하면 뒤 저장은 409이며 편집 내용은 보존되는지 확인한다.
- [ ] 서버 연결 실패 안내와 서버 저장 비활성화, 미저장 상태 이동 확인을 검수한다.
- [ ] 좁은 화면에서 목록/편집기와 원문/미리보기가 세로 배치되는지 확인한다.
- [ ] 운영 검수 플래그 false에서 익명 API는 403인지 확인한다.

AI 생성, 이미지 업로드와 PDF 출력은 후속 범위다. 파일 보존·권한·충돌은 Backend 테스트, API fallback·저장 버전 전송은 Frontend 테스트로 검증한다.
