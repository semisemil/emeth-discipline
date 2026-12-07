# Emeth 벤치마크

DeepSWE 벤치마크 과제 1종 — 플러그인 적용 조건별 품질, 시간, 비용 비교

- **None**: 플러그인 미사용
- **Core**: 플러그인 활성화, 명시적인 스킬 호출 없음
- **Workflow**: [`get-it-done`](../../plugins/emeth-discipline/skills/get-it-done/SKILL.md) 호출

| 모델 | 조건 | 공식 외부 검사 | 추가 진단 | 시간 | 비교용 추정 비용 |
| --- | --- | ---: | ---: | ---: | ---: |
| 6.2 Astra Light | None | 195.3/196 | 8.7/14 | 4분 29초 | $0.658 |
| 6.2 Astra Light | Core | 195/196 | 10/14 | 4분 11초 | $0.685 |
| 6.2 Astra Light | Workflow | 195/196 | 10/14 | 7분 19초 | $1.756 |
| 6.2 Sol medium | None | 195.7/196 | 10.3/14 | 7분 42초 | $0.412 |
| 6.2 Sol medium | Core | 196/196 | 11/14 | 8분 11초 | $0.374 |
| 6.2 Sol medium | Workflow | 195.3/196 | 10.7/14 | 10분 54초 | $0.819 |
| 6.1 Terra high | None | 195/196 | 4.3/14 | 3분 43초 | $0.101 |
| 6.1 Terra high | Core | 195.7/196 | 4.7/14 | 3분 19초 | $0.086 |
| 6.1 Terra medium | None | 191.7/196 | 4/14 | 2분 41초 | $0.076 |
| 6.1 Terra medium | Core | 195.3/196 | 3.7/14 | 3분 5초 | $0.075 |
| 6.1 Terra medium | Workflow | 195/196 | 5/14 | 4분 39초 | $0.165 |
| Opus 5.5 medium | None | 195/196 | 6.3/14 | 5분 39초 | $1.372 |
| Opus 5.5 medium | Core | 194.3/196 | 6.7/14 | 6분 52초 | $1.684 |
| Sonnet 5.5 medium | None | 195.3/196 | 6.3/14 | 4분 0초 | $0.574 |
| Sonnet 5.5 medium | Core | 195.7/196 | 6.3/14 | 4분 38초 | $0.639 |
| Fable 5.2 medium | None | 194.3/196 | 7/14 | 6분 47초 | $3.096 |
| Fable 5.2 medium | Core | 194.7/196 | 7.3/14 | 6분 20초 | $2.889 |
| Gemini 4 Neon high | None | 195/196 | 8.3/14 | 13분 35초 | 미환산 |
| Gemini 4 Neon high | Core | 195/196 | 8.7/14 | 12분 40초 | 미환산 |
| 6 Astra low | None | 196/196 | 4.3/14 | 4분 38초 | $1.110 |
| 6 Astra low | Core | 196/196 | 4/14 | 4분 56초 | $1.276 |
| 6.1 Sol medium | None | 195.7/196 | 4/14 | 6분 20초 | $0.272 |
| 6.1 Sol medium | Core | 195/196 | 7.7/14 | 6분 46초 | $0.364 |

수치는 조건별 3회 평균이며, 6.1 Terra medium의 Workflow는 기존 1회 측정값입니다. 검사에 실패한 실행도 포함합니다.

## 측정 조건

메인 README와 같은 기준으로, 6.2 Astra Light, 6.2 Sol medium, 6.1 Terra medium의 Core는 2026-11-29 재측정 3회 평균을 사용합니다.
아래 평균, 배율, 회차별 결과와 실패 목록에 모두 같은 실행을 적용했습니다.
원본 JSON의 `core_remeasurement.groups`에 해당 실행이 있으며, `groups`의 이전 Core 실행은 과거 기록으로 보존합니다.
메인 README에 없는 모델의 표는 기존 측정값입니다.
Core 재측정은 Codex CLI 0.172.0과 플러그인 0.29.2에서 수행했습니다.
조건별 측정 시점과 플러그인 버전이 다르므로, 현재 버전의 통제된 동시 비교로 해석하지 않습니다.

