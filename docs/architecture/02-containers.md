# 컨테이너

실행 자원은 `plugins/emeth-discipline/` 기준이다. 이 문서는 현재 확정된 구성 요소, 실행 경계와 계약을 기술한다.

## 배포와 실행 단위
<!-- am: {"id":"AM-d8bbaf91-e652-4c6b-8842-b39eaed07a7b","paths":["README.md","docs/plugin-distribution.md","docs/host-validation.md",".agents/plugins/marketplace.json",".claude-plugin/marketplace.json","plugins/emeth-discipline/.codex-plugin","plugins/emeth-discipline/.claude-plugin","plugins/emeth-discipline/hooks","plugins/emeth-discipline/dashboard","plugins/emeth-discipline/codex-skills","plugins/emeth-discipline/skills/settings"],"terms":["배포","실행 단위","대시보드","저장소","프로젝트 등록","Codex CLI","settings","마켓플레이스"]} -->

**confirmed/current**

Codex와 Claude Code 마켓플레이스는 별도 빌드 산출물 없이 `plugins/emeth-discipline/` 원본을 직접 설치한다.

| ID | 단위 | 책임과 위치 |
| --- | --- | --- |
| CNT-001 | 플러그인 패키지 | 매니페스트, 공유 `skills/`, Codex 전용 `codex-skills/`, 내부 절차 `references/`와 자원. |
| CNT-002 | 훅과 CLI 도구 | 호스트가 호출하는 Node.js 프로세스. 지침 조합, 기록 작성과 검증, 아키텍처 갱신을 수행한다(`hooks/`, `lib/`, `writers/`, `skills/*/scripts/`). |
| CNT-003 | 로컬 대시보드 | `127.0.0.1:43127` HTTP 서버와 정적 자산. 등록 프로젝트의 현황, 문서와 Inbox API를 제공한다(`dashboard/`). |
| CNT-004 | 프로젝트 기록 | Issue JSON, Design 묶음과 아키텍처 문서. 프로젝트 `.emeth/`와 지정 문서 경로에 저장한다. |
| CNT-005 | 사용자 공용 상태 | 프로젝트 목록, 서버 상태와 Inbox DB는 `emeth/dashboard/`, 전역 설정은 `emeth/settings.json`에 저장한다. |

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
구현, 후보 비교, 리팩터링 증명과 원본 동등 이식 절차는 개별 스킬 대신 `references/` 아래 공용 절차로 통합했다.

| 구분 | 스킬 | 진입 조건과 책임 |
| --- | --- | --- |
| 일반 진입 | `clarify-request` | 범위나 완료 기준 합의가 필요할 때 브리프와 체크리스트를 정리한다. 승인된 구현은 `references/workflow/execution.md`로 연결한다. |
| 전문 작업 | `explore`, `design`, `review` | 코드 탐색과 그래프(`explore`), 아키텍처와 Design(`design`), 요구사항과 품질 검토 및 구조 리팩터링과 원본 동등 이식(`review`)을 맡는다. |
| 기록과 운영 | `architecture-memory`, `architecture-memory-manage`, `issue-ledger`, `settings`, `test-harness-builder` | 프로젝트 맥락 조회와 관리, 이슈 원장, 전역 설정과 대시보드, 테스트 하네스 구축을 맡는다. |
| 명시 호출 전용 | `get-it-done`, `sharpen`, `make-skill`, `adaptive-reasoning` | `disable-model-invocation: true`로 암묵 호출을 차단한다. 사용자가 직접 호출할 때만 실행한다. |

