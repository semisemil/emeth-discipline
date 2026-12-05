# 프로젝트 맥락

기록한 주제만 포함한다. 코드베이스 전체를 분석한 상태는 아니다.

## 아키텍처 코옵의 목적
<!-- am: {"id":"AM-447a968d-d1a9-4e51-b137-e2298bfb7ddd","paths":["plugins/emeth-discipline/skills/architecture-coop"],"terms":["아키텍처 코옵","아키텍처 협업","아키텍처 재설계","소프트웨어 엔지니어","엔지니어링 도구"]} -->

**confirmed/current**

`architecture-coop`은 AI가 아키텍처 파트너로서 기술 스택부터 선택을 하나씩 이끌고, 전체 방향을 유지하며 사용자와 구조를 완성하려는 목적이다. 제품 초기의 설계와 기존 구조의 재설계는 활용 사례이며 사용 시점을 제한하는 조건이 아니다.

사용 대상은 소프트웨어 엔지니어다. 사용자는 코드를 직접 작성하지 않더라도 내부 구조와 동작 원리를 알아야 엔지니어링을 할 수 있다고 본다. AI에게 작업을 모두 맡겨 구조와 동작을 모르게 되는 문제를 해결하고, 사용자가 엔지니어의 역할을 유지하며 AI를 도구로 쓰려는 배경이다.

근거: 사용자의 2026-10-04 설계 요청과 설명 정정. 구체적인 협업 방식과 `development-design`과의 역할 구분에 관한 미결 선택은 [아키텍처 코옵 스킬 Design](../../.emeth/designs/DESIGN-0002-design-coop/DESIGN.md)에 기록한다.

## Codex 응답 품질의 기준
<!-- am: {"id":"AM-32f9b841-499e-43bc-a376-ca414277f456","paths":["plugins/emeth-discipline/skills/rules/codex.md","plugins/emeth-discipline/lib/rules-prompt.js","plugins/emeth-discipline/lib/rules-runtime.js","plugins/emeth-discipline/skills/rules/codex-gpt-6.2.md","plugins/emeth-discipline/skills/rules/claude-code.md","plugins/emeth-discipline/skills/rules/references/reports.md"],"terms":["Codex 응답","단일 모드","간결성","명확성","자연스러움"]} -->

**confirmed/current**

사용자는 답을 한눈에 파악하고 원하는 정보에 바로 접근할 수 있기를 요구한다.
명확성을 높이려고 생략된 의미를 보충하더라도, 이를 여러 완결된 문장으로 늘리면 독자의 읽기 부담이 커진다는 피드백이다.
자연스러움은 선택한 형식 안의 어휘와 문법에 적용하는 기준이다.

초기 단일 모드 전환과 독자 기준 교정은 Codex에 한정하여 결정했다. 현재 표현·보고 규칙은 Codex 모델 계열과 Claude Code의 문서에 둔다.

같은 프로젝트의 다른 세션과 서브에이전트는 AGENTS.md와 Hook의 rules를 이미 적용받는 수신자다.
사용자는 이 지침을 전달문에 다시 싣는 컨텍스트 비용과, 작성 과정 설명이 결과물에 섞이는 문제를 교정하려 한다.
이 피드백 당시 독자 기준의 교정 범위도 Codex였다.
개별 예시에 맞춘 규칙 확장과 문서에 모든 대화 맥락을 수록하도록 요구하는 방식은 거부했다.

사용자는 진행 중인 문서 수정에서 질문형으로 중복을 지적했는데 사실 확인만 하고 끝내거나, 불필요한 내용을 점검하도록 했는데 발견 목록만 보고하고 정리를 멈추는 사례를 교정 대상으로 제시했다.
기존 수정 목적과 승인 범위에 맞는 후속 조치를 기대한다.

근거: 사용자의 2026-10-04 문서 분석 피드백과 단일 모드 및 Codex 전용 적용 요청, 2026-10-09와 2026-10-10 독자의 공유 맥락 및 후속 요청 처리 사례에 관한 피드백.

