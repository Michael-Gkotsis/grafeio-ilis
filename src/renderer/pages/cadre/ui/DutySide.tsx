// The side cards of the «Υπηρεσίες στελεχών» view: «Όρια τον μήνα» and «Έλεγχος μήνα».
// Purpose: `DutySide` shows the limits that are set and the check of the month (empty services, over and under the limit,
//   double duties, duties that break a restriction), with a few lines of each and «… και N ακόμα».
// Does NOT: change anything (the limits change in Στελέχη › Υπηρεσίες › Όρια).
// Owner layer: renderer/pages/cadre. Why: ported from main (screens/cadreDuty.ts, #344, 17/11).
// Covering test: test/cadre-duty-screens.test.ts.
import type { MonthCheck } from '../../../../shared/cadreDuty';
import { shiftMonth } from '../../../../shared/cadrePlan';
import { MONTHS, dm } from '../../../../shared/dates';
import type { CadreDutyCfg } from '../../../../shared/domain';
import { rankTxt } from '../../../../shared/ranks';
import { Badge, Card, GoLink } from '../../../shared/ui';

const acc = (ym: string) => MONTHS[+ym.slice(5, 7) - 1].replace(/ς$/, ''); // «τον Ιανουάριο»
const cap = <T,>(a: T[], n = 5): T[] => a.slice(0, n);
const plus = (n: number) => (n ? ' (+' + n + ' αν χρειαστεί)' : '');
const dayWord = (n: number) => (n === 1 ? ' μέρα' : ' μέρες');

/** The limits card. */
function LimitsInfo({ cfg }: { cfg: CadreDutyCfg }) {
  // one line on purpose: test/ux-names.test.ts reads the source and wants a GoLink, never plain text
  const settingsLink = (
    <GoLink view="cadre" params={{ cview: 'duty', cpart: 'limits' }}>
      Στελέχη › Υπηρεσίες › Όρια
    </GoLink>
  );
  return (
    <Card title="Όρια τον μήνα">
      <div className="duty__kv">
        <span>Αξιωματικοί</span>
        <b>
          {cfg.limits.off.base}
          {plus(cfg.limits.off.extra)}
        </b>
        <span>Υπαξιωματικοί</span>
        <b>
          {cfg.limits.nco.base}
          {plus(cfg.limits.nco.extra)}
        </b>
        <span>Ανάπαυση</span>
        <b>{cfg.rest ? cfg.rest + dayWord(cfg.rest) : 'καμία'}</b>
        <span>Μεταφορά στον επόμενο</span>
        <b>{cfg.carry ? 'Ναι' : 'Όχι'}</b>
        <span>Δίκαιες ΣΚ/αργίες</span>
        <b>{cfg.fairHol ? 'Ναι' : 'Όχι'}</b>
      </div>
      <p className="note" style={{ margin: '6px 0 0' }}>
        Αλλάζουν στις {settingsLink}. Ανά άτομο: «Στοιχεία υπηρεσιών».
      </p>
    </Card>
  );
}

/** The lines of the check that are warnings (over the limit, double, broken, empty). */
function WarnLines({ check, cfg, ym }: { check: MonthCheck; cfg: CadreDutyCfg; ym: string }) {
  return (
    <>
      {check.empty.length > 0 && (
        <div className="duty__it is-warn">
          <b>Κενές υπηρεσίες:</b>{' '}
          {cap(check.empty)
            .map((e) => e.svc.short + ' ' + e.days.length + dayWord(e.days.length))
            .join(', ')}
          {check.empty.length > 5 ? ' …' : ''}
        </div>
      )}
      {cap(check.over).map((o) => (
        <div key={o.c.id} className="duty__it is-warn">
          <b>
            {rankTxt(o.c)} {o.c.last}:
          </b>{' '}
          {o.lim.done} από {o.lim.effBase}
          {o.lim.done > o.lim.effBase + o.lim.extra
            ? ' (πάνω και από το έξτρα)'
            : o.lim.extra
              ? ' (το +' + o.lim.extra + ')'
              : ''}
          {cfg.carry
            ? '. Τον ' + acc(shiftMonth(ym, 1)) + ' το όριο γίνεται ' + Math.max(0, o.lim.base + o.lim.nextCarry)
            : ''}
          .
        </div>
      ))}
      {check.over.length > 5 && <div className="duty__more">… και {check.over.length - 5} ακόμα πάνω από το όριο</div>}
      {cap(check.double).map((x) => (
        <div key={x.c.id + x.d} className="duty__it is-warn">
          <b>
            {rankTxt(x.c)} {x.c.last}:
          </b>{' '}
          διπλή υπηρεσία {dm(x.d)} ({x.what}).
        </div>
      ))}
      {cap(check.broken).map((x) => (
        <div key={x.c.id + x.d + x.svc} className="duty__it is-warn">
          <b>
            {rankTxt(x.c)} {x.c.last} {dm(x.d)} {x.svc}:
          </b>{' '}
          {x.reasons.map((r) => r.text).join(' · ')}.
        </div>
      ))}
      {check.broken.length > 5 && <div className="duty__more">… και {check.broken.length - 5} ακόμα με περιορισμό</div>}
    </>
  );
}

/** The check card. */
function CheckInfo({ check, cfg, ym }: { check: MonthCheck; cfg: CadreDutyCfg; ym: string }) {
  const issues = check.over.length + check.double.length + check.broken.length + (check.empty.length ? 1 : 0);
  return (
    <Card
      title={<>Έλεγχος μήνα {issues > 0 ? <Badge tone="warn">{issues}</Badge> : <Badge tone="ok">Εντάξει</Badge>}</>}
    >
      <div className="duty__chk" data-duty-check="">
        <WarnLines check={check} cfg={cfg} ym={ym} />
        {cap(check.under).map((o) => (
          <div key={o.c.id} className="duty__it is-ok">
            <b>
              {rankTxt(o.c)} {o.c.last}:
            </b>{' '}
            {o.lim.done} από {o.lim.effBase}
            {cfg.carry && o.lim.nextCarry > 0
              ? '. Τον ' + acc(shiftMonth(ym, 1)) + ' ' + (o.lim.base + o.lim.nextCarry)
              : ''}
            .
          </div>
        ))}
        {check.under.length > 5 && (
          <div className="duty__more">… και {check.under.length - 5} ακόμα κάτω από το όριο</div>
        )}
        {!issues && !check.under.length && (
          <p className="note" style={{ margin: 0 }}>
            Δεν βρέθηκε κάτι.
          </p>
        )}
        <p className="note" style={{ margin: '6px 0 0' }}>
          Κάθε υπηρεσία δίνει και μία απαλλαγή στην καρτέλα του στελέχους.
        </p>
      </div>
    </Card>
  );
}

/** The two cards. */
export function DutySide({ check, cfg, ym }: { check: MonthCheck; cfg: CadreDutyCfg; ym: string }) {
  return (
    <aside className="duty__side">
      <LimitsInfo cfg={cfg} />
      <CheckInfo check={check} cfg={cfg} ym={ym} />
    </aside>
  );
}
