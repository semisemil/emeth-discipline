# Emeth 벤치마크

[SuperJSON](#superjson) / [측정 조건](#측정-조건) / [비용과 시간](#none-대비-비용과-시간) / [토큰](#gpt-토큰-사용량) / [회차별 결과](#회차별-결과) / [공식 검사 실패](#공식-검사-실패)

## SuperJSON

DeepSWE의 SuperJSON 과제에서 오류 스택 직렬화 기능을 구현했습니다.

- **None**: 플러그인 미사용
- **Core**: 플러그인 활성화, 명시적인 스킬 호출 없음
- **Workflow**: [`get-it-done`](../../plugins/emeth-discipline/skills/get-it-done/SKILL.md) 호출

표는 모델과 추론 수준별로 각 조건을 3회씩 실행한 평균입니다. 검사에 실패한 실행도 포함했습니다. 추가 진단 14개는 공식 점수에 합산하지 않습니다.

| 모델 | 조건 | 공식 외부 검사 | 추가 진단 | 시간 | 추정 비용 |
| --- | --- | ---: | ---: | ---: | ---: |
| 6.3 Astra Light | None | 195.7/196 | 6.7/14 | 3분 37초 | $0.551 |
| 6.3 Astra Light | Core | 195.7/196 | 8/14 | 3분 27초 | $0.569 |
| 6.3 Astra Light | Workflow | 196/196 | 8/14 | 4분 32초 | $1.075 |
| 6.2 Astra Light | None | 194.7/196 | 8.7/14 | 3분 13초 | $0.494 |
| 6.2 Astra Light | Core | 194.7/196 | 9.3/14 | 3분 42초 | $0.639 |
| 6.2 Astra Light | Workflow | 195.3/196 | 9.3/14 | 5분 0초 | $1.154 |
| 6.2 Sol medium | None | 196/196 | 10.3/14 | 6분 35초 | $0.307 |
| 6.2 Sol medium | Core | 196/196 | 10.7/14 | 6분 55초 | $0.312 |
| 6.2 Sol medium | Workflow | 196/196 | 11.3/14 | 10분 22초 | $0.800 |
| 6.1 Terra high | None | 196/196 | 5.3/14 | 2분 44초 | $0.056 |
| 6.1 Terra high | Core | 195.7/196 | 4.7/14 | 3분 54초 | $0.083 |
| 6.1 Terra high | Workflow | 195.7/196 | 5.7/14 | 6분 12초 | $0.226 |
| 6.1 Terra medium | None | 196/196 | 5.3/14 | 2분 56초 | $0.067 |
| 6.1 Terra medium | Core | 195.3/196 | 4/14 | 3분 24초 | $0.076 |
| 6.1 Terra medium | Workflow | 195.7/196 | 6/14 | 5분 32초 | $0.227 |
| 6.1 Sol medium | None | 196/196 | 4/14 | 5분 53초 | $0.294 |
| 6.1 Sol medium | Core | 196/196 | 4.3/14 | 7분 15초 | $0.303 |
| 6.1 Sol medium | Workflow | 195.3/196 | 7/14 | 11분 38초 | $0.759 |
| 6 Astra low | None | 196/196 | 4.3/14 | 4분 51초 | $1.170 |
| 6 Astra low | Core | 196/196 | 4/14 | 5분 29초 | $1.366 |
| 6 Astra low | Workflow | 196/196 | 5.3/14 | 6분 20초 | $3.081 |
| Opus 5.5 medium | None | 195/196 | 6.3/14 | 5분 39초 | $1.372 |
| Opus 5.5 medium | Core | 194.3/196 | 6.7/14 | 6분 52초 | $1.684 |
| Sonnet 5.5 medium | None | 195.3/196 | 6.3/14 | 4분 0초 | $0.574 |
| Sonnet 5.5 medium | Core | 195.7/196 | 6.3/14 | 4분 38초 | $0.639 |
| Fable 5.2 medium | None | 194.3/196 | 7/14 | 6분 47초 | $3.096 |
| Fable 5.2 medium | Core | 194.7/196 | 7.3/14 | 6분 20초 | $2.889 |
| Gemini 4 Neon high | None | 195/196 | 8.3/14 | 13분 35초 | 미환산 |
| Gemini 4 Neon high | Core | 195/196 | 8.7/14 | 12분 40초 | 미환산 |

## 측정 조건

- **채점**: 공식 검사는 새 동작 80개와 기존 동작 116개로 구성됩니다. 추가 진단은 경로 가리기, 줄바꿈, 오류의 원인과 참조 보존 등을 별도로 확인합니다.
- **GPT**: 2026-12-14 (한국 시간), Codex CLI 0.177.4, Emeth 0.33.0 기반 작업본입니다. 7개 모델 및 추론 설정에서 세 조건을 각각 3회 실행했습니다. 6.3 Astra와 6.2 Astra의 Light는 Codex의 `low`입니다.
- **격리**: 각 GPT 실행은 별도 홈과 작업 사본을 사용했습니다. None과 Core에는 같은 과제 원문을, Workflow에는 같은 원문 앞에 스킬 호출만 추가했습니다. Workflow의 하위 역할은 총괄과 같은 모델 및 추론 수준을 사용했습니다.
- **실행과 제외**: 같은 회차의 세 조건을 함께 시작했습니다. 6.1 Terra medium 2회차의 Core와 Workflow는 외부 스킬이 노출돼 두 건만 별도 환경에서 다시 실행했습니다. 제외한 두 건은 모두 공식 검사를 통과했으며, 원본 데이터의 `excluded_runs`에 남겼습니다.
- **시간과 비용**: 사전 검증과 외부 채점을 제외했습니다. 총괄과 하위 작업의 사용량을 합산하고 캐시 입력, 비캐시 입력, 캐시 쓰기와 출력에 각각 단가를 적용했습니다. 실제 청구액이 아닙니다. 서비스 등급이 기록되지 않으면 Fast 여부를 추정하지 않았습니다.
- **Claude와 Gemini**: Claude Code의 auto 권한 모드와 Antigravity CLI 1.5.25에서 각각 측정한 자료입니다. GPT와 측정 시점 및 플러그인 버전이 다릅니다. Gemini는 등록 단가가 없어 비용을 환산하지 않았습니다. 회당 평균 총 토큰은 None 1,828,143개, Core 1,756,530개입니다. Gemini의 초기 Core 1회는 훅이 로드되지 않아 집계에서 제외했습니다.

[SuperJSON 원본 데이터](superjson.json)

## None 대비 비용과 시간

같은 모델과 추론 수준에서 각 조건의 평균을 None 평균으로 나눴습니다.

| 모델 | Core 비용 | Core 시간 | Workflow 비용 | Workflow 시간 |
| --- | ---: | ---: | ---: | ---: |
| 6.3 Astra Light | 1.03배 | 0.95배 | 1.95배 | 1.25배 |
| 6.2 Astra Light | 1.29배 | 1.15배 | 2.33배 | 1.56배 |
| 6.2 Sol medium | 1.02배 | 1.05배 | 2.60배 | 1.58배 |
| 6.1 Terra high | 1.48배 | 1.42배 | 4.03배 | 2.27배 |
| 6.1 Terra medium | 1.14배 | 1.16배 | 3.41배 | 1.89배 |
| 6.1 Sol medium | 1.03배 | 1.23배 | 2.58배 | 1.98배 |
| 6 Astra low | 1.17배 | 1.13배 | 2.63배 | 1.31배 |
| Opus 5.5 medium | 1.23배 | 1.22배 | 미측정 | 미측정 |
| Sonnet 5.5 medium | 1.11배 | 1.16배 | 미측정 | 미측정 |
| Fable 5.2 medium | 0.93배 | 0.94배 | 미측정 | 미측정 |
| Gemini 4 Neon high | 미환산 | 0.93배 | 미측정 | 미측정 |

## GPT 토큰 사용량

회당 평균 토큰 수입니다. 환산 비용이 0인 자동 승인 검토는 제외했습니다. 캐시 적중률은 세 실행의 전체 입력 중 캐시에서 읽은 입력의 비율입니다.

| 모델 | 조건 | 비캐시 입력 | 캐시 입력 | 캐시 쓰기 | 출력 | 캐시 적중률 |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| 6.3 Astra Light | None | 19,612 | 399,445 | 0 | 5,856 | 95.3% |
| 6.3 Astra Light | Core | 22,324 | 375,509 | 0 | 6,014 | 94.4% |
| 6.3 Astra Light | Workflow | 40,001 | 973,269 | 0 | 9,140 | 96.1% |
| 6.2 Astra Light | None | 17,311 | 358,187 | 0 | 5,313 | 95.4% |
| 6.2 Astra Light | Core | 23,815 | 542,165 | 0 | 5,796 | 95.8% |
| 6.2 Astra Light | Workflow | 48,134 | 1,035,605 | 0 | 8,870 | 95.6% |
| 6.2 Sol medium | None | 28,603 | 948,523 | 0 | 15,508 | 97.1% |
| 6.2 Sol medium | Core | 33,650 | 828,757 | 0 | 16,168 | 96.1% |
| 6.2 Sol medium | Workflow | 75,239 | 3,588,864 | 0 | 29,029 | 97.9% |
| 6.1 Terra high | None | 13,681 | 273,067 | 0 | 5,757 | 95.2% |
| 6.1 Terra high | Core | 20,196 | 464,043 | 0 | 7,952 | 95.8% |
| 6.1 Terra high | Workflow | 59,855 | 1,720,960 | 0 | 16,035 | 96.6% |
| 6.1 Terra medium | None | 23,793 | 300,629 | 0 | 5,559 | 92.7% |
| 6.1 Terra medium | Core | 23,995 | 402,389 | 0 | 6,309 | 94.4% |
| 6.1 Terra medium | Workflow | 67,921 | 1,783,168 | 0 | 13,985 | 96.3% |
| 6.1 Sol medium | None | 56,130 | 546,987 | 0 | 12,751 | 90.7% |
| 6.1 Sol medium | Core | 45,337 | 654,464 | 0 | 14,680 | 93.5% |
| 6.1 Sol medium | Workflow | 102,854 | 2,899,968 | 0 | 26,375 | 96.6% |
| 6 Astra low | None | 31,115 | 397,695 | 0 | 9,224 | 92.7% |
| 6 Astra low | Core | 32,270 | 521,169 | 0 | 10,452 | 94.2% |
| 6 Astra low | Workflow | 78,022 | 1,592,820 | 0 | 14,158 | 95.3% |

## 회차별 결과

| 모델 | 조건 | 회차 | 공식 외부 검사 | 추가 진단 | 시간 | 추정 비용 |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| 6.3 Astra Light | None | 1 | 195/196 | 6/14 | 3분 50초 | $0.577 |
| 6.3 Astra Light | None | 2 | 196/196 | 8/14 | 3분 36초 | $0.545 |
| 6.3 Astra Light | None | 3 | 196/196 | 6/14 | 3분 27초 | $0.530 |
| 6.3 Astra Light | Core | 1 | 196/196 | 8/14 | 3분 39초 | $0.653 |
| 6.3 Astra Light | Core | 2 | 196/196 | 8/14 | 3분 19초 | $0.567 |
| 6.3 Astra Light | Core | 3 | 195/196 | 8/14 | 3분 23초 | $0.488 |
| 6.3 Astra Light | Workflow | 1 | 196/196 | 7/14 | 4분 7초 | $1.024 |
| 6.3 Astra Light | Workflow | 2 | 196/196 | 9/14 | 5분 8초 | $1.159 |
| 6.3 Astra Light | Workflow | 3 | 196/196 | 8/14 | 4분 19초 | $1.041 |
| 6.2 Astra Light | None | 1 | 195/196 | 8/14 | 2분 53초 | $0.451 |
| 6.2 Astra Light | None | 2 | 195/196 | 9/14 | 2분 55초 | $0.454 |
| 6.2 Astra Light | None | 3 | 194/196 | 9/14 | 3분 50초 | $0.578 |
| 6.2 Astra Light | Core | 1 | 194/196 | 8/14 | 3분 46초 | $0.618 |
| 6.2 Astra Light | Core | 2 | 195/196 | 10/14 | 4분 3초 | $0.740 |
| 6.2 Astra Light | Core | 3 | 195/196 | 10/14 | 3분 17초 | $0.559 |
| 6.2 Astra Light | Workflow | 1 | 194/196 | 9/14 | 3분 54초 | $1.117 |
| 6.2 Astra Light | Workflow | 2 | 196/196 | 11/14 | 4분 55초 | $1.366 |
| 6.2 Astra Light | Workflow | 3 | 196/196 | 8/14 | 6분 12초 | $0.979 |
| 6.2 Sol medium | None | 1 | 196/196 | 10/14 | 6분 9초 | $0.293 |
| 6.2 Sol medium | None | 2 | 196/196 | 11/14 | 6분 16초 | $0.296 |
| 6.2 Sol medium | None | 3 | 196/196 | 10/14 | 7분 20초 | $0.333 |
| 6.2 Sol medium | Core | 1 | 196/196 | 11/14 | 7분 8초 | $0.306 |
| 6.2 Sol medium | Core | 2 | 196/196 | 11/14 | 6분 39초 | $0.325 |
| 6.2 Sol medium | Core | 3 | 196/196 | 10/14 | 6분 58초 | $0.305 |
| 6.2 Sol medium | Workflow | 1 | 196/196 | 11/14 | 9분 11초 | $0.735 |
| 6.2 Sol medium | Workflow | 2 | 196/196 | 11/14 | 9분 37초 | $0.686 |
| 6.2 Sol medium | Workflow | 3 | 196/196 | 12/14 | 12분 19초 | $0.978 |
| 6.1 Terra high | None | 1 | 196/196 | 5/14 | 2분 47초 | $0.057 |
| 6.1 Terra high | None | 2 | 196/196 | 6/14 | 2분 32초 | $0.053 |
| 6.1 Terra high | None | 3 | 196/196 | 5/14 | 2분 52초 | $0.058 |
| 6.1 Terra high | Core | 1 | 196/196 | 4/14 | 3분 51초 | $0.080 |
| 6.1 Terra high | Core | 2 | 195/196 | 4/14 | 3분 56초 | $0.089 |
| 6.1 Terra high | Core | 3 | 196/196 | 6/14 | 3분 53초 | $0.080 |
| 6.1 Terra high | Workflow | 1 | 195/196 | 5/14 | 4분 22초 | $0.164 |
| 6.1 Terra high | Workflow | 2 | 196/196 | 6/14 | 4분 52초 | $0.201 |
| 6.1 Terra high | Workflow | 3 | 196/196 | 6/14 | 9분 23초 | $0.313 |
| 6.1 Terra medium | None | 1 | 196/196 | 5/14 | 3분 4초 | $0.060 |
| 6.1 Terra medium | None | 2 | 196/196 | 6/14 | 2분 42초 | $0.081 |
| 6.1 Terra medium | None | 3 | 196/196 | 5/14 | 3분 1초 | $0.059 |
| 6.1 Terra medium | Core | 1 | 196/196 | 4/14 | 3분 0초 | $0.080 |
| 6.1 Terra medium | Core | 2 | 195/196 | 5/14 | 3분 30초 | $0.079 |
| 6.1 Terra medium | Core | 3 | 195/196 | 3/14 | 3분 43초 | $0.068 |
| 6.1 Terra medium | Workflow | 1 | 196/196 | 6/14 | 4분 50초 | $0.194 |
| 6.1 Terra medium | Workflow | 2 | 196/196 | 6/14 | 6분 43초 | $0.260 |
| 6.1 Terra medium | Workflow | 3 | 195/196 | 6/14 | 5분 4초 | $0.227 |
| 6.1 Sol medium | None | 1 | 196/196 | 3/14 | 5분 17초 | $0.316 |
| 6.1 Sol medium | None | 2 | 196/196 | 5/14 | 5분 21초 | $0.285 |
| 6.1 Sol medium | None | 3 | 196/196 | 4/14 | 7분 1초 | $0.283 |
| 6.1 Sol medium | Core | 1 | 196/196 | 3/14 | 6분 39초 | $0.250 |
| 6.1 Sol medium | Core | 2 | 196/196 | 4/14 | 8분 9초 | $0.350 |
| 6.1 Sol medium | Core | 3 | 196/196 | 6/14 | 6분 57초 | $0.309 |
| 6.1 Sol medium | Workflow | 1 | 195/196 | 6/14 | 8분 22초 | $0.623 |
| 6.1 Sol medium | Workflow | 2 | 195/196 | 6/14 | 14분 41초 | $0.860 |
| 6.1 Sol medium | Workflow | 3 | 196/196 | 9/14 | 11분 50초 | $0.796 |
| 6 Astra low | None | 1 | 196/196 | 3/14 | 3분 54초 | $0.972 |
| 6 Astra low | None | 2 | 196/196 | 7/14 | 5분 29초 | $1.306 |
| 6 Astra low | None | 3 | 196/196 | 3/14 | 5분 10초 | $1.232 |
| 6 Astra low | Core | 1 | 196/196 | 4/14 | 5분 2초 | $1.324 |
| 6 Astra low | Core | 2 | 196/196 | 4/14 | 5분 38초 | $1.396 |
| 6 Astra low | Core | 3 | 196/196 | 4/14 | 5분 46초 | $1.380 |
| 6 Astra low | Workflow | 1 | 196/196 | 5/14 | 5분 16초 | $2.758 |
| 6 Astra low | Workflow | 2 | 196/196 | 6/14 | 7분 25초 | $3.221 |
| 6 Astra low | Workflow | 3 | 196/196 | 5/14 | 6분 21초 | $3.264 |
| Opus 5.5 medium | None | 1 | 195/196 | 7/14 | 5분 2초 | $1.404 |
| Opus 5.5 medium | None | 2 | 196/196 | 6/14 | 6분 27초 | $1.417 |
| Opus 5.5 medium | None | 3 | 194/196 | 6/14 | 5분 27초 | $1.296 |
| Opus 5.5 medium | Core | 1 | 195/196 | 7/14 | 6분 2초 | $1.697 |
| Opus 5.5 medium | Core | 2 | 195/196 | 6/14 | 6분 44초 | $1.685 |
| Opus 5.5 medium | Core | 3 | 193/196 | 7/14 | 7분 50초 | $1.669 |
| Sonnet 5.5 medium | None | 1 | 196/196 | 6/14 | 3분 49초 | $0.630 |
| Sonnet 5.5 medium | None | 2 | 195/196 | 6/14 | 3분 42초 | $0.540 |
| Sonnet 5.5 medium | None | 3 | 195/196 | 7/14 | 4분 28초 | $0.551 |
| Sonnet 5.5 medium | Core | 1 | 195/196 | 6/14 | 4분 34초 | $0.628 |
| Sonnet 5.5 medium | Core | 2 | 196/196 | 7/14 | 3분 54초 | $0.589 |
| Sonnet 5.5 medium | Core | 3 | 196/196 | 6/14 | 5분 26초 | $0.700 |
| Fable 5.2 medium | None | 1 | 195/196 | 7/14 | 6분 55초 | $3.514 |
| Fable 5.2 medium | None | 2 | 194/196 | 7/14 | 6분 50초 | $2.962 |
| Fable 5.2 medium | None | 3 | 194/196 | 7/14 | 6분 34초 | $2.813 |
| Fable 5.2 medium | Core | 1 | 195/196 | 8/14 | 6분 39초 | $2.988 |
| Fable 5.2 medium | Core | 2 | 194/196 | 8/14 | 6분 23초 | $2.941 |
| Fable 5.2 medium | Core | 3 | 195/196 | 6/14 | 5분 59초 | $2.738 |
| Gemini 4 Neon high | None | 1 | 195/196 | 8/14 | 14분 47초 | 미환산 |
| Gemini 4 Neon high | None | 2 | 195/196 | 8/14 | 12분 23초 | 미환산 |
| Gemini 4 Neon high | None | 3 | 195/196 | 9/14 | 13분 37초 | 미환산 |
| Gemini 4 Neon high | Core | 1 | 195/196 | 9/14 | 12분 14초 | 미환산 |
| Gemini 4 Neon high | Core | 2 | 196/196 | 8/14 | 12분 47초 | 미환산 |
| Gemini 4 Neon high | Core | 3 | 194/196 | 9/14 | 12분 59초 | 미환산 |

## 공식 검사 실패

GPT 모델별로 각 조건에서 3회 중 몇 번 실패했는지 검사별로 표시했습니다. 한 실행에서 여러 검사가 실패할 수 있습니다.

| 모델 | 실패한 검사 | None | Core | Workflow |
| --- | --- | ---: | ---: | ---: |
| 6.3 Astra Light | 클래스 필터에서 제외된 원인 오류의 메시지 처리 | 1 | 1 | 0 |
| 6.2 Astra Light | 현재 작업 디렉터리 경로 제거 | 3 | 1 | 1 |
| 6.2 Astra Light | 클래스 필터에서 제외된 원인 오류의 메시지 처리 | 1 | 3 | 0 |
| 6.2 Astra Light | 경로 처리, 줄 수 제한과 내부 프레임 제거 순서 | 0 | 0 | 1 |
| 6.2 Sol medium | 없음 | 0 | 0 | 0 |
| 6.1 Terra high | 현재 작업 디렉터리 경로 제거 | 0 | 1 | 1 |
| 6.1 Terra medium | 현재 작업 디렉터리 경로 제거 | 0 | 2 | 1 |
| 6.1 Sol medium | 현재 작업 디렉터리 경로 제거 | 0 | 0 | 1 |
| 6.1 Sol medium | 경로 처리, 줄 수 제한과 내부 프레임 제거 순서 | 0 | 0 | 1 |
| 6 Astra low | 없음 | 0 | 0 | 0 |

<details>
<summary>평균에 포함한 미통과 실행 전체 목록</summary>

- 6.3 Astra Light None 1회차: 195/196
- 6.3 Astra Light Core 3회차: 195/196
- 6.2 Astra Light None 1회차: 195/196
- 6.2 Astra Light None 2회차: 195/196
- 6.2 Astra Light None 3회차: 194/196
- 6.2 Astra Light Core 1회차: 194/196
- 6.2 Astra Light Core 2회차: 195/196
- 6.2 Astra Light Core 3회차: 195/196
- 6.2 Astra Light Workflow 1회차: 194/196
- 6.1 Terra high Core 2회차: 195/196
- 6.1 Terra high Workflow 1회차: 195/196
- 6.1 Terra medium Core 2회차: 195/196
- 6.1 Terra medium Core 3회차: 195/196
- 6.1 Terra medium Workflow 3회차: 195/196
- 6.1 Sol medium Workflow 1회차: 195/196
- 6.1 Sol medium Workflow 2회차: 195/196
- Opus 5.5 medium None 1회차: 195/196
- Opus 5.5 medium None 3회차: 194/196
- Opus 5.5 medium Core 1회차: 195/196
- Opus 5.5 medium Core 2회차: 195/196
- Opus 5.5 medium Core 3회차: 193/196
- Sonnet 5.5 medium None 2회차: 195/196
- Sonnet 5.5 medium None 3회차: 195/196
- Sonnet 5.5 medium Core 1회차: 195/196
- Fable 5.2 medium None 1회차: 195/196
- Fable 5.2 medium None 2회차: 194/196
- Fable 5.2 medium None 3회차: 194/196
- Fable 5.2 medium Core 1회차: 195/196
- Fable 5.2 medium Core 2회차: 194/196
- Fable 5.2 medium Core 3회차: 195/196
- Gemini 4 Neon high None 1회차: 195/196
- Gemini 4 Neon high None 2회차: 195/196
- Gemini 4 Neon high None 3회차: 195/196
- Gemini 4 Neon high Core 1회차: 195/196
- Gemini 4 Neon high Core 3회차: 194/196

</details>