Codex GPT-6.2 계열과 그 밖의 Codex는 각 규칙 파일을 사용한다. 주 대화의 보고와 작업자 결과 전달 지침을 대상별로 선택한다. 코드 설명·보고서·별도 채팅 회수 상세는 해당 작업에서 읽는다. Claude Code는 보고와 코드 검토의 상세를 공용 reports.md에서 참조한다. [GPT-6.2](../../plugins/emeth-discipline/skills/rules/codex-gpt-6.2.md) · [그 밖의 Codex](../../plugins/emeth-discipline/skills/rules/codex.md) · [Claude Code](../../plugins/emeth-discipline/skills/rules/claude-code.md)

## 개발설계문서의 형식과 독자
<!-- am: {"id":"AM-2866d709-5f79-4cc1-9b01-49042a851fe6","paths":["plugins/emeth-discipline/skills/development-design","plugins/emeth-discipline/skills/architecture-coop","plugins/emeth-discipline/skills/rules/references/design-discussion.md","plugins/emeth-discipline/skills/start-implementation/references/blueprint.md","plugins/emeth-discipline/skills/ensemble"],"terms":["개발설계문서","개발 문서 양식","development-design","문서 분할","읽기 쉬움","시각화"]} -->

**confirmed/current**

사용자는 개발자가 구현과 검토에 쓸 수 있고, 형식과 구성부터 개발설계문서로 식별되는 development-design 산출물을 요구한다.
에이전트가 작업과 독자에 맞는 기존 소프트웨어 설계 관례를 선택하며, 사용자가 양식을 직접 설계하거나 스킬에 고정 목차를 두는 방식은 원하지 않는다.
별도 양식 문서 처리 분기는 제거하고 명시 요청으로 처리한다.
기존 산출물을 자동 계승하면 이전 스킬의 잘못된 형식이 반복될 수 있어 기존 프로젝트 관례의 자동 계승도 채택하지 않았다.

전체 설계 안내에서 주제별 상세 설계로 이동하는 문서 묶음을 요구한다.
development-design과 architecture-coop의 기준 복제로 생기는 컨텍스트 비용을 줄이기 위해 다음 원본을 공유한다.

| 기준 | 원본과 적용 |
|---|---|
| 공통 설계 진행 | [design-discussion.md](../../plugins/emeth-discipline/skills/rules/references/design-discussion.md) |
| 문서 형식 | [document-form.md](../../plugins/emeth-discipline/skills/development-design/references/document-form.md). architecture-coop과 blueprint의 종합, ensemble의 독립 설계 검토에도 적용 |
| 작성과 저장 | [development-design](../../plugins/emeth-discipline/skills/development-design/SKILL.md). architecture-coop 결과는 Design 대신 Architecture Memory에 기록 |

사용자는 다이어그램과 표 중심의 문서를 원하며 C4, ADR, arc42 활용을 제안했다.
표준 이름이나 분량 변화보다 전체 설계, 구조와 동작 및 구현 계약을 이해하고 필요한 세부사항을 따라가기 쉬운지가 품질 기준이다.
시각화는 설명의 일부로서 본문과 같은 구성 요소와 계약을 나타낸다.
탐색 후보와 검토 보고서는 최종 설계 계약과 구분하고, 중요한 대안은 선택 이유의 근거로 정리한다.

Design에는 요청 결과와, 빠지면 독자의 구체적인 판단, 구현 또는 검증이 불명확하거나 잘못되는 내용만 남긴다.
관련성이나 잠재적 유용성만으로는 부족하며 기준에 맞지 않는 내용은 보조 문서로 옮기지 않고 삭제한다.
필요한 후보 선택 이력과 검토 보고서는 최종 계약과 구분한 보조 기록에 둔다.
미결 사항은 한곳에 모으고 영향을 받는 절에서 연결한다.
현재 또는 합의된 설계의 역할과 관계는 소스와 합의된 결정의 수준에서 표현하며, 근거 부재와 실제 미결 상태를 구분한다.
SDK 입력을 정의할 때 입력 구성 자체를 제시해야 한다는 사용자 피드백도 같은 기준이다.
호출자의 데이터 관리나 과거 오해에 대한 반박만 나열하면 주제가 같아도 입력 명세의 역할을 못 한다.

