// A condition on an own field, the stored shape.
//
// Purpose: `OwnCond`.
// Does NOT: judge a value (core/conds/valueRule.ts).
// Owner layer: core/model. Why: a duty (`BlockNeed`) and the reports both hold it; in its own file the types of the duties do
//   not import the types of the reports, which import the duties back.
// Covering test: test/architecture.test.ts.
import type { ValueRule } from '../conds/valueRule';

/** A condition on an own field: `k` = `of:<id>`. */
export interface OwnCond {
  k: string;
  rule: ValueRule;
}
