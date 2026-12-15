// The renderer's way to `core/lib/folderTail.ts`: where a file went, in words, for the toasts and lists.
//
// Purpose: re-export `folderTail` and add `fileWhere` («ΦΡΟΥΡΑ 09-01-2027.xlsx στο E: › ΦΡΟΥΡΑ › 2027-01»).
// Does NOT: read the disk.
// Owner layer: renderer/shared/lib. Why: every «Βγήκε …» message names the folder (P-172 a, PR 2.27).
// Covering test: test/pr227-folders.test.ts.
import { folderTail } from '../../../core/lib/folderTail';

export { folderTail };

/**
 * The text of a file in a message: its name, and «στο <folders>» when the path has folders.
 * @param file the full path of the file that was written
 */
export function fileWhere(file: string): string {
  const name = file.split(/[\\/]/).pop() ?? file;
  const where = folderTail(file);
  return where ? name + ' στο ' + where : name;
}