근거: 사용자의 2026-10-09와 10-10 예시 분석, 형식 선택 및 다이어그램과 표 중심 작성 요청; 10-15 기준 분리와 coop 기록 방식 결정; 10-26 architecture-coop 개선과 읽기 쉬움 기준 요청 및 관련 스킬과 document-form.md 변경.
추가 근거: 커밋 721bf9e의 skills/development-design/references/document-form.md, skills/rules/references/design-discussion.md와 skills/ensemble/SKILL.md.

## pstack 통합의 원본 유지 기준
<!-- am: {"id":"AM-48d2e477-7fee-4906-a9c6-8b904218c2f6","paths":["plugins/emeth-discipline/skills/start-implementation","plugins/emeth-discipline/skills/ensemble","plugins/emeth-discipline/skills/code-exploration","plugins/emeth-discipline/references/pstack","plugins/emeth-discipline/references/pstack/guidance","licenses/pstack.LICENSE"],"terms":["pstack","start-implementation","원본 유지","이식"]} -->

**confirmed/current**

사용자는 `start-implementation`의 이름을 유지하면서 내부 구현 과정을 pstack의 실제 절차로 교체하기로 했다.
기존 Emeth 구현 절차에 네 참조 문서를 추가하는 범위로 해석하지 않는다.

pstack 0.15.25의 커밋 `6f131f137de64fdaf928278c0fd9ecec520ccbee`를 기준 원본으로 지정했다.
원본 유지와 승인된 예외의 범위는 2026-10-18 통합 기획 협의에서 정했다.
현재 연결 구조는 [구현 실행 구조](../../docs/start-implementation-execution-skeleton.md), 원본 출처와 적용 폴더는 [배포 고지](../../plugins/emeth-discipline/THIRD_PARTY_NOTICES.md)에서 확인한다.

현재 pstack 지침은 반복 작업이나 재실행 가능한 증거가 필요할 때 작은 도구를 만들도록 한다. 각 변경은 확립한 기준선과 비교하고, 커밋 전달이나 이력 재배치는 요청 범위에 있을 때 적용한다. 대규모 작업은 여러 시간이 필요한 실행 전에 사용자 승인 시점을 둔다. [구현 절차](../../plugins/emeth-discipline/skills/start-implementation/SKILL.md) · [pstack 라이선스](../../licenses/pstack.LICENSE)
버그 재현과 리팩터링 동등성 확인은 프로젝트의 실제 조작 도구를 쓴다. 리팩터링에서 기존 API의 외부 호출자가 있는지 확인해 필요한 호환을 판단한다.

## 자동 적용과 독자의 역할
<!-- am: {"id":"AM-f2c800d9-e267-48d5-93d1-aa22b127cf47","paths":["README.md","plugins/emeth-discipline/skills/architecture-memory-update","docs/skill-prompt-authoring-principles.md"],"terms":["독자","자동 적용","수동 호출","갱신 필요 여부","품질과 비용"],"links":["AM-7d96ae70-6282-45be-b7d3-8f05245110d7"]} -->

**confirmed/current**

README의 독자는 플러그인 사용자다.
무엇을 할 수 있고 어떻게 쓰는지 설명하며 내부 구현이나 개발 이력을 안내 본문으로 삼지 않는다.
기본 지침은 호스트 훅에 의해 자동 적용된다. 빠른 시작은 get-it-done으로 요청 결과에 맞는 절차를 맡기는 방법, architecture-memory-init으로 기존 프로젝트를 조사하는 방법과 map으로 구조를 조회하는 방법을 안내한다. [사용 방법](../../README.md)
독자 기준은 AGENTS.md와 사용자의 README 정리 요청, 예시는 5366509의 README에 근거한다.

