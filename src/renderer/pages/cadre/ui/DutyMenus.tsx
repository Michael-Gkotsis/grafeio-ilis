// The menus of a picked range in the «Υπηρεσίες στελεχών» grid.
// Purpose: `PersonMenu` (a member: pick one of the services of his group, or all, or remove) and `SvcMenu` (a service: pick a
//   member, the ones who fit first), each with a ⚠ on what does not fit (it still saves, with a cause).
// Does NOT: write anything (it calls `onPick` and `onRemove`; model/useDutyWrite.tsx writes).
// Owner layer: renderer/pages/cadre. Why: ported from main (screens/cadreDuty.ts, #344, 17/11).
// Covering test: test/cadre-duty-screens.test.ts.
import { useMemo, useState } from 'react';
import { dutyCfgOf, inGroup, monthLimit, nameOf, personOf, runsOn, type Reason } from '../../../../shared/cadreDuty';
import { dm, dmy, type ISODate } from '../../../../shared/dates';
import type { Cadre, CadreService } from '../../../../shared/domain';
import { rankTxt } from '../../../../shared/ranks';
import { useStore } from '../../../shared/model';
import { GoLink } from '../../../shared/ui';
import { daysLabel, rangeReasons, reasonTip } from '../model/dutyReasons';

const dayText = (days: ISODate[]) => daysLabel(days, { one: dmy, short: dm });

/** The ⚠ mark next to an item; strong (red) when the limit and the extra are over. Its reasons are the title (P-119 b). */
function Warn({ reasons }: { reasons: Reason[] }) {
  if (!reasons.length) return null;
  return (
    <b
      className={'mg-menu__warn' + (reasons.some((r) => r.strong) ? ' is-strong' : '')}
      role="img"
      aria-label={'Προειδοποίηση: ' + reasons.map((r) => r.text).join(' · ')}
      title={reasonTip(reasons)}
    >
      ⚠
    </b>
  );
}

/** Props of `PersonMenu`. */
export interface PersonMenuProps {
  c: Cadre;
  days: ISODate[];
  onPick: (svc: CadreService, reasons: Reason[]) => void;
  onRemove: () => void;
  onInfo: () => void;
}

/** The menu of a member: the services of his group (or all), «Βγάλε» and «Στοιχεία υπηρεσιών…». */
export function PersonMenu({ c, days, onPick, onRemove, onInfo }: PersonMenuProps) {
  const { state } = useStore();
  const cfg = dutyCfgOf(state.settings);
  const p = personOf(state, c.id);
  const [all, setAll] = useState(false);
  const mine = cfg.groups.filter((g) => inGroup(p, g.id));
  const groups = !all && mine.length ? mine : cfg.groups;
  const has = days.some((d) => state.cadreDuties?.some((x) => x.cid === c.id && x.date === d));
  const n = days.length;
  const list = useMemo(
    () =>
      groups.map((g) => ({
        g,
        items: g.services.map((v) => {
          const ds = n > 1 ? days.filter((d) => runsOn(v, d)) : days;
          return { v, ds, reasons: ds.length ? rangeReasons(state, c, v, ds) : [] };
        }),
      })),
    [
      groups,
      days,
      state.cadreDuties,
      state.cadreAbs,
      state.cadreNoDuty,
      state.cadreDutyOf,
      state.guards,
      state.dutyLog,
      state.settings,
      c,
    ],
  );
  // one line on purpose: test/ux-names.test.ts reads the source and wants a GoLink, never plain text
  const settingsLink = (
    <GoLink view="cadre" params={{ cview: 'duty', cpart: 'limits' }}>
      Στελέχη › Υπηρεσίες › Όρια
    </GoLink>
  );
  return (
    <>
      <div className="mg-menu__head">
        <b>
          {rankTxt(c)} {c.last}
        </b>
        <span>{dayText(days)}</span>
      </div>
      <div className="mg-menu__list">
        {!cfg.groups.length && (
          <p className="note" style={{ margin: '4px 8px' }}>
            Δεν υπάρχουν υπηρεσίες στελεχών. Φτιάξ' τες στις {settingsLink}.
          </p>
        )}
        {list.map(({ g, items }) => (
          <div key={g.id} className="mg-menu__grp">
            {(cfg.groups.length > 1 || all) && <small>{g.name}</small>}
            {items.map(({ v, ds, reasons }) => (
              <button
                type="button"
                role="menuitem"
                key={v.id}
                className="mg-menu__it"
                disabled={!ds.length}
                onClick={() => onPick(v, reasons)}
                data-tip={
                  reasons.length
                    ? reasonTip(reasons) + '\n(γράφεται με αιτία)'
                    : ds.length
                      ? undefined
                      : 'Δεν γίνεται αυτές τις μέρες'
                }
                data-tip-side="right"
              >
                <i className="mg-sw mg-sw--code mg-duty">{v.short}</i>
                <span>{v.name}</span>
                <Warn reasons={reasons} />
              </button>
            ))}
          </div>
        ))}
        {list.flatMap(({ items }) => items).some((x) => x.reasons.length) && (
          <div className="mg-menu__note" data-why-list="">
            {list
              .flatMap(({ items }) => items)
              .filter((x) => x.reasons.length)
              .map(({ v, reasons }) => (
                <div key={v.id}>
                  ⚠ {v.short}: {reasons.map((r) => r.text).join(' · ')}
                </div>
              ))}
          </div>
        )}
        {mine && (
          <button type="button" role="menuitem" className="mg-menu__it" onClick={() => setAll(!all)}>
            <span className="muted">{all ? 'Μόνο της ομάδας του' : 'Όλες οι υπηρεσίες…'}</span>
          </button>
        )}
        <div className="mg-menu__sep" />
        <button
          type="button"
          role="menuitem"
          className="mg-menu__it"
          disabled={!has}
          data-tip={has ? undefined : 'Δεν έχει υπηρεσία του προγράμματος σε αυτές τις μέρες'}
          onClick={onRemove}
        >
          <i className="mg-sw mg-clr">⌫</i>
          <span>Βγάλε</span>
        </button>
        <button type="button" role="menuitem" className="mg-menu__it" onClick={onInfo}>
          <span>Στοιχεία υπηρεσιών…</span>
        </button>
      </div>
    </>
  );
}

