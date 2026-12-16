// The groups of rows of step 3 of the wizard «Νέα ΗΚΑΙ»: «Ομάδα βαθμών» = a name and ticks of the ΗΚΑΙ rows.
//
// Purpose: `RowGroups` lists the groups of the draft: a name box, the ticks of the rows of the ΗΚΑΙ, «✕» and «+ Νέα ομάδα».
// Does NOT: count (the list of the step does) or judge the groups (`stepProblem`).
// Owner layer: renderer/pages/hkai. Why: PC.6d2 (mockup C16).
// Covering test: test/pc6d2-new-hk-ui.test.ts.
import { HK_T_GROUPS_MAX, HK_T_TEXT_MAX } from '../../../../../core/hkai/hkTableDef';
import { useStore } from '../../../../shared/model';
import { Button } from '../../../../shared/ui';
import { addGroup, dropGroup, editGroup, groupsOf, rankChoices } from '../../model/newHk';
import type { NewHk } from '../../model/useNewHk';
import { Tick } from './Tick';

/** The groups. */
export function RowGroups({ m }: { m: NewHk }) {
  const { state } = useStore();
  const ranks = rankChoices(state);
  const gs = groupsOf(m.draft.def);
  return (
    <div className="hknew__groups">
      {gs.map((g, i) => (
        // a group has no id: the place in the list is its identity
        // biome-ignore lint/suspicious/noArrayIndexKey: see above
        <div key={i} className="hknew__grp">
          <div className="hknew__grphead">
            <input
              className="ui-input"
              aria-label={'Όνομα ομάδας ' + (i + 1)}
              value={g.name}
              maxLength={HK_T_TEXT_MAX}
              onChange={(e) => m.edit((d) => editGroup(d, i, { name: e.target.value }))}
            />
            <Button
              size="sm"
              variant="ghost"
              aria-label={'Βγάλε την ομάδα ' + g.name}
              onClick={() => m.edit((d) => dropGroup(d, i))}
            >
              ✕
            </Button>
          </div>
          <div className="hknew__ranks">
            {ranks.map((r) => (
              <Tick
                key={r}
                on={g.ranks.includes(r)}
                label={r}
                onChange={() => m.edit((d) => editGroup(d, i, { rank: r }))}
              />
            ))}
          </div>
        </div>
      ))}
      <Button
        size="sm"
        variant="outline"
        disabled={gs.length >= HK_T_GROUPS_MAX}
        why="Έφτασες το όριο των ομάδων"
        onClick={() => m.edit(addGroup)}
      >
        + Νέα ομάδα
      </Button>
    </div>
  );
}
