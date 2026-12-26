# Type System Discipline

In statically-typed languages, make the compiler reject impossible states, mismatched primitives, and unhandled variants. Prefer defining errors and special cases out of existence over proliferating handlers.

- **Make illegal states unrepresentable.** Model variants as sum types (discriminated unions, enums with payloads, sealed classes), not as a bag of optional fields where contradictory combinations compile. If you can write a comment explaining when a combination of fields is valid, split it into a sum type.
- **Types are constructions, not restrictions.** Build the type up from the values you want instead of carving them out of a looser type with checks. Choose the shape that cannot build the illegal value and expose the interface callers need on top.
- **Brand semantic primitives.** Distinct identifiers that share a primitive representation should not be interchangeable. Validate once at creation and trust the type downstream.
- **External data is untyped until parsed.** RPC payloads, JSON, IPC messages, CLI args, config files, environment variables, and database rows need a parse function at every boundary that turns unstructured input into the typed model. See [Boundary Discipline](boundary-discipline.md) for where validation belongs.
- **Don't lie to the type system.** Casts, unsafe coercions, and assertion functions that bypass the compiler are latent runtime crashes. Trace each cast to its boundary and validate, narrow, or refine the model there.
- **Exhaustive matching is the compiler's job.** A match on a sum type must fail compilation when a new variant is added without handling, using the language's exhaustiveness check.
- **Derive types from authoritative schemas.** When an external schema, contract, or migration owns a shape, derive from it instead of hand-rolling a parallel type. For turning recurring schema drift into a durable check, see [correct](../../../skills/correct/SKILL.md).
- **Strengthen a type only where partiality appears.** A runtime assertion, null check, or "this should never happen" throw marks the place a type is too weak. Push that check up into the type, then stop. Prefer total functions where nothing would otherwise fail.
