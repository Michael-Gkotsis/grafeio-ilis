// The filter line of «Όπλα ανά άτομο»: the counts are the filters, and the exit reasons under «Εκτός».
// Purpose: `CountLine`: one text button per filter (number and word); on a narrow window the last two are in «Άλλα ▾»;
//   `ReasonLine`: one chip per exit reason (with «Απόντα»), shown when «Εκτός» is chosen.
// Does NOT: count anything (model/look.ts and useWeaponList.ts) or hold state.
// Owner layer: renderer/pages/weapons. Why: new look, step 1: numbers were both in chips and in a sentence.
// Covering test: test/weapons-look-screen.test.ts.
import { cx } from '../../../shared/lib/cx';
import { dutyShows } from '../../../shared/lib/dutyShows';
import { Button, MoreMenu } from '../../../shared/ui';
import { dm } from '../../../../shared/dates';
import { HK } from '../../../../shared/unit';
import { AUTO_KEY, AWAY_KEY, WEAPON_FILTERS, type WeaponFilter } from '../../../../shared/weapons';
import { COUNT_FILTERS, NARROW_FILTERS, countTone, reasonName } from '../model/look';
import type { WeaponsApi } from '../model/useWeapons';

/** The help of a filter, without the words of a closed function. */
function filterTip(k: WeaponFilter, { guard, hkai }: ReturnType<typeof dutyShows>): string {
  if (k === 'out' && !guard) return 'Το όπλο τους βγήκε με λόγο (ΕΚΠ, βολή…) και δεν μπήκε ακόμα';
  if (k === 'out') return 'Το όπλο τους βγήκε με λόγο (ΕΚΠ, βολή…) ή με ένοπλη υπηρεσία, και δεν είναι στον οπλοβαστό';
  if (k === 'away' && !(guard && hkai)) {
    const where =
      (guard ? 'σε υπηρεσία ' : '') + 'εκτός στρατοπέδου' + (hkai ? ' (στήλη απόντων της ' + HK() + ')' : '');
    return 'Το όπλο το έχουν μαζί τους ' + where + ': δεν είναι στον οπλοβαστό';
  }
  return WEAPON_FILTERS.find(([key]) => key === k)?.[3] ?? '';
}

/** Picks a filter: the same again goes back to «Όλοι», and the exit reason is forgotten. */
const pickFilter = (s: WeaponsApi, k: WeaponFilter) =>
  s.nav.set({ wfilter: s.filter === k && k !== 'all' ? 'all' : k, wreason: null });

/** The reasons of «Εκτός»: a click shows only those who left for it. */
export function ReasonLine({ s }: { s: WeaponsApi }) {
  const { reasons, date, today, reasonF, nav, filter, state, cadreOut, goneN } = s;
  if (!reasons.length || (filter !== 'out' && !reasonF)) return null;
  const guard = dutyShows(state.settings).guard;
  return (
    // biome-ignore lint/a11y/useSemanticElements: a div with an ARIA role
    <div className="wreasons wcounts__reasons" role="group" aria-label="Εκτός οπλοβαστού ανά λόγο">
      <b>Εκτός {date === today ? 'τώρα' : dm(date)}:</b>
      {reasons.map(([r, n]) => (
        <button
          key={r}
          type="button"
          className={cx('ui-chip ui-chip--sm', r === AUTO_KEY && 'ui-chip--auto')}
          aria-pressed={reasonF === r}
          data-tip={
            r === AUTO_KEY
              ? (guard ? 'Ένοπλη υπηρεσία' : 'Αυτόματη κίνηση') +
                ': το όπλο βγαίνει και μπαίνει αυτόματα στις ώρες του νούμερου. Κλικ: δείξε τους'
              : r === AWAY_KEY
                ? 'Το όπλο το έχουν μαζί τους εκτός στρατοπέδου. Κλικ: δείξε τους'
                : 'Κλικ: δείξε μόνο όσους βγήκαν για ' + r
          }
          onClick={() => nav.set({ wreason: reasonF === r ? null : r })}
        >
          {reasonName(r)}
          <span className="cnt">{n}</span>
        </button>
      ))}
      {filter === 'out' && cadreOut > 0 && (
        <Button variant="link" size="sm" onClick={() => s.nav.set({ wtab: 'moves' })}>
          + {cadreOut} {cadreOut === 1 ? 'όπλο στελέχους' : 'όπλα στελεχών'} στις «Κινήσεις»
        </Button>
      )}
      {filter === 'out' && goneN > 0 && (
        <Button variant="link" size="sm" onClick={() => s.nav.set({ wtab: 'moves' })}>
          + {goneN} {goneN === 1 ? 'όπλο διαγραμμένου' : 'όπλα διαγραμμένων'} στις «Κινήσεις»
        </Button>
      )}
    </div>
  );
}

/** One filter: the number and the word. */
function Count({ s, k, label, extra }: { s: WeaponsApi; k: WeaponFilter; label: string; extra: boolean }) {
  const n = s.counts[k] || 0;
  return (
    <button
      type="button"
      className={cx('wcounts__f', extra && 'wcounts__f--extra', countTone(k, n) && 'is-' + countTone(k, n))}
      aria-pressed={s.filter === k}
      data-tip={filterTip(k, dutyShows(s.state.settings))}
      onClick={() => pickFilter(s, k)}
    >
      <b>{n}</b> {label}
    </button>
  );
}

/** What is shown and «Καθάρισε», at the right of the line. */
function Shown({ s }: { s: WeaponsApi }) {
  const { rows, items, onlyS, unit, room, filter, reasonF, dq, clear } = s;
  const filtered = onlyS || unit !== 'all' || room != null || filter !== 'all' || !!reasonF || !!dq.trim();
  const second = items ? items.length - rows.length : 0;
  return (
    <span className="wcounts__shown">
      {filtered && (
        <>
          <span className="wcounts__n">
            {onlyS ? 'Επιλεγμένοι · ' : ''}
            {rows.length} {rows.length === 1 ? 'άτομο' : 'άτομα'}
            {second ? ' · ' + second + (second === 1 ? ' δεύτερο όπλο' : ' δεύτερα όπλα') : ''}
          </span>
          <Button variant="link" size="sm" onClick={clear}>
            Καθάρισε
          </Button>
        </>
      )}
    </span>
  );
}

/** The filter line and, under «Εκτός», the reasons. */
export function CountLine({ s }: { s: WeaponsApi }) {
  const more = COUNT_FILTERS.slice(NARROW_FILTERS);
  const picked = more.find(([k]) => k === s.filter);
  return (
    <div className="wcounts">
      {/* biome-ignore lint/a11y/useSemanticElements: a div with an ARIA role */}
      <div className="wcounts__line" role="group" aria-label="Φίλτρα οπλισμού">
        {COUNT_FILTERS.map(([k, label], i) => (
          <Count key={k} s={s} k={k} label={label} extra={i >= NARROW_FILTERS} />
        ))}
        <MoreMenu
          small
          className={cx('wcounts__more', more.some(([k]) => countTone(k, s.counts[k] || 0) === 'bad') && 'is-bad')}
          label={picked ? picked[1] : 'Άλλα'}
          name="Άλλα φίλτρα"
          sections={[
            {
              key: 'more',
              rows: more.map(([k, label]) => ({
                key: k,
                label: (s.counts[k] || 0) + ' ' + label,
                tick: s.filter === k,
                onClick: () => pickFilter(s, k),
              })),
            },
          ]}
        />
        <Shown s={s} />
      </div>
      <ReasonLine s={s} />
    </div>
  );
}
