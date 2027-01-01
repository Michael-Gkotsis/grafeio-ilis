// The search and filter bar of Στρατιώτες › «Ημερολόγιο μήνα» (PE.2, Michael 15/12).
// Purpose: `CalFindBar` puts the platoon, room, rank and «Κατάσταση» choices of `useCalFind` into the shared `FindBar`;
//   `calTitle` is the words of the first heading of the table («Θ3 · 11 στρατιώτες»).
// Does NOT: filter (model/calFind.ts) or hold state (model/useCalFind.ts).
// Owner layer: renderer/pages/people. Why: the same bar as the cadre calendars (shared/ui/FindBar), with the soldiers' choices.
// Covering test: test/pe2-cal-find-ui.test.ts.
import { dm } from '../../../../core/lib/dates';
import type { CalUnit } from '../../../../core/cadre/monthCal';
import { ownFilterText } from '../../../../core/people/ownFilter';
import { findOptions } from '../../../features/own-find';
import { useShownUnit } from '../../../shared/model';
import { roomName, type RoomsIn } from '../../../../shared/domain';
import { FindBar, type FindChip, type FindOption } from '../../../shared/ui';
import { findOn, STATE_WORDS, type CalFind } from '../model/calFind';
import type { CalFinder } from '../model/useCalFind';

const ALL = (word: string): FindOption => ({ value: '', label: word });

/** The first heading of the table: «Στρατιώτης», or with a filter on «Θ3 · 11 στρατιώτες». */
export function calTitle(find: CalFind, shown: number, st?: RoomsIn): string {
  if (!findOn(find)) return 'Στρατιώτης';
  return (find.room ? roomName(st, Number(find.room)) + ' · ' : '') + shown + ' στρατιώτες';
}

/** Props of `CalFindBar`. */
export interface CalFindBarProps {
  F: CalFinder;
  units: CalUnit[];
  unit: string;
  onUnit: (id: string) => void;
}

/** The bar: search, «Ουλαμός», «Θάλαμος» (only when somebody has a room), «Βαθμός» and «Κατάσταση στις dd/mm». */
export function CalFindBar({ F, units, unit, onUnit }: CalFindBarProps) {
  const { find, rooms, ranks, counts, refDate, set, words, D } = F;
  const unitShown = useShownUnit();
  const stateWord = (st: string) => STATE_WORDS.find((x) => x[0] === st)?.[1] ?? '';
  const chips: FindChip[] = [
    find.room && { key: 'room', text: 'Θάλαμος: ' + roomName(F.settings, Number(find.room)), onClear: () => set({ room: '' }) },
    find.rank && { key: 'rank', text: 'Βαθμός: ' + find.rank, onClear: () => set({ rank: '' }) },
    find.own && { key: 'own', text: ownFilterText(F.fields, find.own, 'p'), onClear: () => set({ own: '' }) },
    find.st && { key: 'st', text: 'Κατάσταση: ' + stateWord(find.st), onClear: () => set({ st: '' }) },
  ].filter((c): c is FindChip => !!c);
  return (
    <FindBar
      label="Αναζήτηση και φίλτρα του ημερολογίου"
      q={find.q}
      onQ={(q) => set({ q })}
      placeholder={D?.guard !== false ? 'Γράψε επώνυμο, ΑΣΜ ή θέση…' : 'Γράψε επώνυμο ή ΑΣΜ…'}
      selects={[
        // no platoons in a total of several offices (`units` is empty then)
        ...(units.length
          ? [
              {
                id: 'unit',
                label: 'Ουλαμός',
                value: unit,
                options: [...units.map((u) => ({ value: u.id, label: u.label })), { value: 'all', label: unitShown.all }],
                onChange: onUnit,
              },
            ]
          : []),
        ...(rooms.length
          ? [
              {
                id: 'room',
                label: 'Θάλαμος',
                value: find.room,
                options: [ALL('όλοι'), ...rooms],
                onChange: (room: string) => set({ room }),
              },
            ]
          : []),
        {
          id: 'rank',
          label: 'Βαθμός',
          value: find.rank,
          options: [ALL('όλοι'), ...ranks],
          onChange: (rank: string) => set({ rank }),
        },
        {
          id: 'st',
          label: 'Κατάσταση στις ' + dm(refDate),
          value: find.st,
          options: (words ?? STATE_WORDS).map(([value, label]) => ({ value, label: label + ' (' + (counts[value] ?? 0) + ')' })),
          onChange: (st: string) => set({ st: st as CalFind['st'] }),
        },
        ...(F.own?.length
          ? [
              {
                id: 'own',
                label: 'Δικά μου πεδία',
                value: find.own ?? '',
                options: findOptions(F.own),
                onChange: (own: string) => set({ own }),
              },
            ]
          : []),
      ]}
      chips={chips}
    />
  );
}
