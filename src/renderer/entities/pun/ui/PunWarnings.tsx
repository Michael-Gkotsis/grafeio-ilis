// The soft lines of a penalty: a kind the category does not have, or more days than the commander gives.
// Purpose: `PunWarnings` draws one warning box for each line of `punWarnings`.
// Does NOT: work the lines out (core/statuses/punLevels.ts) or block anything.
// Owner layer: renderer/entities/pun.
// Covering test: test/pun-window.test.ts, test/cadre-pun.test.ts.
import { Alert } from '../../../shared/ui';

/** Nothing for an empty list. */
export function PunWarnings({ lines }: { lines: string[] }) {
  return (
    <>
      {lines.map((l) => (
        <Alert key={l} tone="warn">
          <span>⚠ {l}</span>
        </Alert>
      ))}
    </>
  );
}
