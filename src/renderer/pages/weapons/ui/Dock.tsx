// The bar at the bottom of «Όπλα ανά άτομο»: one line, sticky.
// Purpose: `Dock`: with nobody ticked «Ξανά οι ίδιοι», «Από υπηρεσία» and the paper (header, signatures, Excel, print);
//   with somebody ticked the same bar turns dark: the reasons with their keys 1-9, «Άλλος λόγος…», the hour, «Είσοδος»
//   and «Καθάρισε». `PaperButtons` are the paper buttons (also on the tab «Κινήσεις»).
// Does NOT: hold state (`s` comes from model/useWeapons.ts); the keys 1-9 are handled in model/useWeaponBulk.ts.
// Owner layer: renderer/pages/weapons. Why: new look, step 1: the pick bar, the bulk bar and the header buttons in one.
// Covering test: test/weapons-look-screen.test.ts, test/screens-main.test.ts.
import type { MouseEvent } from 'react';
import { Key } from '../../../features/weapon-move';
import { SigsMenu } from '../../../widgets/export';
import { Button, Icon } from '../../../shared/ui';
import { cx } from '../../../shared/lib/cx';
import { dutyShows } from '../../../shared/lib/dutyShows';
import { dm, dow } from '../../../../shared/dates';
import { HK } from '../../../../shared/unit';
import { skipTxt } from '../../../../shared/weapons';
import { barWord } from '../model/look';
import type { WeaponsApi } from '../model/useWeapons';
import { PickMenu } from './PickMenu';

const printTip = (hkai: boolean) =>
  'Κατάσταση οπλισμού με ' + (hkai ? 'την κεφαλίδα της ' + HK() : 'κεφαλίδα') + ' και στήλη υπογραφής';

/** Header picker, signatures, Excel and print. */
export function PaperButtons({ s }: { s: WeaponsApi }) {
  const { date, xl, exportXl, hp } = s;
  return (
    <span className="wdock__paper">
      {hp.node}
      <SigsMenu
        form="weapons"
        date={date}
        label="ο Οπλισμός"
        disabled={xl}
        headId={hp.headId}
        go={exportXl}
        variant="link"
      />
      <Button
        variant="outline"
        disabled={xl}
        onClick={() => exportXl(false)}
        data-tip="Κατάσταση οπλισμού με στήλη υπογραφής, και ένα φύλλο για κάθε φίλτρο (χωρίς όπλο, άοπλοι με όπλο, ίδιος αριθμός, να παραδώσουν)"
      >
        {xl ? 'Δημιουργία…' : 'Αποθήκευση σε Excel'}
      </Button>
      <Button
        variant="outline"
        disabled={xl}
        onClick={() => exportXl(true)}
        data-tip={printTip(dutyShows(s.state.settings).hkai)}
        data-tip-side="left"
      >
        {Icon.print}Εκτύπωση
      </Button>
    </span>
  );
}

/** «Ξανά οι ίδιοι» and «Από υπηρεσία». */
function Picks({ s }: { s: WeaponsApi }) {
  const { redo, duties, byIds, tick, dutyOut, date, today } = s;
  const day = date === today ? 'σήμερα' : dow(date) + ' ' + dm(date);
  return (
    <>
      <PickMenu
        label="Ξανά οι ίδιοι"
        tip="Οι τελευταίες ομαδικές έξοδοι: τσεκάρει όσους είναι ακόμα σε δύναμη με όπλο και μέσα στον οπλοβαστό"
        empty="Δεν έχει γίνει ακόμα ομαδική έξοδος."
        items={redo.map((g) => ({
          key: g.reason + g.day + g.time,
          text: g.reason + ' ' + dm(g.day) + ' ' + g.time,
          sub: g.pids.length + ' άτομα',
          pick: () => tick(byIds(g.pids), g.reason + ' ' + dm(g.day) + ' ' + g.time),
        }))}
      />
      {dutyShows(s.state.settings).guard && (
        <PickMenu
          label="Από υπηρεσία"
          tip={'Οι υπηρεσίες ' + day + ': τσεκάρει τους ανθρώπους τους και ρωτά ώρα και λόγο πριν γραφτεί η έξοδος'}
          empty={'Δεν υπάρχουν υπηρεσίες ' + (date === today ? 'σήμερα' : dm(date)) + '.'}
          items={duties.map((d) => ({
            key: d.block,
            text: d.name,
            sub: d.pids.length + (d.armed ? ' · ένοπλη' : ''),
            pick: () => dutyOut(byIds(d.pids), d.name),
          }))}
        />
      )}
    </>
  );
}

