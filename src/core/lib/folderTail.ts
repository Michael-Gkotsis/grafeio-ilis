// The last folders of a file path, in words for a message («Έγγραφα › Γραφείο Ίλης › 2026-12»).
//
// Purpose: `folderTail` (a file path) and `dirTail` (a folder path) for the «Βγήκε …» messages and the «Ιστορικό» rows.
// Does NOT: read the disk or change a path; a path of any system works (both `\` and `/`).
// Owner layer: core/lib (pure; the renderer reaches it through `renderer/shared/lib/folderTail.ts`).
// Why: PR 2.26 made it for the ΗΔ (P-087); PR 2.27 needs the same words in every file message and in main's history text (P-172 a).
// Covering test: test/pr227-folders.test.ts, test/pr226-hd-word.test.ts.

/**
 * The last three folders of a folder path as «Έγγραφα › Γραφείο Ίλης › 2026-12».
 * @param dir a folder path, Windows or POSIX; the Windows name «Documents» is shown as «Έγγραφα» (Explorer does the same)
 * @returns '' when the path has no folder part
 */
export function dirTail(dir: string): string {
  const parts = dir.split(/[\\/]/).filter(Boolean);
  return parts
    .slice(Math.max(0, parts.length - 3))
    .map((x) => (x === 'Documents' ? 'Έγγραφα' : x))
    .join(' › ');
}

/** The last three folders of the folder of `file` (the name of the file is not in it). */
export function folderTail(file: string): string {
  const parts = file.split(/[\\/]/).filter(Boolean);
  return dirTail(parts.slice(0, -1).join('/'));
}
