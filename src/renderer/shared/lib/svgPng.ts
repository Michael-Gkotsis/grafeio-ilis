// An SVG text as a PNG, for the picture in the Excel.
//
// Purpose: `svgPng(svg, w, h, scale)` draws the SVG on a canvas (default 2× the size) and returns base64 (no prefix), or
//   null.
// Does NOT: style the SVG (paperSvg.tsx writes its colours).
// Owner layer: renderer/shared/lib. Why: the canvas part cannot run in jsdom, so it is alone and tests replace it; the
//   chart of the table page and the κάτοψη of the θάλαμοι use it.
// Covering test: test/tableview-chart-screen.test.ts, test/room-print-window.test.ts.

const loadImage = (url: string): Promise<HTMLImageElement> =>
  new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('svg'));
    img.src = url;
  });

/** The PNG of `svg` (`w` × `h`) at `scale` pixels for each unit, on a white ground; null when anything fails. */
export async function svgPng(svg: string, w: number, h: number, scale = 2): Promise<string | null> {
  try {
    const img = await loadImage('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(w * scale);
    canvas.height = Math.round(h * scale);
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    const png = canvas.toDataURL('image/png');
    // why: a big canvas holds many MB until it is freed; several θάλαμοι are drawn one after the other on 2 GB of RAM
    canvas.width = 0;
    canvas.height = 0;
    const head = 'data:image/png;base64,';
    return png.startsWith(head) ? png.slice(head.length) : null;
  } catch {
    return null;
  }
}
