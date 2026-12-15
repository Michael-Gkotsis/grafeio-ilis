// The words after a USB copy: where it went and what it holds (P-010, P-093, P-223 a).
//
// Purpose: `usbDoneText` for the toast of `useUsbCopy`.
// Does NOT: call the copy or show the toast.
// Owner layer: renderer/shared/model (pure). Why: the old text only gave the file; the clerk opened the stick to look.
// Covering test: test/pr227-folders.test.ts.

/**
 * @param r the answer of a copy that worked: `dir` = the folder on the stick, `kept` = how many copies stay
 * @returns one text: the folder, what is inside, how many copies stay, and what is not inside
 */
export function usbDoneText(r: { file: string; dir?: string; kept?: number }): string {
  const dir = r.dir ?? r.file.replace(/[\\/][^\\/]*$/, '');
  return (
    'Πάρθηκε αντίγραφο. Φάκελος στο USB: ' +
    dir +
    '. Μέσα έχει: τα δεδομένα, τις εικόνες, τα έντυπα της μονάδας και τους χάρτες τους. ' +
    'Τα χαρτιά της μέρας δεν μπαίνουν. ' +
    (r.kept ? 'Κρατιούνται τα τελευταία ' + r.kept + ' αντίγραφα. ' : '') +
    'Κράτα το USB έξω από το PC.'
  );
}
