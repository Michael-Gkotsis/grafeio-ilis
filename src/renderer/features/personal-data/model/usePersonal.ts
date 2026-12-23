// State and saving of the «Προσωπικά» tab.
// Purpose: `usePersonal` holds the draft of the fields (IBAN, ΑΜΚΑ, ΑΦΜ and, for soldiers, e-mail, relative's e-mail, blood group),
//   saves a field when it loses the focus (`setPersonal`), and saves what was typed when the card closes.
// Does NOT: draw anything (ui/PersonalTab.tsx). The checks (digits etc.) only warn, they never block.
// Owner layer: renderer/features/personal-data. Why: moved verbatim from screens/personal.ts (Phase 5.3c).
// Covering test: test/personal.test.ts, test/levels-17-readonly.test.ts.
import { useEffect, useRef, useState } from 'react';
import { isUnit } from '../../../../shared/mode';
import { itemKey, listOf } from '../../../../shared/ranks';
import { useReadOnly, useStore } from '../../../shared/model';
import {
  FFIELDS,
  FKEYS,
  normExtra,
  normFamily,
  normPersonal,
  PFIELDS,
  showPersonal,
  XFIELDS,
  type Extras,
  type Family,
  type FKey,
  type Personal,
  type PKey,
  type XKey,
} from '../../../../shared/personal';

/** Field key: personal (IBAN, ΑΜΚΑ, ΑΦΜ), extra or family (soldiers only). */
export type PersonalKey = PKey | XKey | FKey;
type Rec = Personal & Extras & Family & { religion?: string; eid?: string; eke?: { from?: string; to?: string } };

/** Who the data belongs to: a soldier or a cadre member. */
export type PersonalWho = { pid: number; cid?: undefined } | { cid: string; pid?: undefined };

const draftOf = (rec: Rec): Record<PersonalKey, string> => ({
  iban: showPersonal('iban', rec.iban),
  amka: showPersonal('amka', rec.amka),
  afm: showPersonal('afm', rec.afm),
  email: rec.email || '',
  relEmail: rec.relEmail || '',
  blood: rec.blood || '',
  matro: rec.matro || '',
  resid: rec.resid || '',
  momPhone: rec.momPhone || '',
  dadPhone: rec.dadPhone || '',
});
const isX = (k: PersonalKey): k is XKey => k === 'email' || k === 'relEmail' || k === 'blood';
const isF = (k: PersonalKey): k is FKey => (FKEYS as string[]).includes(k);
const norm1 = (k: PersonalKey, v: unknown) =>
  isX(k) ? normExtra(k, v) : isF(k) ? normFamily(k, v) : normPersonal(k, v);

/** State of the tab. `rec` is the person or cadre member; the parent mounts the tab with a key per person. */
export function usePersonal(who: PersonalWho, rec: Rec) {
  const { state, run, today } = useStore();
  // a read-only office (Office levels 1.7): the fields only show, and neither the blur nor the close saves
  const ro = useReadOnly();
  const [f, setF] = useState(() => draftOf(rec));
  const [saved, setSaved] = useState<PersonalKey | 'religion' | 'eid' | 'eke' | null>(null);
  // religion (Michael 18/11): picked from Settings › Λίστες › Θρησκεύματα; saved as soon as it is chosen
  const [rel, setRel] = useState(rec.religion || '');
  const religions = listOf(state.settings.lists, 'religions');
  const relOutside = !!rel && !religions.some((g) => itemKey(g) === itemKey(rel));
  // specialty (Michael 24/11): picked from Settings › Λίστες › Ειδικότητες; saved as soon as it is chosen
  const [eid, setEid] = useState(rec.eid || '');
  const eids = listOf(state.settings.lists, 'eids');
  const eidOutside = !!eid && !eids.some((g) => itemKey(g) === itemKey(eid));
  const soldier = who.pid != null; // e-mail και ομάδα αίματος: μόνο οπλίτες
  // «Σε ΕΚΕ» (Michael 24/11): only soldiers, only in unit mode; saved as soon as it changes
  const eke = soldier && isUnit(state.settings);
  const setEke = async (from?: string, to?: string) => {
    setSaved(null);
    if (await run({ t: 'setEke', pid: who.pid as number, ...(from ? { from } : {}), ...(to ? { to } : {}) }, false))
      setSaved('eke');
  };
  const live = useRef({ f, rec, who, run, ro });
  live.current = { f, rec, who, run, ro };
  const save = async (k: PersonalKey) => {
    const { f: cur, rec: r, who: w, run: go } = live.current;
    if (live.current.ro) return;
    const v = norm1(k, cur[k]);
    if (v === ((r as Record<string, unknown>)[k] || '')) return;
    if (await go({ t: 'setPersonal', ...w, [k]: v } as never, false)) setSaved(k);
  };
  // φεύγει από την καρτέλα με πεδίο που γράφτηκε και δεν «έχασε» ακόμα την εστίαση: αποθηκεύεται κι αυτό
  useEffect(
    () => () => {
      const { f: cur, rec: r, who: w, run: go } = live.current;
      if (live.current.ro) return;
      const patch: Rec = {};
      for (const x of [...PFIELDS, ...(w.pid != null ? [...XFIELDS, ...FFIELDS] : [])]) {
        const v = norm1(x.k, cur[x.k]);
        if (v !== ((r as Record<string, unknown>)[x.k] || '')) (patch as Record<string, unknown>)[x.k] = v;
      }
      if (Object.keys(patch).length) void go({ t: 'setPersonal', ...w, ...patch } as never, false);
    },
    [],
  );
  return {
    run,
    f,
    setF,
    saved,
    setSaved,
    soldier,
    save,
    rel,
    setRel,
    religions,
    relOutside,
    eid,
    setEid,
    eids,
    eidOutside,
    eke,
    setEke,
    today,
    ro,
    settings: state.settings,
  };
}

/** What `usePersonal` returns. */
export type Personal_ = ReturnType<typeof usePersonal>;
