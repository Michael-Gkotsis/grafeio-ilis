// A PNG sent by the window as base64: is it one, and how big is it.
//
// Purpose: `isPngPicture` (a real PNG of a sensible size) for the pictures of the made Excel books.
// Does NOT: decode or change a picture.
// Owner layer: main (architecture), `shared/images`. Why: what the window sends goes into a file as it is, so its shape
//   is checked in one place.
// Covering test: test/tableview-print.test.ts, test/room-print-ipc.test.ts.

/** The largest picture: base64 letters and pixels a side. */
const MAX_PNG = 4_000_000;
const MAX_SIDE = 4096;

/** The pixel size in the header of a PNG (base64, no prefix); 0 × 0 when it is not one. */
function headerSize(png: string): { w: number; h: number } {
  const b = Buffer.from(png.slice(0, 48), 'base64');
  if (b.length < 24 || b.readUInt32BE(0) !== 0x89504e47) return { w: 0, h: 0 };
  return { w: b.readUInt32BE(16), h: b.readUInt32BE(20) };
}

/** True for the base64 of a PNG (its header) with a sensible size. */
export function isPngPicture(png: unknown): png is string {
  if (typeof png !== 'string' || png.length > MAX_PNG || !/^[A-Za-z0-9+/]+={0,2}$/.test(png)) return false;
  const { w, h } = headerSize(png);
  const side = (n: number) => n > 0 && n <= MAX_SIDE;
  return side(w) && side(h);
}