/** The reason buttons (keys 1-9), «Άλλος λόγος…» and the hour; or why nobody can go out. */
function Reasons({ s }: { s: WeaponsApi }) {
  const { sel, selIn, outReasons, setOutReason, setOutFor, outNow, lastReason, selOut, sp, hm } = s;
  if (!selIn.length)
    return selOut.length ? null : (
      <span className="wdock__why">Κανένας δεν μπορεί να βγει{skipTxt(sp) ? ': ' + skipTxt(sp) : ''}</span>
    );
  const ask = (r: string) => {
    setOutReason(r);
    setOutFor(selIn.map((p) => p.id));
  };
  return (
    <>
      <b className="wdock__word">{barWord(selIn.length, sel.size)}</b>
      <span className="wdock__reasons">
        {outReasons.map((r, i) => (
          <button
            key={r}
            type="button"
            className="wdock__reason"
            onClick={(e: MouseEvent<HTMLButtonElement>) => (e.shiftKey ? ask(r) : void outNow(r))}
            data-tip={
              'Έξοδος για ' +
              r +
              ' τώρα, με «Αναίρεση» (Shift+κλικ: διάλεξε ώρα)' +
              (i < 9 ? ' · πλήκτρο ' + (i + 1) : '')
            }
          >
            <Key n={i} />
            {r}
          </button>
        ))}
      </span>
      <button
        type="button"
        className="wdock__link"
        onClick={() => ask('')}
        data-tip="Άλλη ώρα ή μέρα, παρατήρηση, ή άλλος λόγος"
      >
        Άλλος λόγος…
      </button>
      <button type="button" className="wdock__link" onClick={() => ask(lastReason)} data-tip="Άλλη ώρα ή μέρα">
        Ώρα {hm}
      </button>
    </>
  );
}

/** The ticked bar: reasons, «Είσοδος», who is not shown, «Καθάρισε». */
function Ticked({ s }: { s: WeaponsApi }) {
  const { setSel, hidN, cadreN, setOnlySel, onlyS, selOut, setInFor } = s;
  const plan = s.nav.params.wview === 'plan';
  return (
    <>
      <Reasons s={s} />
      <span className="wdock__end">
        {selOut.length > 0 && (
          <button
            type="button"
            className="wdock__link wdock__link--in"
            onClick={() => setInFor(selOut.map((m) => m.id))}
          >
            Είσοδος {selOut.length} {selOut.length === 1 ? 'όπλου' : 'όπλων'}…
          </button>
        )}
        {cadreN > 0 && !plan && (
          <button type="button" className="wdock__link" onClick={() => s.nav.set({ wview: 'plan' })}>
            {cadreN} {cadreN === 1 ? 'στέλεχος' : 'στελέχη'} από την κάτοψη
          </button>
        )}
        {hidN > 0 && !onlyS && !plan && (
          <button
            type="button"
            className="wdock__link"
            onClick={() => setOnlySel(true)}
            data-tip="Δείχνει μόνο όσους τσέκαρες, όποια φίλτρα κι αν υπάρχουν"
          >
            {hidN} δεν φαίνονται · Δείξε τους
          </button>
        )}
        {onlyS && (
          <button type="button" className="wdock__link" onClick={() => setOnlySel(false)}>
            Πίσω στη λίστα
          </button>
        )}
        <button type="button" className="wdock__link" onClick={() => setSel(new Set())}>
          Καθάρισε
        </button>
      </span>
    </>
  );
}

/** The bottom bar. */
export function Dock({ s }: { s: WeaponsApi }) {
  const ticked = s.sel.size > 0;
  return (
    <div
      className={cx('wdock', ticked && 'wdock--ticked')}
      role="toolbar"
      aria-label={ticked ? 'Έξοδος όπλων' : 'Επιλογή και χαρτί'}
    >
      {ticked ? (
        <Ticked s={s} />
      ) : (
        <>
          <Picks s={s} />
          <PaperButtons s={s} />
        </>
      )}
    </div>
  );
}
