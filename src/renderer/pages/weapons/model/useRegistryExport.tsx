// The «Εκτύπωση» and «Excel» actions of the registry tabs.
// Purpose: `useRegistryExport` runs `exportAssets` for what the screen shows (kind, category, filter, search; only the
//   ticked rows when `only` is given) and tells the result in a toast; print = preview only.
// Does NOT: build the file (main/features/exports/assetsIpc.ts does).
// Owner layer: renderer/pages/weapons. Why: ported from main (screens/assets.ts exportXl, #346, #382).
// Covering test: test/screens-assets.test.ts.
import { useState } from 'react';
import type { AssetFilter } from '../../../../core/assets/assets';
import { useToast, warnN } from '../../../shared/ui';
import type { RegistryMode } from './useRegistryRows';
import { fileWhere } from '../../../shared/lib/folderTail';

/** What the export needs to know about the screen. */
export interface ExportView {
  mode: RegistryMode;
  cat: string;
  filter: AssetFilter;
  q: string;
  /** The keys of the rows now shown, when a type filter narrows them (the main side cannot know the types filter). */
  shown?: string[];
}

/** @returns `xl` (an export is running) and `exportXl(print, only?)` */
export function useRegistryExport(v: ExportView) {
  const toast = useToast();
  const [xl, setXl] = useState(false);
  const exportXl = async (print: boolean, only?: string[]) => {
    setXl(true);
    try {
      const keys = only || v.shown;
      const r = await window.api.exportAssets(print, {
        cat: v.cat || undefined,
        filter: v.filter,
        q: v.q,
        kind: v.mode,
        ...(keys ? { keys } : {}),
      });
      if (!r.ok) toast({ tone: 'bad', title: 'Δεν βγήκε.', text: r.error });
      else if (r.warnings.length)
        toast({ tone: 'warn', title: 'Βγήκε, με ' + warnN(r.warnings.length), items: r.warnings });
      else if (!print)
        toast({
          text:
            'Βγήκε ' +
            fileWhere(r.file) +
            ': ένα φύλλο ανά τύπο όπλου, ένα ανά κατηγορία υλικού και ΣΥΝΟΛΑ (όπως φαίνεται το φίλτρο).',
        });
    } finally {
      setXl(false);
    }
  };
  return { xl, exportXl };
}
