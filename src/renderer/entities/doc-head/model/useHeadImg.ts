// A picture of a document header as a data URL, read once from the main process and kept in memory.
// Purpose: `useHeadImg(id)`: undefined while it loads (or no id), null when the file is missing, else the data URL.
// Does NOT: pick or save pictures (the main process does, through `pickImage`).
// Owner layer: renderer/entities/doc-head. Why: the paper, the thumbnail and the panel show the same picture.
// Covering test: test/settings-heads-view.test.ts (cache), test/doc-head.test.ts.
import { useEffect, useState } from 'react';

const cache = new Map<string, string | null>();

/** The picture with this id (see above). */
export function useHeadImg(id: string): string | null | undefined {
  const [u, setU] = useState<string | null | undefined>(() => cache.get(id));
  useEffect(() => {
    if (!id) {
      setU(undefined);
      return;
    }
    if (cache.has(id)) {
      setU(cache.get(id));
      return;
    }
    let on = true;
    setU(undefined);
    (async () => {
      try {
        const v = await window.api.readImage(id);
        cache.set(id, v);
        if (on) setU(v);
      } catch {
        if (on) setU(null);
      }
    })();
    return () => {
      on = false;
    };
  }, [id]);
  return u;
}
