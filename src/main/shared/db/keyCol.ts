// The key column of each record table and whether it is a number: `person` and `cap` have integer keys; the other tables keep
// text keys (a status id can look like a number).
// Owner layer: main (architecture), `shared/db`. Why: the apply of rows and the fingerprint both read it.
export const KEY_COL: Record<string, [string, boolean]> = {
  person: ['id', true],
  status: ['id', false],
  request: ['id', false],
  guard: ['date', false],
  cap: ['pid', true],
};
