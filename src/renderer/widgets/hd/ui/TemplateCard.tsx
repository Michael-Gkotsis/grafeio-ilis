// «Πρότυπο Word» and «Ελεύθερη γραμμή» of the Ημερήσια Διαταγή.
// Purpose: `TemplateCard` (the ready template of the app or your own .docx, the words the app fills, the red words of a
//   refused file) and `FreeLineCard` (the free line of the commander).
// Does NOT: read the file (main does) or write the order (`useHd` does).
// Owner layer: renderer/widgets/hd. Why: moved out of HdTab.tsx (P-088: the card is higher; the file stays under 400 lines).
// Covering test: test/pr226-hd-word.test.tsx.
import { FREE_TAG, hdWordsList } from '../../../../shared/hd';
import { Alert, Button, Card } from '../../../shared/ui';
import type { HdModel } from '../model/useHd';
import { hdUpper } from '../model/view';

/** «Πρότυπο Word»: the ready template of the app or your own .docx with words in braces. */
export function TemplateCard({ m }: { m: HdModel }) {
  const { tpl, pickTpl, saveTpl, run, tplErr } = m;
  return (
    <Card title="Πρότυπο Word">
      <p className="note" style={{ marginTop: 0 }}>
        {tpl ? (
          <>
            Δικό σου πρότυπο: <b>{tpl.name}</b>.
          </>
        ) : (
          'Χρησιμοποιείται το έτοιμο πρότυπο της εφαρμογής (όπως το έγγραφό σου).'
        )}{' '}
        Για δικό σου .docx: γράψε μέσα στο Word, εκεί που θες την τιμή, μια λέξη της εφαρμογής μέσα σε άγκιστρα, π.χ.{' '}
        <code>{'{ΗΜΕΡΟΜΗΝΙΑ}'}</code>. Οι λέξεις που γράφει η εφαρμογή: <code>{hdWordsList()}</code>.
      </p>
      {tplErr && <Alert tone="bad">Δεν μπήκε. {tplErr}</Alert>}
      <Button variant="outline" size="sm" onClick={pickTpl}>
        Δικό μου πρότυπο Word…
      </Button>{' '}
      <Button variant="ghost" size="sm" onClick={saveTpl}>
        Αποθήκευση του έτοιμου…
      </Button>{' '}
      {tpl && (
        <Button
          variant="ghost"
          size="sm"
          onClick={() =>
            run(
              { t: 'setSettings', settings: { hdTpl: undefined }, text: 'πρότυπο Ημερήσιας Διαταγής: πίσω στο έτοιμο' },
              false,
            )
          }
        >
          Πίσω στο έτοιμο
        </Button>
      )}
    </Card>
  );
}

/** «Ελεύθερη γραμμή»: one line of the commander, written after the last numbered section; on the paper only when filled. */
export function FreeLineCard({ m }: { m: HdModel }) {
  const { doc, set } = m;
  return (
    <Card title="Ελεύθερη γραμμή του διοικητή">
      <input
        className="ui-input"
        aria-label="Ελεύθερη γραμμή"
        value={doc.free || ''}
        placeholder="Άφησέ την κενή και δεν γράφεται στο χαρτί"
        onChange={(e) => set({ free: hdUpper(e.target.value) })}
      />
      <p className="note" style={{ marginBottom: 0 }}>
        Γράφεται στο χαρτί μετά τις Μεταβολές οπλιτών, πριν το Τμήμα 2. Στο δικό σου Word:{' '}
        <code>{'{' + FREE_TAG + '}'}</code>.
      </p>
    </Card>
  );
}