같은 기준 코드와 과제 원문을 사용했습니다.
GPT는 Codex에서, Claude는 Claude Code의 auto 권한 모드에서, Gemini는 Antigravity CLI 1.5.25의 격리 환경에서 실행했습니다.
None과 Core의 사용자 입력은 동일하며, Workflow는 입력 앞에 해당 스킬 호출을 붙였습니다.
Workflow의 하위 역할은 부모와 같은 모델과 추론 수준으로 고정했습니다.
6.2 Astra의 Light는 Codex의 `low` 설정입니다.
Gemini 4 Neon high는 단가표가 등록되지 않아 비용을 미환산으로 남겼으며(평균 총 토큰 None 1,828,143 · Core 1,756,530, 0.96배), 초기 Core 1회(`core-1`)는 ESM 프로젝트에서 훅이 로드되지 않아 무효 처리해 제외하고 [원본 데이터](superjson.json)에 별도로 기록했습니다.
2026-11-03 측정에서 설정이 달랐던 6회는 비교표에서 제외하고 [원본 데이터](superjson.json)에 별도로 기록했습니다.
사전 검증과 외부 채점은 측정 시간과 비용에서 제외했습니다.
비용은 부모와 하위 작업의 사용량을 합산한 API 단가 기준 추정치이며, 실제 청구액이 아닙니다.

[원본 데이터](superjson.json)

## None 대비 증가 배율

| 모델 | Core 비용 | Core 시간 |
| --- | ---: | ---: |
| 6.2 Astra Light | 1.04배 | 0.93배 |
| 6.2 Sol medium | 0.91배 | 1.06배 |
| 6.1 Terra high | 0.86배 | 0.89배 |
| 6.1 Terra medium | 1.00배 | 1.15배 |
| Opus 5.5 medium | 1.23배 | 1.22배 |
| Sonnet 5.5 medium | 1.11배 | 1.16배 |
| Fable 5.2 medium | 0.93배 | 0.94배 |
| Gemini 4 Neon high | 미환산 | 0.93배 |
| 6 Astra low | 1.15배 | 1.07배 |
| 6.1 Sol medium | 1.34배 | 1.07배 |

각 배율은 조건별 평균을 같은 모델과 추론 수준의 None 평균으로 나눈 값입니다.

## Workflow 비용과 시간 비교

| 모델 | None 대비 비용 | None 대비 시간 |
| --- | ---: | ---: |
| 6.2 Astra Light | 2.67배 | 1.63배 |
| 6.2 Sol medium | 1.99배 | 1.42배 |
| 6.1 Terra medium | 2.18배 | 1.73배 |

각 배율은 Workflow 측정값을 같은 모델과 추론 수준의 비교 조건 평균으로 나눈 값입니다. 반복 횟수는 위의 측정값 설명과 같습니다.

## 회차별 결과

