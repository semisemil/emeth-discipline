# 프로젝트 기록과 아키텍처 메모리

컨테이너: CNT-002
책임 경계: 아키텍처 메모리 엔진, Design과 Issue 기록 도구, 자동 기록 권한과 저장 위치 경계를 L2 개요와 분리한다.

## 아키텍처 문서의 기록과 유지보수
<!-- am: {"id":"AM-7d96ae70-6282-45be-b7d3-8f05245110d7","paths":["plugins/emeth-discipline/skills/architecture-memory","plugins/emeth-discipline/skills/architecture-memory-manage","plugins/emeth-discipline/lib/architecture-memory.js"],"terms":["아키텍처 메모리","아키텍처 문서","architecture-memory-manage","초기화","커밋 대조","유지보수","재구성","Git 기준 커밋","reorganize","inspect","lookup","append"]} -->

**confirmed/current**

지정 위치나 기본 위치(`docs/architecture/`)에 `managed: true` 매니페스트가 발행되면 호스트 훅이 아키텍처 문서를 자동 연결하고 조회 명령과 기준 커밋 이후 변경 여부를 안내한다.

| 스킬 및 절차 | 책임 | Git 체크포인트 |
| --- | --- | --- |
| `architecture-memory` | 판단에 필요한 프로젝트 맥락 조회(`memory.js`)와 대화 중 지속 맥락 및 ADR 기록(`author.js`) | 변경하지 않음 |
| `architecture-memory-manage` 초기화(`initialization`) | 기존 코드베이스를 조사해 초기 베이스라인 문서를 생성하고 발행 | `apply`가 최초 커밋 설정 |
| `architecture-memory-manage` 갱신(`update`) | 고정된 커밋 스냅샷과 기준 커밋 사이의 변경을 분류하고 영향받은 섹션과 경로를 현재 상태로 재합성 | `apply`가 전진 |
| `architecture-memory-manage` 정리(`maintenance`) | 대표 질의 비용을 기준으로 섹션 분리, 이동, 통합, 축약과 필수 링크 정리 | 체크포인트와 검증 필드 보존 |

### 조회, 작성과 다중 파일 계약

`memory.js lookup`은 주제별 첫 결과와 필수 전제(`links`)를 함께 반환하고, `search`와 `read`는 경로 탐색이나 선택적 부분 읽기에 쓴다.
과거 결정, 대안이나 ADR은 `--history`로 조회하며 실제 구현 확인이 필요하면 코드 원본을 대조한다.
`author.js`의 `section`, `append`, `document`, `component`, `decision`, `reorganize`는 공통 검증과 충돌 검사, 중단 복구(`recover`)를 거쳐 발행한다.
`document`, `component`, `decision`은 선택적 단일 구간 `slug` 파일명(`components/<container>-<slug>.md`, `decisions/ADR-xxxx-<slug>.md` 등)을 지원하며 `manifest.json` 스키마를 유지한다.
`decision`은 기존 `current` 또는 `planned` 섹션 본문이 이미 현재 효과를 정확히 담고 있을 때 `{id, expected}`만으로 ADR 링크를 덧붙이는 경량 모드를 지원하며, 두 모드 모두 `historical` 대상을 거부한다.

### 문서 규격, 이동과 비차단 점검

모든 호스트와 모델에 공통 적용되는 작성 규격은 `references/document-form.md`가 소유하며, 작성 경로에서만 로드해 읽기 전용 `lookup` 비용을 늘리지 않는다.
`reorganize`와 `record.js`의 일급 `moves` 연산은 안정 ID를 보존한 채 `system-context`, `containers`, `component`, `context` 문서 간 섹션 이동을 묘비 없이 원자적으로 처리하고, 승인된 ADR의 불변성을 양쪽 문서에서 보호한다.
여러 ID를 하나로 합칠 때만 `historical` 리다이렉트를 남겨 옛 ID 직접 조회를 보존한다.
`memory.js check`와 `workflow.js apply`(고정 커밋 스냅샷 기준)는 구조 유효성 외에 깨진 상대 링크, `#anchor` 불일치와 존재하지 않는 `current` 섹션 `paths`를 비차단 `warnings`로 보고한다.
`applying` 상태나 저널이 남아 있으면 조회를 차단하고 복구를 우선한다.

참고: [문서 작성 규격](../../../plugins/emeth-discipline/skills/architecture-memory/references/document-form.md), [조회 절차](../../../plugins/emeth-discipline/skills/architecture-memory/references/retrieval.md), [기록 절차](../../../plugins/emeth-discipline/skills/architecture-memory/references/recording.md), [갱신 절차](../../../plugins/emeth-discipline/skills/architecture-memory-manage/references/update/workflow.md), [유지보수 절차](../../../plugins/emeth-discipline/skills/architecture-memory-manage/references/maintenance/workflow.md).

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
상세 계약은 [DESIGN-0004](../../../.emeth/designs/DESIGN-0004-related-design-records/DESIGN.md)와 [저장 위치](#프로젝트-기록의-저장-위치), [Issue 조회 계약](../../../plugins/emeth-discipline/skills/issue-ledger/SKILL.md)에 둔다.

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

참고: [공통 기록 안내](../../../plugins/emeth-discipline/skills/rules/references/work-records.md), [저장 규칙](../../../plugins/emeth-discipline/skills/rules/references/work-records-save.md).

## 프로젝트 기록의 저장 위치
<!-- am: {"id":"AM-6fe306dc-11da-4bcc-b8e7-1debd42d5530","paths":["plugins/emeth-discipline/lib/document-roots.js","plugins/emeth-discipline/lib/design-documents.js","plugins/emeth-discipline/writers/document-writer.js","plugins/emeth-discipline/dashboard/records/development-contracts.js","plugins/emeth-discipline/skills/issue-ledger","plugins/emeth-discipline/skills/architecture-memory-manage","docs/architecture/.architecture-memory/manifest.json"],"terms":["Design","이슈","저장 위치","외부 문서","소속 프로젝트",".emeth-project.json","document-roots"]} -->

**confirmed/current**

기본 저장 위치는 프로젝트 루트의 `.emeth/designs/`(Design), `.emeth/issues/`(Issue), `docs/architecture/`(아키텍처 메모리)다.
`.emeth/documents.json`으로 아키텍처와 Design의 외부 경로를 지정할 수 있으며, 외부 문서 폴더의 `.emeth-project.json`이 소속 코드 프로젝트를 식별한다.
아키텍처 메모리는 지정 위치나 기본 위치의 `.architecture-memory/manifest.json`에서 `managed: true`일 때만 연결하며, `docs/`를 재귀 탐색하거나 구 `.emeth/architecture.json`을 읽지 않는다.
구 `.proofline/` 저장소의 자동 마이그레이션과 경로 변환은 제거됐고 현재 저장소만 읽고 쓴다.

Issue CLI는 저장소 잠금 안에서 읽기, 검증과 임시 파일 원자적 교체를 수행해 실패 시 이전 파일을 보존한다.
`document-writer.js record`는 Design과 역링크를 저장한 뒤 Issue를 갱신하며, 다중 파일 간 전체 롤백은 보장하지 않는다.
참고: [저장 안내](../../../plugins/emeth-discipline/skills/rules/references/work-records-save.md), [배포와 실행 단위](../02-containers.md#배포와-실행-단위).
