# 워크플로와 전문 스킬

컨테이너: CNT-001
책임 경계: 설계, 구현, 검토, 코드 조사, 그래프, 스킬 제작과 Codex 추론 조절의 세부 계약을 L2 개요와 분리한다.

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
참고: [get-it-done](../../../plugins/emeth-discipline/skills/get-it-done/SKILL.md), [구현 절차](../../../plugins/emeth-discipline/references/implementation/workflow.md), [앙상블](../../../plugins/emeth-discipline/references/ensemble/workflow.md), [review](../../../plugins/emeth-discipline/skills/review/SKILL.md).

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

참고: [explore](../../../plugins/emeth-discipline/skills/explore/SKILL.md), [하위 작업 지침](../../../plugins/emeth-discipline/references/implementation/references/subagents.md), [Codex 완료 통지](CNT-002-hooks-runtime.md#codex-하위-작업의-완료-통지), [요청 원문 보존과 예산 안내](CNT-002-hooks-runtime.md#요청-원문-보존과-예산-안내).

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
참고: [그래프 절차](../../../plugins/emeth-discipline/skills/explore/references/graphs/workflow.md), [표시 계약](../../../plugins/emeth-discipline/references/graph-presentation.md).

## 스킬 제작과 명세의 책임
<!-- am: {"id":"AM-0595a784-7da3-43d9-afd9-0edef230cf8e","paths":["plugins/emeth-discipline/skills/make-skill"],"terms":["make-skill","SPEC.md","스킬 제작"]} -->

**confirmed/current**

`make-skill`은 모델 독립 `SPEC.md`를 기준으로 스킬의 설계(`Design`), 신규 생성(`Create`), 결함 진단과 수정(`Diagnose and revise`), 모델 이행(`Model migration`) 네 가지 모드를 수행한다.
`SPEC.md`에는 적용과 비적용 조건, 기대 행동, 산출물과 대표 입력의 관찰 가능한 결과(경계 및 실패 반례 포함)만 남기고, 모델별 프롬프트 기법과 실행 절차는 `SKILL.md`와 조건부 reference에 둔다.
`SPEC.md`는 작성, 유지보수와 검증에만 사용하며 일반 런타임 경로에 불필요하게 로드하지 않는다.

모델 이행에서는 기존 스킬을 대상 모델에서 먼저 실행해 같은 모델, 환경과 입력 기준으로 전후를 비교하고, 사양을 충족하면서 관찰 결과가 개선된 변경만 채택한다.
완료 후에는 대표 사례 검증 결과와 미확인 항목의 이유를 함께 보고한다.

참고: [make-skill](../../../plugins/emeth-discipline/skills/make-skill/SKILL.md), [make-skill SPEC](../../../plugins/emeth-discipline/skills/make-skill/SPEC.md).

## Codex 추론 강도 조절
<!-- am: {"id":"AM-dc6e518e-5a13-470a-9127-8b5d55c4b614","paths":["plugins/emeth-discipline/codex-skills/adaptive-reasoning"],"terms":["adaptive-reasoning","추론 강도","send_message_to_thread","codex-skills"]} -->

**confirmed/current**

현재 Codex 세션의 추론 강도 조절은 하위 작업 모델 라우팅과 분리된 명시 호출 전용 스킬이다.
`adaptive-reasoning`은 현재 모델을 바꾸지 않고 작업 난도와 남은 불확실성에 맞춰 추론 강도를 선택한다.
`CODEX_THREAD_ID`와 Codex 앱의 `send_message_to_thread`를 사용하며 `model` 인자는 생략한다.
세션 ID나 도구를 쓸 수 없거나 호출이 실패하면 현재 설정으로 계속 진행하고 실패를 알린다.

Codex 매니페스트가 `skills/`와 함께 `codex-skills/`를 로드하며, Claude Code 매니페스트는 `skills/`만 스캔한다.
참고: [Codex 전용 스킬](../../../plugins/emeth-discipline/codex-skills/adaptive-reasoning/SKILL.md).