/** Props of `SvcMenu`. */
export interface SvcMenuProps {
  svc: CadreService;
  days: ISODate[];
  onPick: (c: Cadre, reasons: Reason[]) => void;
  onRemove: (ids: string[]) => void;
}

/** The menu of a service: who does it now (to remove), then the members, the ones who fit first. */
export function SvcMenu({ svc, days, onPick, onRemove }: SvcMenuProps) {
  const { state } = useStore();
  const n = days.length;
  const day = (state.cadreDuties || []).filter((x) => x.svc === svc.id && days.includes(x.date));
  const rows = useMemo(
    () =>
      state.cadreList
        .filter((c) => c.active)
        .map((c) => ({
          c,
          reasons: rangeReasons(
            state,
            c,
            svc,
            days.filter((d) => runsOn(svc, d) || n === 1),
          ),
          lim: monthLimit(state, c, days[0].slice(0, 7)),
        }))
        .sort((a, b) => a.reasons.length - b.reasons.length || a.lim.done - b.lim.done),
    [
      state.cadreList,
      state.cadreDuties,
      state.cadreAbs,
      state.cadreNoDuty,
      state.cadreDutyOf,
      state.guards,
      state.dutyLog,
      state.settings,
      svc,
      days,
    ],
  );
  const pm = new Map(state.cadreList.map((c) => [c.id, c]));
  return (
    <>
      <div className="mg-menu__head">
        <b>{svc.name}</b>
        <span>{dayText(days)}</span>
      </div>
      {day.length > 0 && (
        <div className="mg-menu__list">
          {day.map((x) => (
            <button type="button" role="menuitem" key={x.id} className="mg-menu__it" onClick={() => onRemove([x.id])}>
              <i className="mg-sw mg-clr">⌫</i>
              <span>
                Βγάλε {nameOf(pm.get(x.cid))}
                {n > 1 ? ' (' + dm(x.date) + ')' : ''}
              </span>
            </button>
          ))}
          <div className="mg-menu__sep" />
        </div>
      )}
      <div className="mg-menu__list mg-menu__scroll">
        {rows.map(({ c, reasons, lim }) => (
          <button
            type="button"
            role="menuitem"
            key={c.id}
            className="mg-menu__it"
            onClick={() => onPick(c, reasons)}
            data-tip={reasons.length ? reasonTip(reasons) + '\n(γράφεται με αιτία)' : undefined}
            data-tip-side="right"
          >
            <span style={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis' }}>
              {rankTxt(c)} {c.last}
            </span>
            {reasons.length > 0 && (
              <small className="muted mg-menu__why" data-why="">
                {reasons.map((r) => r.text).join(' · ')}
              </small>
            )}
            <small className="muted">
              {lim.done}/{lim.effBase}
              {lim.extra ? '+' + lim.extra : ''}
            </small>
            <Warn reasons={reasons} />
          </button>
        ))}
      </div>
      {day.length > 1 && n === 1 && (
        <div className="mg-menu__note">
          Η υπηρεσία έχει {day.length} άτομα αυτή τη μέρα (προβλέπονται {svc.perDay}).
        </div>
      )}
    </>
  );
}
