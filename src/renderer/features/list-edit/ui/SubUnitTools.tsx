// The tools of an own row of the «Λόχοι / Ίλες» list (▲▼ order and «Μετονομασία») and of the «Ειδικότητες» list
// («Μετονομασία» only: their order is the alphabet).
// Purpose: `subUnitTools`, a plain function the list row calls; while a rename is typed it shows the box with
//   «Αποθήκευση» / «Άκυρο» (Enter saves, Escape cancels).
// Does NOT: save anything itself (model/useLists.ts does, the rename through the `renameSub` / `renameEid` command).
// Owner layer: renderer/features/list-edit (moved from pages/settings by PA.1). Why: unit mode (Michael, 13/11) and check Π6 (25/11); kept out of ListRow.tsx
//   for its size.
// Covering tests: test/unit-mode.test.ts, test/elegxos-2611-p6-eid-rename.test.ts.
import type { ChangeEvent, KeyboardEvent } from 'react';
import type { ListRow } from '../../../../shared/ranks';
import { Button } from '../../../shared/ui';
import type { useLists } from '../model/useLists';

type ListsModel = ReturnType<typeof useLists>;

/** The order and rename tools of one own sub-unit, or the rename tool of one own specialty. */
export function subUnitTools(m: ListsModel, r: ListRow) {
  const { ren, setRen, moveSub, renameSub } = m;
  const k = m.key(r.name);
  if (ren?.key === k)
    return (
      <>
        <input
          className="ui-input"
          style={{ width: '200px' }}
          aria-label={'Νέο όνομα για ' + r.name}
          data-autofocus=""
          value={ren.name}
          onChange={(e: ChangeEvent<HTMLInputElement>) => setRen({ key: ren.key, name: e.target.value })}
          onKeyDown={(e: KeyboardEvent<HTMLInputElement>) => {
            if (e.key === 'Enter') renameSub(r);
            if (e.key === 'Escape') setRen(null);
          }}
        />
        <Button size="sm" onClick={() => renameSub(r)}>
          Αποθήκευση
        </Button>
        <Button size="sm" variant="ghost" onClick={() => setRen(null)}>
          Άκυρο
        </Button>
      </>
    );
  return (
    <>
      {m.id === 'subUnits' && (
        <>
          <Button size="sm" variant="ghost" aria-label={'Άνοδος ' + r.name} onClick={() => moveSub(r, -1)}>
            ▲
          </Button>
          <Button size="sm" variant="ghost" aria-label={'Κάθοδος ' + r.name} onClick={() => moveSub(r, 1)}>
            ▼
          </Button>
        </>
      )}
      <Button size="sm" variant="ghost" onClick={() => setRen({ key: k, name: r.name })}>
        Μετονομασία
      </Button>
    </>
  );
}