2026-10-20 사용자는 아키텍처 메모리가 활성화된 프로젝트에서 커밋 완료 후 갱신 동의를 확인하고, 동의하면 아키텍처에 영향을 주는 커밋 변경을 반영하도록 요청했다.
직접 갱신 요청도 포함한다.
현재 실행 조건과 기준 커밋의 책임은 [기록과 유지보수](02-containers.md#아키텍처-문서의-기록과-유지보수)에 둔다.
근거: 해당 사용자 요청과 스킬 호출 메타데이터.

스킬은 모델이 사용자 의도와 작업 맥락을 판단한다는 전제로 설계한다.
품질을 충족한 후보 사이에서 추가 비용을 줄인다.
원본: docs/skill-prompt-authoring-principles.md.

## Markdown 테스트의 검증 범위
<!-- am: {"id":"AM-5a685cb3-d80e-4428-9631-b720fff8b29a","paths":["tests","plugins/emeth-discipline/skills/rules/references/tests.md","plugins/emeth-discipline/references/workflow/verification.md"],"terms":["테스트","Markdown","원문 검사","문서 처리"]} -->

**confirmed/current**

지침 원문 검사와 JavaScript의 문서 처리 기능 검증을 구분한다.
저장소의 Markdown 지침 원문의 문구, 형식, 링크와 파일 구성은 자동 테스트의 검증 대상에서 제외한다.
JavaScript가 생성하거나 수정한 Markdown 결과를 확인하는 기능 테스트는 유지한다.

근거: 사용자의 2026-10-20 삭제 범위 선택과 커밋 6973e77.

일반 테스트는 요구사항과 공개 계약의 관찰 가능한 결과에 근거한다. 결함 테스트는 수정 전 실패를, 실제 산출물 검증은 공개 경로에서 결과를 확인한다. 프로젝트에 검증 하네스가 있으면 기존 실행과 합의 기준을 재사용한다. [테스트 기준](../../plugins/emeth-discipline/skills/rules/references/tests.md) · [하네스 검증](../../plugins/emeth-discipline/references/workflow/verification.md#project-harness)

## 부모 모델 상속과 요청 기반 라우팅
<!-- am: {"id":"AM-1f9c8c95-62aa-43ed-b42d-adc39ad877db","paths":["plugins/emeth-discipline/lib/model-routing.js","plugins/emeth-discipline/references/model-routing","plugins/emeth-discipline/skills/start-implementation/SKILL.md","plugins/emeth-discipline/codex-skills/adaptive-reasoning","plugins/emeth-discipline/skills/start-implementation/references/subagents.md","plugins/emeth-discipline/skills/get-it-done"],"terms":["모델 선택","호스트별 지침","자동 라우팅","명시적 요청","벤치마크","Codex","Claude Code","부모 모델 상속"]} -->

**confirmed/current**

2026-10-24 사용자는 역할별 자동 모델 선택이 결과의 예측 가능성을 낮출 수 있다고 보아 기본 비활성화와 요청 기반 라우팅을 선택했다. 당시 미지정 하위 역할은 부모 모델·추론 수준을 상속했다. Workflow와 Lite 벤치마크에서는 실행 간 편차를 줄이기 위해 하위 역할을 부모와 같은 모델·추론 수준으로 고정한다. [벤치마크 조건](../../docs/benchmarks/README.md)

5366509의 하위 작업 지침은 사용자 지정, 워크플로 지정, 역할 기본값 순서로 적용한다. start-implementation과 이를 참조하는 code-exploration은 미지정 설정을 lib/model-routing.js에서 확인한다. 이 명령은 Codex와 Claude Code의 역할별 Markdown을 선택한다. Codex에서 탐색·설명·역사 조사 역할과 기본 모델을 쓸 수 없는 역할은 부모 설정을 상속하고, 후보와 일부 구현·검토에는 역할별 기준이 있다. Claude Code는 해당 작업에 맞는 가용 모델과 추론 수준을 고르는 안내를 쓴다. 이 지침의 역할 기본값과 2026-10-24에 기록한 미지정 역할의 일률 상속은 서로 다른 범위의 근거다. [하위 작업 지침](../../plugins/emeth-discipline/skills/start-implementation/references/subagents.md) · [모델 라우팅](../../plugins/emeth-discipline/references/model-routing/codex.md)

get-it-done은 상속 설정이 역할에 맞을 때 호스트가 제공하는 fork를 우선한다. 현재 대화 자체의 조절은 별도 경로가 맡는다. [Codex 추론 강도 조절](02-containers.md#codex-추론-강도-조절)

## 설계 탐색의 목적과 범위
<!-- am: {"id":"AM-43962d99-71df-4894-a432-ea4039723c46","paths":["plugins/emeth-discipline/references/design-exploration.md","plugins/emeth-discipline/skills/architecture-coop","plugins/emeth-discipline/skills/development-design","plugins/emeth-discipline/skills/start-implementation/references/blueprint.md","plugins/emeth-discipline/skills/ensemble"],"terms":["다각도 조사","설계 탐색","기획","열린 질문","창발성"]} -->

**confirmed/current**

다각도 조사는 기존 시스템의 미확인 사항을 채우는 데 더해, 설계와 기획의 관점과 가능성을 넓히려는 목적이다.
사용자는 조사 항목을 기존 구현의 실행 경로나 책임 영역으로 고정하면 설계와 기획도 구현 중심으로 기울 수 있다고 본다.

architecture-coop과 development-design의 각 후보는 같은 설계 과제와 사실에서 열린 선택을 독립적으로 조사하고, 조사 중 발견한 새로운 방향을 발전시켜 전체 과제를 해결하는 설계를 제시한다.
공통 기준의 원본은 [design-exploration.md](../../plugins/emeth-discipline/references/design-exploration.md)다.

공개 API와 모듈명은 후보가 준수할 제약이고, 그 안의 상태 전달과 처리 흐름은 별도로 설계할 수 있다.
새 내부 구조를 선택하거나 변경하는 작업은 [blueprint의 Sketch 단계](../../plugins/emeth-discipline/skills/start-implementation/references/blueprint.md#phase-b-sketch)에 따라 독립 후보 둘로 시작해 비교하고, 여러 설계 방향을 다룰 때는 [ensemble](../../plugins/emeth-discipline/skills/ensemble/SKILL.md)에 따라 후보를 늘린다.
이미 선정된 구체적 설계나 기존 형태를 기계적으로 적용할 때는, 영향받는 내부 결정이 정해져 있음을 보이는 출처와 유효한 근거로 재사용한다.
이 정책은 상세한 공개 명세를 이유로 내부 구조 선택까지 생략하는 편차를 줄이려는 사용자 선택이다.
후보 비교의 일반적인 품질 우위는 별도 검증 대상이다.

근거: 사용자의 2026-10-22 다각도 조사 방향 확인과 반영 요청, 2026-11-03 새 내부 설계의 후보 비교 기본 수행과 구체적 설계 재사용 조건에 대한 승인.
추가 근거: 커밋 `2f0f825`의 references/design-exploration.md, skills/ensemble/SKILL.md와 skills/start-implementation/references/blueprint.md.

## 코드 정리 조사를 스킬로 만드는 목적
<!-- am: {"id":"AM-7a6aecbd-fa2e-4299-a63b-7f59a6ba01cc","paths":["plugins/emeth-discipline/skills/slop-check","plugins/emeth-discipline/skills/slop-check/references/audit.md"],"terms":["slop-check","slop-bounty-hunt","코드 정리","오탐","사용자 확인"]} -->

**confirmed/current**

사용자는 반복 코드 조사에서 드러난 불필요한 중간 처리, 중복된 책임, 사용하지 않는 데이터, 역할 없는 방어와 기존 방식의 불일치를 다른 프로젝트에서도 조사할 수 있도록 스킬을 요청했다.
사용자의 기대에 맞추기 위해 정상 코드를 문제로 몰아가는 실패도 교정 대상이다.
업무 의도나 운영 조건이 판정을 바꾸면 사용자에게 확인하도록 요구했다.
이는 정리의 양보다 판정 근거를 우선하는 이유다.
사용자는 이름을 간결하게 하려고 초기 slop-bounty-hunt를 slop-check로 바꾸었다.
현재 동작과 보고 규칙의 원본은 [slop-check](../../plugins/emeth-discipline/skills/slop-check/SKILL.md)이며, [DESIGN-0003](../../.emeth/designs/DESIGN-0003-slop-bounty-hunt/DESIGN.md)은 현재 스킬에 맞춘 설계 설명이다.

근거: 사용자의 2026-10-23 스킬화 요청, 오탐 및 사용자 확인 요구, 최종 첨부본의 명칭 변경과 저장소 추가 요청.

현재 조사는 같은 계약, 호출자가 만드는 경우와 측정된 요구를 충족하는 더 단순한 표현이 있는지 확인한다. 발생하는 경우 자체를 없앨지 사용자가 판단해야 하면 확정 건수와 구분해 근거와 영향을 제시한다. [코드 정리 조사 기준](../../plugins/emeth-discipline/skills/slop-check/references/audit.md)

현재 slop-check는 코드 작성과 코드, 문서, UI/UX 감사를 다룬다.
요구 결과를 깨는 결함, 필요 이상의 복잡성, 적용 관례와의 불일치를 구분하고 확정, 사용자 판단 필요, 미검증 여부를 근거와 함께 제시한다.
분야별 기준은 필요한 reference에서 읽는다.
근거: 9c5a939의 SKILL.md와 references/audit.md.

## Design 리비전의 의미
<!-- am: {"id":"AM-0f9d28b2-cee9-43c5-9f4e-8a25b38a3606","paths":["plugins/emeth-discipline/skills/development-design","plugins/emeth-discipline/writers/document-writer.js"],"terms":["Design","리비전","revision","설계 변경","반복 저장"]} -->

**confirmed/current**

Design 리비전은 저장 횟수가 아닌 합의한 설계 기준의 변경 단위다.
초안, 표현과 설명 보완, 같은 변경 작업의 후속 저장은 대화 턴이 늘어도 현재 리비전을 유지한다.
합의한 범위, 동작, 계약 또는 수용 조건을 바꾸는 작업의 첫 저장에서만 새 리비전을 시작한다.
작성 중 편집을 별개 설계 변경 이력으로 남기지 않기 위한 기준이다.
옵션과 스냅샷 계약은 [Design 수정 지침](../../plugins/emeth-discipline/skills/development-design/references/document-editing.md#revision-boundary)에 둔다.

근거: 사용자의 2026-10-25 리비전 기준 변경과 도구 및 지침 수정 요청.

## 아키텍처 개요와 작업 탐색의 시각화
<!-- am: {"id":"AM-ce3be482-4e86-4539-a352-b2317cd4091d","paths":["plugins/emeth-discipline/references/graph-presentation.md","plugins/emeth-discipline/skills/map"],"terms":["Graph Viewer","그래프","아키텍처 개요","작업 탐색","architecture-map","work-trace"]} -->

**confirmed/current**

사용자는 Architecture Memory에서 지엽적인 항목보다 시스템 전체의 경계, 주요 구성 요소와 관계를 파악하려 한다.
그래프의 정보가 부족하면 그래프 구성의 문제와 원본 메모리에 구조가 부족한 문제를 구분해 개선 대상을 판단한다.

2026-10-27의 work-trace는 작업에서 공개된 관찰, 검증, 주요 분기와 결론의 연결을 보여 주기 위한 스킬이었다. 사용자는 의미를 바꾸는 변화가 있을 때만 갱신하도록 해 생성 비용을 줄이기로 했다. 이 절차는 커밋 1901f30에서 제거됐으며, 5366509의 map은 아키텍처와 코드 구조를 다룬다.

Emeth는 자료의 의미와 그래프 구성을 담당한다.
Graph Viewer가 연결된 환경에서는 기존 Graph Viewer 스킬의 저장과 표시 절차를 사용하고, 연결되지 않은 환경에서는 답변에 Mermaid 흐름도를 표시한다.

근거: 사용자, 2026-10-27 그래프 연동 스킬의 목적 설명, 표시 시점과 적용 범위에 대한 동의 및 의미 있는 변화가 있을 때만 갱신하도록 한 수정 요청.

이전 근거는 721bf9e의 architecture-map, code-map과 work-trace다. 현재 그래프 출처와 범위는 map에 근거한다. [현재 진입점](../../plugins/emeth-discipline/skills/map/SKILL.md)

스킬별 자료와 표시 책임은 [그래프의 자료와 표시 책임](02-containers.md#그래프의-자료와-표시-책임)에 둔다.

## sharpen의 목적
<!-- am: {"id":"AM-07d1553b-b603-4131-bbda-9333fe98ab4c","paths":["plugins/emeth-discipline/skills/sharpen","plugins/emeth-discipline/skills/sharpen/SKILL.md"],"terms":["전문 접근","sharpen","고도","깊이","범위","방법론","전문 분야"]} -->

**confirmed/current**

sharpen은 목표를 기준으로 전문적인 작업 수행과 검증을 강화할 때 사용자가 직접 호출하는 스킬이다.

고도는 작업이 달성할 명확한 목표를 세우는 원칙이다.
깊이는 전문가가 실제로 쓰는 데이터, 방법과 도구를 적용하고 외부 도구로 결과를 검증하는 원칙이다.
범위는 프로젝트 활동을 동사로 정의하고, 해당 전문 분야마다 해결에 영향을 줄 질문을 독립된 맥락의 서브에이전트에 맡기는 원칙이다.

장애 보고서 실험에서는 전문 검토가 복구 판정에 기여했다.
검토와 테스트가 이미 있는 구현 실험에서는 당시 figure-it-out에 일괄 적용해도 최종 구현이 같았으며, 변경 없이 테스트를 반복한 경우가 한 번 있었다.
사용자는 이 결과를 바탕으로 sharpen을 단독 스킬로 채택했다.

채택 근거는 2026-11-04 사용자의 세 원칙 스킬화 요청, 2026-11-06 단독 채택 결정과 비교 실험이다. [현재 sharpen 원본](../../plugins/emeth-discipline/skills/sharpen/SKILL.md)

## 요청 구체화와 실행 승인
<!-- am: {"id":"AM-be066044-d7b9-4fdd-b6ab-0104a8b604af","paths":["plugins/emeth-discipline/skills/clarify-request/SKILL.md","plugins/emeth-discipline/skills/get-it-done/SKILL.md"],"terms":["clarify-request","요구사항 확인","사용자 인터뷰","작업 계획","실행 승인","검증 기준"]} -->

**confirmed/current**

clarify-request는 새 요청이나 중대한 요구 변경에서 목표, 범위, 제약과 관찰 가능한 완료 조건을 합의한다. 자료에서 확인할 수 있는 사실부터 조사하고, 의도와 우선순위처럼 결과에 영향을 주는 사용자 판단을 묻는다. 요청이 상세하면 첫 대화에서 합의할 브리프와 계획을 제시할 수 있다.

브리프와 검증 항목을 제시하고 원 요청이나 기존 합의로 허용된 작업은 진행한다.
미결 사용자 결정, 합의된 범위나 완료 조건 변경, 명시적으로 요청한 승인 단계에서만 의존 작업 전에 확인한다.
계획만 요청받으면 그 범위에서 완료한다.
항목별 근거를 모아 원 요구, 승인된 브리프와 실제 결과를 대조한다.
근거: 9c5a939의 [요청 구체화 절차](../../plugins/emeth-discipline/skills/clarify-request/SKILL.md).
