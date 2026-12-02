// biome-ignore-all format: dense htm code moved from guard.ts line for line (a formatter would triple its length)
// Permanent person of a post («Μόνιμο άτομο»): the line under the posts of a service and the dialog that sets it.
// Purpose: `FixedLine` shows who is permanent in each post of a service; `FixedDialog` sets one person per post of the service `block`.
// Does NOT: put anybody in a post (the auto-fill does, core/duty/autofill.ts) or hold the screen state (guard.ts does).
// Owner layer: renderer/screens (htm, not moved yet). Why: split from guard.ts, which may not grow (architecture ratchet).
// Covering test: test/fixed-seat.test.ts, test/screens-dialogs.test.ts.
import { RkName } from '../rankName';
import { useState } from 'react';
import { html, Button, Dialog, useToast } from '../ui';
import { useStore } from '../store';
import { PersonPicker } from '../common';
import { blocksOf, shortName, type Person, type Post } from '../../shared/domain';
import { personMap, postsOf } from '../../shared/rules';
// Μόνιμος Λ/Υ και Δ/Υ (λοχίας, 10/10): μπαίνουν μόνοι τους κάθε μέρα, εκτός σειράς· η αλλαγή για μία μέρα γίνεται με «Αλλαγή»
export function FixedLine({ onEdit, posts, ly }: { onEdit: () => void; posts: Post[]; ly?: boolean }) {
  const { state } = useStore(); const pm = personMap(state.people); const f = state.settings.fixed || {};
  const nm = (id?: number) => (id && pm.get(id) ? shortName(pm.get(id)!) : '—');
  const set = posts.filter(x => f[x.k] && pm.get(f[x.k]!));
  const txt = ly ? posts.map(x => x.short + ' ' + nm(f[x.k])) : set.map(x => x.short + ' ' + nm(f[x.k]));
  return html`<div className="fixedline"><span>${txt.length ? html`Μόνιμοι: ${txt.map((x, i) => html`${i ? ' · ' : ''}<b key=${i}>${x}</b>`)}` : 'Μόνιμο άτομο: κανένα'}</span><${Button} size="sm" variant="ghost" onClick=${onEdit} data-tip="Μπαίνει μόνο του κάθε μέρα στη θέση, εκτός σειράς δικαιοσύνης. Για μία μέρα άλλαξέ τον με «Αλλαγή» στη θέση· ο αντικαταστάτης μετρά υπηρεσία κανονικά.">${set.length ? 'Άλλαξε' : 'Όρισε μόνιμο'}<//></div>`;
}
export function FixedDialog({ onClose, block }: { onClose: () => void; block: string }) {
  const { state, run } = useStore(); const toast = useToast(); const pm = personMap(state.people);
  const b = blocksOf(state.settings).find(x => x.id === block); const ps = postsOf(state.settings).filter(x => x.block === block);
  const [f, setF] = useState<Record<string, number | undefined>>({ ...(state.settings.fixed || {}) });
  const taken = (k: string, id: number) => Object.entries(f).some(([q, v]) => q !== k && v === id);
  const row = (x: Post) => html`<div className="field" key=${x.k}><label className="field__label" htmlFor=${'fx-' + x.k}>${x.label}</label>
    ${f[x.k] && pm.get(f[x.k]!) ? html`<div className="fixedline"><b><${RkName} p=${pm.get(f[x.k]!)!}/></b><${Button} size="sm" variant="ghost" onClick=${() => setF({ ...f, [x.k]: undefined })}>Κανένας<//></div>` :
      html`<${PersonPicker} id=${'fx-' + x.k} value=${null} onChange=${(id: number) => setF({ ...f, [x.k]: id })} unavailable=${(p: Person) => (!p.active ? 'Εκτός δύναμης' : taken(x.k, p.id) ? 'Ήδη μόνιμος αλλού' : null)}/>`}</div>`;
  const save = async () => {
    const fixed: Record<string, number> = {}; for (const [k, v] of Object.entries(f)) if (v) fixed[k] = v;
    const name = (k: string) => postsOf(state.settings).find(x => x.k === k)?.label || k;
    const txt = 'μόνιμα άτομα: ' + (Object.keys(fixed).length ? Object.entries(fixed).map(([k, v]) => name(k) + ' ' + (pm.get(v) ? shortName(pm.get(v)!) : '')).join(', ') : 'κανένα');
    if (await run({ t: 'setSettings', settings: { fixed }, text: txt }, false)) { onClose(); toast({ text: 'Αποθηκεύτηκε: ' + txt + '. Μπαίνουν μόνα τους με την αυτόματη συμπλήρωση.' }); }
  };
  return html`<${Dialog} title=${'Μόνιμο άτομο: ' + (b?.name || '')} description="Μπαίνει μόνο του κάθε μέρα στη θέση και δεν μπαίνει στη σειρά για άλλες υπηρεσίες. Αν λείπει, η θέση γεμίζει με τη σειρά. Για μία μέρα, άλλαξέ τον με «Αλλαγή» στη θέση." onClose=${onClose}
    footer=${html`<${Button} variant="outline" onClick=${onClose}>Άκυρο<//><${Button} onClick=${save}>Αποθήκευση<//>`}>
    ${ps.map(row)}
  <//>`;
}
