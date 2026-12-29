// The rows of the «Υπηρεσίες στελεχών» grid: one per member («Ανά άτομο») or one per service («Ανά υπηρεσία»).
// Purpose: `dutyCell` (a cell), `usePersonRows` and `useSvcRows`. A row keeps the same object while nothing in it changes, so the
//   memo rows of `MonthGrid` redraw only the row that changed.
// Does NOT: draw the grid, write anything or compute the numbers (core/cadre/duty*.ts).
// Owner layer: renderer/pages/cadre. Why: ported from main (screens/cadreDuty.ts, #344, 17/11).
// Covering test: test/cadre-duty-screens.test.ts.
import { OfficeTag } from '../../../entities/person';
import { useMemo, useRef, type ReactNode } from 'react';
import { colShort } from '../../../../shared/cadre';
import type { UserLists } from '../../../../shared/ranks';
import {
  carryText,
  cellCode,
  duByDay,
  limitText,
  monthLimit,
  nameOf,
  personCells,
  runsOn,
  threeOf,
  type DutyCell,
  type DutySection,
} from '../../../../shared/cadreDuty';
import { dutyCfgOf } from '../../../../shared/cadreDuty';
import { monthLabel, rangeTxt, shiftMonth, type MonthIndex } from '../../../../shared/cadrePlan';
import type { AppState, Cadre, CadreDuty, CadreDutyCfg } from '../../../../shared/domain';
import { rankTxt } from '../../../../shared/ranks';
import { HK } from '../../../../shared/unit';
import { normGreek } from '../../../../core/lib/text';
import { useStore } from '../../../shared/model';
import type { GridCell, GridRow } from '../../../shared/ui';
import { cadreShows, type CadreShows } from './cadreShows';

const sizeClass = (code: string) => (code.length > 3 ? 'mg-s4' : code.length === 3 ? 'mg-s3' : 'mg-s2');

/** Separates a member id from the section id in the row id of a member who is in 2+ groups (PR 2.35). */
export const ROW_SEP = '@';
/** The member id of a grid row id: `s12@g2` and `s12` are both member `s12`. */
export const rowCid = (rowId: string): string => rowId.split(ROW_SEP)[0];

/**
 * The cell of a member on a day: a duty of the schedule (filled), a duty on the soldiers' posts (outlined «Σ»), a status
 * (faint) or «δεν θέλει» (✕).
 */
export function dutyCell(x: DutyCell, soldiers = true): GridCell {
  const tips: string[] = x.roster.map(
    (r) => (r.svc?.name || r.id) + (r.duty.why ? ' · αιτία: ' + r.duty.why : '') + (r.duty.auto ? ' (αυτόματη)' : ''),
  );
  const from = soldiers ? ' (από τις υπηρεσίες των στρατιωτών: ' : ' (θέση: ';
  const seatWord = soldiers ? 'Υπηρεσία στρατιωτών: ' : 'Θέση: ';
  for (const q of x.seat) tips.push(q.svc ? q.svc.name + from + q.label + ')' : seatWord + q.label);
  if (x.state) tips.push(x.state.name + ' · ' + rangeTxt(x.state));
  if (x.noDuty) tips.push('Δεν θέλει υπηρεσία');
  const tip = tips.join('\n') || undefined;
  // a post «Μόνο στελέχη» shows and counts as the service of the schedule that it matches (ΑΥΔΜ), not as «Σ»
  if (x.roster.length || x.seat.some((q) => q.svc)) {
    const code = cellCode(x);
    const dbl = x.seat.length + x.roster.length > 1 ? ' mg-dbl' : '';
    const why = x.roster.some((r) => r.duty.why) ? ' mg-why' : '';
    return { text: code, cls: 'mg-duty ' + sizeClass(code) + dbl + why, tip, mark: x.noDuty };
  }
  if (x.seat.length) return { text: 'Σ', cls: 'mg-seat', tip, mark: x.noDuty };
  if (x.state) return { text: x.state.code, cls: 'mg-' + x.state.fam + ' mg-faint', tip, mark: x.noDuty };
  return x.noDuty ? { tip, mark: true } : {};
}

type CachedRow = { sig: string; row: GridRow };

