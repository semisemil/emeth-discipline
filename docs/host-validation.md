# 호스트 검증

## 전역 Setup

`tests/stage4-*.test.js`는 임시 사용자 홈에서 세 호스트의 설치 기본값을 검사한다.
전역 Setup의 검색, 적용과 원복 대상은 Codex, Claude Code와 실험용 Antigravity다.
`inspect --host codex`는 현재 버전의 설치본, 사용자 설정과 Rules 시작 훅을 정적으로 확인하고 경량 시스템 프롬프트(`codex.prompt`)만 제안한다.
Codex는 기존 대화 재개 시 이전 지침을 유지할 수 있고 프로필이나 호출자가 기본 지침을 지정할 수 있다.
파일 반영과 실제 적용을 구분한다. 새 대화에서 실제로 전송된 기본 지침의 앞뒤 공백을 제거한 UTF-8 SHA-256을 진단의 `bodyHash`와 대조한다.
Emeth Rules는 기본 지침에 포함된 제목과 혼동하지 않도록 별도 개발자 메시지에서 Rules 전용 표식과 본문을 함께 확인한다.

Codex의 `hooksTrusted: recorded`는 현재 Rules 시작 명령과 설치본에 대한 사용자 승인 기록이 일치한다는 뜻이다. 실제 실행 증거는 아니다.
명령과 설치본을 따로 대조한다. 구형 기록은 Codex가 이미 남긴 설치본 기준이 있을 때만 사용한다.
Setup은 [훅 승인](https://developers.openai.com/codex/hooks#review-and-trust-hooks)을 대신하지 않는다.
Codex 호환성을 검증할 때는 격리 홈에서 `hooks/list`의 해당 항목과 진단을 비교한다. 승인 전, 승인 후, 설치본 변경 후, 승인 철회 후 원복을 구분한다.
Codex 0.180.0에서 확인한 여러 줄 인라인 표와 마지막 쉼표를 포함해 TOML 1.1 설정의 비대상 바이트가 유지돼야 한다.

정적 진단은 호스트를 실행하지 않는다.
Setup은 설치본의 Rules 시작 코드를 실행하는 대신 플러그인 기준 `lib/setup/hosts/rules-integrity.json`에 기록한 SHA-256 해시와 대조한다.
시작 코드나 필수 의존성이 바뀌면 검토한 모듈 목록과 파일 해시를 함께 갱신하고 세 호스트의 시작 훅을 다시 검증한다.
계획 승인 후 시작 코드나 Rules 본문이 달라지면 기존 승인으로 적용하지 않는다.

검사할 네이티브 실행 파일의 절대 경로를 아래 환경 변수로 지정하면 해당 검사가 추가된다.

| 환경 변수 | 외부 모델 없이 확인하는 범위 | 별도 확인이 필요한 범위 |
| --- | --- | --- |
| `EMETH_STAGE4_CLAUDE_BINARY` | 로컬 마켓플레이스 설치, 내장 에이전트 네 개 등록과 형식 확인 | 계정 실행, 미선택 세션의 실제 노출 비용, Paseo SDK 우선순위 |
| `EMETH_STAGE4_AGY_BINARY` | 격리된 플러그인 인벤토리, 실험용 전역 에이전트의 설치 전후와 원복 후 목록, Claude 프로필 비노출 | 실제 Paseo 재시작, 기본 및 실험 공급자의 새 대화, 재개, 취소, 권한, 명령 목록과 스킬 첨부 |

```powershell
$stage = Get-ChildItem tests -File -Filter 'stage4-*.test.js' | Select-Object -ExpandProperty FullName
node --test --test-concurrency=1 @stage
```

각 호스트의 실제 훅 진입점에서 주 대화 지침을 측정한다.
Git 체크포인트 이후 변경이 있는 프로젝트에서 시작 지침은 8,000바이트 이하, 83바이트 경로 기준 작업 기록 안내는 800자 이하다.
Codex는 Rules와 작업 기록을 별도 콜백으로 전달하고, Claude Code와 Antigravity는 작업 기록 안내를 시작 지침에 포함한다.
설정 기록과 실제 새 세션 확인을 구분한다.
Antigravity의 실험 공급자는 기본 공급자를 바꾸지 않으며 CLI 목록만으로 대화 동작을 확인했다고 판정하지 않는다.

## Codex 설치와 실행

검증 대상은 같은 `plugins/emeth-discipline/` 원본과 설치본이다.
스킬 등록, 훅에서 전달한 지침, 작업 요청, 대시보드 실행을 Codex의 실제 로더와 실행 경로에서 확인한다.
외부 모델 경계에는 결정적인 모의 응답을 사용하므로 계정이나 API 비용이 필요하지 않다.

| 검사 | 확인 내용 |
| --- | --- |
| 설치와 스킬 등록 | 실제 CLI로 로컬 마켓플레이스 설치, app-server의 등록 목록과 패키지의 전체 스킬 목록 대조 |
| 지침 전달 | 정상 해시 승인 후 실제 턴의 모델 요청에 전체 공통 규칙, 번호 안내와 선택한 스킬 본문 포함 |
| 프로젝트 설계 지침 | 일반 코드 변경을 요청하는 새 대화에 `AGENTS.md`의 참조가 전달되고, 설정 본문은 주입되지 않으며 공통 규칙은 유지되는지 확인 |
| worker 요청 | 공통 테스트에서 구현 요청의 Design, 모델, 추론과 프로젝트 설정 확인 |
| 대시보드 | 실제 Codex SessionStart 후 서버 중지 상태 확인, 명시적 열기로 시작 후 상태 API 및 홈, 작업 현황, 아키텍처 주소의 HTTP 응답 확인 |
| 호출 제한 | CLI가 등록한 훅 5개(4개 이벤트)와 초기 미승인 상태 확인 |

### 실행

저장소 루트에서 공통 회귀 테스트를 실행한다.
테스트 전용 XDG 디렉터리로 상태를 분리한다.
고정 포트 검사에는 비어 있는 `127.0.0.1:43127`이 필요하다.

```bash
task_config=$(mktemp -d /tmp/emeth-test-config.XXXXXX)
trap 'rm -rf "$task_config"' EXIT
XDG_CONFIG_HOME="$task_config" npm test
```

Codex CLI가 설치된 환경에서 native 검증을 실행한다.
CLI 경로를 인자로 줄 수도 있다.
Windows에서 인자가 없으면 PATH에 있는 `codex.cmd`가 실행하는 npm 패키지의 `bin/codex.js`를 현재 Node로 실행한다.

```bash
node scripts/check-codex.mjs
```

`--probe-workflow-entry`를 추가하면 `get-it-done`의 호출 형식별로 설치된 스킬 전문이 모의 서버에 전달되는지 검사한다.
훅이 받은 입력과 요청 원문 저장 여부는 스킬 전달 결과와 구분해서 출력한다.

검사는 임시 Codex 설정에서 플러그인을 설치한다.
설치 파일을 원본과 비교하고, 등록된 command 훅을 확인한 뒤 그 훅의 현재 해시에 대해서만 정상 trust 설정을 저장한다.
훅 승인이나 sandbox를 우회하는 옵션은 사용하지 않는다.
app-server의 실제 턴을 로컬 Responses 모의 서버에 연결해 전달된 요청을 검사한다.
사용자의 Codex 설정과 인증 파일은 변경하지 않는다.
검사는 임시 등록 정보, 설정과 상태를 사용하고 자신이 시작한 대시보드를 종료한다.

### 확인 범위

Windows에서 Codex CLI 0.178.0으로 설치, 훅과 새 대화의 프로젝트 지침 전달을 확인했다.
실제 외부 모델의 스킬 선택, 참조 파일 조회와 작업 완료 동작은 이 검사로 검증하지 않는다.
