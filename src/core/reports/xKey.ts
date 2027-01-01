// The key of a column of the catalogue on a form: `x:<column id>`.
//
// Purpose: `X_KEY`, `isXKey`, `xId`, `genericX` (the plain answer of `fieldOf` for a key it cannot look up).
// Does NOT: read the catalogue (xCols.ts does). It imports no code, so fields.ts can use it without an import cycle.
// Owner layer: core/reports (pure).
// Covering test: test/rec-forms.test.ts.

/** The key prefix of a column of the catalogue. */
export const X_KEY = 'x:';
export const isXKey = (k: string): boolean => k.startsWith(X_KEY);
/** The column id of the catalogue inside an `x:` key; `label` = the name of the record. */
export const xId = (k: string): string => k.slice(X_KEY.length);

/** A form keeps an `x:` column also when the state does not have it (deleted service, hidden own field). */
export const genericX = (k: string): { k: string; label: string; head: string; w: number; al: 'left' } | undefined =>
  isXKey(k) ? { k, label: 'Στήλη', head: '', w: 14, al: 'left' } : undefined;
