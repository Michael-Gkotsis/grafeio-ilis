// How the table looks on the screen: the colour on or off, and the matrix or the small charts.
//
// Purpose: `useMatrixLook()` holds the two choices, and (L25.15) the switch «Κοντινές τιμές» of the dot plot (`near`: the axis starts
//   near the smallest value; off = from 0); `colour` is null until the user chooses (then the table decides: on for
//   two groups, off for one).
// Does NOT: change the question (matrixChoice.ts) or save anything: it is screen state, nothing is stored.
// Owner layer: renderer/pages/analyses. Why: the answer page lets go of the table while a changed question is being
//   answered, so the choices live in the page, one level above the table.
// Covering test: test/analyses-screen.test.ts.
import { useState } from 'react';

/** What the table shows. */
export type MatrixLook = 'table' | 'small';
/** The state of the look. */
export interface MatrixState {
  colour: boolean | null;
  setColour: (on: boolean) => void;
  look: MatrixLook;
  setLook: (l: MatrixLook) => void;
  /** The dot plot: the axis starts near the smallest value (default off: from 0). */
  near: boolean;
  setNear: (on: boolean) => void;
}
/** The look of one table. */
export function useMatrixLook(): MatrixState {
  const [colour, setColour] = useState<boolean | null>(null);
  const [look, setLook] = useState<MatrixLook>('table');
  const [near, setNear] = useState(false);
  return { colour, setColour, look, setLook, near, setNear };
}
