// Το ίδιο Electron με την εφαρμογή (Chromium 108): ένα παράθυρο 1366×768 με τη σελίδα της μέτρησης
const { app, BrowserWindow } = require('electron');
if (process.env.BENCH_NOGPU) app.disableHardwareAcceleration();   // BENCH_NOGPU=1: same as the app's flags.json disableGpu (memory.mjs, run.mjs compare)
app.whenReady().then(() => { const [bw, bh] = (process.env.BENCH_SIZE || '1366x768').split('x').map(Number); const w = new BrowserWindow({ width: bw, height: bh, useContentSize: !!process.env.BENCH_SIZE, show: true, webPreferences: { contextIsolation: true } }); if (process.env.BENCH_ZOOM) w.webContents.on('did-finish-load', () => w.webContents.setZoomFactor(Number(process.env.BENCH_ZOOM)));   // ZOOM=1.1: the real page zoom of PE.3, as webFrame.setZoomFactor does in the app
  w.loadURL(process.env.BENCH_URL); });
