// The «Δοκιμή» step of the weapons file of another unit: «Τι θα αλλάξει στο Μητρώο».
//
// Purpose: `TrialStep` shows the plan of the import: how many weapons were read, how many go in as main weapons or as new
//   records, how many exist already, the conflicts, the double numbers, the ones that wait for an answer, and the lines.
// Does NOT: import anything (the dialog does after the user says yes). Nothing that exists is changed or deleted.
// Owner layer: renderer/features/weapon-map. Imports shared/ui and core only.
// Why: ported from main (#373, src/renderer/screens/weaponMap.ts).
// Covering test: test/weapon-unit.test.ts.
import type { WeaponModel } from '../../../../core/excel-in/weaponUnitPlan';
import { Badge } from '../../../shared/ui';

const LINES = 60;

/** The badges at the top. */
function Summary({ c }: { c: WeaponModel['plan']['counts'] }) {
  return (
    <div className="tm__sum">
      <Badge tone="ok">
        {c.read} όπλα διαβάστηκαν σε {c.sheets} φύλλα
      </Badge>
      <Badge tone="info">{c.primary} κύρια όπλα στο Δυναμολόγιο</Badge>
      <Badge tone="info">
        {c.assets} νέες εγγραφές Μητρώου ({c.second} με κάτοχο, {c.unassigned} αχρέωτες)
      </Badge>
      <Badge tone="outline">{c.same} υπάρχουν ήδη</Badge>
      {c.conflicts > 0 && <Badge tone="bad">{c.conflicts} συγκρούσεις</Badge>}
      {c.dups > 0 && <Badge tone="warn">{c.dups} διπλοί αριθμοί</Badge>}
      {c.wait > 0 && <Badge tone="bad">{c.wait} περιμένουν απάντηση</Badge>}
    </div>
  );
}

/** The step. */
export function TrialStep({ model }: { model: WeaponModel }) {
  const c = model.plan.counts;
  const lines = model.plan.lines;
  return (
    <div className="tm">
      <Summary c={c} />
      <section className="ui-card">
        <div className="ui-card__head">
          <h2>Τι θα αλλάξει στο Μητρώο</h2>
        </div>
        <div className="ui-card__body">
          <p className="note">
            Δεν αλλάζει τίποτα που υπάρχει ήδη και δεν σβήνεται τίποτα. Το αρχείο σου μένει όπως είναι (μόνο ανάγνωση).
            Ο κάτοχος βρίσκεται από το ονοματεπώνυμο και τον βαθμό· ό,τι δεν βρέθηκε μπαίνει αχρέωτο με το όνομα στη
            σημείωση.
          </p>
          {c.markedHeldNoName > 0 && (
            <p className="note">
              {c.markedHeldNoName} όπλα γράφονται «ΧΡΕΩΜΕΝΟ» στο αρχείο χωρίς όνομα κατόχου: μπαίνουν αχρέωτα.
            </p>
          )}
          {c.markedFreeButHeld > 0 && (
            <p className="note">{c.markedFreeButHeld} όπλα γράφονται «ΑΧΡΕΩΤΟ» αλλά έχουν κάτοχο.</p>
          )}
          {c.absent + c.ambiguous + c.rankdiff > 0 && (
            <p className="note">
              Κάτοχοι χωρίς σίγουρη αντιστοίχιση: {c.absent} δεν βρέθηκαν · {c.ambiguous} με πολλά άτομα ίδιου ονόματος
              · {c.rankdiff} με άλλο βαθμό.
            </p>
          )}
          <ul className="tm__issues">
            {lines.slice(0, LINES).map((l) => (
              <li key={l.text}>{l.text}</li>
            ))}
            {lines.length > LINES && <li>… και {lines.length - LINES} ακόμα</li>}
          </ul>
        </div>
      </section>
    </div>
  );
}
