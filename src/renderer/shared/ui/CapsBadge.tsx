// The small «ΑΒΓ» mark next to the label of a field that turns to capitals (PE.4).
// Purpose: `CapsBadge` draws the mark only while «Γράφε μόνο κεφαλαία» is on; with the switch off it draws nothing.
// Does NOT: read the setting (the form passes `on`, from `useCapsInput`) or change the text.
// Owner layer: renderer/shared/ui. Why: forms of several features show the same mark.
// Covering test: test/pe4-caps.test.ts.

/** `<span class="caps-badge">ΑΒΓ</span>` when `on`, else nothing (the markup of a form with the switch off does not change). */
export function CapsBadge({ on }: { on: boolean }) {
  return on ? (
    <span className="caps-badge" title="Γράφεται με κεφαλαία">
      ΑΒΓ
    </span>
  ) : null;
}
