// The «Κινήσεις» tab: the log of weapons going out of and back into the rack.
// Purpose: `MovesView`: one tools line (search and «Εκτός τώρα | Σήμερα | Όλες»), the table and the bottom bar.
//   «Εκτός τώρα» is grouped by reason, each group with «Είσοδος όλων»; «Όλες» has a band for each day. Armed duties show
//   as automatic rows with their hours; they are fixed only with «Άλλαξε» and are not in the bulk entry or fix.
// Does NOT: hold state (model/useMoves.ts), order the lines (model/movesLook.ts) or write a move (the dialogs of
//   features/weapon-move do).
// Owner layer: renderer/pages/weapons. Why: new look, step 2; Michael, 18/10: «όπως οι εξοδούχοι και οι παραμένοντες».
// Covering test: test/screens-main.test.ts (weapons--moves), test/weapons-moves-screen.test.ts.
import type { ChangeEvent, CSSProperties, ReactNode } from 'react';
import { BulkFixDialog, DutyFixDialog, EditMoveDialog, WeaponInDialog, reasonLbl } from '../../../features/weapon-move';
import { useRowH } from '../../../shared/lib/prefs';
import { ActiveFilter, Button, Segmented, useMedia, VirtualList } from '../../../shared/ui';
import { nowHM } from '../../../../shared/dates';
import { dutyShows } from '../../../shared/lib/dutyShows';
import { MV_HEAD, ROW_COMPACT, ROW_H } from '../model/layout';
import type { MoveItem } from '../model/movesLook';
import { useMoves, type MovesApi, type MovesProps } from '../model/useMoves';
import { DutyEndedBanner } from './DutyEndedBanner';
import { MBand } from './MBand';
import { MovesDock } from './MovesDock';
import { MRow } from './MRow';

/** Search, the three views, and the reason filter when one comes from elsewhere. */
function movesTools(s: MovesApi) {
  const { nav, view, openN, dayLbl, dayN, q, setQ, reasonF, clear, log } = s;
  const { guard } = dutyShows(s.state.settings);
  return (
    <div className="wtools">
      <div className="wtools__find">
        <input
          type="search"
          className="ui-input wtools__search"
          aria-label="Αναζήτηση στις κινήσεις"
          placeholder="Όνομα ή αριθμός όπλου"
          data-tip="Βρίσκει όνομα, ΑΣΜ, αριθμό όπλου ή θέση (Ε 23)"
          value={q}
          onChange={(e: ChangeEvent<HTMLInputElement>) => setQ(e.target.value)}
        />
      </div>
      <Segmented
        value={view}
        onChange={(v: string) => nav.set({ wmoves: v })}
        items={[
          {
            value: 'open',
            label: 'Εκτός τώρα ' + openN,
            tip:
              'Όπλα που δεν έχουν μπει: κινήσεις χωρίς είσοδο' +
              (guard ? ' και ένοπλες υπηρεσίες που τρέχουν' : '') +
              ', ένα όπλο μία φορά. Ο τίτλος της σελίδας μετράει και όσα είναι σε επισκευή',
          },
          {
            value: 'day',
            label: dayLbl + ' ' + dayN,
            tip:
              'Όσα βγήκαν ή μπήκαν τη μέρα' +
              (guard ? ', όσα ήταν εκτός, και τα νούμερα των ένοπλων υπηρεσιών' : ' και όσα ήταν εκτός'),
          },
          { value: 'all', label: 'Όλες', tip: 'Όλες οι κινήσεις (' + log.length + ')' },
        ]}
      />
      <ActiveFilter parts={[reasonF && 'Λόγος ' + reasonLbl(reasonF)]} onClear={clear} />
    </div>
  );
}

/** The header row: tick all, then the column names of the view. */
function movesHead(s: MovesApi, narrow: boolean) {
  const { ticks, allSel, setSel, view } = s;
  return (
    // biome-ignore lint/a11y/useFocusableInteractive: a div with role="row"
    // biome-ignore lint/a11y/useSemanticElements: a div with an ARIA role
    <div className="wtab__head" role="row">
      <span>
        <input
          type="checkbox"
          className="ui-check"
          aria-label="Επιλογή όλων"
          data-tip={
            'Όλες οι κινήσεις που φαίνονται' +
            (dutyShows(s.state.settings).guard ? ' (όχι οι αυτόματες των ένοπλων υπηρεσιών)' : ' (όχι οι αυτόματες)') +
            '. Shift-κλικ σε δύο γραμμές τσεκάρει ό,τι είναι ανάμεσα.'
          }
          disabled={!ticks.length}
          checked={allSel}
          onChange={() => setSel(allSel ? new Set() : new Set(ticks))}
        />
      </span>
      <span>Όπλο</span>
      <span>Ποιος το έχει</span>
      {view !== 'open' && <span>Λόγος</span>}
      <span>Βγήκε</span>
      <span>{view === 'open' ? 'Εκτός για' : 'Μπήκε'}</span>
      {!narrow && <span>Παρατήρηση</span>}
      <span />
    </div>
  );
}