요구사항이 분명한 일반 기능 구현은 상시 규칙으로 직접 수행하며 `review`나 `get-it-done`을 호출하지 않는다.
현재 대화가 설계 선택, 결합된 코드 변경, 통합과 최종 검증을 맡는다.
세부 계약은 [설계, 구현과 검토의 소유권](#설계-구현과-검토의-소유권), [기록 도구와 저장 경계](#기록-도구와-저장-경계), [호스트 지침과 설정 전달](#호스트-지침과-설정-전달)에 둔다.

## 아키텍처 문서의 기록과 유지보수
<!-- am: {"id":"AM-7d96ae70-6282-45be-b7d3-8f05245110d7","paths":["plugins/emeth-discipline/skills/architecture-memory","plugins/emeth-discipline/skills/architecture-memory-manage","plugins/emeth-discipline/lib/architecture-memory.js"],"terms":["아키텍처 메모리","아키텍처 문서","architecture-memory-manage","초기화","커밋 대조","유지보수","재구성","Git 기준 커밋","reorganize","inspect","lookup","append"]} -->

**confirmed/current**

지정 위치나 기본 위치(`docs/architecture/`)에 `managed: true` 매니페스트가 발행되면 호스트 훅이 아키텍처 문서를 자동 연결하고 조회 명령과 기준 커밋 이후 변경 여부를 안내한다.

| 스킬 및 절차 | 책임 | Git 체크포인트 |
| --- | --- | --- |
| `architecture-memory` | 판단에 필요한 프로젝트 맥락 조회(`memory.js`)와 대화 중 지속 맥락 기록(`author.js`) | 변경하지 않음 |
| `architecture-memory-manage` 초기화(`initialization`) | 기존 코드베이스를 조사해 초기 베이스라인 문서를 생성하고 발행 | `apply`가 최초 커밋 설정 |
| `architecture-memory-manage` 갱신(`update`) | 고정된 커밋 스냅샷과 기준 커밋 사이의 변경을 분류하고 영향받은 섹션과 경로 갱신 | `apply`가 전진 |
| `architecture-memory-manage` 정리(`maintenance`) | 대표 질의 비용을 기준으로 섹션 분리, 통합, 축약과 필수 링크 정리 | 체크포인트와 검증 필드 보존 |

### 조회와 작성 계약

`memory.js lookup`은 주제별 첫 결과와 필수 전제(`links`)를 함께 반환하고, `search`와 `read`는 경로 탐색이나 선택적 부분 읽기에 쓴다.
과거 결정, 대안이나 ADR은 `--history`로 조회하며 실제 구현 확인이 필요하면 코드 원본을 대조한다.
`author.js`의 `section`, `append`, `reorganize`는 공통 검증과 충돌 검사, 중단 복구(`recover`)를 거쳐 발행한다.
진행 중인 `init`이나 `update` 초안이 있으면 초안에 반영하고 `workflow.js apply`가 최종 발행과 체크포인트 갱신을 맡는다.
`applying` 상태나 저널이 남아 있으면 조회를 차단하고 복구를 우선한다.

### 유지보수 불변식

재구성 전 대표 질문, 검색어, 경로와 조회 예산을 고정해 비교한다.
같은 주제의 ID는 유지하고, 통합된 옛 ID는 `historical` 리다이렉트로 남겨 직접 조회 가능성을 보존한다.
승인된 ADR 본문, 출처와 확신도, 조건과 예외를 보존하며, 목표 달성이나 남은 개선 효과가 미미하거나 구체적인 보존 한계가 확인되면 축소 패스를 종료한다.

참고: [조회 절차](../../plugins/emeth-discipline/skills/architecture-memory/references/retrieval.md), [기록 절차](../../plugins/emeth-discipline/skills/architecture-memory/references/recording.md), [갱신 절차](../../plugins/emeth-discipline/skills/architecture-memory-manage/references/update/workflow.md), [유지보수 절차](../../plugins/emeth-discipline/skills/architecture-memory-manage/references/maintenance/workflow.md).

## Codex 하위 작업의 완료 통지
<!-- am: {"id":"AM-14d4b323-1f71-48e4-9e73-5eacce038704","paths":["plugins/emeth-discipline/skills/rules/codex.md","plugins/emeth-discipline/skills/rules/codex-gpt-6.2.md","plugins/emeth-discipline/skills/rules/references/codex-subagent-completion.md","plugins/emeth-discipline/references/implementation/references/subagents.md"],"terms":["Codex 완료 통지","하위 작업","서브에이전트","별도 채팅","결과 회수","wait_threads","send_message_to_thread"]} -->

**confirmed/current**

Codex 서브에이전트는 호스트의 기본 완료 메커니즘으로 결과를 반환하고, 호출 대화는 호스트 기능으로 이를 수거한다.
별도 Codex 채팅에서 결과를 회수할 때는 작업자가 최종 응답에 결과, 산출물 경로 또는 차단 원인을 남기고, 요청 채팅이 `threadId`와 `hostId`로 `wait_threads`를 대기한 뒤 필요 시 `read_thread`로 확인한다.
`send_message_to_thread`는 사용자 승인 범위에서만 사용하며 대상 설정을 유지하기 위해 `model`과 `thinking` 인자를 생략한다.

Emeth 자체 완료 ID와 상태 저장 절차는 제거했고, 두 Codex 규칙 파일(`codex.md`, `codex-gpt-6.2.md`)이 같은 회수 절차를 참조한다.
참고: [결과 회수 절차](../../plugins/emeth-discipline/skills/rules/references/codex-subagent-completion.md).

## 프로젝트 기록의 저장 위치
<!-- am: {"id":"AM-6fe306dc-11da-4bcc-b8e7-1debd42d5530","paths":["plugins/emeth-discipline/lib/document-roots.js","plugins/emeth-discipline/lib/design-documents.js","plugins/emeth-discipline/writers/document-writer.js","plugins/emeth-discipline/dashboard/records/development-contracts.js","plugins/emeth-discipline/skills/issue-ledger","plugins/emeth-discipline/skills/architecture-memory-manage","docs/architecture/.architecture-memory/manifest.json"],"terms":["Design","이슈","저장 위치","외부 문서","소속 프로젝트",".emeth-project.json","document-roots"]} -->

**confirmed/current**

기본 저장 위치는 프로젝트 루트의 `.emeth/designs/`(Design), `.emeth/issues/`(Issue), `docs/architecture/`(아키텍처 메모리)다.
`.emeth/documents.json`으로 아키텍처와 Design의 외부 경로를 지정할 수 있으며, 외부 문서 폴더의 `.emeth-project.json`이 소속 코드 프로젝트를 식별한다.
아키텍처 메모리는 지정 위치나 기본 위치의 `.architecture-memory/manifest.json`에서 `managed: true`일 때만 연결하며, `docs/`를 재귀 탐색하거나 구 `.emeth/architecture.json`을 읽지 않는다.
구 `.proofline/` 저장소의 자동 마이그레이션과 경로 변환은 제거됐고 현재 저장소만 읽고 쓴다.

Issue CLI는 저장소 잠금 안에서 읽기, 검증과 임시 파일 원자적 교체를 수행해 실패 시 이전 파일을 보존한다.
`document-writer.js record`는 Design과 역링크를 저장한 뒤 Issue를 갱신하며, 다중 파일 간 전체 롤백은 보장하지 않는다.
참고: [저장 안내](../../plugins/emeth-discipline/skills/rules/references/work-records-save.md), [배포와 실행 단위](#배포와-실행-단위).

## 대시보드와 작업 수신함
<!-- am: {"id":"AM-9a745cfa-4717-4a09-b36b-9a5dc9dcddb2","paths":["plugins/emeth-discipline/dashboard","plugins/emeth-discipline/hooks/run.js","plugins/emeth-discipline/lib/design-documents.js"],"terms":["대시보드","Inbox","작업 수신함","Pele","SQLite","work-items.sqlite","settings inbox","Design 상세"]} -->

**confirmed/current**

`/`, `/dashboard`, `/architecture`는 공통 `dashboard.html`로 등록 프로젝트의 현황, Design 문서 묶음과 아키텍처 문서를 제공한다.
수신함 전용 화면은 제거됐지만 Inbox CLI, SQLite 저장소와 조회 및 상태 변경 API는 유지된다.
문서 보기는 아키텍처와 Design을 구분하고 제목, 경로와 본문 검색을 지원하며, Design 개요와 등록된 상세 문서 간 상대 링크 이동을 제공한다.
`project-index.js`는 단일 탐색 결과를 변경 서명, 감시 경로와 인덱스 파싱에 재사용하고 소스 변경 시 화면 캐시를 무효화한다.

```mermaid
flowchart LR
  Hook["호스트 훅"] -->|"기록 명령 안내"| Agent["작업 에이전트"]
  Agent -->|"기록 또는 갱신"| CLI["inbox.js CLI"]
  CLI -->|"작업 항목 저장"| DB[("work-items.sqlite")]
  DB -->|"등록 프로젝트 항목"| HTTP["Inbox HTTP API"]
  HTTP -->|"처리 상태 저장"| DB
```

| 소유자 | 책임 |
| --- | --- |
| `dashboard/inbox.js` | 프로젝트, 대화, 작업 ID 기준으로 `active`, `question`, `result` 항목을 공용 DB에 갱신한다. |
| `dashboard/server.js` | 등록된 프로젝트 항목만 조회하고 같은 Origin 요청으로 `open`, `later`, `done` 상태를 저장한다. |

공용 `inbox` 설정이 켜진 등록 프로젝트에서 `UserPromptSubmit` 훅이 기록 명령을 안내하며, DB는 공용 상태 폴더의 `emeth/dashboard/work-items.sqlite`다.
`inbox`와 `work-records`는 독립 설정(기본 꺼짐)이며 `inbox`를 꺼도 기존 항목과 처리 상태는 유지된다.
Mermaid 블록은 번들된 Pele와 `diagrams.js`로 렌더링하며 외부 링크와 이미지는 비활성화한다.
참고: [문서 보기](../../plugins/emeth-discipline/dashboard/assets/app.js), [사용자 공용 설정](#사용자-공용-설정).

## 그래프의 자료와 표시 책임
<!-- am: {"id":"AM-07636e37-2037-4cb6-8ae6-8ef7ee42cfca","paths":["plugins/emeth-discipline/references/graph-presentation.md","plugins/emeth-discipline/skills/explore/references/graphs"],"terms":["Graph Viewer","explore","그래프","code-map","architecture-map","map","호출","이벤트"]} -->

**confirmed/current**

구 `map` 스킬은 `explore`의 그래프 절차로 통합됐다.
사용자가 지정한 출처에 따라 현재 코드나 연결된 아키텍처 메모리를 시각화한다. 출처 지정이 없으면 시스템 전체 개요는 아키텍처 메모리, 기능이나 모듈의 호출과 실행 흐름은 현재 코드를 사용한다. 둘의 일치 여부를 물으면 양쪽을 독립 조사해 차이를 표시한다.

| 모드 | 근거와 범위 |
| --- | --- |
| `architecture` | 연결된 아키텍처 메모리의 시스템 경계, 주요 단위와 관계. 현재, 계획과 불확실성을 구분하며 필수 조회 `links`와 다이어그램 관계를 혼동하지 않는다. |
| `code` | 현재 소스의 동작 주체, 호출, 이벤트와 콜백. 정적 연결과 실행 관찰을 구분하고 이벤트는 발행과 구독 양쪽을 확인한다. |

Emeth가 자료와 관계 의미를 구성하고 Graph Viewer가 저장과 표시를 맡는다.
같은 관점은 기존 그래프를 갱신하고 다른 관점은 새로 만든다. Graph Viewer가 없거나 저장에 실패하면 답변에 Mermaid로 표시하고 실패를 알린다.
참고: [그래프 절차](../../plugins/emeth-discipline/skills/explore/references/graphs/workflow.md), [표시 계약](../../plugins/emeth-discipline/references/graph-presentation.md).

## Codex 추론 강도 조절
<!-- am: {"id":"AM-dc6e518e-5a13-470a-9127-8b5d55c4b614","paths":["plugins/emeth-discipline/codex-skills/adaptive-reasoning"],"terms":["adaptive-reasoning","추론 강도","send_message_to_thread","codex-skills"]} -->

**confirmed/current**

현재 Codex 세션의 추론 강도 조절은 하위 작업 모델 라우팅과 분리된 명시 호출 전용 스킬이다.
`adaptive-reasoning`은 현재 모델을 바꾸지 않고 작업 난도와 남은 불확실성에 맞춰 추론 강도를 선택한다.
`CODEX_THREAD_ID`와 Codex 앱의 `send_message_to_thread`를 사용하며 `model` 인자는 생략한다.
세션 ID나 도구를 쓸 수 없거나 호출이 실패하면 현재 설정으로 계속 진행하고 실패를 알린다.

Codex 매니페스트가 `skills/`와 함께 `codex-skills/`를 로드하며, Claude Code 매니페스트는 `skills/`만 스캔한다.
참고: [Codex 전용 스킬](../../plugins/emeth-discipline/codex-skills/adaptive-reasoning/SKILL.md).

## 설계, 구현과 검토의 소유권
<!-- am: {"id":"AM-99f2827e-a7b3-470a-bd47-2e1696ec439e","paths":["plugins/emeth-discipline/skills/get-it-done","plugins/emeth-discipline/skills/design","plugins/emeth-discipline/skills/review","plugins/emeth-discipline/skills/test-harness-builder","plugins/emeth-discipline/references/implementation","plugins/emeth-discipline/references/ensemble","plugins/emeth-discipline/references/refactor-proof","plugins/emeth-discipline/references/exact-port","plugins/emeth-discipline/references/workflow","docs/start-implementation-execution-skeleton.md"],"terms":["워크플로","검증 흐름","구현과 테스트","get-it-done","design","review","blueprint","ensemble","refactor-proof","exact-port","guide.js","테스트 하네스"]} -->

**confirmed/current**

`get-it-done`은 명시 호출 시 `outcome-routing.md`로 조사, 아키텍처 설계, Design, 검토, 검증과 측정 절차를 조합한다.
구현 단계에서는 `guide.js`(`route`, `sketch`, `design`, `review`, `implement`)로 판단 기준을 조회하고 `references/implementation/workflow.md`의 플레이북을 따른다.
`design`은 아키텍처 협의와 Design 문서 작성 및 개정을, `review`는 검토 전용 평가(파일 수정 금지)와 승인된 구조 리팩터링(`refactor-proof`) 및 원본 동등 이식(`exact-port`) 수행을, `test-harness-builder`는 누락된 반복 검증 인프라 구축을 맡는다.

| 검증 흐름 | 적용 조건과 책임 |
| --- | --- |
| 구현과 테스트 분리형 (Separate) | 단계나 정책 간 상호작용, 상태 전환과 실행 순서, 공유 상태 효과, 표현이나 연동 경계 호환 규칙을 도입하거나 바꿀 때. 독립 설계 검토 후 현재 대화가 구현하고, 별도 테스트 작성자(`lite_test_author`)가 공개 계약 테스트를 작성한다. |
| 구현과 테스트 통합형 (Combined) | 요구와 기준 동작이 확정된 그 밖의 변경. 현재 대화가 설계 검토, 구현과 테스트를 맡고 독립 검토자가 완성 결과를 확인한다. 단일 구성 요소 안에서 공개 계약을 유지하고 기존 검사나 직접 관찰로 전체 결과를 확인하면 자체 검증으로 완료할 수 있다. |

흐름은 사용자 지정이 우선하며 변경 근거가 달라지면 재판단한다.
`blueprint`와 `ensemble`은 후보 파견 전에 비교 기준을 고정하고, 새 내부 구조 설계는 공통 근거에서 독립 후보 둘을 비교한다.
`get-it-done`은 상속이 역할에 맞으면 호스트 fork를 우선하고 독립 판단이 필요하면 새 세션을 사용한다. 분리형에서는 Design 승인 시 검토자 배정을 종료하고 계약이나 근거가 바뀔 때만 재개한다.
계약 충돌이나 범위 안의 수정과 새 근거로 해소할 수 없는 심사 지적은 재심사 루프를 멈추고 사용자에게 결정을 요청한다.
`implementation/workflow.md`의 Principles는 실제 증상이 발생했을 때만 읽는 6개 트리거로 한정한다.

코드 조사와 작업 맥락 도구는 [코드 조사와 작업 맥락](#코드-조사와-작업-맥락)에 둔다.
참고: [get-it-done](../../plugins/emeth-discipline/skills/get-it-done/SKILL.md), [구현 절차](../../plugins/emeth-discipline/references/implementation/workflow.md), [앙상블](../../plugins/emeth-discipline/references/ensemble/workflow.md), [review](../../plugins/emeth-discipline/skills/review/SKILL.md).

## 작업 기록 권한과 호스트 전달
<!-- am: {"id":"AM-70069f3d-6445-4255-82a4-97a6dada238e","paths":["plugins/emeth-discipline/skills/rules"],"terms":["작업 기록 권한","자동 기록","호스트 전달","활성화 안내"],"links":["AM-2584c828-1547-4885-a1af-62754614333b","AM-9b349723-b2e7-4109-a4b4-2a693c63db87"]} -->

**confirmed/historical**

내용의 현재 위치: [작업 기록의 권한과 유지](02-containers.md), [호스트 지침과 설정 전달](02-containers.md).

## 기록 도구와 저장 경계
<!-- am: {"id":"AM-678390ef-2114-4305-8b02-d78ccdc73657","paths":["plugins/emeth-discipline/writers/document-writer.js","plugins/emeth-discipline/lib/design-documents.js","plugins/emeth-discipline/dashboard/records/development-contracts.js","plugins/emeth-discipline/skills/issue-ledger","plugins/emeth-discipline/skills/design"],"terms":["Design 검색","부분 읽기","저장","역링크","생성 잠금","document-writer","context","record"],"links":["AM-2584c828-1547-4885-a1af-62754614333b"]} -->

**confirmed/current**

일반 등록과 유지는 공통 기록 안내(`work-records.md`)를 따르고, 안내가 없거나 고급 작업이면 `issue-ledger`와 `design`이 맡는다.

| 경계 | 책임과 설계 선택 |
| --- | --- |
| `document-writer.js context` | 허용된 `issues`, `designs`, `both` 범위의 Issue 요약, 일치 Design 원문과 저장 계약을 반환한다. 일반 텍스트와 `codex-text`를 지원하며 파일과 프로젝트 등록은 변경하지 않는다. |
| Design 검색과 조회 | 인덱스 없이 현재 원문을 스캔해 외부 수정을 놓치지 않으며, `designSourceResult`로 개요, 등록 상세 문서 또는 선택 절을 반환한다. 후속 Design으로 대체된 문서는 실행 계약에서 제외한다. |
| `record` 저장 | 선택한 검증 명령 성공 후 Design과 역링크부터 저장하고 Issue CLI가 스키마, 작업 연결, 근거와 최종 상태를 원자적으로 저장한다. 부분 실패 시 저장된 Design과 미저장 Issue를 분리 보고한다. |
| 판단과 CLI 분리 | 대화가 영향 범위와 주장의 참값을 판단하고, CLI가 ID 발급, 시각 기록, 스키마와 역링크 검증, 생성 잠금 내 재확인을 맡는다. |
| 아키텍처 메모리 연동 | 새 Design 생성 시 기본 초기화하고, 기존 Design 개정은 기존 연결만 유지한다. |

Design 묶음은 `writers/document-writer.js`, `lib/design-documents.js`와 `dashboard/records/development-contracts.js`가, Issue 상태와 근거는 `skills/issue-ledger/`가 소유한다.
상세 계약은 [DESIGN-0004](../../.emeth/designs/DESIGN-0004-related-design-records/DESIGN.md)와 [저장 위치](#프로젝트-기록의-저장-위치), [Issue 조회 계약](../../plugins/emeth-discipline/skills/issue-ledger/SKILL.md)에 둔다.

## 호스트 지침과 자동 기록 설정 전달
<!-- am: {"id":"AM-08b3edce-63da-49e8-8f73-c004ff382ea2","paths":["plugins/emeth-discipline/hooks","plugins/emeth-discipline/lib/rules-prompt.js","plugins/emeth-discipline/lib/rules-runtime.js","plugins/emeth-discipline/lib/work-records-policy.js","plugins/emeth-discipline/skills/rules"],"terms":["opt-in"],"links":["AM-9b349723-b2e7-4109-a4b4-2a693c63db87"]} -->

**confirmed/historical**

현재 내용은 [호스트 지침과 설정 전달](02-containers.md#호스트-지침과-설정-전달)에 있다.

## 코드 조사와 위임 작업 맥락
<!-- am: {"id":"AM-1b4d2cb3-ecc3-4d9a-8e0c-67f81b1524d3","paths":["plugins/emeth-discipline/skills/explore","plugins/emeth-discipline/lib/request-source.js","plugins/emeth-discipline/lib/work-context.js","plugins/emeth-discipline/references/delegated-work.md"],"terms":["부모 모델 상속","explore"],"links":["AM-2c9920ba-ee4f-4abe-8d71-6b2c7c12c8d1"]} -->

**confirmed/historical**

현재 내용은 [코드 조사와 작업 맥락](02-containers.md#코드-조사와-작업-맥락)에 있다.

## 코드 조사와 작업 맥락
<!-- am: {"id":"AM-2c9920ba-ee4f-4abe-8d71-6b2c7c12c8d1","paths":["plugins/emeth-discipline/skills/explore","plugins/emeth-discipline/lib/work-context.js","plugins/emeth-discipline/lib/document-number.js","plugins/emeth-discipline/references/delegated-work.md","plugins/emeth-discipline/references/implementation/references/work-context.md"],"terms":["explore","how","why","teach","코드 조사","위임","work-context","체크포인트","document-number","--clear-pending"]} -->

**confirmed/current**

`explore`는 코드 동작 설명(`how`), 설계 이유 조사(`why`), 단계별 학습 설명(`teach`)과 구조 그래프(`graphs`)를 통합한다.
호출 대화가 결과와 결정적 소스 위치를 종합하며, 한정된 조사는 직접 수행하고 병렬 조사나 독립 맥락이 유리할 때만 위임한다.
`why`는 앞단에서 단순 로컬 이력 질문(제한된 `git log -n 5 --oneline`, `git blame`, 필요한 커밋만 `git show`)과 복합 외부 조사(PR, MCP 병렬 조사)를 분기하며, 사실, 추론과 미확인을 구분한다.
`teach`는 단순 질문에는 최소 완결 답변으로 끝내고, 단계적 다이어그램은 변화 설명에 도움이 될 때만 사용한다.

호스트에 작업 상태 추적 기능이 없으면 `lib/work-context.js`로 범위 읽기와 체크포인트를 관리한다.
`checkpoint`에서 생략한 필드는 유지하고, `--pending`은 남은 목록을 교체하며, `--clear-pending`은 `--pending` 없이 `checkpoint`에서만 대기 목록을 비우되 저장된 결정과 읽기 근거는 보존한다.
`lib/document-number.js`는 `/emeth-discipline:issue-ledger`와 `/emeth-discipline:design` 직접 호출(Codex `$` 별칭 포함)에 다음 `PL-` 또는 `DESIGN-` 번호를 안내한다.

참고: [explore](../../plugins/emeth-discipline/skills/explore/SKILL.md), [하위 작업 지침](../../plugins/emeth-discipline/references/implementation/references/subagents.md), [Codex 완료 통지](#codex-하위-작업의-완료-통지), [요청 원문 보존과 예산 안내](#요청-원문-보존과-예산-안내).

## 작업 기록의 권한과 유지
<!-- am: {"id":"AM-2584c828-1547-4885-a1af-62754614333b","paths":["plugins/emeth-discipline/skills/rules/SKILL.md","plugins/emeth-discipline/skills/rules/references/work-records.md","plugins/emeth-discipline/skills/rules/references/work-records-save.md","plugins/emeth-discipline/skills/rules/references/work-records-create.md"],"terms":["작업 기록 권한","자동 기록","work-records","Issue","Design","활성화","추적"]} -->

**confirmed/current**

Issue 자동 등록과 관련 Design 자동 갱신은 기본 비활성화다.
기록 탐색, 읽기, 쓰기와 관련 CLI는 명시적 기록 요청, 호출된 워크플로의 필수 산출물 또는 프로젝트 자동 기록 활성화 안내가 허용하는 범위에서만 실행한다.
명시적 요청은 해당 기록 작업에만 적용되며 자동 기록 설정을 바꾸지 않는다.
일반 소스 탐색과 목록에서는 `.emeth/`, `.proofline/`과 알려진 사용자 지정 기록 루트를 제외한다.

자동 Issue 추적은 반복되거나 미해결인 사용자 문제, 계속 추적할 작업과 지속적으로 남길 범위 밖 발견을 대상으로 한다.
기존 Issue는 추적 상태나 뒷받침하는 근거가 바뀔 때만 갱신하며, 일상적인 갱신은 완료 시 모으고 중요한 결정, 상태 변경이나 인계 시점에 먼저 저장한다.
필수 결과나 검증이 남아 있으면 현재 작업 범위를 넘더라도 Issue를 `open` 또는 `doing`으로 유지한다.
구현 절차는 선택한 Design을 유지하고, 그 밖의 관련 Design 갱신은 명시 요청이나 자동 기록 활성화 조건을 따른다.

참고: [공통 기록 안내](../../plugins/emeth-discipline/skills/rules/references/work-records.md), [저장 규칙](../../plugins/emeth-discipline/skills/rules/references/work-records-save.md).

## 호스트 지침과 설정 전달
<!-- am: {"id":"AM-9b349723-b2e7-4109-a4b4-2a693c63db87","paths":["plugins/emeth-discipline/hooks","plugins/emeth-discipline/skills/rules","plugins/emeth-discipline/lib/rules-prompt.js","plugins/emeth-discipline/lib/rules-runtime.js","plugins/emeth-discipline/lib/lite-fork-rules.js","plugins/emeth-discipline/lib/work-records-policy.js"],"terms":["호스트 전달","훅","rules-prompt","rules-runtime","GPT-6.2","plugin-root","fork","SessionStart","SubagentStart","모델 전환","language"]} -->

**confirmed/current**

`lib/rules-prompt.js`가 공통 규칙(`skills/rules/SKILL.md`)과 호스트별 규칙을 조합하고, `lib/rules-runtime.js`가 이벤트, 모델, 주 대화와 하위 작업자 구분, 기록 설정에 따라 전달 내용을 결정한다.
Codex GPT-6.2 모델은 `codex-gpt-6.2.md`, 그 밖의 Codex는 `codex.md`, Claude Code는 `claude-code.md`를 적용한다.
Codex 주 대화에서 `/model` 전환으로 규칙 파일이 바뀌면 다음 `UserPromptSubmit`에 새 지침을 주입한다.
`language ko` 설정은 한국어 작성 규칙을 덧붙이며, 설정 파일 오류가 있어도 기본 지침은 중단 없이 전달한다.

`<plugin-root>` 정의는 `records-only` 블록 밖에 두어 자동 기록이 꺼진(`records: false`) 프로젝트에서도 CLI 경로가 항상 해석되도록 보장한다.
`lib/work-records-policy.js`는 상위 프로젝트의 `.emeth/work-records.json`을 우선하고 없으면 전역 설정을 따른다. 기록 루트와 자동 기록이 모두 없으면 기록 규칙 블록을 생략하고, 설정 오류가 있으면 탐색 제외 규칙을 유지한다.

| 대상 | 자동 기록 활성화 안내 경로 |
| --- | --- |
| Codex 주 대화 | `startup`, `clear`, `compact`의 별도 `SessionStart` 콜백(`work-records.js`) |
| 새 Codex 작업자 | `SubagentStart` |
| Claude Code | `SessionStart`와 `SubagentStart` 공통 경로 |

Codex `get-it-done`의 검증된 fork(`lib/lite-fork-rules.js`)는 부모 관계, 요청 원문과 상속된 규칙이 모두 확인될 때 작업자 전용 차이 규칙만 추가하고, 확인 불가하거나 압축 이력이 있으면 전체 작업자 규칙을 전달한다.
일반 채팅 요약, 단순 코드 설명, 기본 테스트와 단순 문구 수정에서 불필요한 파일 읽기가 일어나지 않도록 `codex-reports.md`, `codex-code-explanations.md`, `tests.md`, `ui-design*.md` 읽기 트리거는 실제 전문 판단이 필요한 조건으로 한정한다.

참고: [DESIGN-0005](../../.emeth/designs/DESIGN-0005-codex-hook-context/DESIGN.md), [작업 기록의 권한과 유지](#작업-기록의-권한과-유지), [사용자 공용 설정](#사용자-공용-설정).

## 요청 원문 보존과 예산 안내
<!-- am: {"id":"AM-3ec03ad5-cfe4-4b1c-b70c-cc8f32b4abc8","paths":["plugins/emeth-discipline/lib/request-source.js","plugins/emeth-discipline/hooks/lite-budget.js","plugins/emeth-discipline/hooks/codex-hooks.json","plugins/emeth-discipline/hooks/claude-hooks.json","plugins/emeth-discipline/skills/get-it-done/scripts/guide.js"],"terms":["원문 보존","get-it-done","예산 안내","lite-budget","lite_test_author","PostToolUse","토큰"]} -->

**confirmed/current**

Codex와 Claude Code의 `UserPromptSubmit` 훅은 `/emeth-discipline:get-it-done` 또는 `/emeth-discipline:design`(Codex `$` 별칭 포함)으로 시작하는 명시 호출의 원문을 플러그인 데이터 폴더의 `request-sources/` 아래에 보존한다.
원문 키는 Codex에서 `turn_id`, Claude Code에서 `prompt_id`를 사용한다. 짧은 호출(`$get-it-done`)이나 `Use`로 시작하는 문장은 감지 대상이 아니다.

`get-it-done/SKILL.md`는 모델이 스스로 셀 수 없는 숫자 토큰 목표 대신 완료 작업 재사용, 변경분 편집과 조회 결과 필터링 같은 행동 규칙을 제시한다.
실제 출력량 감시는 `PostToolUse` 훅(`hooks/lite-budget.js`)이 담당한다.
`get-it-done` 실행 중 세션 로그의 출력 토큰을 확인해 코디네이터 턴 **3,000토큰**, 독립 테스트 작성자(`lite_test_author`) **1,000토큰**에 도달할 때 각각 1회 정리 권고를 주입하며, 작업을 중단시키지 않는다.
Claude Code에서는 Agent 도구 `description`이 `lite_test_author`인 하위 작업을 같은 기준으로 식별한다.

참고: [요청 원문 처리](../../plugins/emeth-discipline/lib/request-source.js), [예산 훅](../../plugins/emeth-discipline/hooks/lite-budget.js), [get-it-done](../../plugins/emeth-discipline/skills/get-it-done/SKILL.md).

## 사용자 공용 설정
<!-- am: {"id":"AM-5f25c869-664d-4b06-a1b0-6a9f3fa96ace","paths":["plugins/emeth-discipline/lib/settings.js","plugins/emeth-discipline/skills/settings","plugins/emeth-discipline/skills/rules/references/language-ko.md"],"terms":["settings.json","사용자 설정","공용 설정","언어 설정","language ko","records","inbox"]} -->

**confirmed/current**

Codex와 Claude Code는 공용 `emeth/settings.json`을 공유한다.
`settings` 스킬은 `inbox`, `records`(`work-records` 별칭)와 `language`(`ko` 또는 `off`)를 조회하거나 변경하며, 세 항목의 기본값은 모두 비활성화다.
설정은 파일 잠금 안에서 읽고 수정한 뒤 임시 파일로 원자적 교체하며, `work-records`와 `language` 변경은 다음 세션이나 컨텍스트 재구성부터 적용된다.

`work-records`는 프로젝트 `.emeth/work-records.json`이 전역 설정보다 우선한다.
`status`와 변경 응답은 전역 `settings` 값과 현재 프로젝트의 `override`, 최종 `enabled`, `source`를 구분해 반환하며, 프로젝트 설정 오류가 있어도 성공한 전역 설정 변경은 보존한다.
공용 파일에 해당 키가 없으면 구 설정 파일(`emeth/work-records.json`, `emeth/dashboard/inbox.enabled`)을 읽기 호환으로 참조하되 삭제하지 않는다.

참고: [설정 명령](../../plugins/emeth-discipline/skills/settings/SKILL.md), [설정 저장소](../../plugins/emeth-discipline/lib/settings.js), [호스트 지침과 설정 전달](#호스트-지침과-설정-전달).

## 스킬 제작과 명세의 책임
<!-- am: {"id":"AM-0595a784-7da3-43d9-afd9-0edef230cf8e","paths":["plugins/emeth-discipline/skills/make-skill"],"terms":["make-skill","SPEC.md","스킬 제작"]} -->

**confirmed/current**

`make-skill`은 명시 호출 시 스킬의 설계, 생성과 수정을 맡는다.
`SPEC.md`에는 적용 조건, 기대 행동, 산출물과 대표 입력의 관찰 가능한 결과를 정의하고, 실행 지침은 `SKILL.md`와 조건부 reference에 둔다.
모델 대응 수정에서는 기존 스킬을 같은 모델, 환경과 입력으로 먼저 실행해 전후를 비교하며, 완료 후 대표 사례 검증 결과와 미확인 항목의 이유를 함께 보고한다.

참고: [make-skill](../../plugins/emeth-discipline/skills/make-skill/SKILL.md).
