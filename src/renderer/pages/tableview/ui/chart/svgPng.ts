// An SVG text as a PNG, for the picture in the Excel.
//
// Purpose: `svgPng(svg, w, h)` draws the SVG on a canvas, 2× the size, and returns base64 (no prefix), or null.
// Does NOT: style the SVG (paperSvg.tsx writes its colours).
// Owner layer: renderer/pages/tableview. Why: the canvas part cannot run in jsdom, so it is alone and tests replace it.
// Covering test: test/tableview-chart-screen.test.ts.

const loadImage = (url: string): Promise<HTMLImageElement> =>
  new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('svg'));
    img.src = url;
  });

/** The PNG of `svg` (`w` × `h` px) at 2×, on a white ground; null when anything fails. */
export async function svgPng(svg: string, w: number, h: number): Promise<string | null> {
  try {
    const img = await loadImage('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg));
    const canvas = document.createElement('canvas');
    canvas.width = w * 2;
    canvas.height = h * 2;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    const png = canvas.toDataURL('image/png');
    const head = 'data:image/png;base64,';
    return png.startsWith(head) ? png.slice(head.length) : null;
  } catch {
    return null;
  }
}
