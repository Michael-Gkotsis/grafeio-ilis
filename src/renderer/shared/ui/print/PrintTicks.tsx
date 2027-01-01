// The ticked list of a window «Εκτύπωση…», with «Όλοι / Κανένας».
//
// Purpose: `PrintTicks` and `PrintTick` (one box with its words).
// Does NOT: hold the choice.
// Owner layer: renderer/shared/ui/print. Covering test: test/room-print-window.test.ts.
import type { ReactNode } from 'react';

export function PrintTick(x: { on: boolean; onChange(on: boolean): void; children: ReactNode }) {
  return (
    <label className="rprint__opt">
      <input type="checkbox" checked={x.on} onChange={(e) => x.onChange(e.target.checked)} />
      {x.children}
    </label>
  );
}

/** @param onPick the new ticked keys; null = all */
export function PrintTicks(p: {
  title: string;
  rows: readonly { key: string; name: string }[];
  ticked: readonly string[];
  onPick(keys: string[] | null): void;
}) {
  const flip = (key: string, on: boolean) => p.onPick(on ? [...p.ticked, key] : p.ticked.filter((k) => k !== key));
  return (
    <>
      <div className="rprint__head">
        <h3>{p.title}</h3>
        <span>
          <button type="button" className="rprint__link" onClick={() => p.onPick(null)}>
            Όλοι
          </button>
          <button type="button" className="rprint__link" onClick={() => p.onPick([])}>
            Κανένας
          </button>
        </span>
      </div>
      <div className="rprint__rooms">
        {p.rows.map((r) => (
          <PrintTick key={r.key} on={p.ticked.includes(r.key)} onChange={(on) => flip(r.key, on)}>
            {r.name}
          </PrintTick>
        ))}
      </div>
    </>
  );
}
