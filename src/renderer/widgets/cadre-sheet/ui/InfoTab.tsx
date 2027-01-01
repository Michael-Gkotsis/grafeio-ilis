// The «Στοιχεία» tab of the cadre sheet.
// Purpose: `InfoTab` lists the data of the member and the «Διαγραφή στελέχους…» button.
// Does NOT: delete anything (the sheet's dialog and model/actions.ts do).
// Owner layer: renderer/widgets/cadre-sheet. Why: moved verbatim from screens/cadre.ts (Phase 5.3c).
// Covering test: test/cadre.test.ts.
import type { Cadre, Settings } from '../../../../shared/domain';
import type { LimitInfo } from '../../../../core/duty/dutyLimit';
import { cadreLeaving } from '../../../../core/people/leaveGroup';
import { HK, hkRowLabel } from '../../../../shared/unit';
import { HeldBlock } from '../../../entities/asset';
import { PlaceRows } from '../../../entities/room-place';
import { RankNextRow } from '../../../features/new-ranks';
import { OwnBlock } from '../../../features/own-fields';
import { Writable } from '../../../shared/model';
import { LivesInRow } from './LivesInRow';
import { Button } from '../../../shared/ui';
import { fnShown } from '../../../shared/lib/functions';

// The planned leave of the strength («Φεύγει από τη δύναμη στις dd/mm: …»), as one full-width row.
function leavingRows(line: string) {
  return (
    <>
      <dt className="kv__full">Φεύγει</dt>
      <dd className="kv__full" data-cadre-leaving="">
        {line}
      </dd>
    </>
  );
}

/** «Όριο σε θέσεις στρατιωτών»: two cells of the list. */
function limitRows(lim: LimitInfo, duty: boolean) {
  return (
    <>
      <dt className="kv__full">Όριο σε θέσεις στρατιωτών</dt>
      <dd className="kv__full" data-cadre-limit="">
        <span className={lim.over ? 'lim is-over' : 'lim'}>{lim.txt} τον μήνα</span>{' '}
        <span className="muted" style={{ fontSize: '12px' }}>
          ({lim.own ? 'δικό του όριο' : duty ? 'όριο κατηγορίας, όπως στο πρόγραμμα στελεχών' : 'όριο κατηγορίας'}
          {lim.over ? ' · πάνω από το όριο' : ''})
        </span>
      </dd>
    </>
  );
}

/**
 * The tab. @param wtxt weapon text, from `cadreSheetView` @param dutyOf the duty options of the member as a line ('' = none)
 * @param onDuty opens «Στοιχεία υπηρεσιών» @param lim the monthly limit in the soldiers' posts (null = nothing to show)
 * @param st rows of closed functions do not show («Ρυθμίσεις › Λειτουργίες»)
 * @param onLeave closes the card before «Θάλαμοι» opens
 */
export function infoTab(
  c: Cadre,
  wtxt: string,
  onDelete: () => void,
  dutyOf: string,
  onDuty: () => void,
  lim: LimitInfo | null,
  today?: string,
  st: Settings | object = {},
  onLeave: () => void = () => {},
) {
  const duty = fnShown(st, 'cadre.duty');
  const leaving = today ? cadreLeaving(c, today) : null;
  return (
    <>
      <dl className="kv">
        {leaving && leavingRows(leaving.line)}
        <dt>Βαθμός</dt>
        <dd>{c.rank || '—'}</dd>
        <RankNextRow who="c" id={c.id} next={c.rankNext} />
        <dt>Προέλευση</dt>
        <dd>{c.origin || '—'}</dd>
        <dt>Ο/Σ</dt>
        <dd>{c.spec || '—'}</dd>
        <dt>Φύλο</dt>
        <dd>{c.sex === 'Α' ? 'Α (άνδρας)' : c.sex === 'Θ' ? 'Θ (γυναίκα)' : '—'}</dd>
        {duty && c.si && <dt>Σ.Ι.</dt>}
        {duty && c.si && <dd>{c.si}</dd>}
        <dt>Επίθετο</dt>
        <dd>{c.last || '—'}</dd>
        <dt>Όνομα</dt>
        <dd>{c.first || '—'}</dd>
        <dt>ΑΜ</dt>
        <dd className="num">{c.am || '—'}</dd>
        <dt>Τηλέφωνο</dt>
        <dd className="num">{c.phone || '—'}</dd>
        <dt>Θέση</dt>
        <dd>{c.role || '—'}</dd>
        {c.active && <LivesInRow c={c} />}
        {c.active && <PlaceRows who={`c:${c.id}`} onLeave={onLeave} />}
        {fnShown(st, 'hkai') && <dt>Γραμμή {HK()}</dt>}
        {fnShown(st, 'hkai') && <dd>{hkRowLabel(c.hk)}</dd>}
        {duty && c.monthMax != null && <dt className="kv__full">Υπηρεσίες τον μήνα</dt>}
        {duty && c.monthMax != null && <dd className="kv__full">το πολύ {c.monthMax}</dd>}
        {lim && fnShown(st, 'guard') && limitRows(lim, duty)}
        {fnShown(st, 'weapons') && <dt>Όπλο</dt>}
        {fnShown(st, 'weapons') && <dd>{wtxt || '—'}</dd>}
        <dt>Σε δύναμη</dt>
        <dd>{c.active ? 'Ναι' : 'Όχι'}</dd>
        <HeldBlock cid={c.id} />
        {duty && dutyOf && <dt className="kv__full">Υπηρεσίες στελεχών</dt>}
        {duty && dutyOf && (
          <dd className="kv__full" data-cadre-dutyof="">
            {dutyOf}
          </dd>
        )}
        <OwnBlock who="c" personKey={'c:' + c.id} title={[c.last, c.first].filter(Boolean).join(' ')} />
      </dl>
      <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
        {duty && (
          <Button
            variant="outline"
            onClick={onDuty}
            data-tip="Ομάδα υπηρεσιών, όριο του μήνα και περιορισμοί (ελαφράς, μητέρα…)"
          >
            Στοιχεία υπηρεσιών…
          </Button>
        )}
        <Writable>
          <Button variant="ghost" onClick={() => onDelete()}>
            Διαγραφή στελέχους…
          </Button>
        </Writable>
      </div>
    </>
  );
}
