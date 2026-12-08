// The list of headers: make one (from a start), copy, rename and delete.
// Purpose: `useHeadList(head, setSel)` gives `dlg` (which small dialog is open) and the four actions; every one is saved
//   at once with `setSettings` (and so can be undone from the history).
// Does NOT: edit the pieces of a header (useHeadEdit.ts) or draw (ui/heads/DesignTab.tsx).
// Owner layer: renderer/pages/settings. Why: ported from main (screens/docHeads.ts DesignTab) as a hook.
// Covering test: test/doc-head.test.ts (the pure rules), test/settings-heads-view.test.ts.
import { useState } from 'react';
import {
  TODAY,
  addHead,
  copyHead,
  freeHeadName,
  presetZones,
  removeHead,
  renameHead,
  type DocHead,
  type PresetId,
} from '../../../../shared/docHead';
import { useStore } from '../../../shared/model';
import { useToast } from '../../../shared/ui';

/** The dialogs of the list: a new header, its name, its deletion. */
export type HeadDlg = 'new' | 'name' | 'del' | null;

/** The actions on the list of headers; `head` is the one selected, `setSel` selects another. */
export function useHeadList(head: DocHead, setSel: (id: string) => void) {
  const { state, run } = useStore();
  const toast = useToast();
  const st = state.settings;
  const [dlg, setDlg] = useState<HeadDlg>(null);
  const save = (heads: DocHead[], text: string) => run({ t: 'setSettings', settings: { heads }, text }, false);
  const create = async (name: string, preset: PresetId) => {
    setDlg(null);
    const z = presetZones(preset, st);
    if (z.some((a) => a.some((x) => x.k === 'img'))) {
      // a start with a picture asks for the file first; the picture goes into every picture place of the start
      const r = await window.api.pickImage();
      if (r && !r.ok) toast({ tone: 'bad', title: 'Δεν έγινε.', text: r.error });
      if (r?.ok) for (const a of z) for (const x of a) if (x.k === 'img') x.id = r.id;
    }
    const n = addHead(st, name, z);
    const shown = freeHeadName(st, name);
    if (await save(n.heads, 'νέα επικεφαλίδα «' + shown + '»')) {
      setSel(n.id);
      toast({ text: 'Φτιάχτηκε η επικεφαλίδα «' + shown + '»' });
    }
  };
  const copy = async () => {
    const n = copyHead(st, head.id);
    if (await save(n.heads, 'αντίγραφο της επικεφαλίδας «' + head.name + '»')) setSel(n.id);
  };
  const rename = (name: string) => {
    setDlg(null);
    const h = renameHead(st, head.id, name);
    if (h.find((x) => x.id === head.id)?.name !== head.name)
      save(h, 'επικεφαλίδα «' + head.name + '» → «' + name.trim() + '»');
  };
  const remove = async () => {
    setDlg(null);
    const ok = await run(
      { t: 'setSettings', settings: removeHead(st, head.id), text: 'σβήστηκε η επικεφαλίδα «' + head.name + '»' },
      false,
    );
    if (ok) {
      setSel(TODAY);
      toast({ text: 'Σβήστηκε η επικεφαλίδα «' + head.name + '»' });
    }
  };
  return { dlg, setDlg, create, copy, rename, remove };
}
