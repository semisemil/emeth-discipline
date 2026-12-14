# 구현 실행 구조

[구현 절차](../plugins/emeth-discipline/references/implementation/workflow.md)는 요청 원문, 합의한 요구사항과 이미 내린 설계 결정을 기준으로 삼는다.
pstack 0.15.25, 커밋 `6f131f137de64fdaf928278c0fd9ecec520ccbee`에서 가져온 절차를 Emeth의 설계, 실행과 검증 흐름에 연결한다.

## 작업에 따른 실행 흐름

총괄은 서로 연결된 구현, 통합과 실제 산출물 검증을 맡는다. [구현 절차](../plugins/emeth-discipline/references/implementation/workflow.md#implementation-workflow)에 따라 설계는 미결 결정별로, 검증은 확인할 결과별로 선택한다. 유효한 결정과 증거는 재사용한다.

| 판단 대상 | 독립 역할을 쓰는 경우 |
| --- | --- |
| 설계 탐색 | 문제를 다른 관점에서 보면 더 나은 선택을 할 수 있을 때 [대안](../plugins/emeth-discipline/references/implementation/references/blueprint.md#phase-b-sketch)을 비교한다. |
| 설계 검토 | 잘못된 전제나 누락이 중요한 결과를 해치거나 되돌리기 어려울 때 구현 전에 검토한다. 대안이 하나여도 해당할 수 있다. |
| 테스트 작성 | 사례나 기대값을 정하면서 구현자의 가정을 그대로 따를 위험이 있을 때 맡긴다. |
| 구현 검토 | 통합 검사를 통과해도 중요한 오해나 누락이 남을 수 있을 때 맡긴다. |

사용자가 통합형이나 분리형을 지정하면 [해당 흐름의 역할 배정](../plugins/emeth-discipline/references/implementation/workflow.md#applying-the-decisions)을 우선한다. 요청한 확인 단계와 필수 검증은 생략하지 않는다.

실제 구현 후보의 비교가 남은 구현 선택을 해결하는 데 도움이 되면, [구현 후보 비교](../plugins/emeth-discipline/references/implementation/workflow.md#implementation-candidates)를 선택해 필요한 범위의 독립 후보를 비교한다.
관찰만으로 결정할 수 있는 문제는 분리된 실험으로 확인하고, 구현 후보는 실제 코드에 통합할 산출물을 만든다.
후보를 비교해도 통합과 최종 검증은 총괄이 담당한다.

## 진입과 작업별 절차

범위나 완료 기준을 합의해야 하는 요청은 [clarify-request](../plugins/emeth-discipline/skills/clarify-request/SKILL.md)에서 요청을 구체화한다.
요구사항이 분명한 일반 기능 구현은 상시 규칙으로 직접 수행하며 `review`나 `get-it-done`을 호출하지 않는다.
설명, 설계, 검토와 구조 리팩터링 및 원본 동등 이식은 해당 전문 스킬로 바로 진행한다.
이미 허용한 후속 작업은 이어서 수행하고, 사용자 판단이 필요한 선택이 남았을 때 선택을 요청한다.
합의된 구현을 전체 `get-it-done` 없이 이어갈 때는 합의한 브리프와 체크리스트, 유효한 근거를 재사용해 호출 대화에서 상시 규칙으로 직접 구현하고 검증한다.

[get-it-done](../plugins/emeth-discipline/skills/get-it-done/SKILL.md)은 명시적으로 호출했을 때 범위나 완료 기준 합의가 필요하면 `clarify-request`를 먼저 거친 뒤, 요청한 산출물에 맞춰 조사, 아키텍처 협의, Design 작성, 검토, 테스트 인프라 구축, 테스트, 측정과 구현 흐름 및 적합한 가용 스킬을 선택하고 조합한다.
각 흐름은 요청한 결과와 범위에서 완료한다.
테스트와 측정은 기존 프로젝트 도구를 활용하는 [작업별 절차](../plugins/emeth-discipline/references/workflow/outcome-routing.md)를 따른다.
구현 요청에서는 실행 흐름 선택, Design 준비, [review](../plugins/emeth-discipline/skills/review/SKILL.md) 검토와 [구현 절차](../plugins/emeth-discipline/references/implementation/workflow.md)를 조율한다.
이미 검토한 Design과 유효한 산출물은 이어서 사용한다.
구현은 사용자 요청과 이후 합의에서 허용한 범위에서 시작하며, 선택한 흐름의 필수 설계 검토를 먼저 마친다.
사용자가 설계 확인 단계를 요청했다면 선택한 설계와 주요 영향 및 장단점을 제시하고 명시적인 구현 승인을 기다린다.

| 작업 | 절차가 보존하는 검증 |
| --- | --- |
| 기능 개발 | 요구 결과와 기존 공개 계약을 실제 빌드 산출물에서 확인 |
| 버그 수정 | 실행 증거로 원인을 확인하고 같은 재현 조건에서 수정 결과 확인 |
| 리팩터링 | 변경 전 동작을 고정하고 실제 산출물의 동등성 확인 |
| 큰 변경 | 작업별 단계를 구성하고 각 단계와 전체 결과를 검증 |

작업별 절차는 선택한 흐름의 구현 소유권과 독립 역할을 유지한다.
설계가 계속 대립할 때는 [challenge](../plugins/emeth-discipline/references/implementation/references/challenge.md)로 검토한다.

## 역할과 인계

독립 테스트 작성자와 구현 검토자는 요청 원문과 기준 시점의 사실을 공유한다. 제안이나 해석을 정하기 전에 대화를 나누거나, 이력이 판단에 영향을 줄 수 있다면 새 대화에서 시작한다. 설계 검토는 새 대화에 맡긴다.

1. **테스트 작성자**는 구현 후보를 보지 않고 기존 동작과 요구사항에서 사례와 기대값을 정한다. 실행할 테스트와 명령, 남은 가정을 전달한다. 별도로 요청한 재현이나 실행은 그대로 수행한다.
2. **총괄**은 원래 사례를 유지한 채 테스트를 실행하고 실제 산출물까지 검증한다. 검토하는 동안 대상을 고정하고, 진단을 덧붙이지 않은 채 요구사항과 테스트 경로, 구현 및 실행 근거를 전달한다.
3. **구현 검토자**는 구현과 실행 결과를 보기 전에 테스트의 기대값을 요구사항에 비춰 판단한다. 그 뒤 기존 검사가 놓칠 수 있는 동작을 확인한다. 회귀 테스트 경로를 배정받았다면 재현 가능한 반례를 그곳에 남긴다. 즉시 알려야 하는 장애 외에는 판정과 근거를 모아서 전달한다.

총괄은 중요 지적을 수정하고 영향을 받는 검사를 다시 실행한다. 검토자가 재실행만으로 확인할 수 있다고 지정한 동작에 한해, 같은 검사가 수정 전 실패하고 수정 후 통과하면 해당 지적을 닫는다. 가정이나 검사가 바뀌었거나 판단이 남은 부분, 필수 재검토는 같은 검토자에게 돌려보낸다.

### 설계와 후보 비교

[후보 비교 절차](../plugins/emeth-discipline/references/ensemble/workflow.md)는 후보 파견 전 비교 기준 고정, 독립 후보의 생성, 비교와 합성 및 독립 검토를 담당한다.
`get-it-done`의 단계별 가이드는 설계 후보 생성과 독립 검토에 이 절차를 직접 연결한다.
후보는 기본 2개로 시작하고 여러 설계 방향을 다루면 늘린다.
합의된 계약과 범위 안의 수정이나 새 근거로 해소할 수 없는 심사 지적은 반복을 멈추고 사용자에게 결정을 요청한다.
구현 요청에서는 호출한 실행 흐름이 검토 시점과 대상을 정한다.
설계 전용 요청이나 요청된 설계 확인 단계에서는 후보 유무와 관계없이 선택된 설계를 전달하거나 구현하기 전에 독립 검토한다.
검토 경계와 후보 없는 검토의 공통 계약은 [독립 검토 절차](../plugins/emeth-discipline/references/ensemble/workflow.md#independent-review)에 둔다.
[blueprint](../plugins/emeth-discipline/references/implementation/references/blueprint.md)는 목표, 합의된 제약과 관련 근거에서 필요한 설계 경계와 결정을 구체화한다.
필요한 기존 동작과 구조의 근거가 부족하면 how, 판단에 필요한 역사적 이유의 근거가 부족하면 why를 연결하며 유효한 조사 결과는 재사용한다.
design과 blueprint는 후보를 사용할 때 [공통 설계 탐색](../plugins/emeth-discipline/references/design-exploration.md)을 배정과 종합에 적용한다.
각 후보는 같은 설계 과제와 사실에서 열린 선택을 독립적으로 조사하고 전체 과제를 해결하는 설계를 제시하며, 서로의 조사 결과를 종합에 활용한다.
[구현 위임 프롬프트](../plugins/emeth-discipline/references/pstack/implementation-prompt.md)는 분리할 수 있는 구현 또는 검증 산출물에 적용한다.

역할별 전달문에는 해당 역할의 계약과 작업에 필요한 원문, 근거와 담당 경로를 전달한다.
일반 진행사항은 최종 결과에 모으고, 다른 작업에 필요한 산출물이나 총괄의 판단이 필요한 문제는 즉시 전달한다.
복구 범위와 중단 조건은 배정할 때 정한다.
완료 전달은 호스트의 기본 기능을 사용한다.
Codex 서브에이전트는 호스트의 완료 기능으로 결과를 반환한다.
사용자가 별도 채팅의 결과를 요청하면 요청 채팅이 [완료 전달 지침](../plugins/emeth-discipline/skills/rules/references/codex-subagent-completion.md)에 따라 최종 응답을 회수한다.

## 요청 원문과 번호 안내

`lib/document-number.js`는 issue-ledger와 design의 직접 호출에 다음 문서 번호를 안내한다.
`lib/request-source.js`는 Codex(`turn_id`)와 Claude Code(`prompt_id`)에서 `get-it-done`, `design` 호출 원문을 번호 안내와 독립적으로 보존한다.
실제 Design 생성 시에는 document-writer가 번호를 계산한다.

## 출처와 검증

원본의 출처와 MIT 허가문은 [THIRD_PARTY_NOTICES.md](../plugins/emeth-discipline/THIRD_PARTY_NOTICES.md)에 둔다.
다음 명령은 스킬 호출 메타데이터, 링크와 앵커 계약, 설치 패키지의 훅 및 문서 명령을 검증한다.

```text
node --test --test-concurrency=1 tests/skill-contracts.test.js tests/plugin-package.test.js
```

실제 모델의 작업 선택, 품질, 시간과 비용은 별도 실행으로 측정한다.
