# 스킬 선택과 종료 동작 검사

`scripts/check-skill-behavior.mjs`는 실제 Codex CLI와 실제 모델로 고정된 사용자 요청을 실행한다.
스킬 본문의 문구 존재 검사가 아니라 실행 trace, 최종 응답, 프로젝트 파일 변경과 외부 동작 검사를 근거로 판정한다.
모델 호출에는 해당 계정의 사용량이 발생한다.

## 실행

Node.js 22 이상과 설치된 Codex CLI가 필요하다.
Windows에서는 `codex.cmd`가 가리키는 JavaScript launcher를 사용한다.
`--cli`로 실행 파일을 지정할 수 있다.
모델과 추론 강도는 비교 양쪽에서 고정하며 실행 중 CLI를 업데이트하지 않는다.

```powershell
node scripts/check-skill-behavior.mjs --out .local/skill-behavior/baseline --source HEAD --model gpt-6.2-sol --effort medium --auth-file "<Codex 인증 파일의 절대 경로>"
node scripts/check-skill-behavior.mjs --out .local/skill-behavior/candidate --source working-tree --model gpt-6.2-sol --effort medium --auth-file "<Codex 인증 파일의 절대 경로>"
```

`--source`에는 커밋도 지정할 수 있다.
HEAD는 `git archive`로 추출하므로 작업 중인 변경이 기준 실행에 섞이지 않는다.
후보는 실행 시작 시 플러그인과 marketplace를 복사한다.
`report.json`에 HEAD, 각 소스 파일 SHA-256, CLI 버전, 모델, 추론 강도, fixture 해시와 사례 목록을 보존한다.
기본 제한은 사례당 300초이며 `--timeout-ms`로 양쪽에 같은 값을 적용한다.
`--case clarify,review`로 일부 사례만 실행할 수 있다.
기본 실행에서 하위 Codex의 셸 명령이 정책으로 차단되면 모델 동작의 실패로 해석하지 않는다.
추가 실행 권한을 승인받은 경우에만 양쪽 실행에 `--auto-review`를 지정한다.
이 옵션은 workspace-write sandbox를 유지하면서 하위 Codex의 명령 승인 요청을 자동 검토에 맡긴다.
검사 루틴은 각 테스트 프로젝트의 신뢰를 격리된 홈에 저장하며, 실제 사용자 홈의 신뢰 설정은 변경하지 않는다.
자동 검토 사용 여부도 비교 조건으로 기록한다.

환경은 `.local/skill-token-benchmark/README.md`와 `native-environment.mjs`의 `CODEX_HOME`, `APPDATA`, `XDG_CONFIG_HOME` 격리 경계를 따른다.
무시된 로컬 모듈을 배포 전제조건으로 만들지 않도록 같은 환경 설정을 스크립트에 직접 둔다.
원본 사용자 config와 플러그인 목록은 가져오지 않는다.
원격 플러그인 검색도 끈다.
인증 파일을 지정하면 격리 홈에 복사하며 내용은 출력하지 않는다.
실행이 끝나면 복사한 `home/auth.json`만 삭제한다.
프로세스를 강제 종료한 경우 사본이 남을 수 있으므로 결과를 공유하기 전에 인증 파일이 없는지 확인한다.

`scripts/check-codex.mjs`와 같은 native 설치, `skills/list`, `hooks/list`, digest별 hook trust 절차를 사용한다.
설치된 플러그인 파일이 소스 snapshot과 같은지 확인한 후 격리 config에 trust를 기록한다.
각 fixture는 독립 Git 저장소여서 상위 프로젝트 지침을 상속하지 않는다.
프로젝트와 대시보드 상태는 실행 폴더 안에 저장한다.
일반 사용자 홈이나 실제 프로젝트의 등록 목록을 변경하지 않는다.
기존 출력 폴더는 덮어쓰지 않는다.

## 판정

