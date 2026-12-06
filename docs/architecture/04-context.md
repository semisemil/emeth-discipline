# 프로젝트 맥락

코드만으로 드러나지 않는 설계 의도, 품질 기준과 사용자 결정 배경을 기록한다.

## 아키텍처 설계 협업의 목적
<!-- am: {"id":"AM-447a968d-d1a9-4e51-b137-e2298bfb7ddd","paths":["plugins/emeth-discipline/skills/design/references/architecture","plugins/emeth-discipline/skills/design/SKILL.md"],"terms":["아키텍처 설계","아키텍처 코옵","아키텍처 협업","소프트웨어 엔지니어","design"]} -->

**confirmed/current**

아키텍처 설계 협업(구 `architecture-coop`, 현재 `design`의 아키텍처 절차로 통합)은 AI가 파트너로서 기술 스택부터 선택을 단계적으로 이끌고 전체 방향을 유지하며 사용자와 함께 구조를 완성하기 위한 기능이다.
신규 제품 설계와 기존 구조 재설계 모두 대상이며 사용 시점을 제한하지 않는다.

대상 독자는 소프트웨어 엔지니어다.
코드를 직접 쓰지 않더라도 내부 구조와 동작 원리를 이해해야 엔지니어링을 통제할 수 있다는 사용자 관점에 기반하며, AI에 위임하되 설계 소유권은 사용자가 유지하려는 의도다.

근거: 사용자의 2026-10-04 설계 요청과 설명 정정. 초기 역할 구분 논의는 [DESIGN-0002](../../.emeth/designs/DESIGN-0002-design-coop/DESIGN.md)에 있다.

## 응답 품질과 작성 스타일 기준
<!-- am: {"id":"AM-32f9b841-499e-43bc-a376-ca414277f456","paths":["plugins/emeth-discipline/skills/rules/codex-gpt-6.2.md","plugins/emeth-discipline/skills/rules/codex.md","plugins/emeth-discipline/skills/rules/claude-code.md","plugins/emeth-discipline/skills/rules/references/reports.md","plugins/emeth-discipline/skills/rules/references/codex-reports.md"],"terms":["Codex 응답","응답 품질","ASD-STE100","줄바꿈","간결성","명확성","후속 조치"]} -->

**confirmed/current**

사용자는 답변을 한눈에 파악하고 필요한 근거에 바로 접근할 수 있기를 요구한다.
생략된 의미를 보충하려 문장을 길게 늘이면 오히려 읽기 부담이 커지므로, 각 형식 안에서 자연스럽고 간결한 어휘를 쓴다.
세 호스트 규칙의 `ASD-STE100` 명확성 기준과 두 Codex 규칙의 매 문장 줄바꿈 규칙(채팅 포함 가독성 우선)은 사용자가 의도적으로 고정한 스타일 조건이다.

같은 저장소의 서브에이전트와 다른 세션은 이미 `AGENTS.md`와 훅 지침을 상속하므로 전달문에 공통 지침을 반복하지 않으며, 작성 과정의 해설이 최종 결과물에 섞이지 않도록 한다.
문서 수정이나 점검 중 사용자가 중복이나 불필요한 부분을 지적하면 사실 확인이나 목록 보고에서 멈추지 않고, 승인된 범위 안의 정리까지 이어서 수행하는 것을 기대한다.

근거: 사용자의 2026-10-04, 10-09, 10-10 응답 품질 피드백 및 2026-12-06 `ASD-STE100`과 매 문장 줄바꿈 유지 확정.

## 개발설계문서의 형식과 독자
<!-- am: {"id":"AM-2866d709-5f79-4cc1-9b01-49042a851fe6","paths":["plugins/emeth-discipline/skills/design","plugins/emeth-discipline/skills/rules/references/design-discussion.md","plugins/emeth-discipline/references/implementation/references/blueprint.md","plugins/emeth-discipline/references/ensemble/workflow.md"],"terms":["개발설계문서","Design","document-form","문서 분할","C4","arc42","읽기 쉬움"]} -->

**confirmed/current**

개발설계문서(Design)는 개발자가 구현과 검토에 바로 쓸 수 있어야 하며, 고정 목차 강제나 이전 프로젝트 양식의 자동 계승 없이 작업과 독자에 맞는 관례(C4, ADR, arc42 등)를 선택한다.
전체 개요에서 주제별 상세 문서로 이동하는 묶음 구성을 지향하며, 다이어그램과 표를 중심으로 전체 구조, 동작과 구현 계약을 명확히 드러낸다.