/** Why there are no rows. */
function movesEmpty(s: MovesApi) {
  const { dq, reasonF, clear, view, box } = s;
  return (
    <div className="ui-card empty" ref={box.ref}>
      {dq.trim() || reasonF ? (
        <>
          {'Καμία κίνηση δεν ταιριάζει. '}
          <Button variant="link" onClick={clear}>
            Καθάρισε αναζήτηση και φίλτρο
          </Button>
        </>
      ) : view === 'open' ? (
        'Όλα τα όπλα είναι μέσα στον οπλοβαστό. Για έξοδο: τσέκαρε άτομα στα «Όπλα» ή πάτα «Έξοδος» στη γραμμή του.'
      ) : (
        'Καμία κίνηση.'
      )}
    </div>
  );
}

/** The rows and bands, or a card saying why there are none. */
function MovesTable({ s, narrow }: { s: MovesApi; narrow: boolean }) {
  const { items, rows, dq, reasonF, view, box, sel, pm, lists, today, toggle, setInFor, setEdit, setFix, openP } = s;
  const rowH = useRowH(ROW_H, ROW_COMPACT);
  const firstAll = items.find((x) => x.kind === 'band' && x.ids.length > 0);
  const now = nowHM();
  const { guard, cadre } = dutyShows(s.state.settings);
  if (rows.length === 0) return movesEmpty(s);
  const line = (it: MoveItem, style: CSSProperties) =>
    it.kind === 'band' ? (
      <MBand key={it.key} band={it} style={style} first={it === firstAll} onIn={setInFor} />
    ) : (
      <MRow
        key={it.m.id}
        m={it.m}
        style={style}
        open={view === 'open'}
        dayBands={view === 'all'}
        selected={sel.has(it.m.id)}
        pm={pm}
        narrow={narrow}
        now={now}
        noGuard={!guard}
        noCadre={!cadre}
        lists={lists}
        today={today}
        onToggle={toggle}
        onIn={setInFor}
        onEdit={setEdit}
        onFix={setFix}
        onOpen={openP}
      />
    );
  return (
    // biome-ignore lint/a11y/useSemanticElements: a div with an ARIA role
    <div
      ref={box.ref}
      className={'ptable ptable--moves wtab wmoves wmoves--' + (view === 'open' ? 'open' : 'log')}
      role="table"
      aria-rowcount={rows.length}
    >
      <VirtualList
        className="weapons__body"
        items={items}
        rowHeight={rowH}
        height={box.height}
        headHeight={MV_HEAD}
        head={movesHead(s, narrow)}
        resetKey={view + '|' + reasonF + '|' + dq}
        renderRow={(it: MoveItem, _i: number, style: CSSProperties) => line(it, style)}
      />
    </div>
  );
}

/** The «Κινήσεις» tab. `paper` = the paper buttons of the bottom bar. */
export function MovesView({ paper, ...props }: MovesProps & { paper?: ReactNode }) {
  const s = useMoves(props);
  const { edit, setEdit, fix, setFix, inFor, setInFor, bulkFix, setBulkFix, setSel } = s;
  const narrow = useMedia('(max-width: 1100px)');
  return (
    <>
      <DutyEndedBanner pm={props.pm} />
      {movesTools(s)}
      <MovesTable s={s} narrow={narrow} />
      <MovesDock s={s} paper={paper} />
      {edit && <EditMoveDialog m={edit} onClose={() => setEdit(null)} />}
      {fix && <DutyFixDialog row={fix} onClose={() => setFix(null)} />}
      {inFor && <WeaponInDialog ids={inFor} onClose={() => setInFor(null)} onDone={() => setSel(new Set())} />}
      {bulkFix && <BulkFixDialog ids={bulkFix} onClose={() => setBulkFix(null)} onDone={() => setSel(new Set())} />}
    </>
  );
}
