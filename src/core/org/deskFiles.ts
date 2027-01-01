// Which files on disk the office's data needs, and the names they take in the folder of the desk exchange.
//
// Purpose: `neededFiles` (header pictures, own «Έντυπα» files, kept copies of mapped forms), `readCopyName` / the name makers
//   (the ONLY names a desk takes from `<officeId> αρχεία`).
// Does NOT: touch the disk (main/features/org/deskFiles.ts does) or know the per-PC paths (`hdTpl`, `settings.forms`, sources).
// Owner layer: core/org (pure).
// Why: a name that comes from a shared folder or from another desk's data is never trusted: every name is matched whole.
//   A picture and a kept copy are named by the sha1 of their content, so they never change. An own form keeps its uuid name
//   on disk but its content CAN change, so the copy in the folder is `<uuid>.<mtime ms>.<sha1>.<ext>`: the sha1 checks it
//   and tells two versions apart, the time says which is later.
// Covering test: test/levels-desk-files.test.ts.
import type { Settings } from '../model/settings';

/** One file the data needs. `img` = a header picture (id = sha1); `map` = `map-<sha1>.xlsx`; `form` = an own form file. */
export type NeededFile =
  | { k: 'img'; id: string }
  | { k: 'map'; id: string }
  | { k: 'form'; file: string; mtime?: number; name: string };

const SHA = /^[0-9a-f]{40}$/;
const FORM = /^([0-9a-f-]{36})\.(xlsx|xlsm|docx)$/i;

function pictureIds(node: unknown, out: Set<string>): void {
  if (!node || typeof node !== 'object') return;
  if (Array.isArray(node)) {
    node.map((x) => pictureIds(x, out));
    return;
  }
  const o = node as Record<string, unknown>;
  const ids = [o.k === 'img' ? o.id : undefined, ...(Array.isArray(o.images) ? o.images.map((i) => i?.id) : [])];
  ids.map((id) => typeof id === 'string' && SHA.test(id) && out.add(id));
  Object.values(o).map((x) => pictureIds(x, out));
}

/** Every file the data in `s` needs. Junk entries are left out. */
export function neededFiles(s: Settings): NeededFile[] {
  const pictures = new Set<string>();
  pictureIds([s.heads, s.reports, s.layout], pictures);
  const maps = new Set(
    (s.cellMaps ?? []).flatMap((m) => (m?.done && typeof m.hash === 'string' && SHA.test(m.hash) ? [m.hash] : [])),
  );
  const forms = (s.reportTpls ?? []).flatMap((t): NeededFile[] =>
    typeof t?.file === 'string' && FORM.test(t.file)
      ? [{ k: 'form', file: t.file, name: String(t.name ?? t.file), ...(t.mtime && { mtime: t.mtime }) }]
      : [],
  );
  return [
    ...[...pictures].map((id): NeededFile => ({ k: 'img', id })),
    ...[...maps].map((id): NeededFile => ({ k: 'map', id })),
    ...forms,
  ];
}

/** A name of ours in the folder of the exchange. */
export type CopyName =
  | { k: 'img'; id: string; ext: 'png' | 'jpg' }
  | { k: 'gray'; id: string; sha: string }
  | { k: 'map'; id: string }
  | { k: 'form'; file: string; mtime: number; sha: string };

/** What `name` is, or null for every name that is not exactly one of ours (no path parts can match). */
export function readCopyName(name: string): CopyName | null {
  let m = /^([0-9a-f]{40})\.(png|jpg)$/.exec(name);
  if (m) return { k: 'img', id: m[1], ext: m[2] as 'png' | 'jpg' };
  m = /^([0-9a-f]{40})-g\.([0-9a-f]{40})\.png$/.exec(name);
  if (m) return { k: 'gray', id: m[1], sha: m[2] };
  m = /^map-([0-9a-f]{40})\.xlsx$/.exec(name);
  if (m) return { k: 'map', id: m[1] };
  m = /^([0-9a-f-]{36})\.(\d{1,15})\.([0-9a-f]{40})\.(xlsx|xlsm|docx)$/i.exec(name);
  return m ? { k: 'form', file: `${m[1]}.${m[4]}`, mtime: +m[2], sha: m[3] } : null;
}

export const grayCopyName = (id: string, sha: string): string => `${id}-g.${sha}.png`;
export const formCopyName = (file: string, mtime: number, sha: string): string => {
  const dot = file.lastIndexOf('.');
  return `${file.slice(0, dot)}.${Math.round(mtime)}.${sha}${file.slice(dot)}`;
};
