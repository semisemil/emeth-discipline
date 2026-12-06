# Section routing and state

Use the document language for headings/prose. Place one routing comment directly below a level-2 heading; omit unused fields:

```markdown
## 공장 단말의 오프라인 운용
<!-- am: {"id":"AM-terminal-offline","paths":["src/terminal"],"terms":["현장 단말","키오스크","kiosk","offline"],"links":["AM-terminal-power"]} -->

**confirmed/current**

현장 단말은 망 점검 중에도 접수를 계속해야 한다. 조회 결과는 마지막 동기화 시점과 함께 표시한다.

근거: 사용자, 2026-09-05 망 점검 설명.
적용 범위: 공장 접수 단말. 사무실 관리 화면에는 이 요구를 적용하지 않는다.
```

`id` is stable and unique.
`paths` contains normalized repository-relative file/directory prefixes; `terms` holds actual domain vocabulary and aliases.

`links` declares required accompanying section IDs, all of which must exist.
Use `links` only when reading the section without that target would change its meaning or cause a wrong or unsafe action (for example an authorization boundary, shared invariant, scope limit, or unresolved difference).
Use ordinary Markdown links for related topics and optional navigation. Never leave a thin `current` wrapper section whose only role is forwarding via `links`.

Put shared prerequisites, including source scope and evidence limits, before the first level-2 heading of each affected document or in a required accompanying section.
Reserve `always: true` for short constraints affecting every architecture-dependent task.

Use a standalone `**confidence/lifecycle**` line with the values and meanings in [recording.md — Section fields](recording.md#section-fields). Missing labels mean unclassified.
