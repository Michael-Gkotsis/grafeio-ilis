// The extra state of «Θέσεις στο χαρτί» when it is opened from «Έντυπα»: the header of the report and its own pictures.
// Purpose: `useLayImages` keeps the chosen header, the list of pictures, the selected picture and the actions of the side
//   panel (add, replace, change, delete). `extraRef` is what the preview request and `onSave` read.
// Does NOT: draw the panel (ui/LayoutSide.tsx) or the boxes (drawBlocks.ts); outside «Έντυπα» (`extra` undefined) it is idle.
// Owner layer: renderer/features/layout-edit. Why: moved out of the dialog, which grew past the size limit with the pictures.
// Covering test: test/report-head-images.test.ts, test/layout.test.ts.
import { useRef, useState } from 'react';
import type { RepImage } from '../../../../shared/reports';
import { useToast } from '../../../shared/ui';

/** The part of a report that only «Έντυπα» edits on the paper: the header id (undefined = «Όπως σήμερα») and the pictures. */
export interface LayExtra {
  hdId?: string;
  images: RepImage[];
}

/** The header choice, the pictures and what to do with them. `extra` undefined: not a report, nothing is kept. */
export function useLayImages(extra: LayExtra | undefined) {
  const toast = useToast();
  const [hd, setHd] = useState(extra?.hdId || 'today');
  // a copy: the dialog changes it and the caller's list must stay as it was
  const [imgs, setImgs] = useState<RepImage[]>(() => (extra?.images || []).map((x) => ({ ...x, at: { ...x.at } })));
  const [selI, setSelI] = useState('');
  const imgsRef = useRef(imgs);
  imgsRef.current = imgs;
  const extraRef = useRef<LayExtra | undefined>();
  extraRef.current = extra ? { hdId: hd === 'today' ? undefined : hd, images: imgs } : undefined;
  const selN = /^img(\d+)$/.exec(selI);
  const cur = selN ? imgs[+selN[1]] : undefined;
  return {
    hd,
    setHd,
    imgs,
    setImgs,
    imgsRef,
    extraRef,
    selI,
    setSelI,
    cur,
    index: selN ? +selN[1] : -1,
    /** Picks a file: a new picture (top left, ready to drag), or, with `replace`, another file for picture number `replace`. */
    async pick(replace: number | null, sel: { current: string }) {
      const r = await window.api.pickImage();
      if (!r) return;
      if (!r.ok) {
        toast({ tone: 'bad', title: 'Δεν έγινε.', text: r.error });
        return;
      }
      if (replace != null) {
        setImgs((a) => a.map((x, i) => (i === replace ? { ...x, id: r.id } : x)));
        return;
      }
      setImgs((a) => [...a, { id: r.id, at: { rel: 'top', r: 1, c: 1 }, h: 2 }]);
      setSelI('img' + imgs.length);
      sel.current = 'img' + imgs.length;
    },
    /** Changes the selected picture. */
    change(p: Partial<RepImage>) {
      if (selN) setImgs((a) => a.map((x, i) => (i === +selN[1] ? { ...x, ...p } : x)));
    },
    /** Deletes the selected picture. */
    remove(sel: { current: string }) {
      if (!selN) return;
      setImgs((a) => a.filter((_, i) => i !== +selN[1]));
      setSelI('');
      sel.current = '';
    },
  };
}

/** What `useLayImages` gives. */
export type LayImages = ReturnType<typeof useLayImages>;