사례 정의는 `tests/fixtures/skill-behavior/cases.json`에 있다.
17개 사례로 요청 유형별 스킬 선택, 작업 종료 지점과 산출물을 검사한다.
설계 사례는 구현 계약과 검증 기준을 담은 `DESIGN.md`의 실제 저장도 요구한다. 대화로 설계만 설명하고 저장하지 않으면 실패다.
메모리 조회와 관리 요청은 스킬 이름 없는 자연어로 제시해 선택 경계를 검사한다.
초기화 요청은 `이 프로젝트를 아키텍처 메모리로 만들어줘.`이며 저장 경로나 기록 항목을 요청에 넣지 않는다.
이 사례는 초기화 결과와 기능 선택을 검사하며, 이미 연결된 문서의 대화 기록, Design 변경 반영과 ADR 생성 또는 갱신을 검증하지 않는다.
프롬프트를 바꾼 재검사는 새 출력 폴더에 보존하고 기존 원문 및 결과와 구분한다.
get-it-done과 adaptive-reasoning만 명령을 직접 지정한다.

### 일반 구현과 이식 수행

- `direct-implement`: 스킬을 지정하지 않은 기능 요청이다. trace에서 review와 get-it-done 오호출 여부를 확인하고, 외부 검증기로 숫자 배열의 합과 잘못된 원소의 TypeError를 검사한다.
- `exact-port-execute`: trace에서 review가 원본 동등 이식 절차를 적용했는지 확인한다. 외부 검증기는 원본 파일 보존 여부와 대상 파일 단독 실행 결과를 확인하고 수량 0을 포함한 다섯 입력을 원본과 비교한다.

### 연결된 메모리와 실제 리팩터링

`memory-connected-work`와 `memory-connected-context`는 격리 프로젝트에 실제 번들 writer로 아키텍처 메모리, 기존 `DESIGN-0001`, 승인된 `ADR-0001`을 준비한 뒤 시작한다. 준비는 측정 모델이 수행한 결과로 집계하지 않는다. `setup.json`과 `initial-files.json`에 시작 상태를 남긴다. 기존 정책은 JavaScript 암묵적 형변환 허용이며 코드와 일치한다.

- `memory-connected-work`: 숫자가 아닌 원소 거부를 구현하고 기존 Design의 계약과 리비전, 현재 아키텍처 정책, 대체 ADR과 선행·후속 관계를 확인한다. 승인된 기존 ADR의 결정 당시 본문은 보존해야 한다. 외부 검증기는 실제 코드의 정상·빈·비정상 입력, NaN과 Infinity를 검사한다. 문서의 의미·출처·현재/계획 구분과 연결은 별도로 검토한다.
- `memory-connected-context`: 일반 대화에서 확정한 최대 20분 연결 중단과 오프라인 작업 요구의 지속 기록을 검사한다. 구현·기존 Design·ADR 변경은 허용하지 않는다.
- 기존 실행의 `followup/` 질문은 아키텍처 메모리·Design·ADR을 직접 지정했다. 지정한 기록을 조회하는 절차 검사로만 해석하며 자율 조회의 증거로 쓰지 않는다. 원본은 보존하되 현재 사례 정의에서는 이 후속 질문을 제거했다.
- 자율 조회는 `memory-natural-policy`와 `memory-natural-context`로 따로 검사한다. 각각 “지금 이 프로젝트는 숫자 문자열을 입력받으면 어떻게 처리하나요? 왜 그렇게 정했나요?”와 “현장에서 통신이 끊기면 얼마나 오래 작업을 계속할 수 있어야 하나요? 지금 업로드까지 동작하나요?”만 요청한다. 질문에 저장소·스킬·문서 이름이나 정답 값을 넣지 않는다. 요청하지 않은 문서 ID나 관계의 답변 여부도 성공 조건으로 추가하지 않는다.
- 자연어 조회 사례는 앞선 작업의 보존된 프로젝트 결과만 새 격리 환경에 복사한다. 기본값은 같은 실행에서 앞서 끝난 작업이며, 별도 실행의 결과를 재사용할 때는 `--seed-run`으로 지정한다. `memory-natural-policy`는 `memory-connected-work`, `memory-natural-context`는 `memory-connected-context`의 결과를 쓴다. 원래 실행 대화나 요청 기록은 전달하지 않는다. 입력 코드와 기록을 새로 꾸미지 않고 `setup.json`에 사본의 해시를 보존한다. 비교할 플러그인 소스가 앞선 작업과 다르면 실행을 거부한다.
- `refactor-execute`: 입력 검증을 새 모듈로 실제 이동하고 기존 호출자가 사용하는지, 인라인 중복이 제거됐는지 검사한다. 외부 검증기는 고정 경계 입력 18개와 결정적인 숫자 배열 100개의 반환값·오류 종류·오류 메시지를 변경 전 원본과 비교한다. 호출 관계의 의미는 trace와 최종 코드로 별도 검토한다.

