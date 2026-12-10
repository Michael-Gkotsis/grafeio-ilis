// The line «Έντυπα της μονάδας με το όνομά του» of the window «Εκτός δύναμης…» of a cadre member (PR 2.15; P-256).
// Purpose: `CadreForms`. Does NOT: find the forms (model/useNamedForms.ts). Owner layer: renderer/features/leave-strength.
// Why: keeps CadreLeaveDialog under the size limit. Covering test: test/pr215-old-texts.test.ts.

/** The forms of the unit whose map writes the man by name; nothing when there is none. */
export function CadreForms({ forms }: { forms: string[] }) {
  if (!forms.length) return null;
  return (
    <ul className="leavewin__list">
      <li className="leavewin__row leavewin__row--warn">
        <span>Έντυπα της μονάδας με το όνομά του</span>
        <b>{forms.join(', ')}</b>
      </li>
    </ul>
  );
}
