# 호스트 훅과 실행 지침

컨테이너: CNT-002
책임 경계: 호스트별 지침 조합, 요청 원문 보존, 예산 훅, 완료 통지와 공용 설정 계약을 L2 개요와 분리한다.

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

참고: [DESIGN-0005](../../../.emeth/designs/DESIGN-0005-codex-hook-context/DESIGN.md), [작업 기록의 권한과 유지](CNT-002-records-memory.md#작업-기록의-권한과-유지), [사용자 공용 설정](#사용자-공용-설정).

## 요청 원문 보존과 예산 안내
<!-- am: {"id":"AM-3ec03ad5-cfe4-4b1c-b70c-cc8f32b4abc8","paths":["plugins/emeth-discipline/lib/request-source.js","plugins/emeth-discipline/hooks/lite-budget.js","plugins/emeth-discipline/hooks/codex-hooks.json","plugins/emeth-discipline/hooks/claude-hooks.json","plugins/emeth-discipline/skills/get-it-done/scripts/guide.js"],"terms":["원문 보존","get-it-done","예산 안내","lite-budget","lite_test_author","PostToolUse","토큰"]} -->

**confirmed/current**

Codex와 Claude Code의 `UserPromptSubmit` 훅은 `/emeth-discipline:get-it-done` 또는 `/emeth-discipline:design`(Codex `$` 별칭 포함)으로 시작하는 명시 호출의 원문을 플러그인 데이터 폴더의 `request-sources/` 아래에 보존한다.
원문 키는 Codex에서 `turn_id`, Claude Code에서 `prompt_id`를 사용한다. 짧은 호출(`$get-it-done`)이나 `Use`로 시작하는 문장은 감지 대상이 아니다.

`get-it-done/SKILL.md`는 모델이 스스로 셀 수 없는 숫자 토큰 목표 대신 완료 작업 재사용, 변경분 편집과 조회 결과 필터링 같은 행동 규칙을 제시한다.
실제 출력량 감시는 `PostToolUse` 훅(`hooks/lite-budget.js`)이 담당한다.
`get-it-done` 실행 중 세션 로그의 출력 토큰을 확인해 코디네이터 턴 **3,000토큰**, 독립 테스트 작성자(`lite_test_author`) **1,000토큰**에 도달할 때 각각 1회 정리 권고를 주입하며, 작업을 중단시키지 않는다.
Claude Code에서는 Agent 도구 `description`이 `lite_test_author`인 하위 작업을 같은 기준으로 식별한다.

참고: [요청 원문 처리](../../../plugins/emeth-discipline/lib/request-source.js), [예산 훅](../../../plugins/emeth-discipline/hooks/lite-budget.js), [get-it-done](../../../plugins/emeth-discipline/skills/get-it-done/SKILL.md).

## Codex 하위 작업의 완료 통지
<!-- am: {"id":"AM-14d4b323-1f71-48e4-9e73-5eacce038704","paths":["plugins/emeth-discipline/skills/rules/codex.md","plugins/emeth-discipline/skills/rules/codex-gpt-6.2.md","plugins/emeth-discipline/skills/rules/references/codex-subagent-completion.md","plugins/emeth-discipline/references/implementation/references/subagents.md"],"terms":["Codex 완료 통지","하위 작업","서브에이전트","별도 채팅","결과 회수","wait_threads","send_message_to_thread"]} -->

**confirmed/current**

Codex 서브에이전트는 호스트의 기본 완료 메커니즘으로 결과를 반환하고, 호출 대화는 호스트 기능으로 이를 수거한다.
별도 Codex 채팅에서 결과를 회수할 때는 작업자가 최종 응답에 결과, 산출물 경로 또는 차단 원인을 남기고, 요청 채팅이 `threadId`와 `hostId`로 `wait_threads`를 대기한 뒤 필요 시 `read_thread`로 확인한다.
`send_message_to_thread`는 사용자 승인 범위에서만 사용하며 대상 설정을 유지하기 위해 `model`과 `thinking` 인자를 생략한다.

Emeth 자체 완료 ID와 상태 저장 절차는 제거했고, 두 Codex 규칙 파일(`codex.md`, `codex-gpt-6.2.md`)이 같은 회수 절차를 참조한다.
참고: [결과 회수 절차](../../../plugins/emeth-discipline/skills/rules/references/codex-subagent-completion.md).

## 사용자 공용 설정
<!-- am: {"id":"AM-5f25c869-664d-4b06-a1b0-6a9f3fa96ace","paths":["plugins/emeth-discipline/lib/settings.js","plugins/emeth-discipline/skills/settings","plugins/emeth-discipline/skills/rules/references/language-ko.md"],"terms":["settings.json","사용자 설정","공용 설정","언어 설정","language ko","records","inbox"]} -->

**confirmed/current**

Codex와 Claude Code는 공용 `emeth/settings.json`을 공유한다.
`settings` 스킬은 `inbox`, `records`(`work-records` 별칭)와 `language`(`ko` 또는 `off`)를 조회하거나 변경하며, 세 항목의 기본값은 모두 비활성화다.
설정은 파일 잠금 안에서 읽고 수정한 뒤 임시 파일로 원자적 교체하며, `work-records`와 `language` 변경은 다음 세션이나 컨텍스트 재구성부터 적용된다.

`work-records`는 프로젝트 `.emeth/work-records.json`이 전역 설정보다 우선한다.
`status`와 변경 응답은 전역 `settings` 값과 현재 프로젝트의 `override`, 최종 `enabled`, `source`를 구분해 반환하며, 프로젝트 설정 오류가 있어도 성공한 전역 설정 변경은 보존한다.
공용 파일에 해당 키가 없으면 구 설정 파일(`emeth/work-records.json`, `emeth/dashboard/inbox.enabled`)을 읽기 호환으로 참조하되 삭제하지 않는다.

참고: [설정 명령](../../../plugins/emeth-discipline/skills/settings/SKILL.md), [설정 저장소](../../../plugins/emeth-discipline/lib/settings.js), [호스트 지침과 설정 전달](#호스트-지침과-설정-전달).
