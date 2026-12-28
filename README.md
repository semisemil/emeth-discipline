# Emeth

**Codex, Claude Code, Antigravity용 개발 플러그인**

## ✨ 주요 기능

- **아이디어 구체화**: 아직 정리되지 않은 아이디어를 대화로 다듬어, 무엇을 만들고 어디까지 완성할지 정리합니다.
- **개발 목표를 완료까지 맡기기**: `get-it-done`에 개발 목표를 전달하면 설계와 구현, 테스트, 검토에서 발견한 문제의 수정까지 이어서 진행합니다.
- **독립 검증**: 구현자가 놓치기 쉬운 부분은 다른 에이전트가 요청 원문을 바탕으로 테스트를 작성하거나 결과를 검토합니다.
- **요구사항별 완료 확인**: 합의한 작업 범위와 완료 조건을 유지하고, 각 요구사항을 어떻게 충족했는지 확인 근거와 함께 보고합니다.
- **다음 대화로 이어지는 프로젝트 지식**: 프로젝트의 주요 결정과 제약을 문서로 관리하고 다음 대화에서도 연결해, 같은 배경을 반복해서 설명하는 일을 줄입니다.
- **여러 프로젝트를 모아 보는 대시보드**: 프로젝트별 설계 문서, 이슈와 진행 상태를 한곳에서 확인합니다.

## 📊 벤치마크

### SuperJSON

DeepSWE의 SuperJSON 과제에서 오류 스택 직렬화 기능을 구현했습니다.

- **None**: 플러그인 미사용
- **Core**: 플러그인 활성화, 명시적인 스킬 호출 없음
- **Workflow**: `get-it-done` 호출

표는 모델과 추론 수준별로 각 조건을 3회씩 실행한 평균입니다. 검사에 실패한 실행도 포함했습니다. 추가 진단 14개는 공식 점수에 합산하지 않습니다.

비용은 캐시 사용량을 반영한 API 환산 추정치입니다. Claude와 Gemini는 GPT와 측정 시점 및 환경이 다릅니다.

| 모델 | 조건 | 공식 외부 검사 | 추가 진단 | 시간(분:초) | 추정 비용 |
| --- | --- | ---: | ---: | ---: | ---: |
| **6.3 Astra Light** | None | 195.7/196 | 6.7/14 | 3:37 | $0.551 |
|  | Core | 195.7/196 | 8/14 | 3:27 | $0.569 |
|  | Workflow | 196/196 | 8/14 | 4:32 | $1.075 |
| **6.2 Astra Light** | None | 194.7/196 | 8.7/14 | 3:13 | $0.494 |
|  | Core | 194.7/196 | 9.3/14 | 3:42 | $0.639 |
|  | Workflow | 195.3/196 | 9.3/14 | 5:00 | $1.154 |
| **6.2 Sol medium** | None | 196/196 | 10.3/14 | 6:35 | $0.307 |
|  | Core | 196/196 | 10.7/14 | 6:55 | $0.312 |
|  | Workflow | 196/196 | 11.3/14 | 10:22 | $0.800 |
| **6.1 Terra high** | None | 196/196 | 5.3/14 | 2:44 | $0.056 |
|  | Core | 195.7/196 | 4.7/14 | 3:54 | $0.083 |
|  | Workflow | 195.7/196 | 5.7/14 | 6:12 | $0.226 |
| **6.1 Terra medium** | None | 196/196 | 5.3/14 | 2:56 | $0.067 |
|  | Core | 195.3/196 | 4/14 | 3:24 | $0.076 |
|  | Workflow | 195.7/196 | 6/14 | 5:32 | $0.227 |
| **6.1 Sol medium** | None | 196/196 | 4/14 | 5:53 | $0.294 |
|  | Core | 196/196 | 4.3/14 | 7:15 | $0.303 |
|  | Workflow | 195.3/196 | 7/14 | 11:38 | $0.759 |
| **6 Astra low** | None | 196/196 | 4.3/14 | 4:51 | $1.170 |
|  | Core | 196/196 | 4/14 | 5:29 | $1.366 |
|  | Workflow | 196/196 | 5.3/14 | 6:20 | $3.081 |
| **Opus 5.5 medium** | None | 195/196 | 6.3/14 | 5:39 | $1.372 |
|  | Core | 194.3/196 | 6.7/14 | 6:52 | $1.684 |
| **Sonnet 5.5 medium** | None | 195.3/196 | 6.3/14 | 4:00 | $0.574 |
|  | Core | 195.7/196 | 6.3/14 | 4:38 | $0.639 |
| **Gemini 4 Neon high** | None | 195/196 | 8.3/14 | 13:35 | 미환산 |
|  | Core | 195/196 | 8.7/14 | 12:40 | 미환산 |

