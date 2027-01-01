// The table of the «Όπλα ανά άτομο» tab: the empty card, or the virtual list of rows with its sticky header.
// Purpose: `WeaponTable`: one `WRow` per person, drawn only for the rows in view (`VirtualList`), and the header with
//   the select-all tick and the sort buttons.
// Does NOT: hold state (`s` comes from model/useWeapons.ts).
// Owner layer: renderer/pages/weapons. Why: new look, step 1; the `resetKey` and the arguments of `WRow` hold the `memo`
//   rows on a keystroke in the search.
// Covering test: test/perf.test.ts (rows in the page), test/screens-main.test.ts.
import type { CSSProperties } from 'react';
import { useRowH } from '../../../shared/lib/prefs';
import { Button, VirtualList } from '../../../shared/ui';
import { dm } from '../../../../shared/dates';
import type { Asset } from '../../../../core/model/assets';
import type { Person } from '../../../../shared/domain';
import { ROW_COMPACT, ROW_H, WHEAD } from '../model/layout';
import { useTableHeight } from '../model/useTableHeight';
import type { WeaponsApi } from '../model/useWeapons';
import { WRow } from './WRow';
import { XRow } from './XRow';
import { dutyShows } from '../../../shared/lib/dutyShows';

/** A sortable column header. */
function sortHead(s: WeaponsApi, k: string, l: string) {
  const { sort, nav } = s;
  return (
    // biome-ignore lint/a11y/useAriaPropsSupportedByRole: aria-sort on a header button
    <button
      type="button"
      aria-sort={sort.k === k ? (sort.dir > 0 ? 'ascending' : 'descending') : 'none'}
      onClick={() => nav.set({ wsort: sort.k === k ? { k, dir: -sort.dir } : { k, dir: 1 } })}
    >
      {l}
      {sort.k === k ? (sort.dir > 0 ? ' ▲' : ' ▼') : ''}
    </button>
  );
}

/** The header row: select-all, the sort buttons and the column names. */
function tableHead(s: WeaponsApi) {
  const { allSel, setSel, tickable, date, today } = s;
  const guard = dutyShows(s.state.settings).guard;
  return (
    // biome-ignore lint/a11y/useFocusableInteractive: a div with role="row"
    // biome-ignore lint/a11y/useSemanticElements: a div with an ARIA role
    <div className="wtab__head" role="row">
      <span>
        <input
          type="checkbox"
          className="ui-check"
          aria-label="Επιλογή όλων"
          data-tip="Όλοι όσοι φαίνονται ΚΑΙ μπορούν να βγουν: έχουν αριθμό και δεν είναι ήδη εκτός (π.χ. ένας ουλαμός για ΕΚΠ). Αν δεν υπάρχει κανείς, όσοι είναι εκτός, για ΕΝΤΟΣ. Shift-κλικ σε δύο γραμμές τσεκάρει ό,τι είναι ανάμεσα."
          checked={allSel}
          onChange={() =>
            setSel((sel) =>
              allSel
                ? new Set([...sel].filter((id) => !tickable.some((p) => p.id === id)))
                : new Set([...sel, ...tickable.map((p) => p.id)]),
            )
          }
        />
      </span>
      <span className="wtab__n">Α/Α</span>
      {sortHead(s, 'last', 'Στρατιώτης')}
      <span className="wtab__asm">ΑΣΜ</span>
      {sortHead(s, 'room', 'Θάλ.')}
      <span className="wtab__si">Σ.Ι.</span>
      {sortHead(s, 'weapon', 'Όπλο')}
      {sortHead(s, 'rack', 'Θέση')}
      <span data-tip={'Στον οπλοβαστό ή όχι, και γιατί.' + (guard ? ' Ένοπλη υπηρεσία: εκτός αυτόματα.' : '')}>
        Κατάσταση{date !== today && guard ? ' · υπηρεσίες ' + dm(date) : ''}
      </span>
      <span />
    </div>
  );
}

type Item = { p: Person; ri: number; a?: Asset };

/** One row of the list: the line of a person (`WRow`), or under it a second weapon (`XRow`). */
function weaponLine(s: WeaponsApi, it: Person | Item, k: number, style: CSSProperties) {
  const { items, info } = s;
  if (items && (it as Item).a)
    return (
      <XRow
        key={(it as Item).p.id + ':' + (it as Item).a!.id}
        p={(it as Item).p}
        a={(it as Item).a!}
        info={info}
        style={style}
        onOpen={s.openP}
      />
    );
  const p: Person = items ? (it as Item).p : (it as Person);
  const i: number = items ? (it as Item).ri : k;
  return (
    <WRow
      key={p.id}
      p={p}
      i={i}
      style={style}
      selected={s.sel.has(p.id)}
      info={info}
      pm={s.pm}
      types={s.types}
      lists={s.lists}
      statuses={s.shownSts}
      date={s.date}
      reset={s.reset}
      write={s.write}
      onToggle={s.toggle}
      onExit={s.exit}
      onOpen={s.openP}
      save={s.save}
      commit={s.commit}
      paste={s.paste}
    />
  );
}

/** The rows, or a card saying why there are none. */
export function WeaponTable({ s }: { s: WeaponsApi }) {
  const { rows, items, dq, unit, room, clear, empty, filter, sort, write } = s;
  const rowH = useRowH(ROW_H, ROW_COMPACT);
  const box = useTableHeight();
  if (rows.length === 0)
    return (
      <div className="ui-card empty" ref={box.ref}>
        {dq.trim() || unit !== 'all' || room != null ? (
          <>
            {'Κανείς δεν ταιριάζει. '}
            <Button variant="link" onClick={clear}>
              Καθάρισε αναζήτηση και φίλτρα
            </Button>
          </>
        ) : (
          empty
        )}
      </div>
    );
  return (
    // biome-ignore lint/a11y/useSemanticElements: a div with an ARIA role
    <div
      ref={box.ref}
      className={'ptable ptable--weapons wtab' + (write ? ' wtab--write' : '')}
      role="table"
      aria-rowcount={items ? items.length : rows.length}
      data-rowh={rowH}
      data-itemof={items ? items.flatMap((x, k) => (x.a ? [] : [k])).join(',') : undefined}
    >
      <VirtualList
        className="weapons__body"
        items={items || rows}
        rowHeight={rowH}
        height={box.height}
        headHeight={WHEAD}
        head={tableHead(s)}
        resetKey={filter + '|' + dq + '|' + unit + '|' + room + '|' + JSON.stringify(sort)}
        renderRow={(it: Person | Item, k: number, style: CSSProperties) => weaponLine(s, it, k, style)}
      />
    </div>
  );
}
