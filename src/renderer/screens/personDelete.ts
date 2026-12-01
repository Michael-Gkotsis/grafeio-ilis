// «Διαγραφή…» στρατιώτη ή στελέχους (shared/personDelete.ts): τι μένει, τι φεύγει, επώνυμο για επιβεβαίωση, μία αναίρεση.
// Δεν είναι «Εκτός δύναμης»: δεν μπαίνει γραμμή στις 2. ΔΙΑΓΡΑΦΕΣ της ΗΚΑΙ.
import { useState } from 'react';
import { html, Alert, Button, Dialog } from '../ui';
import { useStore } from '../store';
import { deleteImpact, type DelRef } from '../../shared/personDelete';
import { norm } from '../../shared/text';

export function DeletePersonDialog({ who, last, onClose, onDone }: { who: DelRef; last: string; onClose: () => void; onDone: () => void }) {
  const { state, today, run } = useStore(); const [typed, setTyped] = useState('');
  const im = deleteImpact(state, who, today); const g = im.go;
  const line = (n: number, txt: string) => (n ? html`<li>${txt}: <b>${n}</b></li>` : null);
  const ok = !im.blocked && norm(typed.trim()) === norm(last.trim());
  const go = async () => {
    onClose();
    const cmd = 'cid' in who ? { t: 'deleteCadre' as const, id: who.cid } : { t: 'deletePerson' as const, pid: who.pid };
    if (await run(cmd, false)) onDone();
  };
  return html`<${Dialog} role="alertdialog" title=${'Διαγραφή: ' + im.name + ';'} description="Φεύγει από την εφαρμογή. Δεν γράφεται στις ΔΙΑΓΡΑΦΕΣ της ΗΚΑΙ· αν απλώς έφυγε από τη μονάδα, βάλ' τον «εκτός δύναμης» από τα «Στοιχεία»." onClose=${onClose}
    footer=${html`<${Button} variant="outline" data-autofocus="" onClick=${onClose}>Άκυρο<//><${Button} disabled=${!ok} onClick=${go}>Διαγραφή<//>`}>
    ${im.blocked && html`<${Alert} tone="warn">${im.blocked}<//>`}
    <div className="field"><span className="field__label">Μένουν</span>
      <ul className="rows"><li>Υπηρεσίες ως και σήμερα, με το όνομά του: <b>${im.stay.duties}</b></li><li>Το όνομα στις παλιές υπηρεσίες και στον Έλεγχο υπηρεσιών των περασμένων μηνών</li></ul></div>
    <div className="field"><span className="field__label">Φεύγουν</span>
      <ul className="rows">${line(g.duties, 'Μελλοντικές υπηρεσίες (οι θέσεις μένουν κενές)')}${line(g.statuses, 'Καταστάσεις')}${line(g.requests, 'Αιτήσεις')}${line(g.skips, 'Εξαιρέσεις')}${line(g.caps, 'Περιορισμοί «δεν κάνει»')}${line(g.imer, 'Κελιά του Ημερολογίου')}${line(g.notes, 'Σύνδεσμοι σε σημειώσεις')}${line(g.fixed.length, 'Μόνιμες θέσεις (' + g.fixed.join(', ') + ')')}${line(g.hand + g.once, 'Υπηρεσίες με το χέρι και «μετρά για 1» επόμενων μηνών ή ημερών')}${line(g.extra, 'Άδειες, «δεν θέλει» και πρόγραμμα υπηρεσιών')}
        <li>Ο αριθμός του δεν ξαναδίνεται σε άλλον.</li></ul></div>
    ${!im.blocked && html`<div className="field"><label className="field__label" htmlFor="del-last">Για να γίνει, γράψε το επώνυμο: ${last}</label><input id="del-last" className="ui-input" value=${typed} autoComplete="off" onChange=${(e: any) => setTyped(e.target.value)}/></div>`}
  <//>`;
}