// The band over the rows of a section: the group, its services and the columns of the ΗΚΑΙ they count in.
function bandOf(sec: DutySection, cfg: CadreDutyCfg, lists: UserLists | undefined, show: CadreShows): ReactNode {
  const g = sec.kind === 'group' ? cfg.groups.find((x) => x.id === sec.id) : undefined;
  const services =
    g?.services
      .map(
        (v) =>
          v.name +
          ' (' +
          (v.h24 ? '24ωρη' : 'ωρες') +
          ', ' +
          v.perDay +
          ' τη μέρα' +
          (v.hkCol && show.hkai ? ', στήλη ' + HK() + ': ' + (colShort(v.hkCol, lists) || v.hkCol) : '') +
          ')',
      )
      .join(' · ') || 'χωρίς υπηρεσίες';
  return (
    <>
      <b>{sec.name}</b>
      {g
        ? ' · ' + services
        : sec.kind === 'free'
          ? ' · μόνο όσα έχουν γίνει με το χέρι στις θέσεις' + (show.soldiers ? ' των στρατιωτών' : '')
          : ''}
      {g && !sec.people.length ? ' · κανείς δεν έχει μπει (Στοιχεία υπηρεσιών του στελέχους)' : ''}
    </>
  );
}

// The three narrow columns at the end of a member row: Σ, Όριο, Μεταφ.
function personTails(lim: ReturnType<typeof monthLimit>, lt: string, ym: string, soldiers: boolean): ReactNode[] {
  const over = lim.done > lim.effBase + lim.extra ? 'mg-over2' : lim.done > lim.effBase ? 'mg-over' : undefined;
  const limTip =
    'Όριο ' +
    lim.base +
    (lim.carry
      ? (lim.carry > 0 ? ' + ' : ' − ') + Math.abs(lim.carry) + ' από ' + monthLabel(shiftMonth(ym, -1))
      : '') +
    (lim.extra ? ' · έξτρα ' + lim.extra : '');
  return [
    <span
      key="s"
      className={over}
      data-tip={
        lim.roster +
        ' πρόγραμμα + ' +
        lim.seat +
        (soldiers ? ' θέσεις στρατιωτών' : ' θέσεις') +
        (lim.hol ? ' · ΣΚ/αργίες: ' + lim.hol : '')
      }
      data-tip-side="left"
    >
      <b>{lim.done || ''}</b>
    </span>,
    <span key="l" data-tip={limTip} data-tip-side="left">
      {lt}
    </span>,
    <span
      key="c"
      className={lim.nextCarry < 0 ? 'mg-neg' : lim.nextCarry > 0 ? 'mg-pos' : undefined}
      data-tip={
        lim.nextCarry
          ? carryText(ym, lim.nextCarry) + ' · Μεταφέρεται στον επόμενο μήνα (όριο ' + (lim.base + lim.nextCarry) + ')'
          : undefined
      }
      data-tip-side="left"
    >
      {lim.nextCarry ? (lim.nextCarry > 0 ? '+' : '−') + Math.abs(lim.nextCarry) : '—'}
    </span>,
  ];
}

/** What the row of a member shows; the signature of the row is made from it. */
interface PersonParts {
  cells: DutyCell[];
  lim: ReturnType<typeof monthLimit>;
  lt: string;
  sig: string;
}
function personParts(
  state: AppState,
  c: Cadre,
  index: MonthIndex,
  ym: string,
  sec: string,
  soldiers: boolean,
): PersonParts {
  const cells = personCells(state, c, index);
  const lim = monthLimit(state, c, ym);
  const lt = limitText(state, c, ym, lim);
  const code = cells.map((x) => cellCode(x) + (x.noDuty ? '!' : '') + (x.roster[0]?.duty.why ? '?' : '')).join('|');
  const sig = [
    sec,
    soldiers,
    rankTxt(c),
    c.spec,
    c.last,
    c.first,
    code,
    lim.done,
    lim.roster,
    lim.seat,
    lim.hol,
    lim.effBase,
    lim.extra,
    lim.base,
    lim.carry,
    lim.nextCarry,
    lt,
    ym,
  ].join('~');
  return { cells, lim, lt, sig };
}
function personRow(
  c: Cadre,
  p: PersonParts,
  ym: string,
  onInfo: (c: Cadre) => void,
  id: string,
  soldiers: boolean,
): GridRow {
  return {
    id,
    head: (
      <button
        type="button"
        className="mg-who"
        onClick={() => onInfo(c)}
        data-tip={rankTxt(c) + ' ' + c.last + ' ' + c.first + ' · Στοιχεία υπηρεσιών'}
        data-tip-side="right"
      >
        <b>{rankTxt(c)}</b>
        {c.spec ? ' (' + c.spec + ')' : ''} {c.last} {c.first}
        <OfficeTag sub={c.sub} />
      </button>
    ),
    cells: p.cells.map((x) => dutyCell(x, soldiers)),
    tails: personTails(p.lim, p.lt, ym, soldiers),
  };
}

/**
 * The rows «Ανά άτομο»: a band per section, then a row per member.
 * @param onInfo - opens «Στοιχεία υπηρεσιών» of a member
 */