Design 본문에는 빠지면 독자의 판단, 구현 또는 검증이 불명확하거나 잘못되는 내용만 남긴다.
관련성이나 잠재적 유용성만으로 넣지 않으며, 기준을 못 넘는 내용은 보조 문서로 옮기지 않고 삭제한다.
후보 선택 이력과 검토 보고서는 최종 계약과 분리해 보조 기록에 두고, 미결 사항은 한곳에 모아 영향받는 절에서 연결한다.
근거 부재와 확정된 미결 상태를 구분하며, 인터페이스나 SDK 입력 명세는 배경 반박이 아니라 입력 구성 자체를 제시해야 한다.

| 공유 기준 | 권위 위치 |
| --- | --- |
| 설계 협의 | [design-discussion.md](../../plugins/emeth-discipline/skills/rules/references/design-discussion.md) |
| 문서 형식 | [document-form.md](../../plugins/emeth-discipline/skills/design/references/document-form.md) |
| 작성과 저장 | [design](../../plugins/emeth-discipline/skills/design/SKILL.md) (아키텍처 논의 단독 결과는 Architecture Memory에 기록) |

근거: 사용자의 2026-10-09, 10-10, 10-15, 10-26 설계 문서 형식 및 읽기 쉬움 기준 결정.

## pstack 절차 통합과 승인 경계
<!-- am: {"id":"AM-48d2e477-7fee-4906-a9c6-8b904218c2f6","paths":["plugins/emeth-discipline/references/implementation","plugins/emeth-discipline/references/pstack","plugins/emeth-discipline/THIRD_PARTY_NOTICES.md","licenses/pstack.LICENSE"],"terms":["pstack","구현 절차","원본 유지","승인 경계","Principles"]} -->

**confirmed/current**

구현 절차는 pstack 0.15.25(커밋 `6f131f137de64fdaf928278c0fd9ecec520ccbee`)의 실제 플레이북과 가이던스를 기반으로 Emeth의 설계, 검토와 승인 경계에 통합했다.
반복 작업이나 재실행 가능한 증명이 필요하면 작은 도구를 만들고, 버그 재현과 리팩터링 동등성은 프로젝트의 실제 실행 도구로 확인하며, 대규모 장기 실행 전에는 사용자 승인 지점을 둔다.

pstack 가이던스 중 무질문 진행 원칙(`never-block-on-the-human.md`)은 Emeth 승인 규칙과 충돌하지 않도록 **이미 승인된 범위 안의 가역적 내부 구현 판단**으로 한정했다.
요구사항과 제약 변경, 범위 해석, 설계와 구현 승인은 항상 Emeth 승인 규칙이 우선한다.

근거: 2026-10-18 pstack 통합 협의, 2026-12-06 승인 경계 보정. 출처와 허가문은 [THIRD_PARTY_NOTICES.md](../../plugins/emeth-discipline/THIRD_PARTY_NOTICES.md)와 [pstack.LICENSE](../../licenses/pstack.LICENSE)에 둔다.

## README 독자 기준과 프롬프트 설계 원칙
<!-- am: {"id":"AM-f2c800d9-e267-48d5-93d1-aa22b127cf47","paths":["README.md","AGENTS.md","docs/skill-prompt-authoring-principles.md"],"terms":["README","독자","자동 적용","프롬프트 원칙","품질과 비용","커밋 갱신 동의"]} -->

**confirmed/current**

`README.md`의 독자는 플러그인 소비자다.
무엇을 할 수 있고 어떻게 사용하는지 안내하며 내부 구현 설명이나 개발 작업 이력은 싣지 않는다.
빠른 시작은 `get-it-done`(전체 작업 조율), `architecture-memory-manage`(기존 프로젝트 문서화), `explore`(구조와 흐름 관계도)를 대표 진입으로 안내한다.

스킬 프롬프트는 모델이 사용자 의도와 작업 맥락을 판단한다는 전제로 작성한다.
최적화 목표는 최저 토큰이 아니라 무스킬 대비 품질 우위를 최소 추가 비용으로 얻는 것이며, 품질을 해치는 비용 절감은 채택하지 않는다.
아키텍처 메모리가 연결된 프로젝트에서는 커밋 후 문서 변경이 필요할 때 사용자에게 갱신 여부를 확인하고, 동의하거나 직접 요청하면 변경을 반영한다.

