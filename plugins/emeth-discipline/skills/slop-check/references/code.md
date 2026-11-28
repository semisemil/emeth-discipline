# Code changes

Find the same job by name and operation before adding a helper, type, storage, or path. Match comparable code in form and order.
Trace a normal caller of an existing operation to its rule and state owners and required effects. Change shared rules at their owner. Reuse compatible reachable paths. Tie separate paths to a distinct contract or boundary.
Name the producer, reader, or caller of each added guard, field, conversion, wrapper, or branch.
Verify new and still-required behavior at affected entry points.

## Fixing

Apply the fix wherever its contract holds. Remove steps with no role.
Verify callers use the replacement before retiring a path. Keep paths with a current role.
Limit convention fixes to reported or touched lines.