[측정 조건과 회차별 결과](docs/benchmarks/README.md) / [SuperJSON 데이터](docs/benchmarks/superjson.json)

## 📦 설치

### Codex CLI에서 설치
```bash
codex plugin marketplace add semisemil/emeth-discipline
codex plugin add emeth-discipline@emeth-discipline
```

설치 후 Codex를 시작합니다.
```bash
codex
```

Codex가 열리면 다음 순서로 마무리합니다.

1. `/hooks`를 엽니다.
2. Emeth의 `SessionStart`, `SubagentStart`, `UserPromptSubmit` 훅을 확인하고 승인합니다.
3. 새 작업을 시작합니다.

대시보드 최초 등록에는 프로젝트 밖의 저장 폴더에 쓰기 권한이 필요합니다. [저장 위치와 권한 설정](#대시보드-저장-위치와-권한-설정)을 참고하세요.

### Claude Code에서 설치

Claude Code에서 마켓플레이스를 추가한 다음 플러그인을 설치합니다.

```text
/plugin marketplace add semisemil/emeth-discipline
/plugin install emeth-discipline@emeth-discipline
```

#### Claude Code에서 긴 대화 관리

Claude Code의 모듈 훅을 사용할 수 있으면 다음 두 기능이 기본으로 켜집니다.

- **적응형 압축**: Claude가 메인 대화의 사용량과 자동 압축 기준을 보고, 이전 맥락이 더 필요하지 않을 때 남길 내용을 정해 턴이 끝난 뒤 압축합니다. 진행 중인 일은 같은 대화에서 이어갑니다. 세부 정보가 아직 필요하면 모델 한도 안에서 자동 압축 시점을 늦추고, 다음 압축 후 원래 설정으로 돌아갑니다.
- **출력 접기**: Claude가 다음 판단에만 쓸 결과라면 기존 도구 호출에 `fold: true`를 지정합니다. 지원 모델에서는 해당 결과의 전문을 한 단계 동안 보여 주고, 이후에는 세션의 `tool-results` 폴더에서 원문을 다시 읽을 수 있는 경로를 남깁니다. 비교나 디버깅에 필요하거나 다시 쓸지 불분명하면 전문을 유지합니다.

Claude가 Bash, PowerShell, Glob, Grep에서 접기를 선택해도 실제 출력이 2,500자 이상일 때만 접습니다. 명령 이름으로 제한하지 않습니다. Claude에게는 신뢰할 수 있는 로컬 출력만 선택하고 외부 데이터, 일반 파일 읽기, 재사용할 결과는 제외하도록 안내합니다. 오류나 원문 저장에 실패한 출력은 그대로 둡니다.

접은 요청이 HTTP 400으로 거절되면 새 출력은 원문으로 다시 보냅니다. 재시도가 성공하면 해당 세션에서는 새로 접지 않습니다. 대화를 재개할 때는 접은 요청의 성공 기록과 원문이 모두 확인되는 결과만 다시 접습니다.

한 기능만 끄려면 Claude Code의 `settings.json`에 있는 `env`에 해당 항목만 추가한 뒤 새 세션을 시작하세요. 다시 켜려면 그 항목을 지웁니다.

```json
{
  "env": {
    "EMETH_ADAPTIVE_COMPACT": "off",
    "EMETH_OUTPUT_FOLD": "off"
  }
}
```

출력 접기에는 별도 도구 호출이나 승인이 필요하지 않습니다. 기존 도구의 권한은 그대로 적용됩니다.

적응형 압축을 사용하려면 터미널에서 요청이 표시될 때 `mcp__emeth-discipline__context`를 확인하고 허용하세요. 비대화형 실행에서는 `claude -p "작업 내용" --allowedTools mcp__emeth-discipline__context`처럼 이 도구를 허용할 수 있습니다.

### Antigravity에서 설치

Antigravity CLI에서 플러그인을 설치합니다.

```bash
agy plugin install https://github.com/semisemil/emeth-discipline/tree/main/plugins/emeth-discipline
```

로컬 저장소에서 바로 설치할 때는 `agy plugin install ./plugins/emeth-discipline`을 실행합니다.
설치와 활성화 상태는 `agy plugin list`로 확인할 수 있습니다.

### 호스트별 스킬 호출 방식

- **Codex와 Claude Code**: `/emeth-discipline:<스킬명>` 형식 또는 자연어로 요청합니다.
- **Antigravity**: `/emeth-discipline:` 접두사 없이 스킬 이름이나 자연어로 요청합니다. 명시적 호출 전용 스킬은 스킬 이름을 직접 적어 요청하세요.

## 🚀 빠르게 사용하기

Emeth Rules 지침은 새 세션에 훅으로 자동으로 주입됩니다.

### 작업 맡기기

원하는 작업을 평소처럼 요청하세요.
일반 작업은 `request`가 목적과 범위, 완료 기준을 정리합니다.
기능 추가는 인수 조건을 확인하고, 버그 수정은 같은 조건에서 수정 전후를 비교하며, 리팩터링은 기존 동작 유지와 구조 개선을 확인합니다.
여러 작업을 함께 요청하면 결과별로 필요한 절차를 조합합니다.
설명, 설계, 검토처럼 목적이 분명하면 해당 기능을 바로 사용합니다.

작업 범위가 명확하면 다시 묻지 않고 진행합니다. 여러 결과나 담당자 사이의 조율이 필요하면 `get-it-done`이 맡습니다.
코드를 변경한 뒤에는 `review`로 결함, 회귀, 불필요한 복잡성을 확인하고 `architecture-audit`으로 구조적 영향을 살핍니다.
범위 안의 문제는 수정한 뒤 다시 검증합니다.
지정한 절차와 필수 검증은 그대로 유지합니다.

```text
/emeth-discipline:get-it-done 파일 업로드 실패 원인을 찾아 수정하고 검증해 줘
```

조사나 설계만 필요하면 요청에 범위를 적으세요.

### 기존 프로젝트 파악하기
코드와 기존 문서를 바탕으로 프로젝트 구조와 주요 결정을 정리합니다.

```text
/emeth-discipline:architecture-memory-manage 기존 프로젝트의 구조와 주요 결정을 문서로 정리해 줘
```

### 코드 구조와 실행 흐름 보기

코드 구조와 실행 흐름을 관계도로 확인합니다.

```text
/emeth-discipline:explore 파일 저장 기능의 호출과 이벤트 흐름을 관계도로 보여 줘
```

### 원하는 결과와 개선 방향 찾기

“프로젝트 관리 앱을 만들어 줘”처럼 요청해도 됩니다.
목표를 정했더라도 세부 동작에 따라 결과가 달라질 수 있으면 `intent`가 질문마다 추천안과 그 이유, 다른 선택지를 함께 제시합니다.
앞서 내린 결정이 서로 맞는지도 확인합니다.

구조를 어디부터 개선할지 물으면 Emeth가 `architecture-audit`를 자동으로 선택할 수 있습니다.
기존 접근을 벗어나 다른 해법을 찾고 싶다면 `breakthrough`를 사용하세요.

```text
결제 수단 하나를 추가할 때마다 여러 기능을 고치는 이유와 개선 우선순위를 찾아줘
/emeth-discipline:breakthrough 알림을 더 보내는 대신 마감 누락을 줄일 다른 방향을 함께 찾아보자
```

`architecture-audit`는 처음 사용할 때 프로젝트에 맞는 설계 방향을 제안합니다.
저장에 동의하면 `.emeth/architecture.md`에 설계 원칙, 스타일, 우선순위와 제약을 기록하고 프로젝트 지침에서 참조합니다.
일반 코드 작성에도 이 방향을 적용합니다.
조회와 변경은 같은 스킬에 요청하세요.

### 호스트 전역 설정 선택과 원복

설치만으로는 호스트 설정이 바뀌지 않습니다.
`setup`을 직접 요청하면 원하는 호스트만 진단하고, 각 변경의 효과와 잃을 수 있는 기능, 적용 시점과 원복 방법을 보여 줍니다.
선택을 확정한 항목만 현재 사용자의 모든 프로젝트에 적용합니다.

```text
$emeth-discipline:setup Codex 시스템 프롬프트를 경량화해 줘
$emeth-discipline:setup Codex 적용 상태를 보여 줘
$emeth-discipline:setup Codex 시스템 프롬프트를 원래대로 돌려줘
/emeth-discipline:setup Claude Code에서 선택할 수 있는 항목을 보여 줘
/emeth-discipline:setup status
/emeth-discipline:setup restore Claude Code의 메인 에이전트를 원래대로 돌려줘
```

- **Codex**: 경량화를 선택하면 새 대화에서 모델별 기본 시스템 프롬프트 대신 짧은 공통 지침을 사용합니다. 도구, 권한과 Emeth Rules는 그대로입니다. 첫 요청이 짧아져도 캐시와 작업에 따라 비용이나 품질은 달라질 수 있습니다.
- **Claude Code**: 도구를 그대로 쓰는 기본 Emeth 메인 에이전트와 파일명 검색(Glob)과 본문 검색(Grep)을 함께 제외한 경량 프로필 중에서 선택할 수 있습니다. 내장 스킬의 노출 변경은 항목별로 선택합니다.
- **Antigravity**: 기본 공급자는 그대로 둡니다. 실험용 에이전트와 별도 Paseo 공급자를 선택하면 새 대화에서 사용할 수 있습니다. 일부 기본 도구와 명령이 보이지 않을 수 있습니다.

새 세션을 시작하면 신뢰된 시작 훅이 해당 호스트에서 선택한 항목만 유지합니다.
기존 대화에는 소급 적용되지 않습니다.
Setup CLI의 `applied-pending-session`은 설정 파일 반영만 확인했다는 뜻입니다.
실제 프롬프트에 새 지침이 적용됐는지는 해당 호스트의 새 세션에서 확인하세요.
직접 수정한 설정은 덮어쓰지 않습니다.

Codex에서 시작 훅 승인이 필요하면 `/hooks`에서 현재 설치본의 Emeth `SessionStart` 훅을 검토하세요.
원래 쓰던 지침 파일이 사라졌거나 비어 있으면 현재 연결을 유지합니다. 파일을 복구한 후 원복을 다시 요청하세요.
다른 프로필 때문에 보존한 지침 파일은 참조를 해제한 뒤 경량화를 다시 선택하면 변경 여부를 확인하고 재사용합니다.

삭제 전에는 `setup restore`로 원하는 항목 또는 호스트 전체를 원복하세요.
플러그인을 이미 삭제했다면 Windows의 `%APPDATA%/emeth/setup/recovery/`, 그 밖의 환경에서는 `$XDG_CONFIG_HOME/emeth/setup/recovery/`(기본 `~/.config/emeth/setup/recovery/`)에 있는 호스트별 안내를 따르세요.
설정 참조를 먼저 원복한 뒤 수정하지 않은 관리 파일만 정리합니다.

## 🧩 포함된 스킬

필요한 기능을 직접 호출하거나 자연어로 요청할 수 있습니다.
`breakthrough`는 직접 호출하거나 제안을 수락한 경우에만 실행합니다.
`sharpen`, `reflect`, `settings`, `setup`, `adaptive-reasoning`은 명시적으로 호출할 때만 사용합니다.

반복 실수 조사나 특정 사고의 재발 방지를 요청하면 `correct`가 원인과 대책을 제안합니다.
조사만 요청하면 제안으로 끝나며, 수정은 대책과 대상을 별도로 승인한 뒤 진행합니다.
단발성 버그 수정이나 단순 정정에는 이 절차가 붙지 않습니다.
스킬을 만들거나 개선하려는 요청에는 `make-skill`이 기존 명세부터 확인합니다.
새 스킬은 생략을 요청하지 않는 한 `SPEC.md`에 기대 동작을 먼저 적습니다.
기존 스킬을 사용해 달라는 요청만으로는 스킬을 수정하지 않습니다.

| 스킬 | 사용처 | 작업 |
| --- | --- | --- |
| `/emeth-discipline:request` | 일반 작업 접수 | 범위와 완료 기준을 정리하고 요청한 실행으로 연결 |
| `/emeth-discipline:intent` | 추상적인 목표나 미정인 동작 구체화 | 인터뷰로 원하는 결과를 구체화하고 결정과 근거 정리 |
| `/emeth-discipline:architecture-audit` | 구조적 불편 진단과 프로젝트 설계 방향 관리 | 문제의 심각성과 개선 가치를 구분해 후보와 우선순위 제시 |
| `/emeth-discipline:breakthrough` | 기존 접근으로 풀리지 않는 문제 | 전제와 해결 수단을 다시 살펴 사용자와 최종 방향 합의 |
| `/emeth-discipline:explore` | 코드 이해, 학습과 구조 파악 | 동작과 설계 이유 설명, 코드 및 아키텍처 관계도 |
| `/emeth-discipline:design` | 구조 설계와 개발 설계 문서 작업 | 아키텍처 협의, Design 작성과 수정 및 상태 확인 |
| `/emeth-discipline:review` | 요구사항, 설계, 구현, 문서와 UI 검토, 코드 단순화, 구조 리팩터링, 원본 동등 이식 | 검토만 요청하면 수정 없이 보고합니다. 단순화나 리팩터링은 직접 수정 후 기존 동작을, 이식은 원본과의 동등성을 검증합니다. |
| `/emeth-discipline:get-it-done` | 작업 전체를 맡길 때 | 요청에 맞는 절차 선택과 완료 조율 |
| `/emeth-discipline:architecture-memory` | 프로젝트 맥락 조회와 대화 중 기록 | 관련 문서 검색과 결정 기록 |
| `/emeth-discipline:architecture-memory-manage` | 아키텍처 문서 초기화, 갱신과 정리 | 기존 프로젝트 문서화, 커밋 반영, 검색하기 쉬운 문서 구성 |
| `/emeth-discipline:test-harness-builder` | 필요한 테스트 환경과 실제 테스트 구축 | E2E, 속성 기반, 차등 테스트를 선택해 재현 가능한 검증 환경 구성 |
| `/emeth-discipline:make-skill` | 스킬 제작과 수정 | 명세를 바탕으로 스킬을 만들고 대표 사례로 확인 |
| `/emeth-discipline:correct` | 반복 실수 조사나 특정 사건의 재발 방지 | 원인별 근거와 방지 수단을 제안하고 승인 후 적용 및 검증 |
| `/emeth-discipline:reflect` | 대화나 작업 경험을 바탕으로 스킬 개선 | 다음 실행에서 달라질 판단과 수정 위치를 제안하고 승인 후 반영 및 검증 |
| `/emeth-discipline:issue-ledger` | 버그와 후속 작업 기록 | 상태와 다음 조치를 담은 이슈 |
| `/emeth-discipline:setup` | Codex, Claude Code 또는 Antigravity의 전역 설정 관리 | 선택 항목 진단, 적용 상태 확인과 원복 |
| `/emeth-discipline:settings` | 설정 변경과 대시보드 이용 | 기록, 언어 설정과 대시보드 관리 |
| `/emeth-discipline:sharpen` | 전문 분야의 판단이 필요한 작업 | 전문가의 방법과 도구를 적용한 결과 |
| `/emeth-discipline:adaptive-reasoning` | 추론 강도 조절, Codex 전용 | 현재 모델에서 작업에 맞는 추론 강도 |

관계도는 Graph Viewer가 연결되어 있으면 그래프 탭에, 없으면 답변에 Mermaid로 표시합니다.

## 🗂️ 이슈 기록

**이슈 자동 등록과 관련 Design 자동 갱신은 기본 비활성화**입니다.
직접 요청한 기록 작업과 워크플로의 필수 문서 작업은 설정과 관계없이 수행합니다.

자동 기록은 다음 명령으로 켜고 끕니다.

```text
/emeth-discipline:settings records on
/emeth-discipline:settings records off
/emeth-discipline:settings status
```

프로젝트별 자동 기록 설정이 전역 설정보다 우선하며, 변경은 새 대화나 컨텍스트 재구성 시 반영됩니다.

```text
/emeth-discipline:issue-ledger
설정 파일 호환성 문제를 이슈로 등록해줘.
```

```text
/emeth-discipline:issue-ledger
PL-0012의 진행 상황과 확인 근거를 갱신해줘.
```

### 문서 저장 경로

기본 저장 위치는 다음과 같습니다.

| 문서 | 위치 |
| --- | --- |
| 아키텍처 | `docs/architecture/` |
| 개발 설계 | `.emeth/designs/` |
| 이슈 | `.emeth/issues/` |

아키텍처와 개발 설계를 다른 폴더에 저장하려면 프로젝트의 `.emeth/documents.json`에 경로를 지정하세요.

```json
{
  "schema_version": 1,
  "root": "D:/Obsidian/projects/my-project"
}
```

이 예시는 지정한 폴더 아래의 architecture/와 designs/에 각각 저장합니다.
각 폴더를 따로 정하려면 `root` 대신 `architecture`와 `designs`에 경로를 지정하세요.
상대 경로는 프로젝트 폴더를 기준으로 합니다.
기존 문서는 직접 옮긴 뒤 설정을 바꾸세요.

## 🏛️ 아키텍처 메모리

프로젝트 구조와 운영 제약, 주요 결정과 그 이유를 문서로 남겨 다음 작업에서 참고합니다.

첫 Design 저장 시 관련 맥락을 기록합니다.
기존 프로젝트 전체를 정리하려면 [아키텍처 문서 초기화](#기존-프로젝트-파악하기)를 요청하세요.
지정 위치의 관리형 매니페스트가 발행되면 대화에서 해당 문서를 자동으로 연결합니다.
기록이 활성화되어 있으면 Emeth는 구현 작업의 마지막 커밋 후 별도 확인 없이 변경 사항을 아키텍처 문서에 반영합니다.

## 🖥️ 통합 대시보드

여러 프로젝트의 작업 현황과 프로젝트 문서를 한곳에서 확인합니다.

다음 명령으로 대시보드를 열 수 있습니다.

```text
/emeth-discipline:settings dashboard open
```

이슈를 등록하거나 아키텍처 메모리를 초기화하면 프로젝트가 대시보드에 자동으로 등록됩니다.

### 대시보드 저장 위치와 권한 설정

대시보드 데이터와 전역 설정은 프로젝트 밖의 사용자별 공용 폴더에 저장합니다.

- **Windows**: `%APPDATA%\emeth\` (대시보드 상태는 `%APPDATA%\emeth\dashboard\`)
- **macOS / Linux**: `$XDG_CONFIG_HOME/emeth/` (미설정 시 `~/.config/emeth/`, 대시보드 상태는 `.../emeth/dashboard/`)

프로젝트 등록이나 설정 저장 중 권한 오류(`EPERM`, `EACCES`)가 발생하면 사용 중인 호스트에서 위 폴더에 대한 쓰기 권한을 허용한 뒤 다시 시도하세요.
Codex에서는 `config.toml`의 `[sandbox_workspace_write]` `writable_roots`에 해당 폴더를 추가하거나, 해당 명령 실행 시 쓰기 권한을 승인하면 됩니다.

## 라이선스

[MIT](LICENSE)
