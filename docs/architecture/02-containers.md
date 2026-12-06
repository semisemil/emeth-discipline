# 컨테이너

실행 자원은 `plugins/emeth-discipline/` 기준이다. 이 문서는 현재 확정된 구성 요소, 실행 경계와 계약을 기술한다.

## 배포와 실행 단위
<!-- am: {"id":"AM-d8bbaf91-e652-4c6b-8842-b39eaed07a7b","paths":["README.md","docs/plugin-distribution.md","docs/host-validation.md",".agents/plugins/marketplace.json",".claude-plugin/marketplace.json","plugins/emeth-discipline/.codex-plugin","plugins/emeth-discipline/.claude-plugin","plugins/emeth-discipline/hooks","plugins/emeth-discipline/dashboard","plugins/emeth-discipline/codex-skills","plugins/emeth-discipline/skills/settings"],"terms":["배포","실행 단위","대시보드","저장소","프로젝트 등록","Codex CLI","settings","마켓플레이스"]} -->

**confirmed/current**

Codex와 Claude Code 마켓플레이스는 별도 빌드 산출물 없이 `plugins/emeth-discipline/` 원본을 직접 설치한다.

| ID | 단위 | 책임과 위치 | 세부 문서 |
| --- | --- | --- | --- |
| CNT-001 | 플러그인 패키지 | 매니페스트, 공유 `skills/`, Codex 전용 `codex-skills/`, 내부 절차 `references/`와 자원. | [워크플로와 전문 스킬](components/CNT-001-workflows.md) |
| CNT-002 | 훅과 CLI 도구 | 호스트가 호출하는 Node.js 프로세스. 지침 조합, 기록 작성과 검증, 아키텍처 갱신을 수행한다(`hooks/`, `lib/`, `writers/`, `skills/*/scripts/`). | [호스트 훅과 실행 지침](components/CNT-002-hooks-runtime.md), [프로젝트 기록과 아키텍처 메모리](components/CNT-002-records-memory.md) |
| CNT-003 | 로컬 대시보드 | `127.0.0.1:43127` HTTP 서버와 정적 자산. 등록 프로젝트의 현황, 문서와 Inbox API를 제공한다(`dashboard/`). | [로컬 대시보드와 작업 수신함](components/CNT-003-dashboard.md) |
| CNT-004 | 프로젝트 기록 | Issue JSON, Design 묶음과 아키텍처 문서. 프로젝트 `.emeth/`와 지정 문서 경로에 저장한다. | [저장 위치](components/CNT-002-records-memory.md#프로젝트-기록의-저장-위치) |
| CNT-005 | 사용자 공용 상태 | 프로젝트 목록, 서버 상태와 Inbox DB는 `emeth/dashboard/`, 전역 설정은 `emeth/settings.json`에 저장한다. | [사용자 공용 설정](components/CNT-002-hooks-runtime.md#사용자-공용-설정) |

CNT-002는 CNT-004를 읽고 쓴 뒤 CNT-005에 프로젝트를 자동 등록한다.
`settings dashboard add`는 현재 디렉터리에 `.emeth`가 있을 때만 명시적으로 등록한다.
`dashboard open`은 서버를 시작하거나 재사용해 현재 플러그인 버전이 담긴 검증된 URL을 열고, `stop`은 PID와 `instance_id`가 일치하는 인스턴스만 종료한다.

CNT-005는 Windows의 `APPDATA`, 그 밖에서는 `XDG_CONFIG_HOME`(없으면 `~/.config`) 아래에 둔다.
프로젝트 밖 공용 상태와 사용자 지정 경로의 쓰기는 호스트 파일 접근 권한을 따른다.
호스트 통합 검증은 `scripts/check-codex.mjs`가 격리 환경에서 14개 스킬 등록, 5개 훅(4개 이벤트), 모의 턴 전달과 대시보드 3개 페이지를 확인한다.

참고: [목적과 호스트 경계](01-system-context.md#목적과-호스트-경계), [설정과 대시보드](../../plugins/emeth-discipline/skills/settings/SKILL.md), [대시보드 제어](../../plugins/emeth-discipline/dashboard/control.js), [호스트 검증](../../docs/host-validation.md).

## 공개 스킬 구성과 작업 라우팅
<!-- am: {"id":"AM-6bcc9010-ab75-4d2a-a60c-7c72456bf73a","paths":["README.md","docs/start-implementation-execution-skeleton.md","plugins/emeth-discipline/references/workflow/execution.md","plugins/emeth-discipline/references/workflow/outcome-routing.md","tests/skill-contracts.test.js"],"terms":["워크플로","공개 스킬","라우팅","통합","진입 경계","호출 경계","execution.md"]} -->

**confirmed/current**

배포 패키지는 공개 스킬 12개, 내부 자동 주입 전용 `rules`, Codex 전용 `adaptive-reasoning`으로 총 14개 스킬을 등록한다.
각 공개 스킬은 작성과 검증 기준을 담은 모델 독립 `SPEC.md`를 함께 두며, 구현, 후보 비교, 리팩터링 증명과 원본 동등 이식 절차는 `references/` 아래 공용 절차로 통합했다.

| 구분 | 스킬 | 진입 조건과 책임 |
| --- | --- | --- |
| 일반 진입 | `clarify-request` | 범위나 완료 기준 합의가 필요할 때 브리프와 체크리스트를 정리한다. 승인된 구현은 `references/workflow/execution.md`로 연결한다. |
| 전문 작업 | `explore`, `design`, `review` | 코드 탐색과 그래프(`explore`), 아키텍처와 Design(`design`), 요구사항과 품질 검토 및 구조 리팩터링과 원본 동등 이식(`review`)을 맡는다. |
| 기록과 하네스 | `architecture-memory`, `architecture-memory-manage`, `issue-ledger`, `test-harness-builder` | 프로젝트 맥락 조회와 관리, 이슈 원장, 반복 검증용 테스트 하네스 구축을 맡는다. |
| 명시 호출 전용 | `get-it-done`, `sharpen`, `make-skill`, `settings`, `adaptive-reasoning` | `disable-model-invocation: true`로 암묵 호출을 차단한다. 사용자가 직접 호출할 때만 실행한다. |

요구사항이 분명한 일반 기능 구현은 상시 규칙으로 직접 수행하며 `review`나 `get-it-done`을 호출하지 않는다.
현재 대화가 설계 선택, 결합된 코드 변경, 통합과 최종 검증을 맡는다.
세부 계약은 [설계, 구현과 검토의 소유권](components/CNT-001-workflows.md#설계-구현과-검토의-소유권), [기록 도구와 저장 경계](components/CNT-002-records-memory.md#기록-도구와-저장-경계), [호스트 지침과 설정 전달](components/CNT-002-hooks-runtime.md#호스트-지침과-설정-전달)에 둔다.

## 작업 기록 권한과 호스트 전달
<!-- am: {"id":"AM-70069f3d-6445-4255-82a4-97a6dada238e","paths":["plugins/emeth-discipline/skills/rules"],"terms":["작업 기록 권한","자동 기록","호스트 전달","활성화 안내"],"links":["AM-2584c828-1547-4885-a1af-62754614333b","AM-9b349723-b2e7-4109-a4b4-2a693c63db87"]} -->

**confirmed/historical**

내용의 현재 위치: [작업 기록의 권한과 유지](components/CNT-002-records-memory.md#작업-기록의-권한과-유지), [호스트 지침과 설정 전달](components/CNT-002-hooks-runtime.md#호스트-지침과-설정-전달).

## 호스트 지침과 자동 기록 설정 전달
<!-- am: {"id":"AM-08b3edce-63da-49e8-8f73-c004ff382ea2","paths":["plugins/emeth-discipline/hooks","plugins/emeth-discipline/lib/rules-prompt.js","plugins/emeth-discipline/lib/rules-runtime.js","plugins/emeth-discipline/lib/work-records-policy.js","plugins/emeth-discipline/skills/rules"],"terms":["opt-in"],"links":["AM-9b349723-b2e7-4109-a4b4-2a693c63db87"]} -->

**confirmed/historical**

현재 내용은 [호스트 지침과 설정 전달](components/CNT-002-hooks-runtime.md#호스트-지침과-설정-전달)에 있다.

## 코드 조사와 위임 작업 맥락
<!-- am: {"id":"AM-1b4d2cb3-ecc3-4d9a-8e0c-67f81b1524d3","paths":["plugins/emeth-discipline/skills/explore","plugins/emeth-discipline/lib/request-source.js","plugins/emeth-discipline/lib/work-context.js","plugins/emeth-discipline/references/delegated-work.md"],"terms":["부모 모델 상속","explore"],"links":["AM-2c9920ba-ee4f-4abe-8d71-6b2c7c12c8d1"]} -->

**confirmed/historical**

현재 내용은 [코드 조사와 작업 맥락](components/CNT-001-workflows.md#코드-조사와-작업-맥락)에 있다.

