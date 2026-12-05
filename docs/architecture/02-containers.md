# 컨테이너

## 배포와 실행 단위
<!-- am: {"id":"AM-d8bbaf91-e652-4c6b-8842-b39eaed07a7b","paths":["README.md","plugins/emeth-discipline/.codex-plugin","plugins/emeth-discipline/.claude-plugin","plugins/emeth-discipline/hooks","plugins/emeth-discipline/dashboard","docs/plugin-distribution.md",".agents/plugins/marketplace.json",".claude-plugin/marketplace.json","plugins/emeth-discipline/codex-skills","plugins/emeth-discipline/skills/settings","docs/host-validation.md"],"terms":["배포","실행 단위","대시보드","저장소","프로젝트 등록","Codex CLI","부모 대화 상속","입력 캐시","settings","dashboard-server"],"links":["AM-5e26278a-07b6-4621-a08d-1859b66e87e8"]} -->

**confirmed/current**

실행 자원은 plugins/emeth-discipline/ 기준이다.

| ID | 단위 | 책임과 위치 |
|---|---|---|
| CNT-001 | 플러그인 패키지 | 매니페스트·스킬·공통 참조와 자원. Codex와 Claude Code가 같은 원본을 설치한다. Codex 매니페스트는 skills/와 codex-skills/를 로드한다. |
| CNT-002 | 훅과 문서 명령 | 호스트가 실행하는 Node.js 프로세스. 지침 전달, 기록 생성·검증, 아키텍처 갱신을 담당한다. hooks/, lib/, writers/, skills/*/scripts/ |
| CNT-003 | 대시보드 | 127.0.0.1:43127의 Node.js HTTP 서버와 브라우저 자원. 등록 프로젝트 기록과 아키텍처를 화면으로 제공하고 공용 Inbox API를 제공한다. dashboard/ |
| CNT-004 | 프로젝트 기록 | Issue JSON, Design 묶음, 아키텍처 문서·설정. 프로젝트 .emeth/와 지정 문서 디렉터리 |
| CNT-005 | 사용자 공용 상태 | 프로젝트 목록·서버 상태·Inbox는 emeth/dashboard/, 공용 설정은 emeth/settings.json에 둔다. |

CNT-002는 CNT-004를 읽고 쓰며 저장 후 CNT-005에 프로젝트를 등록한다. settings dashboard add는 현재 디렉터리에 .emeth 저장소가 있는 프로젝트를 명시적으로 등록한다. dashboard open은 서버를 시작 또는 재사용하고, 현재 플러그인 버전을 지정한 검증된 URL을 연다. 포트 충돌을 보고하며, stop은 PID와 서버 상태 응답의 instance_id로 확인한 인스턴스에만 적용한다. [설정과 대시보드 명령](../../plugins/emeth-discipline/skills/settings/SKILL.md) / [대시보드 제어](../../plugins/emeth-discipline/dashboard/control.js)

CNT-005는 Windows의 APPDATA, 그 밖에서는 XDG_CONFIG_HOME 또는 ~/.config 아래에 둔다. 프로젝트 밖 공용 상태와 사용자 지정 문서 경로의 쓰기는 호스트 접근 권한을 따른다. Codex의 부모 대화 상속과 입력 캐시 재사용은 사용자 설정을 따른다. [설치 및 권한](../../README.md#codex-cli에서-설치) / [사용자 공용 설정](#사용자-공용-설정) / [대시보드와 작업 수신함](#대시보드와-작업-수신함)

개발 단계의 호스트 검증은 Codex 로더, 훅과 대시보드를 격리 상태에서 확인하고 외부 모델 응답을 대체한다. [개발 검증 범위](../../docs/host-validation.md)

## 작업 절차와 기록의 책임
<!-- am: {"id":"AM-6bcc9010-ab75-4d2a-a60c-7c72456bf73a","paths":["docs/start-implementation-execution-skeleton.md"],"terms":["워크플로","통합","하위 작업","Design","설계 탐색","설계 근거","열린 질문","구현 승인","위임 규약","자동 기록"],"links":["AM-99f2827e-a7b3-470a-bd47-2e1696ec439e","AM-9b349723-b2e7-4109-a4b4-2a693c63db87","AM-678390ef-2114-4305-8b02-d78ccdc73657"]} -->

**confirmed/current**

필수 연결을 따라 설계·구현과 코드 조사, 작업 기록 권한과 호스트 전달, 기록 도구와 저장 경계를 함께 조회한다. 현재 대화가 설계 선택, 결합된 코드 변경, 통합과 최종 검증을 맡는다.

근거는 docs/start-implementation-execution-skeleton.md와 연결된 소유 절이다.

## 아키텍처 문서의 기록과 유지보수
<!-- am: {"id":"AM-7d96ae70-6282-45be-b7d3-8f05245110d7","paths":["plugins/emeth-discipline/skills/architecture-memory","plugins/emeth-discipline/skills/architecture-memory-update","plugins/emeth-discipline/skills/architecture-memory-maintain","plugins/emeth-discipline/lib/architecture-memory.js","plugins/emeth-discipline/skills/architecture-memory-init"],"terms":["아키텍처 메모리","아키텍처 문서","유지보수","재구성","분리","통합","의미 보존","Git 기준 커밋","기준 커밋","커밋 대조","대화 기록","architecture-memory-maintain","reorganize","inspect","lookup","append","과거 결정","필수 전제"]} -->

**confirmed/current**

지정 위치나 기본 위치의 관리형 매니페스트가 발행되면 아키텍처 문서를 자동 연결한다. 같은 등록 문서 집합과 공통 작성 경로로 조회, 기록, 커밋 대조와 유지보수한다.
대조와 유지보수에는 활성 연결이 필요하며 작성은 호스트별 문서 규칙을 따른다.

| 스킬 | 책임 | Git 기준 커밋 |
|---|---|---|
| architecture-memory | 판단에 필요한 프로젝트 맥락 조회와 지속 맥락 기록 | 변경하지 않음 |
| architecture-memory-update | 고정한 커밋 소스와 사실을 대조하여 영향받은 책임과 전제 갱신 | 대조를 마친 apply가 갱신 |
| architecture-memory-maintain | 기존 내용을 분리, 통합 및 축약하고 필수 연결 정리 | 체크포인트와 소스 검증 필드 보존 |

커밋 후 문서 변경이 필요하면 사용자에게 갱신 여부를 확인하며 이미 받은 요청과 허용 범위는 재확인하지 않는다.
코드와 문서의 사실 대조는 update, 조회 관계 정리는 maintain의 책임이다. 기준 커밋이 최신 커밋의 조상이 아니면 두 스냅샷을 대조한다.

유지보수는 적용 범위, 조건, 예외, 근거와 결정 이유, 확정 여부와 현재 상태를 보존한다.
승인된 ADR 본문은 결정 당시 이력으로 유지한다.
같은 주제의 ID는 유지하고 새 주제에만 발급한다.
통합된 옛 ID는 historical 이동 안내로 남겨 직접 조회하면 현재 내용을 함께 반환하고, 현재 절의 필수 연결은 실제 소유 절을 가리킨다.

memory.js lookup은 주제별 첫 결과와 필수 전제를 읽는다. 경로로 탐색하거나 여러 후보를 골라야 하면 search와 부분 read를 쓴다. 현재 기록과 전제가 판단을 뒷받침할 때 조회를 끝내고, 과거 결정·대안·ADR 또는 근거 공백에는 history를 쓴다. ADR의 결정 상태와 후속 문서 ID를 확인하며 실제 동작이 필요하면 소스를 대조한다. 연결 훅은 조회 시작 명령과 현재 HEAD와의 커밋 차이를 안내한다. [조회 근거와 범위](../../plugins/emeth-discipline/skills/architecture-memory/references/retrieval.md)

author.js의 section과 append는 관련 절을 한 번에 발행한다. 확정된 조건부 결정은 조건이 충족되면 그 효과를 기록하고, 철회나 삭제 요청은 적용 범위와 근거대로 반영한다. 구조 정리는 reorganize가 충돌 검사와 중단 복구를 거쳐 반영한다. [기록과 작성 명령](../../plugins/emeth-discipline/skills/architecture-memory/references/recording.md)
진행 중인 init/update가 있으면 초안을 수정하고 해당 워크플로의 apply가 공개와 기준 커밋 갱신을 소유한다.

비교 전에 대표 질문, 검색어, 경로, 가중치와 조회 예산을 고정한다.
본문에 의존하는 자연스러운 검색과 여러 소유 절이 필요한 질문을 포함하고, 모든 소유 절을 찾는 검색 페이지와 필수 전제까지의 전체 읽기를 비용으로 센다.
기존 답의 의미와 근거 한계, 첫 결과의 답변 가능성, 소유 절의 검색 가능성과 전체 조회 비용을 보존한다.
사용자가 우선한 절충이 없으면 필요한 검색 페이지나 전체 조회량 증가는 회귀다.
상당한 축소는 작업별 목표와 남은 비용을 측정하고 목표 달성 또는 구체적인 한계 확인까지 호환되는 개선을 이어간다.
구조 검사는 등록과 연결만 확인하므로 의미 보존은 실제 검색과 부분 조회로 검증한다.

유지보수의 원래 근거는 4368fae와 721bf9e의 아키텍처 메모리 스킬이다. 현재 조회, 기록과 배치 API는 5366509의 스킬과 스크립트에 근거한다. [기준 커밋 갱신](../../plugins/emeth-discipline/skills/architecture-memory-update/SKILL.md) / [배치 재구성](../../plugins/emeth-discipline/skills/architecture-memory-maintain/references/batch-reorganization.md)

Git 변경 목록과 경로 처리는 scripts/git-sources.js를 공유한다.
고정한 소스 커밋과 기준 커밋 사이의 변경을 분류한 뒤 apply가 문서와 매니페스트를 발행한다.
applying 상태이거나 기록 저널이 남아 있으면 조회를 차단하고 발행을 복구한다.
완성된 관리형 문서의 init은 current로 끝나며 별도 연결 파일을 만들지 않는다.
근거: 9c5a939의 workflow.js, storage.js와 record.js.

## Codex 하위 작업의 완료 통지
<!-- am: {"id":"AM-14d4b323-1f71-48e4-9e73-5eacce038704","paths":["plugins/emeth-discipline/skills/rules/codex.md","plugins/emeth-discipline/skills/rules/references/codex-subagent-completion.md","plugins/emeth-discipline/skills/rules/codex-gpt-6.2.md","plugins/emeth-discipline/skills/start-implementation/references/subagents.md"],"terms":["Codex 완료 통지","하위 작업","부모 세션","세션 생성 관계","send_message_to_thread","서브에이전트","별도 채팅","결과 회수","wait_threads"],"links":["AM-5e26278a-07b6-4621-a08d-1859b66e87e8"]} -->

**confirmed/current**

Codex 서브에이전트는 최종 응답을 호스트에 반환하고 요청 채팅은 호스트의 서브에이전트 완료 기능으로 결과를 받는다. 별도 채팅은 작업자가 최종 응답으로 결과, 산출물 경로 또는 막힌 이유를 남긴다. 요청 채팅은 threadId와 hostId로 wait_threads를 기다리고, 응답이 부족하면 해당 턴을 read_thread로 확인한다. 별도 채팅에 직접 알림을 보내는 send_message_to_thread는 대상 채팅에 대한 사용자 승인 범위에서 사용하며 model과 thinking 인자를 생략해 대상 설정을 유지한다. [결과 회수 절차](../../plugins/emeth-discipline/skills/rules/references/codex-subagent-completion.md)

2026-11-03 사용자는 호스트의 세션 생성 관계와 메시지 도구를 사용하도록 요청했다. 이에 따라 Emeth의 별도 완료 ID, 상태 저장과 수신 확인 절차를 제거했다. 2026-11-13 독립 검토에서 요청 채팅이 별도 채팅의 최종 응답을 회수했으며, 사용자는 위임 경로별 절차를 바로잡는 변경에 동의했다. 5366509 기준 Codex 두 모델 규칙은 이 완료 절차를 공통으로 참조한다.

## 프로젝트 기록의 저장 위치
<!-- am: {"id":"AM-6fe306dc-11da-4bcc-b8e7-1debd42d5530","paths":["plugins/emeth-discipline/lib/document-roots.js","plugins/emeth-discipline/lib/design-documents.js","plugins/emeth-discipline/writers/document-writer.js","plugins/emeth-discipline/dashboard/records/development-contracts.js","plugins/emeth-discipline/skills/issue-ledger","plugins/emeth-discipline/skills/architecture-memory-init",".emeth/documents.json","docs/architecture/.architecture-memory/manifest.json",".emeth/designs",".emeth/issues"],"terms":["Design","이슈","저장 위치","외부 문서","소속 프로젝트",".emeth-project.json","document-roots"]} -->

**confirmed/current**

프로젝트 루트의 .emeth/designs/에 Design, .emeth/issues/에 Issue를 저장한다.
.emeth/documents.json은 아키텍처와 Design의 위치를 지정하고, 외부 문서 폴더의 .emeth-project.json은 소속 프로젝트를 정한다. 아키텍처 기본 위치는 docs/architecture/이며, 선택 위치의 .architecture-memory/manifest.json에서 managed가 true이면 발행된 문서와 자동으로 연결한다.
프로젝트 밖 공용 상태와 사용자 지정 경로의 쓰기는 [호스트의 파일 접근 권한](#배포와-실행-단위)을 따른다.

Issue CLI는 생성·갱신·작업 연결 시 같은 저장소 잠금 안에서 상태 읽기, 변경, 검증과 공개를 수행한다. 완성한 JSON을 같은 디렉터리의 임시 파일에 쓴 뒤 교체하고, 검증이나 교체에 실패하면 이전 Issue를 보존한다.
record는 Design과 역링크를 저장한 뒤 Issue를 갱신한다. 원자적 교체는 Issue별로 적용되며 여러 문서와 Issue 전체의 롤백은 보장하지 않는다. 실패와 재시도는 [저장 안내](../../plugins/emeth-discipline/skills/rules/references/work-records-save.md)를 따른다.

근거는 lib/document-roots.js, lib/design-documents.js, writers/document-writer.js, skills/issue-ledger/SKILL.md, 커밋 721bf9e의 skills/issue-ledger/scripts/issue-ledger.js, skills/issue-ledger/references/v2-operations.md와 writers/document-writer.js다.

구 .proofline 저장소의 자동 이동과 경로 변환은 제거됐다.
현재 저장소만 읽고 쓰며 구 디렉터리는 변경하지 않는다.
아키텍처는 지정 위치 또는 기본 위치의 매니페스트로 연결하며 docs를 재귀 탐색하거나 .emeth/architecture.json을 읽지 않는다.
근거: 9c5a939의 lib/document-roots.js와 저장소 진입점.

## 대시보드와 작업 수신함
<!-- am: {"id":"AM-9a745cfa-4717-4a09-b36b-9a5dc9dcddb2","paths":["plugins/emeth-discipline/dashboard","plugins/emeth-discipline/hooks/run.js","plugins/emeth-discipline/lib/design-documents.js"],"terms":["Inbox","작업 수신함","Pele","SQLite","통합 검색","inbox.enabled","work-items.sqlite","settings inbox","일괄 처리","Design 상세","모두 읽음","처리 완료"]} -->

**confirmed/current**

/, /dashboard와 /architecture는 같은 dashboard.html로 프로젝트 현황과 문서를 보여 준다.
수신함 화면은 제거됐고 Inbox CLI, 저장소와 조회 및 상태 변경 API는 유지된다. 문서 보기는 아키텍처와 개발 문서를 구분하며, 아키텍처 문서 목록과 본문을 함께 표시하고 제목·경로·본문을 검색한다. Design 문서 보기는 개요와 메타데이터에 등록된 상세 Markdown을 상대 링크로 오간다. /dashboard의 project·design·file 선택이 문서 API로 이어지고, project-index.js와 lib/design-documents.js가 등록된 파일을 읽는다.

수신함의 입력은 에이전트가 명시적으로 저장한 작업 제목과 본문이다. 공용 inbox 설정이 켜진 등록 프로젝트에서 UserPromptSubmit 훅이 기록 명령을 안내한다. Codex, Claude Code가 설정과 저장소를 공유한다. Codex worktree의 작업 경로는 등록 원본에 대응한다. 기록 저장 뒤 프로젝트를 공용 대시보드 목록에 등록한다. DB는 Windows의 APPDATA, 그 밖에서는 XDG_CONFIG_HOME(없으면 ~/.config) 아래 emeth/dashboard/work-items.sqlite다. [저장 경계](#배포와-실행-단위) / [공용 설정](#사용자-공용-설정)

```mermaid
flowchart LR
  Hook["호스트 훅"] -->|"기록 명령 안내"| Agent["작업 에이전트"]
  Agent -->|"기록 또는 갱신"| CLI["inbox.js CLI"]
  CLI -->|"작업 항목 저장"| DB[("work-items.sqlite")]
  DB -->|"등록된 프로젝트 항목"| HTTP["Inbox HTTP API"]
  HTTP -->|"처리 상태 저장"| DB
```

| 소유자 | 책임 |
|---|---|
| dashboard/inbox.js | 프로젝트·대화·작업 ID가 같은 항목을 공용 DB에 갱신한다. 종류는 active, question, result다. |
| dashboard/server.js | 등록 프로젝트 항목만 조회한다. 같은 Origin 요청으로 open, later, done 상태를 저장한다. |

inbox와 work-records는 독립 설정이며 기본 비활성화다. Inbox를 끄면 새 기록이 멈추고 기존 항목과 처리 상태는 유지된다. 채팅을 읽거나 보관해도 처리 상태는 유지된다.

문서의 Mermaid 블록은 번들된 Pele로 렌더링한다. 공통 diagrams.js가 SVG 삽입과 대시보드 CSP용 스타일을 맡는다. 외부 링크와 이미지는 비활성화하며 렌더링 실패 시 원래 코드를 표시한다. C4는 연결 관계 표와 표시 크기 전환을 제공한다. [문서 보기](../../plugins/emeth-discipline/dashboard/assets/app.js)

프로젝트 목록과 선택 프로젝트 인덱스를 함께 반환하는 dashboard API는 선택 프로젝트 요약을 재사용한다.
project-index.js는 한 번의 탐색 결과를 변경 서명, 감시 경로와 인덱스 파싱에 함께 사용한다.
문서 화면은 소스 변경 시 캐시를 무효화하고 선택 문서를 다시 읽는다.
근거: 9c5a939의 server.js, records/project-index.js와 assets/app.js.

## 그래프의 자료와 표시 책임
<!-- am: {"id":"AM-07636e37-2037-4cb6-8ae6-8ef7ee42cfca","paths":["plugins/emeth-discipline/references/graph-presentation.md","plugins/emeth-discipline/skills/map"],"terms":["Graph Viewer","code-map","architecture-map","work-trace","호출","이벤트","콜백","map"]} -->

**confirmed/current**

map은 사용자가 지정한 근거에 따라 현재 코드나 연결된 Architecture Memory를 시각화한다. 출처 지정이 없으면 연결된 전체 시스템 개요는 Architecture Memory, 기능·모듈·실행 흐름은 현재 코드를 사용한다. 둘의 일치 여부를 묻는 경우 각각의 원본으로 구성하고 차이를 표시한다. 예전 architecture-map과 code-map의 진입점은 map의 architecture와 code 모드로 통합됐다. [map 진입점](../../plugins/emeth-discipline/skills/map/SKILL.md)

| 모드 | 근거와 범위 |
|---|---|
| architecture | 기록의 시스템 경계, 주요 단위와 관계. 현재·계획·불확실성을 구분한다. 필수 조회 links는 조회 전제이고, 다이어그램 관계는 본문에서 찾는다. 최신 코드 일치를 판단하려면 소스와 대조한다. |
| code | 현재 소스의 동작 주체, 호출·이벤트·콜백과 구현 선택. 정적 연결과 실행 관찰을 구분하고, 이벤트는 발행·구독 양쪽에서 확인한다. |

Emeth가 자료와 관계 의미를 구성하고 Graph Viewer가 저장과 표시를 맡는다. 같은 관점은 기존 그래프를 갱신하고 다른 관점은 새로 만든다. 도구가 없거나 저장·열기가 실패하면 Mermaid를 답변에 표시하고 실패를 알린다. [아키텍처 근거](../../plugins/emeth-discipline/skills/map/references/architecture.md) · [코드 근거](../../plugins/emeth-discipline/skills/map/references/code.md) · [저장과 표시](../../plugins/emeth-discipline/references/graph-presentation.md)

## Codex 추론 강도 조절
<!-- am: {"id":"AM-dc6e518e-5a13-470a-9127-8b5d55c4b614","paths":["plugins/emeth-discipline/codex-skills/adaptive-reasoning"],"terms":["adaptive-reasoning","추론 강도","send_message_to_thread"]} -->

**confirmed/current**

현재 Codex 대화의 추론 강도 조절은 하위 작업의 모델 라우팅과 구분한다.
adaptive-reasoning은 현재 모델을 유지한 채 작업 난도와 남은 불확실성에 맞는 추론 강도를 선택하는 지침을 제공한다.
현재 세션 ID와 Codex 앱의 send_message_to_thread를 사용하며 모델 인자는 보내지 않는다.
ID나 도구를 사용할 수 없거나 조절에 실패하면 현재 설정으로 계속하고 실패를 알린다.

Codex 매니페스트가 공유 skills/와 함께 codex-skills/를 로드한다. 5366509에서 이 스킬의 위치는 codex-skills/adaptive-reasoning이다. [Codex 전용 스킬](../../plugins/emeth-discipline/codex-skills/adaptive-reasoning/SKILL.md)

## 설계, 구현과 코드 조사의 소유권
<!-- am: {"id":"AM-99f2827e-a7b3-470a-bd47-2e1696ec439e","paths":["plugins/emeth-discipline/skills/start-implementation","plugins/emeth-discipline/skills/ensemble","plugins/emeth-discipline/skills/architecture-coop","plugins/emeth-discipline/skills/development-design","plugins/emeth-discipline/references/design-exploration.md","plugins/emeth-discipline/references/pstack","docs/start-implementation-execution-skeleton.md","plugins/emeth-discipline/skills/tenet-me","plugins/emeth-discipline/skills/scope-integrity","plugins/emeth-discipline/skills/get-it-done","plugins/emeth-discipline/references/workflow","plugins/emeth-discipline/skills/test-harness-builder"],"terms":["워크플로","검증 역할","처리 단계","상태 전환","설계 탐색","설계 확인","구현 승인","구현과 테스트","blueprint","how","why","위임","get-it-done","figure-it-out","get-it-done-legacy","테스트 하네스","guide.js","결과별 절차"],"links":["AM-2c9920ba-ee4f-4abe-8d71-6b2c7c12c8d1"]} -->

**confirmed/current**

get-it-done은 명시 요청에서 조사·아키텍처 협의·Design·검토·검증·측정을 조합한다. 검증과 측정은 공용 references/workflow/에 있다. test-harness-builder는 인프라가 없거나 쓸 수 없어 검증이 막힐 때 반복 가능한 환경을 만든다. [결과별 경로](../../plugins/emeth-discipline/references/workflow/outcome-routing.md)

구현은 guide.js의 route → sketch → design → review → implement에서 판단 기준을 읽는다. development-design이 Design을 준비하고 tenet-me가 검토하며 start-implementation이 pstack 절차를 실행한다. 현재 대화가 설계 선택·결합 코드·통합·최종 검증을 맡는다. get-it-done-legacy 스킬은 47907d2에서 제거됐다. [현재 진입점](../../plugins/emeth-discipline/skills/get-it-done/SKILL.md)

| 검증 흐름 | 조건과 책임 |
|---|---|
| 구현과 테스트 분리형 | 단계·정책의 상호작용, 상태 전환·순서·공유 효과, 표현·연동 호환 규칙의 도입·변경. 독립 Design 검토, 현재 대화의 구현과 별도 작성자의 공개 계약 테스트 |
| 구현과 테스트 통합형 | 그 밖에 요구와 기준 동작이 확정된 변경. 현재 대화가 설계 검토·구현·테스트, 독립 검토자가 완성 결과를 확인. 한 구성 요소 안에서 공개 계약을 유지하고 기존 검사나 관찰로 전체 결과를 확인하면 자체 검증으로 완료 가능. 사용자·Design이 요구한 검토는 수행 |

흐름은 사용자 지정이 우선이며 그 밖에는 변경 동작으로 정한다. 분류 근거가 달라지면 재판단한다. 실제 산출물의 공개 경로를 검증하고 요구된 하네스 전체 실행을 기록한다. [구현 절차](../../plugins/emeth-discipline/skills/start-implementation/SKILL.md#implementation-workflow)

blueprint는 유효한 설계를 재사용하고 새 내부 설계나 변경은 공통 근거에서 독립 후보 둘을 비교한다. 설계 전용 요청과 요청된 확인 단계는 후보 유무와 관계없이 전달이나 의존 구현 전에 독립 검토한다. 확인을 요청받으면 안·영향·장단점을 제시하고 명시적 구현 승인을 기다린다. 구현 선택이 남으면 ensemble로 후보를 비교할 수 있다.

get-it-done은 상속이 역할에 맞을 때 fork를 쓰며 독립 판단에 필요하면 새 맥락을 쓴다. 분리형 독립 테스트 작성자는 후보 결과를 받기 전에 공통 사실에서 시작한다. 후보·테스트 작성자·검토자는 다른 에이전트가 각각 맡는다. 승인 Design의 계약이나 근거가 바뀌면 영향받는 부분을 다시 검토한다.

### 코드 조사와 위임 작업 맥락

[코드 조사](#코드-조사)에 how·why와 위임 책임을 둔다.

실행 계약과 가이드는 5366509, 2026-11-03의 후보 비교 근거는 2f0f825에 있다.

## 작업 기록 권한과 호스트 전달
<!-- am: {"id":"AM-70069f3d-6445-4255-82a4-97a6dada238e","paths":["plugins/emeth-discipline/skills/rules"],"terms":["작업 기록 권한","자동 기록","호스트 전달","활성화 안내"],"links":["AM-2584c828-1547-4885-a1af-62754614333b","AM-9b349723-b2e7-4109-a4b4-2a693c63db87"]} -->

**confirmed/current**

기록의 권한·유지 조건과 호스트별 지침·설정 전달을 함께 다룬다.

- [작업 기록의 권한과 유지](#작업-기록의-권한과-유지)
- [호스트 지침과 설정 전달](#호스트-지침과-설정-전달)

## 기록 도구와 저장 경계
<!-- am: {"id":"AM-678390ef-2114-4305-8b02-d78ccdc73657","paths":["plugins/emeth-discipline/writers/document-writer.js","plugins/emeth-discipline/lib/design-documents.js","plugins/emeth-discipline/dashboard/records/development-contracts.js","plugins/emeth-discipline/skills/issue-ledger","plugins/emeth-discipline/skills/development-design"],"terms":["Design 검색","부분 읽기","저장","역링크","생성 잠금","context","원자적","초기화"],"links":["AM-2584c828-1547-4885-a1af-62754614333b"]} -->

**confirmed/current**

일반 등록·유지는 공통 기록 안내, 안내가 없거나 고급 작업이면 issue-ledger와 development-design이 맡는다. Design 편집 계약은 유지와 저장을 함께 다룬다. [공통 기록 안내](../../plugins/emeth-discipline/skills/rules/references/work-records.md)

| 경계 | 책임과 선택 이유 |
|---|---|
| document-writer.js context | 허용된 issues, designs, both 범위의 Issue 요약·일치 Design 원문·저장 계약 반환. 소스 문맥과 설정 파일을 선택한다. 일반 텍스트와 Codex 도구용 codex-text를 지원한다. 기록과 프로젝트 등록은 그대로 둔다. 근거·계약을 재사용하고 부족하거나 잘린 내용만 추가 조회 |
| Design 검색 | 현재 원문에서 제한된 후보와 근거 반환. 전체 목록 전달 비용과 외부 수정 누락을 피하려 인덱스 없이 스캔해 비용은 문서량에 비례. 연결 하나로 다른 관련 계약의 부재를 판단하지 않음 |
| record | 선택한 검증 명령 성공 후 Design·역링크부터 저장. Issue CLI는 정규 작업 연결·근거·최종 상태를 함께 검증하고 원자적으로 저장. 부분 실패는 저장된 Design과 미저장 Issue를 보고하며 전체 롤백은 보장하지 않음 |
| 판단과 검증 | 대화가 영향 범위·관련 계약·주장의 참값을 판단. CLI가 ID·시각 생성, 스키마·역링크·근거 검증, 빈 저장소 단서의 생성 잠금 내 재확인을 담당. 판단과 검증을 유지하며 반복 스킬 읽기와 모델 왕복 감소 |
| Architecture Memory 초기화 | 새 Design 생성 시 기본 초기화, 기존 갱신은 연결 보존. 단순 작업의 문서 로드·갱신 API 탐색·생성 후 삭제 비용을 줄이고 유지가 새 기록 체계 생성으로 확대되는 것을 막으려는 사용자 요청을 반영 |

[DESIGN-0004](../../.emeth/designs/DESIGN-0004-related-design-records/DESIGN.md)에 검색·부분 읽기·갱신 계약과 선택 이유를 둔다.
Design 묶음은 writers/document-writer.js, lib/design-documents.js와 dashboard/records/development-contracts.js, Issue 상태와 근거는 skills/issue-ledger/가 소유한다.
[저장 위치](#프로젝트-기록의-저장-위치)와 [아키텍처 조회·기록·Git 대조·유지보수](#아키텍처-문서의-기록과-유지보수)에 세부 책임을 두며 후자는 architecture-memory 관련 스킬이 맡는다.

저장 경계는 721bf9e, 진입점과 응답 형식은 5366509에 근거한다. [Issue 조회 계약](../../plugins/emeth-discipline/skills/issue-ledger/SKILL.md)

Design 검색과 문서 조회는 designSourceResult로 개요, 등록된 상세 문서 또는 선택 절을 반환한다.
검색, 계약 해석과 대시보드 인덱스는 후속 Design 관계를 반영한 유효 상태를 공유하며 대체된 Design을 실행 계약으로 선택하지 않는다.
근거: 9c5a939의 lib/design-documents.js와 dashboard/records/development-contracts.js.

## 호스트 지침과 자동 기록 설정 전달
<!-- am: {"id":"AM-08b3edce-63da-49e8-8f73-c004ff382ea2","paths":["plugins/emeth-discipline/hooks","plugins/emeth-discipline/lib/rules-prompt.js","plugins/emeth-discipline/lib/rules-runtime.js","plugins/emeth-discipline/lib/mixdog-agent.js","plugins/emeth-discipline/lib/work-records-policy.js","plugins/emeth-discipline/skills/rules"],"terms":["opt-in"],"links":["AM-9b349723-b2e7-4109-a4b4-2a693c63db87"]} -->

**confirmed/historical**

현재 내용은 [호스트 지침과 설정 전달](02-containers.md#호스트-지침과-설정-전달)에 있다.

## 코드 조사와 위임 작업 맥락
<!-- am: {"id":"AM-1b4d2cb3-ecc3-4d9a-8e0c-67f81b1524d3","paths":["plugins/emeth-discipline/skills/code-exploration","plugins/emeth-discipline/lib/request-source.js","plugins/emeth-discipline/lib/work-context.js","plugins/emeth-discipline/references/delegated-work.md"],"terms":["부모 모델 상속"],"links":["AM-2c9920ba-ee4f-4abe-8d71-6b2c7c12c8d1"]} -->

**confirmed/historical**

현재 내용은 [코드 조사](02-containers.md#코드-조사)에 있다.

## 코드 조사
<!-- am: {"id":"AM-2c9920ba-ee4f-4abe-8d71-6b2c7c12c8d1","paths":["plugins/emeth-discipline/skills/code-exploration","plugins/emeth-discipline/lib/request-source.js","plugins/emeth-discipline/lib/work-context.js","plugins/emeth-discipline/references/delegated-work.md","plugins/emeth-discipline/lib/document-number.js","plugins/emeth-discipline/skills/start-implementation/references/work-context.md"],"terms":["how","why","조사","종합","근거","위임","Ground","모델 라우팅","부모 모델 상속","체크포인트","checkpoint","--clear-pending","대기 항목","work-context"]} -->

**confirmed/current**

code-exploration의 how·why를 호출한 대화가 결과와 결정적 소스를 종합한다. 한정된 조사는 직접 하고, 병렬 진행이나 독립 맥락이 유용한 질문은 위임한다. how 탐색자는 코드·동작 근거를, why 조사자는 질문에 맞는 역사 자료와 판단 한계를 제공한다. 호출 대화가 설명·설계 근거를 작성하고 why의 사실·추론·미확인을 구분한다. blueprint의 Ground에서 각 실행·재사용·생략과 이유를 밝힌다.

[하위 작업 지침](../../plugins/emeth-discipline/skills/start-implementation/references/subagents.md)에 할당·모델 선택, [완료 통지](#codex-하위-작업의-완료-통지)에 Codex 결과 회수를 둔다. 조회 파일 버전, 단계, 결정과 남은 문제를 호스트 작업 상태에 남긴다. 호스트에 기능이 없으면 lib/work-context.js의 범위 읽기와 체크포인트를 쓴다.

lib/document-number.js는 issue-ledger와 development-design 직접 호출에 다음 번호를 안내한다. [원문 보존](#codex-요청-원문과-예산-안내)은 별도 훅이 맡는다.

2026-10-24 통합형 비교 요청은 당시 Workflow와 how·why 개선을 유지하는 범위였다. 번호와 원문의 분리는 2026-11-03 요청 및 2f0f825에 근거한다.

checkpoint에서 생략한 필드는 기존 값을 유지한다.
반복 --pending은 남은 목록으로 교체하고 --clear-pending은 해결된 대기 항목을 빈 목록으로 바꾼다.
--clear-pending은 checkpoint에서만 허용되며 --pending과 함께 사용할 수 없다.
목록 초기화는 저장된 결정과 읽기 근거를 보존한다.
근거: 748fb66의 lib/work-context.js와 start-implementation/references/work-context.md.

## 작업 기록의 권한과 유지
<!-- am: {"id":"AM-2584c828-1547-4885-a1af-62754614333b","paths":["plugins/emeth-discipline/skills/rules/references/work-records.md","plugins/emeth-discipline/skills/rules/SKILL.md"],"terms":["자동 기록","활성화","Design","Issue","권한","추적","재개"]} -->

**confirmed/current**

Issue 자동 등록과 관련 Design 자동 갱신은 기본 비활성화다. 탐색·읽기·쓰기와 관련 스킬·CLI는 명시 기록 요청, 호출 워크플로의 필수 산출물 또는 프로젝트 자동 기록 활성화 안내가 허용하는 범위에서 사용한다. 명시 요청은 해당 기록 종류와 범위에만 적용되며 설정은 유지한다.
start-implementation은 선택한 Design을 유지한다. 그 밖의 관련 Design은 명시 요청이나 자동 기록 활성화, 새 Design과 설계 탐색은 명시 설계 요청이나 워크플로 호출에 따른다.
일반 소스 탐색과 목록에서 .emeth/, .proofline/과 알려진 사용자 지정 기록 루트를 제외한다. 기존 연결에도 같은 접근·유지 조건을 적용하고, 허용된 추적과 관련 Design 확인의 생략에는 작업 크기 외의 근거가 필요하다.

담당 대화는 허용된 Issue 등록과 기존 Design 유지를 완료나 인계까지 맡는다. Issue는 독립 검증 가능한 결과 단위다. 같은 목표의 반복, 검증 조건 변경과 회귀는 완료 Issue도 갱신하거나 재개한다.
자동 Issue 추적은 반복되거나 미해결인 사용자 문제, 계속 추적할 작업과 지속적으로 남길 범위 밖 발견을 대상으로 한다.
기존 Issue의 추적 상태나 뒷받침하는 근거가 바뀔 때만 갱신한다.
일상적인 갱신은 완료 시 모으고 중요한 결정, 상태 변경이나 인계 때 먼저 저장한다.
필수 결과나 검증이 남으면 현재 작업 범위를 넘어도 Issue를 open 또는 doing으로 유지한다.
근거: 9c5a939의 work-records-save.md.

2026-11-01 사용자는 문제 미등록과 구현·합의 후 남은 Design 초안을 교정하려 자동 기록을 요구했다. 커밋 721bf9e에서 기본값을 비활성화로 바꿨다.

## 호스트 지침과 설정 전달
<!-- am: {"id":"AM-9b349723-b2e7-4109-a4b4-2a693c63db87","paths":["plugins/emeth-discipline/skills/rules","plugins/emeth-discipline/hooks","plugins/emeth-discipline/lib/rules-prompt.js","plugins/emeth-discipline/lib/rules-runtime.js","plugins/emeth-discipline/lib/work-records-policy.js"],"terms":["자동 기록","work-records","context","opt-in","전역 설정","Codex","Mixdog","훅","호스트 전달","작업 기록 설정","language","모델 전환","GPT-6.2","SessionStart","SubagentStart"]} -->

**confirmed/current**

lib/rules-prompt.js가 공유·호스트별 지침을 조합하고 lib/rules-runtime.js가 이벤트, 모델, 주 대화·작업자와 기록 설정으로 전달 범위를 고른다. Codex GPT-6.2는 codex-gpt-6.2.md, 그 밖의 Codex는 codex.md, Claude Code는 claude-code.md를 쓴다. Codex 주 대화의 모델 전환으로 파일이 바뀌면 다음 UserPromptSubmit에서 새 지침을 전달한다. 한국어 설정은 전용 규칙을 추가하며 설정 오류가 있어도 기본 지침은 전달한다.

| 대상 | 자동 기록 활성화 안내 |
|---|---|
| Codex 주 대화 | startup, clear, compact의 별도 SessionStart 콜백 |
| 새 Codex 작업자 | SubagentStart |
| Claude Code | 시작·작업자 지침과 같은 경로 |

lib/work-records-policy.js는 작업 위치에서 상위 프로젝트 설정을 찾고 없으면 공용 설정을 쓴다. 설정 오류는 진단하고 활성화 안내를 생략한다. 기록 루트와 활성화가 모두 없으면 기록 규칙을 생략하며, 설정 오류가 있으면 탐색 경로 제외 규칙을 포함한다. [공용 설정](#사용자-공용-설정) / [작업 기록 권한](#작업-기록의-권한과-유지)

Codex의 설명·보고와 결과 회수 상세는 해당 작업에서 읽는다. 전달 경계는 2026-11-01 요청과 DESIGN-0005, 구현은 5366509에 근거한다. [원 설계](../../.emeth/designs/DESIGN-0005-codex-hook-context/DESIGN.md)

Codex get-it-done의 fork에서는 부모 관계, 요청 원문과 상속된 공통 규칙이 확인될 때 작업자 전용 규칙만 추가한다.
lib/lite-fork-rules.js가 세션 파일 경계와 부모 턴을 확인한다.
압축된 기록이 있거나 상속 근거를 확인하지 못하면 전체 작업자 규칙을 전달한다.
근거: 9c5a939의 lib/rules-runtime.js, lib/rules-prompt.js와 lib/lite-fork-rules.js.

## Codex 요청 원문과 예산 안내
<!-- am: {"id":"AM-3ec03ad5-cfe4-4b1c-b70c-cc8f32b4abc8","paths":["plugins/emeth-discipline/lib/request-source.js","plugins/emeth-discipline/hooks/lite-budget.js","plugins/emeth-discipline/hooks/codex-hooks.json","plugins/emeth-discipline/skills/get-it-done/scripts/guide.js"],"terms":["Codex","원문 보존","get-it-done","figure-it-out-lite","Lite","토큰","독립 테스트 작성자","lite_test_author"]} -->

**confirmed/current**

Codex와 Claude Code의 UserPromptSubmit은 get-it-done, get-it-done-legacy, development-design과 start-implementation을 명시 호출하면 해당 세션과 턴의 원문을 플러그인 데이터 폴더의 request-sources 아래 보존한다. 다음 Design 번호 안내와 독립된 경로다. [요청 원문 처리](../../plugins/emeth-discipline/lib/request-source.js)

get-it-done은 총괄 작업 전체의 생성량 8,000토큰과 하위 역할당 1,000토큰을 목표로 두고, 한 도구 묶음에서는 필요한 근거를 약 1,000 입력 토큰으로 좁히도록 안내한다. Codex PostToolUse의 Bash·apply_patch 훅은 해당 호출의 사용량을 확인할 수 있을 때 총괄 턴 3,000 생성 토큰 및 지정된 독립 테스트 역할 lite_test_author 1,000 생성 토큰에서 각각 한 번 마무리 안내를 보낸다. 안내 뒤 작업은 계속되며 사용량을 확인하지 못하면 안내를 생략한다. [작업 목표](../../plugins/emeth-discipline/skills/get-it-done/SKILL.md) / [Codex 예산 훅](../../plugins/emeth-discipline/hooks/lite-budget.js)

Codex는 turn_id, Claude Code는 prompt_id를 원문 저장 키로 사용한다.
감지는 첫 단어가 /emeth-discipline:스킬명 또는 대응하는 $emeth-discipline:스킬명인 경우에 한정된다.
짧은 이름 $get-it-done과 Use로 시작하는 기본 프롬프트는 감지 대상이 아니다.
스킬 본문의 전달 여부와 원문 저장 여부는 별개다.
Claude Code도 저장된 get-it-done 원문과 transcript의 사용량을 확인해 같은 예산 안내를 제공한다.
독립 테스트 작성자는 Agent description이 lite_test_author인 하위 작업으로 식별한다.
근거: 9c5a939의 lib/request-source.js와 hooks/lite-budget.js.

748fb66 기준 get-it-done-legacy 스킬은 제거됐지만 원문 감지의 호환 목록에는 이름이 남아 있다.
scripts/check-codex.mjs의 --probe-workflow-entry는 실제 Codex 로더와 훅을 사용하고 모델 응답만 대체한다.
Codex CLI 0.172.0에서 세 호출 모두 스킬 본문을 모델 요청에 전달했지만 훅 입력은 정규화되지 않았고 완전한 이름으로 시작한 호출만 원문을 저장했다.
짧은 호출과 기본 프롬프트의 감지 불일치는 확인됐으며 수정되지는 않았다.

## 사용자 공용 설정
<!-- am: {"id":"AM-5f25c869-664d-4b06-a1b0-6a9f3fa96ace","paths":["plugins/emeth-discipline/lib/settings.js","plugins/emeth-discipline/skills/settings","plugins/emeth-discipline/skills/rules/references/language-ko.md"],"terms":["settings.json","사용자 설정","공용 설정","언어 설정","language ko","inbox.enabled","work-records.json"]} -->

**confirmed/current**

Codex와 Claude Code가 emeth/settings.json을 공유한다. 설정 스킬의 status·토글 명령은 공용 설정을 조회하거나 갱신한다. inbox는 등록 프로젝트의 수신함 기록, work-records는 Issue 자동 등록·관련 Design 갱신을 켠다. language ko는 한국어 작성 규칙을 훅 지침에 추가한다. 기본값은 세 항목 모두 꺼짐이다. [설정 명령](../../plugins/emeth-discipline/skills/settings/SKILL.md)

work-records는 프로젝트 .emeth/work-records.json이 우선한다. 공용 설정에 해당 키가 없으면 이전 emeth/work-records.json이나 emeth/dashboard/inbox.enabled를 항목별로 읽는다. 구 버전이 읽는 파일을 보존한다. work-records와 language 변경은 다음 대화 시작이나 컨텍스트 재구성에 반영한다. [저장 및 이전 설정 호환](../../plugins/emeth-discipline/lib/settings.js) / [호스트 전달](#호스트-지침과-설정-전달)

records on|off는 work-records의 명령 별칭이며 전역값을 변경한다.
설정 쓰기는 파일 잠금 안에서 기존 값을 읽고 수정한 뒤 임시 파일로 교체해 다른 설정을 보존한다.
근거: 9c5a939의 lib/settings.js와 skills/settings/scripts/settings.js.

status와 설정 변경 응답은 settings의 전역값과 project의 실제 자동 기록 적용값을 구분한다.
project에는 프로젝트 루트, override, 최종 enabled와 source가 담긴다.
override가 null이면 전역값을 상속하고 프로젝트 값이 있으면 전역 토글 후에도 그 값이 우선한다.
프로젝트 설정이 잘못되면 비활성 상태와 오류를 반환하며 성공한 전역 설정 변경은 보존한다.
근거: 748fb66의 settings/scripts/settings.js와 lib/work-records-policy.js.

## 스킬 제작과 명세의 책임
<!-- am: {"id":"AM-0595a784-7da3-43d9-afd9-0edef230cf8e","paths":["plugins/emeth-discipline/skills/make-skill"],"terms":["make-skill","SPEC.md","스킬 제작"]} -->

**confirmed/current**

make-skill은 명시 요청에서 스킬의 설계, 생성과 수정을 담당한다.
SPEC.md는 적용 조건, 기대 행동, 산출물과 대표 입력의 관찰 가능한 결과를 정의하는 제작 기준이다.
실행 지침은 SKILL.md와 필요한 reference에 둔다.
모델 변경 시 기존 스킬을 같은 모델, 환경과 입력에서 먼저 실행하고 수정 결과를 비교한다.
생성 또는 수정 후 대표 사례를 확인하며 미검증 항목은 이유와 함께 보고한다.
근거: 9c5a939의 [make-skill](../../plugins/emeth-discipline/skills/make-skill/SKILL.md).
