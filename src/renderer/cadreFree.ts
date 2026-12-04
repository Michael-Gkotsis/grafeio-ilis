// Στέλεχος με άδεια πάνω στις υπηρεσίες του (Michael, 4/12): ρωτά πριν την αποθήκευση και, αν βγάλει τις υπηρεσίες, δείχνει «Βρες αντικαταστάτη».
// Κοινό για το Πρόγραμμα αδειών και την Κατάσταση της καρτέλας· η λογική στο shared/cadreDuty.ts (cadreDutiesIn) και στην εντολή addCadreAbs.
import { html, Button, Dialog } from './ui';
import { dm, dow } from '../shared/dates';
import type { CadreDutyIn } from '../shared/cadreDuty';

export const freeLine = (x: CadreDutyIn) => dow(x.date) + ' ' + dm(x.date) + ' · ' + x.what;
// το κουμπί του toast: υπηρεσία στελεχών → οι Υπηρεσίες στελεχών του μήνα· θέση στρατιωτών → οι Υπηρεσίες της μέρας
export const findFill = (x: CadreDutyIn, nav: { go: (s: string, p?: any) => void }) => ({
  label: 'Βρες αντικαταστάτη',
  fn: () => (x.kind === 'duty' ? nav.go('cadre', { cview: 'duty', cmonth: x.date.slice(0, 7) }) : nav.go('guard', { guardDate: x.date }))
});

export function FreeDialog({ list, onPick, onClose }: { list: CadreDutyIn[]; onPick: (free: boolean) => void; onClose: () => void }) {
  return html`<${Dialog} role="alertdialog" title=${'Έχει ' + list.length + (list.length === 1 ? ' υπηρεσία' : ' υπηρεσίες') + ' σε αυτές τις μέρες'} onClose=${onClose}
    footer=${html`<${Button} variant="outline" onClick=${onClose}>Άκυρο<//><${Button} variant="outline" onClick=${() => onPick(false)}>Να μείνουν<//><${Button} data-autofocus="" onClick=${() => onPick(true)}>Βγάλ' τον από αυτές<//>`}>
    <p>«Βγάλ' τον από αυτές»: οι θέσεις μένουν κενές και μετά την αποθήκευση σου προτείνεται αντικαταστάτης. «Να μείνουν»: η κατάσταση γράφεται και οι υπηρεσίες μένουν σε αυτόν.</p>
    <ul>${list.map((x, i) => html`<li key=${i}>${freeLine(x)}</li>`)}</ul>
  <//>`;
}
