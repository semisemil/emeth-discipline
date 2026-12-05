# 시스템 맥락

## 목적과 호스트 경계
<!-- am: {"id":"AM-5e26278a-07b6-4621-a08d-1859b66e87e8","paths":["README.md","docs/plugin-distribution.md","plugins/emeth-discipline/hooks","docs/host-validation.md","plugins/emeth-discipline/lib/host.js"],"terms":["호스트","시스템 경계","Codex","Claude Code","Mixdog"]} -->

**confirmed/current**

플러그인 내부 경로는 plugins/emeth-discipline/ 기준이다.

Emeth는 공통 지침, 설계·구현 절차, 기록 도구와 로컬 대시보드로 코딩 에이전트가 요청 범위를 지키고 확인한 근거로 보고하도록 돕는다. 설치 호스트가 지침과 스킬을 적용하고 모델과 Node.js 명령을 실행하며 도구·파일 접근 권한을 정한다.

| ID | 대상 | 역할 |
|---|---|---|
| PER-001 | 사용자 | 호스트에 변경 요청과 설계 결정을 전달하고 결과 확인. 브라우저 대시보드에서 등록 프로젝트 기록과 작업 수신함 조회 |
| SYS-001 | Emeth | 스킬, 훅, 프로젝트 기록 관리 제공 |
| EXT-001 | Codex | 플러그인과 훅을 읽고 에이전트·도구 실행 |
| EXT-002 | Claude Code | 같은 플러그인 원본의 Claude 매니페스트·훅 사용 |
| EXT-004 | Git | 아키텍처 대조용 커밋과 변경 제공 |
| EXT-005 | Graph Viewer | 연결된 환경에서 Emeth가 자료와 관계 의미를 정한 그래프 저장·표시. 도구가 없으면 답변에 Mermaid 흐름도 표시 |

지원 호스트는 Codex와 Claude Code다. 이전 EXT-003 Mixdog 연동의 훅·호스트 판별·검증 명령은 5366509의 배포본에서 제거됐다. [배포 경계](../../docs/plugin-distribution.md) · [호스트 검증](../../docs/host-validation.md) · [호스트 판별](../../plugins/emeth-discipline/lib/host.js)