참고: [README](../../README.md), [프롬프트 작성 원칙](../../docs/skill-prompt-authoring-principles.md), [아키텍처 문서의 기록과 유지보수](components/CNT-002-records-memory.md#아키텍처-문서의-기록과-유지보수).
근거: `AGENTS.md`, 사용자의 2026-10-20 커밋 갱신 정책 요청.

## 지침과 문서 테스트의 검증 범위
<!-- am: {"id":"AM-5a685cb3-d80e-4428-9631-b720fff8b29a","paths":["tests/skill-contracts.test.js","tests/run-tests.js","plugins/emeth-discipline/skills/rules/references/tests.md","plugins/emeth-discipline/references/workflow/verification.md"],"terms":["테스트","Markdown","계약 테스트","앵커 검사","원문 검사"]} -->

**confirmed/current**

자동 테스트에서 프롬프트의 임의 문구 검증과 결정론적 구조 계약 검증을 구분한다.
2026-10-20 결정에 따라 프롬프트 본문의 특정 문장이나 표현을 단언하는 깨지기 쉬운 원문 검사는 두지 않고, JavaScript 문서 처리 기능 테스트와 결정론적 패키지 계약 테스트만 유지한다.
`tests/skill-contracts.test.js`는 12개 공개 스킬 목록, 명시 호출 경계, 상대 경로 링크와 `#anchor` 헤딩 해석, `guide.js` 출력 경로 같은 구조 불변식만 검증한다.

일반 기능 테스트는 요구사항과 공개 계약의 관찰 가능한 결과에 근거하며, 결함 테스트는 수정 전 실패를 확인하고 프로젝트에 지정된 검증 하네스가 있으면 그 실행과 보고 계약을 따른다.
참고: [테스트 기준](../../plugins/emeth-discipline/skills/rules/references/tests.md), [하네스 검증](../../plugins/emeth-discipline/references/workflow/verification.md#project-harness).

## 부모 모델 상속과 역할별 모델 라우팅
<!-- am: {"id":"AM-1f9c8c95-62aa-43ed-b42d-adc39ad877db","paths":["plugins/emeth-discipline/lib/model-routing.js","plugins/emeth-discipline/references/model-routing","plugins/emeth-discipline/references/implementation/references/subagents.md","plugins/emeth-discipline/skills/get-it-done","plugins/emeth-discipline/codex-skills/adaptive-reasoning"],"terms":["모델 선택","모델 라우팅","부모 모델 상속","벤치마크","추론 강도"]} -->

**confirmed/current**

2026-10-24 사용자는 역할별 자동 모델 전환이 결과 예측 가능성을 낮출 수 있다고 보아 기본 자동 라우팅을 비활성화하고 요청 기반 선택을 채택했다.
벤치마크에서는 실행 간 편차를 통제하기 위해 모든 하위 역할을 부모와 같은 모델과 추론 수준으로 고정한다.

현재 하위 작업 설정 우선순위는 사용자 지정, 워크플로 지정, 역할 기본값(`lib/model-routing.js`) 순이다.
Codex에서는 탐색, 설명과 역사 조사 역할 및 기본 모델이 불가한 역할이 부모 설정을 상속하고, 후보 생성과 일부 구현 및 검토에는 역할 기준을 적용한다.
`get-it-done`은 상속 설정이 맞을 때 호스트 fork를 우선하며, 현재 대화 자체의 추론 강도 조절은 [Codex 추론 강도 조절](components/CNT-001-workflows.md#codex-추론-강도-조절)이 별도로 맡는다.

참고: [하위 작업 지침](../../plugins/emeth-discipline/references/implementation/references/subagents.md), [Codex 모델 라우팅](../../plugins/emeth-discipline/references/model-routing/codex.md), [벤치마크 조건](../../docs/benchmarks/README.md).

## 설계 탐색과 후보 비교의 목적
<!-- am: {"id":"AM-43962d99-71df-4894-a432-ea4039723c46","paths":["plugins/emeth-discipline/references/design-exploration.md","plugins/emeth-discipline/references/implementation/references/blueprint.md","plugins/emeth-discipline/references/ensemble/workflow.md","plugins/emeth-discipline/skills/design"],"terms":["다각도 조사","설계 탐색","후보 비교","열린 질문","창발성","비교 기준"]} -->

**confirmed/current**

다각도 설계 탐색은 미확인 사실을 메우는 데 그치지 않고 기존 구현 중심의 사고에서 벗어나 더 나은 구조와 대안을 찾기 위한 목적이다.
공개 API와 모듈명은 준수 제약으로 두고, 그 내부의 상태 소유권과 처리 흐름은 각 후보가 공통 사실에서 독립적으로 설계해 비교한다.

새 내부 구조를 선택하거나 바꾸는 작업은 `blueprint`의 Sketch 단계에서 **후보 파견 전에 비교 기준을 먼저 고정한 뒤** 독립 후보 둘로 시작하고, 여러 설계 방향을 다룰 때는 `ensemble`로 후보를 늘린다.
이미 확정된 구체적 설계를 그대로 적용하거나 기계적으로 따르는 작업만 출처와 유효한 근거를 밝혀 재사용한다. 이는 상세한 공개 명세를 이유로 내부 구조 검토까지 생략하는 편차를 막기 위한 사용자 선택이다.

근거: 사용자의 2026-10-22 다각도 조사 방향 결정, 2026-11-03 새 내부 설계 후보 비교 기본화 승인. 참고: [공통 설계 탐색](../../plugins/emeth-discipline/references/design-exploration.md).

## 품질 검토와 구조 및 이식 증명의 경계
<!-- am: {"id":"AM-7a6aecbd-fa2e-4299-a63b-7f59a6ba01cc","paths":["plugins/emeth-discipline/skills/review","plugins/emeth-discipline/references/refactor-proof","plugins/emeth-discipline/references/exact-port"],"terms":["review","slop-check","tenet-me","refactor-proof","exact-port","코드 정리","오탐","사용자 확인"]} -->

**confirmed/current**

반복 코드 조사에서 드러난 불필요한 중간 처리, 중복 책임, 미사용 데이터, 역할 없는 방어와 관례 이탈을 다른 프로젝트에서도 점검하기 위해 초기 `slop-bounty-hunt` → `slop-check` 스킬을 만들었고, 이후 요구사항 반례 검증(`tenet-me`), 구조 리팩터링 증명(`refactor-proof`), 원본 동등 이식(`exact-port`)과 함께 `review` 스킬로 통합했다.

정리 분량을 늘리려고 정상 코드를 문제로 몰아가는 오탐을 막기 위해, 판정 근거를 양보다 우선하고 업무 의도나 운영 조건이 판정을 바꾸면 사용자에게 확인한다.
검토 결과는 요구사항 결함, 과도한 복잡성, 관례 이탈로 나누고 확정, 사용자 판단 필요, 미검증 상태를 근거와 함께 구분한다.

`review`는 검토 전용 요청에서는 파일을 수정하지 않고 소견으로 종료하며, 승인된 구조 리팩터링과 원본 동등 이식 요청에서는 변경과 해당 증명 절차를 함께 수행한다.
일반 기능 구현은 `review`가 아니라 상시 규칙(Core)이 담당해 불필요한 검토 오호출을 막는다.

근거: 사용자의 2026-10-23 스킬화 및 오탐 방지 요청([DESIGN-0003](../../.emeth/designs/DESIGN-0003-slop-bounty-hunt/DESIGN.md)), 2026-12-06 통합 및 진입 경계 확정. 참고: [review](../../plugins/emeth-discipline/skills/review/SKILL.md), [감사 기준](../../plugins/emeth-discipline/skills/review/references/quality/references/audit.md).

## Design 리비전의 의미
<!-- am: {"id":"AM-0f9d28b2-cee9-43c5-9f4e-8a25b38a3606","paths":["plugins/emeth-discipline/skills/design/references/document-editing.md","plugins/emeth-discipline/writers/document-writer.js"],"terms":["Design","리비전","revision","설계 변경","반복 저장"]} -->

**confirmed/current**

Design 리비전은 단순 저장 횟수가 아니라 합의된 설계 기준의 변경 단위다.
초안 작성, 표현 보완이나 같은 변경 작업 안의 후속 저장은 대화 턴이 늘어도 현재 리비전을 유지한다.
합의된 범위, 동작, 계약 또는 수용 조건을 바꾸는 작업의 첫 저장에서만 새 리비전(`major`)을 시작해 작성 중 편집이 별개 설계 이력으로 흩어지지 않게 한다.

근거: 사용자의 2026-10-25 리비전 기준 변경 요청. 옵션과 스냅샷 계약은 [Design 수정 지침](../../plugins/emeth-discipline/skills/design/references/document-editing.md#revision-boundary)에 둔다.

## 아키텍처와 코드 구조 시각화
<!-- am: {"id":"AM-ce3be482-4e86-4539-a352-b2317cd4091d","paths":["plugins/emeth-discipline/references/graph-presentation.md","plugins/emeth-discipline/skills/explore/references/graphs"],"terms":["Graph Viewer","그래프","explore","아키텍처 개요","Mermaid","work-trace"]} -->

**confirmed/current**

사용자는 아키텍처 메모리에서 지엽적인 세부보다 시스템 전체의 경계, 주요 구성 요소와 관계를 파악하려 한다.
그래프 정보가 부족하면 그래프 구성 문제와 원본 아키텍처 메모리의 구조 부족 문제를 구분해 개선 대상을 판단한다.
초기 `work-trace` 스킬은 생성 비용 문제로 제거됐고, 아키텍처와 코드 시각화는 구 `map`을 거쳐 현재 `explore`의 그래프 절차로 통합됐다.

Emeth는 자료와 관계 의미를 구성하고, Graph Viewer가 연결된 환경에서는 기존 표시 절차를 쓰며 미연결 환경에서는 답변에 Mermaid를 출력한다.
근거: 사용자의 2026-10-27 시각화 목적 및 표시 경계 결정. 세부 절차는 [그래프의 자료와 표시 책임](components/CNT-001-workflows.md#그래프의-자료와-표시-책임)에 둔다.

## sharpen의 목적
<!-- am: {"id":"AM-07d1553b-b603-4131-bbda-9333fe98ab4c","paths":["plugins/emeth-discipline/skills/sharpen"],"terms":["sharpen","전문 접근","고도","깊이","범위","방법론","전문 분야"]} -->

**confirmed/current**

`sharpen`은 높은 전문성과 실행 가능한 외부 검증이 필요한 작업에 사용자가 명시적으로 호출하는 단독 스킬이다.
방법론 우선 3단계 흐름으로 동작한다.

1. **목표와 전문가 방법 고정:** 작업 목표에 맞춰 실제 분야 전문가가 쓰는 절차와 판정 기준, 실데이터와 도구, 확인할 주요 실패 모드를 먼저 정한다.
2. **절차 실행과 외부 도구 검증:** 직관이나 용어 나열 대신 정한 절차를 실행하고, 실행 가능한 외부 도구로 결과물을 검증해 발견 사항을 수정한 뒤 재검증한다.
3. **선택적 다분야 자문:** 여러 전문 분야의 독립 판단이 해법을 바꿀 때만 새 맥락 서브에이전트(Codex `fork_turns: "none"`)에 보완 질문을 맡기고, 단일 분야 작업에서는 불필요한 분산을 생략한다.

장애 보고서 실험에서는 전문 검토가 복구 판정에 실질 기여했으나, 이미 검토와 테스트가 있는 일반 구현에서는 일괄 적용해도 결과가 같고 비용만 늘었다.
이에 따라 사용자는 `sharpen`을 기본 워크플로에 합치지 않고 명시 호출 전용 단독 스킬로 채택했다.

근거: 사용자의 2026-11-04 스킬화 요청, 2026-11-06 비교 실험과 단독 채택 결정, 2026-12-07 방법론 우선 절차 개편. 참고: [sharpen](../../plugins/emeth-discipline/skills/sharpen/SKILL.md), [sharpen SPEC](../../plugins/emeth-discipline/skills/sharpen/SPEC.md).

## 요청 구체화와 실행 경계
<!-- am: {"id":"AM-be066044-d7b9-4fdd-b6ab-0104a8b604af","paths":["plugins/emeth-discipline/skills/clarify-request","plugins/emeth-discipline/skills/get-it-done"],"terms":["clarify-request","요구사항 확인","체크리스트","실행 경계","실행 승인","검증 기준"]} -->

**confirmed/current**

`clarify-request`는 요청이 모호하거나 범위와 관찰 가능한 완료 기준의 합의가 필요할 때 브리프와 체크리스트를 만들고 맥락에 맞는 다음 선택지를 제시한다.
요구사항과 승인 범위가 이미 분명한 일반 기능 구현에는 개입하지 않고 상시 규칙으로 직접 수행하도록 경계를 좁혔다.

사용자가 이미 다음 작업을 선택했다면 다시 묻지 않고 브리프와 체크리스트를 이어서 진행하며, 전체 `get-it-done` 없이 승인된 구현을 진행할 때는 `references/workflow/execution.md`로 연결한다.
명시 호출 전용인 `get-it-done`은 일반 구현이나 개선 요청으로 자동 선택되지 않는다.

근거: 2026-12-06 `clarify-request` 경계 축소 및 메타데이터 정렬. 참고: [clarify-request](../../plugins/emeth-discipline/skills/clarify-request/SKILL.md).
