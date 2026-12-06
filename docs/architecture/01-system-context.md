# 시스템 맥락

플러그인 내부 경로는 `plugins/emeth-discipline/` 기준이다.

## 목적과 호스트 경계
<!-- am: {"id":"AM-5e26278a-07b6-4621-a08d-1859b66e87e8","paths":["README.md","docs/plugin-distribution.md","docs/host-validation.md","plugins/emeth-discipline/hooks","plugins/emeth-discipline/lib/host.js"],"terms":["호스트","시스템 경계","Codex","Claude Code","Mixdog"]} -->

**confirmed/current**

Emeth는 코딩 에이전트가 요청 범위를 지키고 직접 확인한 근거로만 완료를 보고하도록 돕는 개발 플러그인이다.
공통 지침 주입, 설계와 구현 절차, 프로젝트 기록 도구, 로컬 대시보드를 제공한다.
실제 모델 실행, Node.js 명령 호출과 파일 접근 권한은 설치 호스트가 제어한다.

| ID | 대상 | 역할 |
| --- | --- | --- |
| PER-001 | 사용자 | 호스트에 작업 요청과 설계 결정을 전달하고 결과를 검토한다. 대시보드에서 등록 프로젝트의 기록과 문서를 조회한다. |
| SYS-001 | Emeth | 스킬, 훅, 기록 CLI와 로컬 대시보드를 제공한다. |
| EXT-001 | Codex | 플러그인 매니페스트와 훅을 로드하고 에이전트와 도구를 실행한다. |
| EXT-002 | Claude Code | 같은 플러그인 원본에서 Claude 전용 매니페스트와 훅을 실행한다. |
| EXT-004 | Git | 아키텍처 대조용 커밋과 변경 이력을 제공한다. |
| EXT-005 | Graph Viewer | 연결된 환경에서 Emeth가 구성한 그래프를 저장하고 표시한다. 미연결 환경에서는 답변에 Mermaid를 출력한다. |

현재 지원 호스트는 Codex와 Claude Code다. 이전 EXT-003 Mixdog 연동(훅, 호스트 판별, 검증 명령)은 배포본에서 제거됐다.
참고: [배포 경계](../../docs/plugin-distribution.md), [호스트 검증](../../docs/host-validation.md), [호스트 판별](../../plugins/emeth-discipline/lib/host.js).
