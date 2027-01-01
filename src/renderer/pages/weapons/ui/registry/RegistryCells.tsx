// The words of a register item: its holder and what it is doing now.
// Purpose: `HolderName` (rank, surname in bold, name; «στέλεχος», «εκτός δύναμης»), `nowText` (the «Τώρα» /
//   «Κατάσταση» column and its tip) and `sinceWords` (the day and hour a weapon left).
// Does NOT: decide what the item is doing (core/assets/weaponNow.ts does) or read the store.
// Owner layer: renderer/pages/weapons. Why: new look, steps 3 and 4: the list and the card use the same words.
// Covering test: test/weapon-now.test.ts, test/pr233-register-view.test.ts.
import { holderOut, maintState, STATE_TXT, type AssetRow } from '../../../../../core/assets/assets';
import type { AssetNow } from '../../../../../core/assets/weaponNow';
import { dm, dmy } from '../../../../../core/lib/dates';
import type { WeaponMove } from '../../../../../core/model/records';
import type { AppState } from '../../../../../core/model/state';
import { rankTxt } from '../../../../../shared/ranks';
import { holderSaid } from '../../../../features/asset-edit';
import { sidesOf } from '../../../../shared/lib/functions';
import { Badge } from '../../../../shared/ui';

const KIND_TXT: Record<string, string> = { cadre: 'στέλεχος', unit: 'άλλη μονάδα', ext: 'φυσ. πρόσωπο' };

/** The holder of an item in a row: «ΛΧΙΑΣ **ΠΑΠΑΣ** ΝΙΚΟΣ», or «Αχρέωτο». */
export function HolderName({
  state,
  a,
}: {
  state: Pick<AppState, 'people' | 'cadreList' | 'settings'>;
  a: AssetRow['a'];
}) {
  const h = a.holder;
  if (!h) return <span className="reg__muted">Αχρέωτο</span>;
  const who =
    h.k === 'person'
      ? state.people.find((p) => p.id === h.pid)
      : h.k === 'cadre'
        ? (state.cadreList || []).find((c) => c.id === h.cid)
        : undefined;
  const out = holderOut(state, h);
  // the mark tells a cadre member from a soldier, so it needs both sides open
  const mark = h.k !== 'person' && (sidesOf(state.settings) === 'all' || h.k !== 'cadre');
  return (
    <span data-tip={holderSaid(state, h) + (out ? ' · χρεωμένο σε άτομο εκτός δύναμης' : '')}>
      {who ? (
        <>
          {rankTxt(who)} <b>{who.last}</b> {who.first}
        </>
      ) : (
        holderSaid(state, h).replace(/ \((άλλη μονάδα|φυσικό πρόσωπο|στέλεχος)\)$/, '')
      )}
      {mark && <small className="reg__muted"> ({KIND_TXT[h.k]})</small>}
      {out && (
        <>
          {' '}
          <Badge tone="warn">εκτός δύναμης</Badge>
        </>
      )}
    </span>
  );
}

/** «από 09:10» today, «από 30/12» before; `long` = «από σήμερα 09:10», «από 30/12 09:10». */
export function sinceWords(m: WeaponMove, today: string, long = false): string {
  if (long) return 'από ' + (m.outDay === today ? 'σήμερα' : dm(m.outDay)) + ' ' + m.outTime;
  return 'από ' + (m.outDay === today ? m.outTime : dm(m.outDay));
}

/** The maintenance words of an item in its place: late, near, or nothing. */
export function maintWords(a: AssetRow['a'], today: string, warn: number): { text: string; tone: string } | null {
  const m = maintState(a, today, warn);
  if (m === 'overdue') return { text: 'Συντήρηση από ' + dm(a.maint!.next!), tone: 'bad' };
  if (m === 'soon') return { text: 'Συντήρηση ως ' + dm(a.maint!.next!), tone: 'warn' };
  return null;
}

/** What the «Τώρα» column writes: a strong word, the rest, and the colour. */
export interface NowText {
  word: string;
  rest: string;
  tone: '' | 'warn' | 'bad' | 'muted';
  tip: string;
}

/** `noDuty`: «Υπηρεσίες» is closed, so the text of a duty is not shown. */
export function nowText(
  now: AssetNow,
  a: AssetRow['a'],
  o: { today: string; warn: number; noDuty?: boolean },
): NowText {
  const next = a.maint?.next ? 'Επόμ. συντ. ' + dmy(a.maint.next).slice(3) : '';
  const make = (word: string, rest: string, tone: NowText['tone']): NowText => ({
    word,
    rest,
    tone,
    tip: [(word + ' ' + rest).trim(), next].filter(Boolean).join(' · '),
  });
  if (now.k === 'out' || now.k === 'away') {
    const why = now.duty && o.noDuty ? '' : now.why;
    return make(now.word, [why, now.move && sinceWords(now.move, o.today)].filter(Boolean).join(' '), 'warn');
  }
  if (now.k !== 'in') return make(now.word + (now.why ? ', ' + now.why : ''), '', 'bad');
  const m = maintWords(a, o.today, o.warn);
  // material says «Λειτουργικό»; a maintenance that is late or near takes its place
  const quiet = now.word === STATE_TXT.ok;
  if (m) return make(quiet ? m.text : now.word, quiet ? '' : m.text, m.tone as NowText['tone']);
  return make(now.word, a.warOnly ? 'εμπόλεμη' : '', 'muted');
}
