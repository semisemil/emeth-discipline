# 구현 실행 구조

[구현 절차](../plugins/emeth-discipline/references/implementation/workflow.md)는 요청 원문, 합의한 요구사항과 이미 내린 설계 결정을 기준으로 삼는다.
pstack 0.15.25, 커밋 `6f131f137de64fdaf928278c0fd9ecec520ccbee`에서 가져온 절차를 Emeth의 설계, 실행과 검증 흐름에 연결한다.

## 작업에 따른 실행 흐름

총괄은 서로 연결된 구현, 통합과 실제 산출물 검증을 맡는다. [구현 절차](../plugins/emeth-discipline/references/implementation/workflow.md#implementation-workflow)에 따라 설계는 미결 결정별로, 검증은 확인할 결과별로 선택한다. 유효한 결정과 증거는 재사용한다.

구현 전에 유지할 조건을 정하고, 해석이 갈리면 예측이 달라지는 가장 작은 사례로 구별한다.
구현과 새 테스트가 일치해도 각 대상에 적용할 규칙과 기대 결과는 합의한 계약에서 따로 도출한다.

| 판단 대상 | 독립 역할을 쓰는 경우 |
| --- | --- |
| 설계 탐색 | 요청받았거나 다른 관점이 판단을 실질적으로 개선할 때 독립적으로 만든 [대안](../plugins/emeth-discipline/references/implementation/references/blueprint.md#phase-b-sketch)을 비교한다. |
| 설계 검토 | 잘못된 전제나 누락이 중요한 결과를 해치거나 되돌리기 어려울 때 구현 전에 검토한다. 대안이 하나여도 해당할 수 있다. |
| 테스트 작성 | 사례나 기대값을 정할 때 구현자의 가정을 답습할 위험이 있으면 구현 전에 맡긴다. 둘 다 계약에서 명확하면 직접 검증한다. |
| 구현 검토 | 통합 검사를 통과해도 중요한 오해나 누락이 남을 수 있을 때 맡긴다. |

사용자가 통합형이나 분리형을 지정하면 [해당 흐름의 역할 배정](../plugins/emeth-discipline/references/workflow/independent-work.md#requested-workflows)을 우선한다. 요청한 확인 단계와 필수 검증은 생략하지 않는다.

실제 구현 후보의 비교가 남은 구현 선택을 해결하는 데 도움이 되면, [구현 후보 비교](../plugins/emeth-discipline/references/workflow/independent-work.md#implementation-candidates)를 선택해 필요한 범위의 독립 후보를 비교한다.
관찰만으로 결정할 수 있는 문제는 분리된 실험으로 확인하고, 구현 후보는 실제 코드에 통합할 산출물을 만든다.
후보를 비교해도 통합과 최종 검증은 총괄이 담당한다.

## 진입과 작업별 절차

일반 작업은 [request](../plugins/emeth-discipline/skills/request/SKILL.md)가 목적, 범위, 완료 기준과 체크리스트를 정리한다.
요청이 명확하면 질문 없이 이어 간다. 설명, 검토, 설계 등 전문 작업 자체를 요청하면 해당 절차를 바로 적용한다.
[intent](../plugins/emeth-discipline/skills/intent/SKILL.md)는 별도 진입점이다. 목표를 이미 결정했어도 구체적인 동작에 따라 결과가 갈리면 선택할 수 있다.
어떤 스킬을 선택할지는 각 스킬의 설명을 기준으로 판단한다. Rules에서 요청을 분류하거나 직접 플레이북으로 보내지 않는다.

사용자가 조율을 맡겼거나 산출물, 역할, 확인 단계 간 의존성을 조율해야 할 때는 [get-it-done](../plugins/emeth-discipline/skills/get-it-done/SKILL.md)이 기존 브리프와 체크리스트를 이어받아 조율한다.
그 밖의 작업은 호출한 대화에서 직접 수행한다.
구현 외 결과에는 [작업별 절차](../plugins/emeth-discipline/references/workflow/outcome-routing.md)를 조합한다. 요청한 설계 확인 단계에서는 검토한 결정과 영향 및 장단점을 제시하고 명시적인 구현 승인을 기다린다.

조율할 때도 먼저 계약과 영향 경로를 살핀다. 미결 판단에 필요한 경우에만 `guide.js route`로 [구현 판단 기준](../plugins/emeth-discipline/references/implementation/workflow.md)과 선택한 전문 절차를 받아 의존하는 편집 전에 적용한다.
독립 역할이나 설계 확인 단계가 이미 필요하면 조율 지침도 함께 받는다. 그 외에는 `--defer-roles`로 조율 지침 본문만 미루고, 필요해질 때 배정 전에 [조율 지침](../plugins/emeth-discipline/references/workflow/independent-work.md)을 확인한다.
이미 주입된 스킬 본문이나 이 출력에 포함된 `workflow.md`를 따로 읽지 않는다.
출력 첫머리에 설치 루트를 한 번 표시한다. 파일 경로는 설치 루트 기준이고 본문 링크는 각 파일 기준이다. 호스트가 출력을 자르면 진행 전에 저장된 전체 출력을 읽는다. 저장본이 없으면 누락된 원문을 확인한다.
맞춤 작업은 코드 변경이 필요한 경우에만 연결된 코드 지침을 사용한다. 유형을 아직 모르면 유형 인자 없이 판단 기준을 받고 빠진 절차만 연결한다.

| 산출물 | 선택과 확인 근거 |
| --- | --- |
| 기능 개발 | [feature](../plugins/emeth-discipline/references/implementation/references/playbooks/feature.md): 요청한 상호작용의 인수 결과와 기존 보장에 영향을 줄 수 있는 실제 호출 경로의 변경 전후 비교 |
| 버그 수정 | [bug-fix](../plugins/emeth-discipline/references/implementation/references/playbooks/bug-fix.md): 원인을 판별한 실행 근거와 동일 조건의 실패 및 성공 출력 |
| 구조 변경 | [refactoring](../plugins/emeth-discipline/references/implementation/references/playbooks/refactoring.md): 동작 동등성과 구조 및 독자 부담의 변화 |
| 맞는 유형 없음 | `tailored`: 목표와 제약을 판별할 수 있는 간결한 맞춤 절차 |

유형과 규모를 따로 판단한다. 작은 맞춤 작업에는 단계 추적을 붙이지 않는다. 크거나 긴밀히 결합된 변경은 유형과 무관하게 [추적과 중간 검증](../plugins/emeth-discipline/references/implementation/references/large-change.md)을 **추가**한다. 예를 들어 `route refactoring --large`는 동등성 검증과 단계 추적을 함께 제공한다. `route feature bug-fix --coupled`는 두 절차와 결합 경계 검증을 조합한다.

서로 독립적인 조회는 묶고 앞선 결과가 필요한 판단은 순서대로 한다. 유효한 상태와 근거를 재사용하고 반복 조회보다 완료 알림을 우선한다. 작업 환경에서 확인한 명령과 파일 편집 방법을 재사용하고 실패한 방법은 바꿔 재시도한다.

총괄은 결정이나 승인을 기다리거나 선행 조건을 충족하지 못한 작업만 보류한다. 준비를 마치거나 승인을 받으면 허용된 구현, 검증과 전달을 바로 이어 간다.
재개할 때는 산출물 버전과 조건이 같은 근거를 재사용하고 미해결 의존성부터 처리한다.
총괄은 담당자의 성공 보고가 아니라 실제 사용 경로에서 확인한 통합 결과로 원래 요구사항과 필수 검증의 충족 여부를 판정한다.
코드와 테스트를 통합하고 1차 검증 결과를 확인한 뒤에만 두 검토 스킬을 읽는다. 변경 규모나 독립 검토자 배정 여부와 관계없이 [review](../plugins/emeth-discipline/skills/review/SKILL.md)의 [코드 감사](../plugins/emeth-discipline/skills/review/references/quality/references/code-audit.md)와 [architecture-audit](../plugins/emeth-discipline/skills/architecture-audit/SKILL.md)을 같은 통합본에 적용한다. 두 검토는 서로 병행할 수 있지만 구현과 병행하지 않는다.
독립 검토 결과를 재사용하되, 테스트가 놓칠 수 있는 요구사항 위반과 회귀, 불필요한 처리와 관례 이탈, 책임 분산과 변경 전파 중 빠진 부분은 총괄이 확인한다.
범위 안의 문제는 수정하고 같은 기준으로 다시 검토한 뒤 영향받는 검증을 반복한다.
완료를 알리기 전에 검토 지적을 해소하고 사용자가 요청한 커밋과 산출물이 실제로 있는지 확인한다. 남은 장애와 검증하지 못한 항목은 영향과 함께 알린다.
설계가 계속 대립할 때는 [challenge](../plugins/emeth-discipline/references/implementation/references/challenge.md)로 검토한다.

## 역할과 인계

총괄은 [독립 역할](../plugins/emeth-discipline/references/workflow/independent-work.md)마다 다른 담당자를 배정하고 요청 원문, 기준 시점의 사실과 담당 경로를 전달한다. 테스트 작성자와 구현 검토자의 대화는 총괄이 제안이나 해석을 정하기 전에 분기한다. 이력이 판단에 영향을 주거나 재개할 수 없으면 새 대화에서 시작한다. 설계 검토는 새 대화에 맡긴다.

1. **테스트 작성자**는 사례 선택이나 기대값에 구현자의 가정이 개입할 위험이 있으면 편집 전에 기존 동작과 요구사항만 보고 둘을 정한다. 계약과 근거로 둘 다 확정되면 총괄이 직접 검증한다. 실행할 테스트와 명령, 남은 가정을 전달한다. 별도로 요청한 재현이나 실행은 그대로 수행한다.
2. **총괄**은 첫 실행에서 원래 테스트 사례를 그대로 유지한다. 기능 요구가 기존 보장과 겹치면 두 해석을 구별할 사례를 정한다. 기존 근거가 없으면 첫 편집 전에 기존 프로그램의 공개 진입점에서 실행하고, 변경 후 같은 경로의 결과와 비교한다.
   필요한 근거를 확보하고 검토의 독립성을 지킬 수 있으면 범위가 넓고 비용이 큰 검사보다 중대한 결함을 드러낼 가능성이 큰 검사를 먼저 실행한다.
   해당 빌드와 변경 범위에 집중한 검사를 통과하고 검토의 선행 조건을 충족하면 통합본을 고정해 인계한다.
   비용이 큰 검사는 독립 검토에 필요하지 않고 예상되는 수정으로 결과가 무효가 될 때만 미룬다.
   준비 알림에 실제 테스트 경로, 고정된 통합본과 실행 근거의 위치, 검증에 성공한 명령과 작업 디렉터리, 필요한 환경 조건을 담는다. 파일 편집이 필요하면 해당 환경에서 확인한 편집 방법도 전달한다. 총괄의 진단은 붙이지 않는다.
   검토 중에는 통합본을 바꾸거나 검토자의 조사를 반복하지 않고, 같은 통합본에서 미루지 않은 나머지 필수 검사를 마친다.
3. **구현 검토자**는 미리 분기한 대화에서는 파일을 열지 않고 준비 알림까지 대기한다. 새 대화라면 준비된 뒤 시작한다.
   알림 후에는 먼저 테스트 본문과 검토 기준을 불러온다. 구현과 실행 결과를 보기 전에 테스트의 기대값을 요구사항과 기존 공개 계약에 비춰 판단한다.
   이어서 고정된 통합본에서 기존 검사가 놓칠 수 있는 동작을 확인한다. 요청에 다시 명시하지 않은 보장도 승인 없이 깨지면 회귀로 판정한다.
   회귀 테스트 경로를 배정받았다면 재현 가능한 반례를 그곳에 남긴다. 즉시 알려야 하는 장애 외에는 같은 규칙을 쓰는 다른 경로와 상태에서 확인한 문제까지 첫 판정에 모아 전달한다.

새 근거나 달라진 기대값으로 사례나 기대 결과를 독립적으로 다시 정해야 하면 총괄은 구현 후보를 공개하지 않고 테스트 작성자에게 다시 맡긴다.
총괄은 미룬 검사를 포함해 최종 통합본에서 필수 검사와 선택한 테스트를 실행하고 실제 산출물을 검증한다.
총괄은 검토에서 나온 중요 지적과 후속 검사에서 확인한 결함을 수정한 뒤 영향을 받는 검사와 검토자의 기존 회귀 사례를 다시 실행한다. 같은 규칙을 쓰는 다른 호출자의 기존 성공 사례도 함께 확인한다.
검토자가 재실행만으로 확인할 수 있다고 지정한 동작에 한해, 같은 검사가 수정 전 실패하고 수정 후 통과하면 해당 지적을 닫는다.
가정, 기대값이나 검사가 달라진 부분, 그 밖에 판단이 남은 부분과 필수 재검토 사항은 변경 내용과 새 근거를 모아 같은 검토자에게 돌려보낸다. 유효한 판정과 근거는 재사용한다.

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
node --test --test-concurrency=1 tests/skill-contracts.test.js tests/plugin-package.test.js tests/stage4-workflow.test.js
```

실제 모델의 작업 선택, 품질, 시간과 비용은 별도 실행으로 측정한다.