| 모델 | 조건 | 회차 | 공식 외부 검사 | 추가 진단 | 시간 | 비교용 추정 비용 |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| 6.2 Astra Light | None | 1 | 195/196 | 9/14 | 4분 33초 | $0.700 |
| 6.2 Astra Light | None | 2 | 195/196 | 9/14 | 5분 5초 | $0.624 |
| 6.2 Astra Light | None | 3 | 196/196 | 8/14 | 3분 49초 | $0.651 |
| 6.2 Astra Light | Core | 1 | 195/196 | 10/14 | 5분 10초 | $0.799 |
| 6.2 Astra Light | Core | 2 | 195/196 | 11/14 | 3분 45초 | $0.591 |
| 6.2 Astra Light | Core | 3 | 195/196 | 9/14 | 3분 38초 | $0.664 |
| 6.2 Astra Light | Workflow | 1 | 194/196 | 10/14 | 8분 23초 | $2.058 |
| 6.2 Astra Light | Workflow | 2 | 196/196 | 10/14 | 6분 40초 | $1.618 |
| 6.2 Astra Light | Workflow | 3 | 195/196 | 10/14 | 6분 54초 | $1.590 |
| 6.2 Sol medium | None | 1 | 196/196 | 11/14 | 7분 25초 | $0.343 |
| 6.2 Sol medium | None | 2 | 195/196 | 9/14 | 8분 5초 | $0.420 |
| 6.2 Sol medium | None | 3 | 196/196 | 11/14 | 7분 35초 | $0.474 |
| 6.2 Sol medium | Core | 1 | 196/196 | 11/14 | 8분 5초 | $0.349 |
| 6.2 Sol medium | Core | 2 | 196/196 | 11/14 | 8분 56초 | $0.440 |
| 6.2 Sol medium | Core | 3 | 196/196 | 11/14 | 7분 33초 | $0.331 |
| 6.2 Sol medium | Workflow | 1 | 195/196 | 11/14 | 11분 2초 | $0.789 |
| 6.2 Sol medium | Workflow | 2 | 195/196 | 11/14 | 11분 28초 | $0.795 |
| 6.2 Sol medium | Workflow | 3 | 196/196 | 10/14 | 10분 11초 | $0.873 |
| 6.1 Terra high | None | 1 | 195/196 | 4/14 | 3분 27초 | $0.088 |
| 6.1 Terra high | None | 2 | 195/196 | 5/14 | 4분 6초 | $0.094 |
| 6.1 Terra high | None | 3 | 195/196 | 4/14 | 3분 35초 | $0.122 |
| 6.1 Terra high | Core | 1 | 196/196 | 5/14 | 3분 8초 | $0.084 |
| 6.1 Terra high | Core | 2 | 196/196 | 4/14 | 3분 40초 | $0.094 |
| 6.1 Terra high | Core | 3 | 195/196 | 5/14 | 3분 7초 | $0.082 |
| 6.1 Terra medium | None | 1 | 195/196 | 4/14 | 2분 50초 | $0.084 |
| 6.1 Terra medium | None | 2 | 184/196 | 4/14 | 2분 27초 | $0.068 |
| 6.1 Terra medium | None | 3 | 196/196 | 4/14 | 2분 47초 | $0.074 |
| 6.1 Terra medium | Core | 1 | 196/196 | 3/14 | 3분 10초 | $0.070 |
| 6.1 Terra medium | Core | 2 | 195/196 | 6/14 | 3분 2초 | $0.092 |
| 6.1 Terra medium | Core | 3 | 195/196 | 2/14 | 3분 4초 | $0.064 |
| 6.1 Terra medium | Workflow | 1 | 195/196 | 5/14 | 4분 39초 | $0.165 |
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
| 6 Astra low | None | 1 | 196/196 | 6/14 | 5분 24초 | $1.145 |
| 6 Astra low | None | 2 | 196/196 | 3/14 | 4분 18초 | $0.987 |
| 6 Astra low | None | 3 | 196/196 | 4/14 | 4분 11초 | $1.199 |
| 6 Astra low | Core | 1 | 196/196 | 3/14 | 4분 22초 | $1.099 |
| 6 Astra low | Core | 2 | 196/196 | 5/14 | 5분 15초 | $1.306 |
| 6 Astra low | Core | 3 | 196/196 | 4/14 | 5분 12초 | $1.424 |
| 6.1 Sol medium | None | 1 | 195/196 | 4/14 | 6분 31초 | $0.276 |
| 6.1 Sol medium | None | 2 | 196/196 | 4/14 | 6분 3초 | $0.276 |
| 6.1 Sol medium | None | 3 | 196/196 | 4/14 | 6분 28초 | $0.265 |
| 6.1 Sol medium | Core | 1 | 195/196 | 8/14 | 6분 7초 | $0.279 |
| 6.1 Sol medium | Core | 2 | 194/196 | 7/14 | 5분 13초 | $0.411 |
| 6.1 Sol medium | Core | 3 | 196/196 | 8/14 | 8분 59초 | $0.401 |

## 공식 검사 실패

아래 실행은 수정본으로 대체하지 않고 평균에 포함했습니다.

- 6.2 Astra Light None 1회차: 195/196
- 6.2 Astra Light None 2회차: 195/196
- 6.2 Astra Light Core 1회차: 195/196
- 6.2 Astra Light Core 2회차: 195/196
- 6.2 Astra Light Core 3회차: 195/196
- 6.2 Astra Light Workflow 1회차: 194/196
- 6.2 Astra Light Workflow 3회차: 195/196
- 6.2 Sol medium None 2회차: 195/196
- 6.2 Sol medium Workflow 1회차: 195/196
- 6.2 Sol medium Workflow 2회차: 195/196
- 6.1 Terra high None 1회차: 195/196
- 6.1 Terra high None 2회차: 195/196
- 6.1 Terra high None 3회차: 195/196
- 6.1 Terra high Core 3회차: 195/196
- 6.1 Terra medium None 1회차: 195/196
- 6.1 Terra medium None 2회차: 184/196
- 6.1 Terra medium Core 2회차: 195/196
- 6.1 Terra medium Core 3회차: 195/196
- 6.1 Terra medium Workflow 1회차: 195/196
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
- 6.1 Sol medium None 1회차: 195/196
- 6.1 Sol medium Core 1회차: 195/196
- 6.1 Sol medium Core 2회차: 194/196

검사별 기록은 [원본 데이터](superjson.json)의 각 실행 경로에서 확인할 수 있습니다.
