// The choices of the user in the dialog «Αντιστοίχιση…» of the lists of another unit.
//
// Purpose: `useListEdits` holds `Edits` (posts, new services, columns, rooms), the `dirty` flag and the setters; every change
//   calls `onChange` (the dialog drops the old trial).
// Does NOT: load the model, run the trial or save (`useListMap` does).
// Owner layer: renderer/features/list-map. Imports core only.
// Why: ported from main (#371, src/renderer/screens/listMap.ts), split from `useListMap` for the size limit of rule 6.
// Covering test: test/unit-lists.test.ts (the model); the dialog is driven by hand.
import { useState } from 'react';
import { NEW_SVC, type SvcBlockView } from '../../../../core/excel-in/listMap';
import type { ListAdd } from '../../../../core/model/tplStore';
import { noEdits, type Edits } from './listNow';

/** The choices and their setters. `reset` clears them (another sheet). */
export function useListEdits(onChange: () => void) {
  const [e, setE] = useState<Edits>(noEdits());
  const [dirty, setDirty] = useState(false);
  const edit = (f: (x: Edits) => Edits) => {
    setDirty(true);
    onChange();
    setE(f);
  };
  const setPost = (b: SvcBlockView, v: string) =>
    edit((x) => {
      const creates = { ...x.creates };
      delete creates[b.labelKey];
      return { ...x, creates, posts: { ...x.posts, [b.labelKey]: v } };
    });
  const setCreate = (b: SvcBlockView, name: string) =>
    edit((x) => ({
      ...x,
      creates: { ...x.creates, [b.labelKey]: name },
      posts: { ...x.posts, [b.labelKey]: 'blk:' + NEW_SVC + name },
    }));
  const setShow = (b: SvcBlockView, v: '' | 'keep' | 'remove') =>
    edit((x) => ({ ...x, show: { ...x.show, [b.labelKey]: v } }));
  const addSvc = (a: ListAdd, saved: ListAdd[]) =>
    edit((x) => ({ ...x, adds: [...(x.adds ?? saved).filter((y) => y.value !== a.value), a] }));
  const dropAdd = (value: string, saved: ListAdd[]) =>
    edit((x) => ({ ...x, adds: (x.adds ?? saved).filter((y) => y.value !== value) }));
  const skipSvc = (value: string) => edit((x) => ({ ...x, skip: [...x.skip, value] }));
  const setCol = (k: string, v: number | null) => edit((x) => ({ ...x, cols: { ...x.cols, [k]: v } }));
  const setName = (v: '' | 'short') => edit((x) => ({ ...x, name: v }));
  const setFit = (v: boolean) => edit((x) => ({ ...x, fit: v }));
  const setRoom = (sh: string, v: { on: boolean; who: string }) =>
    edit((x) => ({ ...x, rooms: { ...x.rooms, [sh]: v } }));
  const reset = () => setE(noEdits());
  return {
    e,
    dirty,
    setDirty,
    setPost,
    setCreate,
    setShow,
    addSvc,
    dropAdd,
    skipSvc,
    setCol,
    setName,
    setFit,
    setRoom,
    reset,
  };
}