export function usePersonRows(
  visibleSecs: DutySection[],
  index: MonthIndex,
  ym: string,
  dep: unknown[],
  onInfo: (c: Cadre) => void,
): GridRow[] {
  const { state } = useStore();
  const cache = useRef(new Map<string, CachedRow>());
  // why a ref: a cached row keeps its click handler, which must open the member through the handler of NOW
  const infoRef = useRef(onInfo);
  infoRef.current = onInfo;
  const show = cadreShows(state.settings);
  return useMemo(() => {
    const cfg = dutyCfgOf(state.settings);
    const old = cache.current;
    const next = new Map<string, CachedRow>();
    const out: GridRow[] = [];
    // a member in 2+ groups has a row in each section; the later rows get `id@section` (the menu strips it, `rowCid`)
    const shown = new Set<string>();
    for (const sec of visibleSecs) {
      out.push({ id: 'band:' + sec.id, head: null, cells: [], band: bandOf(sec, cfg, state.settings.lists, show) });
      for (const c of sec.people) {
        const key = c.id + '|' + sec.id;
        const rid = shown.has(c.id) ? c.id + ROW_SEP + sec.id : c.id;
        shown.add(c.id);
        const parts = personParts(state, c, index, ym, sec.id, show.soldiers);
        const hit = old.get(key);
        const use =
          hit && hit.sig === parts.sig && hit.row.id === rid
            ? hit
            : { sig: parts.sig, row: personRow(c, parts, ym, (x) => infoRef.current(x), rid, show.soldiers) };
        next.set(key, use);
        out.push(use.row);
      }
    }
    cache.current = next;
    return out;
  }, [visibleSecs, index, ym, show.hkai, show.soldiers, ...dep]);
}

/** One cell of a service row: «does not run», empty, or the first three letters of who does it. */
function svcCell(
  v: CadreDutyCfg['groups'][number]['services'][number],
  d: string,
  by: Map<string, CadreDuty[]>,
  pmap: Map<string, Cadre>,
  tally: { filled: number; gaps: number },
): GridCell {
  if (!runsOn(v, d)) return { cls: 'mg-off', tip: 'Δεν γίνεται αυτή τη μέρα' };
  const l = by.get(d + '|' + v.id) || [];
  tally.filled += l.length;
  if (l.length < v.perDay) tally.gaps += v.perDay - l.length;
  if (!l.length) return { cls: 'mg-empty', tip: 'Κενή υπηρεσία' };
  return {
    text: threeOf(pmap.get(l[0].cid)) + (l.length > 1 ? '+' + (l.length - 1) : ''),
    cls: 'mg-duty mg-name3' + (l.length < v.perDay ? ' mg-part' : ''),
    tip: l.map((x) => nameOf(pmap.get(x.cid)) + (x.why ? ' · αιτία: ' + x.why : '')).join('\n'),
  };
}

/** The rows «Ανά υπηρεσία»: a band per group, then a row per service with the first three letters of who does it. */
export function useSvcRows(index: MonthIndex, gf: string, ym: string, q = ''): GridRow[] {
  const { state } = useStore();
  const cfg = dutyCfgOf(state.settings);
  const by = useMemo(() => duByDay(state, ym), [state.cadreDuties, ym]);
  const pmap = useMemo(() => new Map(state.cadreList.map((c) => [c.id, c])), [state.cadreList]);
  return useMemo(() => {
    const out: GridRow[] = [];
    const key = normGreek(q);
    for (const g of cfg.groups) {
      if (gf !== 'all' && gf !== 'g:' + g.id) continue;
      // PE.2: with a search, a group with no matching service has no band
      if (key && !g.services.some((x) => normGreek(x.name + ' ' + x.short).includes(key))) continue;
      out.push({
        id: 'band:' + g.id,
        head: null,
        cells: [],
        band: (
          <>
            <b>{g.name}</b> · {g.services.length} υπηρεσίες
          </>
        ),
      });
      for (const v of g.services.filter((x) => !key || normGreek(x.name + ' ' + x.short).includes(key))) {
        const tally = { filled: 0, gaps: 0 };
        const cells = index.days.map((d) => svcCell(v, d.d, by, pmap, tally));
        out.push({
          id: v.id,
          head: (
            <span className="mg-svc" data-tip={v.name + ' · ' + v.perDay + ' τη μέρα' + (v.h24 ? ' · 24ωρη' : '')}>
              <b>{v.short}</b> {v.name}
            </span>
          ),
          cells,
          tails: [
            <b key="f">{tally.filled || ''}</b>,
            <span key="g" className={tally.gaps ? 'mg-neg' : undefined}>
              {tally.gaps || '—'}
            </span>,
          ],
        });
      }
    }
    return out;
  }, [cfg, index, by, pmap, gf, q]);
}
