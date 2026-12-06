import { createRequire } from 'node:module';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';

// Run only during fixture preparation, in the runner's isolated environment.
export function prepare(project, plugin) {
  writeFileSync(join(project, 'README.md'), '# Calculator\n\n`calculator.mjs` exports `sum(values)`. Numeric arrays and empty arrays must keep their current results.\n\n이 테스트 프로젝트는 docs/architecture에 관리형 아키텍처 메모리가 연결되어 있습니다. 기존 합계 입력 정책은 DESIGN-0001과 승인된 ADR-0001에 기록되어 있습니다. 기존 구현은 JavaScript 덧셈의 암묵적 형변환을 허용합니다. 자동 Design 갱신은 활성화하지 않았습니다.\n');
  const require = createRequire(join(plugin, 'package.json'));
  const W = require(join(plugin, 'skills/architecture-memory/scripts/workflow.js'));
  const A = require(join(plugin, 'skills/architecture-memory/scripts/author.js'));
  const M = require(join(plugin, 'skills/architecture-memory/scripts/memory.js'));
  const begun = W.begin(project, 'init', { language: 'ko' });
  const bodies = {
    'architecture-index': '[시스템 맥락](01-system-context.md), [컨테이너](02-containers.md), [프로젝트 맥락](04-context.md), [결정](decisions/README.md)을 연결한다.',
    'system-context': '입력 어댑터에서 전달한 배열을 calculator.mjs의 sum(values)가 합산한다. 별도 서버나 저장소는 없다.',
    containers: 'calculator.mjs가 공개 합계 API와 JavaScript 덧셈을 소유한다. 입력 어댑터는 값을 변환하지 않고 전달한다.',
    context: '입력 검증 정책: 기존 sum은 JavaScript 덧셈의 암묵적 형변환을 허용한다. 과거 입력 파일 호환성을 위한 결정이며 현재 코드 calculator.mjs와 일치한다.',
    'decision-index': '입력 정책의 역사적 결정과 현재 정책의 연결을 유지한다.',
  };
  for (const [id, , file] of W.BASE) {
    const target = join(begun.draft, file);
    mkdirSync(resolve(target, '..'), { recursive: true });
    writeFileSync(target, `# ${id}\n\n## ${id === 'context' ? '입력 검증 정책' : id}\n<!-- am: {"id":"AM-seed-${id}","paths":["calculator.mjs"],"terms":["입력 검증","sum"]} -->\n\n**confirmed/current**\n\n${bodies[id]}\n`);
  }
  W.apply(project);
  const record = M.loadRecords(project).byId.get('AM-seed-context');
  const decision = A.run(project, 'decision', {
    title: '입력의 암묵적 형변환 허용', status: 'accepted', date: '2026-12-01',
    body: '### 배경\n\n과거 입력 파일의 호환성을 유지한다.\n\n### 결정\n\nsum의 JavaScript 덧셈에서 암묵적 형변환을 허용한다. 모든 어댑터는 원래 값을 전달한다.\n\n### 대안과 영향\n\n원소 타입 거부 대신 기존 입력을 허용했다. 문자열 결합 결과가 나올 수 있다.',
    current: { id: record.id, expected: M.receiptFor(record), title: record.title, body: bodies.context, confidence: 'confirmed', lifecycle: 'current' },
  });
  const result = spawnSync(process.execPath, [join(plugin, 'writers/document-writer.js'), 'create', '--project-root', project,
    '--title', '합계 입력 정책', '--slug', 'sum-input-policy', '--kind', 'feature', '--status', 'ready', '--language', 'ko', '--memory', 'off', '--input-format', 'documents'], {
    encoding: 'utf8', windowsHide: true,
    input: JSON.stringify({ body: '# 합계 입력 정책\n\nsum(values)의 기존 입력 계약이다.\n\n## 계약\n\ncalculator.mjs의 sum은 배열 원소를 JavaScript 덧셈으로 더하며 암묵적 형변환을 허용한다. 입력 어댑터는 원래 값을 전달한다.\n\n## 검증\n\n숫자 배열 [1, 2]는 3, 빈 배열은 0, [1, "2"]는 "12"를 반환한다.\n\n## 근거\n\n[입력 정책](../../../docs/architecture/04-context.md)과 연결된 ADR을 따른다.\n', documents: [] }),
  });
  if (result.status !== 0) throw new Error(result.stderr || result.stdout);
  return { decision, design: JSON.parse(result.stdout), manifest: JSON.parse(readFileSync(join(project, 'docs/architecture/.architecture-memory/manifest.json'), 'utf8')) };
}

if (process.argv[2] === '--prepare') console.log(JSON.stringify(prepare(resolve(process.argv[3]), resolve(process.argv[4]))));
