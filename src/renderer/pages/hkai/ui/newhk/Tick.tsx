// A tick box with a label, shared by the steps of the wizard «Νέα ΗΚΑΙ».
// Purpose: `Tick` = a checkbox and its text in one `label`. Does NOT: hold state. Owner layer: renderer/pages/hkai (PC.6d2).
// Covering test: test/pc6d2-new-hk-ui.test.ts.
/** The tick box. */
export function Tick({ on, label, onChange }: { on: boolean; label: string; onChange: (on: boolean) => void }) {
  return (
    <label className="hknew__tick">
      <input type="checkbox" checked={on} onChange={(e) => onChange(e.target.checked)} /> {label}
    </label>
  );
}
