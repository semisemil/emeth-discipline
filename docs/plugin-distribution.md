# 플러그인 배포

플러그인 원본은 `plugins/emeth-discipline/`에서 직접 수정한다.
Codex, Claude Code, Antigravity는 모두 `plugins/emeth-discipline/`을 설치 대상으로 사용한다.
별도의 복사본이나 빌드 과정은 없다.

## 파일 위치

| 대상 | 위치 |
| --- | --- |
| 매니페스트 | 플러그인 폴더의 `.codex-plugin/plugin.json`, `.claude-plugin/plugin.json`, `.antigravity-plugin/plugin.json` |
| 실행 파일과 자원 | 플러그인 폴더의 `agents/`, `assets/`, `codex-skills/`, `dashboard/`, `hooks/`, `hooks.json`, `lib/`, `package.json`, `references/`, `skills/`, `writers/` |
| 마켓플레이스 목록 | 저장소 루트의 `.agents/plugins/marketplace.json`, `.claude-plugin/marketplace.json` |
| 사용자 안내, 개발 문서와 테스트 | 저장소 루트의 `README.md`, `docs/`, `scripts/`, `tests/` |

`AGENTS.md`, `CLAUDE.md`, `CONTEXT.md` 등 저장소 지침 파일은 플러그인 폴더에 두지 않는다.
플러그인 폴더의 `LICENSE`는 설치본에 제공하는 라이선스이다.

## 호스트 설정과 복구

`skills/setup/`은 명시 호출 전용이며 Codex, Claude Code와 실험용 Antigravity 설정을 관리한다.
Codex는 `codex.prompt`를 선택할 때만 사용자 `config.toml`의 최상위 `model_instructions_file`을 플러그인 캐시 밖의 `emeth/setup/managed/codex.md`에 연결한다.
모델별 기본 지침을 대체하며 Emeth Rules는 계속 플러그인 훅으로 전달한다.
원복하면 이전 참조를 복원하거나 새로 만든 키를 삭제한다.
이전 사용자 지침을 읽을 수 없거나 내용이 비어 있으면 현재 연결을 유지한다.
Codex의 [별도 프로필 파일](https://learn.chatgpt.com/docs/config-file/config-advanced#profiles)(`<이름>.config.toml`)과 이전 형식의 프로필 표는 변경하지 않는다.
이 설정들이 지침 파일을 계속 참조하거나 참조 여부를 확인할 수 없으면 파일을 보존한다.
보존 파일은 현재 선택과 별도로 경로와 해시를 기록한다.
사용자가 다시 선택하면 같은 호스트 루트에서 보존한 파일인지, 내용이 일치하는지, 다른 참조가 없는지 확인한다.
같은 Setup 저장소를 쓰는 다른 `CODEX_HOME`은 이 경로를 사용할 수 없다. 보존 파일이 삭제돼도 원래 홈의 프로필이 같은 경로를 참조할 수 있기 때문이다.

Claude Code는 `agents/`에서 기본 프로필(`emeth`)과 Glob과 Grep을 함께 제외한 프로필(`emeth-no-glob-grep`)을 읽는다.
이 네 정의는 Antigravity의 메인 및 하위 에이전트로 선택되지 않는다.
Antigravity는 선택 시에만 사용자 설정 루트에 별도 메인 에이전트를 추가하며, Paseo 연결은 선택 사항이다.

영구 상태와 수동 원복 안내는 플러그인 캐시 밖의 사용자 설정 디렉터리 `emeth/setup/`에 남는다.
복구 실행 파일이나 제거 훅을 설치하지 않는다.
[호스트 검증](host-validation.md)에서 설치와 실행 확인 범위를 구분한다.

## 수정과 배포

플러그인 원본을 수정하고 `npm test`로 검증한 뒤 커밋한다.
버전을 올릴 때는 플러그인 폴더에 있는 세 매니페스트를 함께 수정한다.
테스트는 같은 원본을 참조하며, 플러그인 폴더만 복사한 환경에서 훅, 문서 도구와 대시보드도 실행한다.

마켓플레이스 목록은 저장소 루트에서 유지하며 플러그인 배포본에 포함하지 않는다.
기존 설치도 마켓플레이스 갱신 후 같은 플러그인 이름으로 이 폴더를 사용한다.
