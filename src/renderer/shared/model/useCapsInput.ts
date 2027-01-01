// «Γράφε μόνο κεφαλαία» (PE.4): the hook a data form uses for its name-like text fields.
// Purpose: `useCapsInput` gives `on` (the saved switch) and `text(e)`, the value for the state: capitals when `on`, and the caret
//   stays where the user typed (the field is changed in place, so React does not move it).
// Does NOT: save the switch (the row in Ρυθμίσεις › Εμφάνιση does) or decide which fields use it: notes, search, codes, numbers do not.
// Owner layer: renderer/shared/model. Why: soldier form, cadre card and the «Νέο…» of the lists need the same two lines.
// Covering test: test/pe4-caps.test.ts.
import type { ChangeEvent } from 'react';
import { capsOn, capsText } from '../lib/capsInput';
import { useStore } from './store';

/** What `useCapsInput` returns. */
export interface CapsInput {
  /** The switch is on: the form shows the «ΑΒΓ» badge. */
  on: boolean;
  /** The text of a changed field, in capitals when `on`; the caret is kept. */
  text: (e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => string;
}

/** Reads `Settings.capsOnly` from the store. */
export function useCapsInput(): CapsInput {
  const { state } = useStore();
  const on = capsOn(state.settings);
  const text = (e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>): string => {
    const el = e.target;
    const typed = el.value;
    const fixed = capsText(on, typed);
    // why: capitals keep the length, so the old caret is still right; writing the value here makes React find it equal and leave the caret alone
    if (fixed !== typed) {
      const { selectionStart: a, selectionEnd: b } = el;
      el.value = fixed;
      if (a !== null && b !== null) el.setSelectionRange(a, b);
    }
    return fixed;
  };
  return { on, text };
}
