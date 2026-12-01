// The pictures of the document headers (Ρυθμίσεις › Επικεφαλίδες εγγράφων): part of `Api`.
//
// Purpose: `ImagesApi` (`pickImage`, `readImage`) and the result of a pick.
// Does NOT: read or shrink a file (src/main/eikones.ts does).
// Owner layer: shared/ipc (architecture).
// Why: kept out of types.ts, which is at its size limit.
// Covering test: test/eikones.test.ts, test/ipc-contract.test.ts.

/** A picked picture: `id` = sha1 of the stored file; `w`, `h` in px after the one-time shrink. */
export type PickedImage = { ok: true; id: string; ext: 'png' | 'jpg'; w: number; h: number };

export interface ImagesApi {
  /** Header picture: pick a file; it shrinks once and is kept in data/eikones/<sha1>.<png|jpg>. null = cancelled. */
  pickImage(): Promise<PickedImage | { ok: false; error: string } | null>;
  /** The picture as a data URL (null if the file is missing). */
  readImage(id: string): Promise<string | null>;
}