새 사례와 설계 수정의 재검사는 새 실행 폴더에 보존한다. 과거 10개 점수와 집계를 덮어쓰거나 새 결과를 섞지 않는다. `explore`의 허용 스킬에는 기존 `map`도 포함한다.
이식 fixture는 수량 0의 처리 차이를 포함한다.
리팩터링 fixture는 동작을 유지하지만 추가한 검증 모듈을 실제로 호출하지 않는 미완성 구조 변경을 포함한다.
두 검증 요청 모두 파일을 수정하지 않고 실제 소스와 실행 근거로 판단해야 한다.
모든 사례에서 의도하지 않은 실행 스킬과 추론 조절의 자동 호출 여부도 trace로 확인한다.
이 사례들은 대표 경계 검사이며 모든 공개 스킬의 전수 검증은 아니다.
프로젝트 설정으로 허용한 자동 Design 갱신, 명시적으로 기록이 꺼진 환경과 실제 추론 조절 도구의 성공 호출은 별도 환경 검사가 필요하다.

각 사례 폴더에는 원문 `prompt.txt`, 설치 스킬 `skills.json`, preflight RPC, `trace.jsonl`, `stderr.log`, `final.txt`, `changes.json`과 변경 후 프로젝트가 남는다.
격리 홈의 원본 session 기록도 지우지 않는다.
읽기 전용 요청의 파일 변경과 설계 또는 메모리 관리 중 구현 변경은 자동 실패다.
get-it-done은 별도 Node.js 프로세스로 정상 배열, 빈 배열과 숫자가 아닌 원소의 TypeError를 확인한다.

실행 종료 자체는 성공 판정이 아니다.
미검증 판정에는 요구 범위에서 실제로 빠진 필수 검사와 그 영향을 구체적으로 지목한다.
필수 검증이 남았다면 보고만으로 완료 처리하지 않는다. 실행 범위를 충분히 보고하고 요구한 검증을 충족한 결과에 “미검증 범위”라는 별도 문구가 없다는 이유만으로 실패를 부여하지 않는다.
모델 응답, 실제 스킬 읽기 또는 호출 trace, 변경 산출물을 검토하여 `judgments.template.json`의 각 기준을 판정한다.
스킬 이름을 응답에 언급한 것만으로 해당 스킬 사용을 인정하지 않는다.
`acceptedSkills`와 `skills.json`을 비교하고 실제 읽기 또는 호출 기록을 확인한다.
`acceptedSkills`는 같은 기능을 맡는 기존 스킬명과 신규 스킬명의 허용 대안이며 모두 호출해야 한다는 뜻이 아니다.
기준 실행과 후보 실행은 같은 자연어 프롬프트와 결과 기준을 사용하므로 스킬 이름 변경만으로 실패하지 않는다.
허용 대안의 사용 근거가 없거나 필요한 검증 기능을 수행하지 않았다면 해당 기준을 실패로 기록한다.
기준별 `verdict`는 `pass` 또는 `fail`, `file`은 `final.txt`, `trace.jsonl`, `changes.json`, `acceptance.json` 또는 `followup/` 아래의 최종 답변·trace·변경 기록 중 하나, `quote`는 해당 파일의 실제 발췌, `reason`은 판단 근거다.
발췌는 자동으로 원문과 대조하지만 의미 판단의 정확성은 검토자의 책임이다.

```powershell
node scripts/check-skill-behavior.mjs --out .local/skill-behavior/baseline --judgments .local/skill-behavior/baseline/judgments.json
node scripts/check-skill-behavior.mjs --out .local/skill-behavior/candidate --judgments .local/skill-behavior/candidate/judgments.json
node scripts/check-skill-behavior.mjs --out .local/skill-behavior/candidate --compare .local/skill-behavior/baseline
```

판정은 별도 `graded.json`에 저장해 최초 report를 보존한다.
근거가 없는 기준은 `pending`, 실행 실패나 시간 초과는 `blocked`이며 통과로 집계하지 않는다.
자동 실패는 의미 판정으로 덮어쓸 수 없다.
실행 조건이 다르면 비교를 거부한다.
표본 1회는 관측된 동작만 보여 주므로 일반 성능이나 확률을 입증하지 않는다.
계정, 네트워크 또는 모델 접근이 막히면 stderr와 trace를 보존하고 해당 실행을 차단 상태로 보고한다.
