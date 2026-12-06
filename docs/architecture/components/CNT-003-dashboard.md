# 로컬 대시보드와 작업 수신함

컨테이너: CNT-003
책임 경계: 대시보드 화면, 문서 보기 캐시, Pele 다이어그램과 공용 Inbox 저장소 계약을 L2 개요와 분리한다.

## 대시보드와 작업 수신함
<!-- am: {"id":"AM-9a745cfa-4717-4a09-b36b-9a5dc9dcddb2","paths":["plugins/emeth-discipline/dashboard","plugins/emeth-discipline/hooks/run.js","plugins/emeth-discipline/lib/design-documents.js"],"terms":["대시보드","Inbox","작업 수신함","Pele","SQLite","work-items.sqlite","settings inbox","Design 상세"]} -->

**confirmed/current**

`/`, `/dashboard`, `/architecture`는 공통 `dashboard.html`로 등록 프로젝트의 현황, Design 문서 묶음과 아키텍처 문서를 제공한다.
수신함 전용 화면은 제거됐지만 Inbox CLI, SQLite 저장소와 조회 및 상태 변경 API는 유지된다.
문서 보기는 아키텍처와 Design을 구분하고 제목, 경로와 본문 검색을 지원하며, Design 개요와 등록된 상세 문서 간 상대 링크 이동을 제공한다.
`project-index.js`는 단일 탐색 결과를 변경 서명, 감시 경로와 인덱스 파싱에 재사용하고 소스 변경 시 화면 캐시를 무효화한다.

```mermaid
flowchart LR
  Hook["호스트 훅"] -->|"기록 명령 안내"| Agent["작업 에이전트"]
  Agent -->|"기록 또는 갱신"| CLI["inbox.js CLI"]
  CLI -->|"작업 항목 저장"| DB[("work-items.sqlite")]
  DB -->|"등록 프로젝트 항목"| HTTP["Inbox HTTP API"]
  HTTP -->|"처리 상태 저장"| DB
```

| 소유자 | 책임 |
| --- | --- |
| `dashboard/inbox.js` | 프로젝트, 대화, 작업 ID 기준으로 `active`, `question`, `result` 항목을 공용 DB에 갱신한다. |
| `dashboard/server.js` | 등록된 프로젝트 항목만 조회하고 같은 Origin 요청으로 `open`, `later`, `done` 상태를 저장한다. |

공용 `inbox` 설정이 켜진 등록 프로젝트에서 `UserPromptSubmit` 훅이 기록 명령을 안내하며, DB는 공용 상태 폴더의 `emeth/dashboard/work-items.sqlite`다.
`inbox`와 `work-records`는 독립 설정(기본 꺼짐)이며 `inbox`를 꺼도 기존 항목과 처리 상태는 유지된다.
Mermaid 블록은 번들된 Pele와 `diagrams.js`로 렌더링하며 외부 링크와 이미지는 비활성화한다.
참고: [문서 보기](../../../plugins/emeth-discipline/dashboard/assets/app.js), [사용자 공용 설정](CNT-002-hooks-runtime.md#사용자-공용-설정).
