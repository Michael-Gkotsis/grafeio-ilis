// The development .deb: «Γραφείο Λοχία DEV», which opens many offices at once (scripts/dev-offices/).
// It installs next to the normal app (/opt/grafeio-ilis-dev, package grafeio-ilis-dev) and never touches its data.
// Use: npm run build && node scripts/package-linux-dev.mjs
//   GRAFEIO_DEV_TREE=<tree.json> puts a tree of offices in the package: a new install makes it, with sample data.
import fs from 'fs';
import path from 'path';
import { execFileSync } from 'child_process';
import { build } from 'esbuild';
import { electronZip, copyApp } from './electron-dl.mjs';

const pkg = JSON.parse(fs.readFileSync('package.json', 'utf8'));
const ID = 'grafeio-ilis-dev';
const NAME = 'Γραφείο Λοχία DEV';
const STAGE = path.join('release', 'deb-dev');
const OPT = path.join(STAGE, 'opt', ID);
const APP = path.join(OPT, 'resources', 'app');
const sha = execFileSync('git', ['rev-parse', '--short=7', 'HEAD'], { encoding: 'utf8' }).trim();
const when = new Date().toISOString().replace(/\D/g, '').slice(0, 12);
const version = `${pkg.version}+dev${when}.${sha}`;

if (!fs.existsSync('dist/main/main.js')) throw new Error('Τρέξε πρώτα: npm run build');
const zipPath = await electronZip('linux', 'x64');

fs.rmSync(STAGE, { recursive: true, force: true });
fs.mkdirSync(OPT, { recursive: true });
execFileSync('unzip', ['-q', zipPath, '-d', OPT]);
fs.renameSync(path.join(OPT, 'electron'), path.join(OPT, ID));
fs.rmSync(path.join(OPT, 'resources', 'default_app.asar'), { force: true });
fs.rmSync(path.join(OPT, 'LICENSES.chromium.html'), { force: true });
copyApp({ ...pkg, name: ID, productName: NAME, version, main: 'dev/main.js' }, APP);

// The start window; the app itself (dist/) stays as the build made it
const bundle = {
  bundle: true,
  platform: 'node',
  target: 'node16',
  format: 'cjs',
  external: ['electron'],
  logLevel: 'warning',
  legalComments: 'none',
};
await build({ ...bundle, entryPoints: ['scripts/dev-offices/main.ts'], outfile: path.join(APP, 'dev', 'main.js') });
await build({
  ...bundle,
  entryPoints: ['scripts/dev-offices/preload.ts'],
  outfile: path.join(APP, 'dev', 'preload.js'),
});
// the child process that makes the sample data, and the tree of offices (kept out of the repo: real unit names)
await build({
  ...bundle,
  entryPoints: ['scripts/dev-offices/sampleJob.ts'],
  outfile: path.join(APP, 'dev', 'sampleJob.js'),
});
if (process.env.GRAFEIO_DEV_TREE) fs.copyFileSync(process.env.GRAFEIO_DEV_TREE, path.join(APP, 'dev', 'tree.json'));
for (const f of ['start.html', 'start.css', 'start.js'])
  fs.copyFileSync(path.join('scripts', 'dev-offices', f), path.join(APP, 'dev', f));

const put = (rel, text, mode) => {
  const f = path.join(STAGE, rel);
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(f, text);
  fs.chmodSync(f, mode);
};
const icons = path.join(STAGE, 'usr', 'share', 'icons', 'hicolor', '256x256', 'apps');
fs.mkdirSync(icons, { recursive: true });
fs.copyFileSync('build/icon.png', path.join(icons, `${ID}.png`));
put(
  `usr/share/applications/${ID}.desktop`,
  [
    '[Desktop Entry]',
    'Type=Application',
    `Name=${NAME}`,
    'Comment=Δοκιμές με πολλά γραφεία μαζί',
    `Exec=/opt/${ID}/${ID}`,
    `Icon=${ID}`,
    'Terminal=false',
    'Categories=Office;',
    'StartupWMClass=' + NAME,
    '',
  ].join('\n'),
  0o644,
);

// Electron's chrome-sandbox needs SUID root; without it Chromium does not start on Ubuntu
put(
  'DEBIAN/postinst',
  `#!/bin/sh\nset -e\nchown root:root /opt/${ID}/chrome-sandbox || true\nchmod 4755 /opt/${ID}/chrome-sandbox || true\nexit 0\n`,
  0o755,
);
put(
  'DEBIAN/control',
  [
    `Package: ${ID}`,
    `Version: ${version}`,
    'Section: misc',
    'Priority: optional',
    'Architecture: amd64',
    'Maintainer: Michael Gkotsis <noreply@users.noreply.github.com>',
    'Depends: libgtk-3-0 | libgtk-3-0t64, libnotify4, libnss3, libxss1, libxtst6, xdg-utils, libatspi2.0-0 | libatspi2.0-0t64, libuuid1, libsecret-1-0, libasound2 | libasound2t64, libgbm1, libdrm2',
    `Description: ${NAME}`,
    ' Έκδοση δοκιμών: πολλά γραφεία μαζί. Δεδομένα στο ~/Γραφείο Λοχία DEV.',
    '',
  ].join('\n'),
  0o644,
);

for (const d of [
  STAGE,
  ...fs
    .readdirSync(STAGE, { recursive: true, withFileTypes: true })
    .filter((e) => e.isDirectory())
    .map((e) => path.join(e.parentPath ?? e.path, e.name)),
])
  fs.chmodSync(d, 0o755);
const out = path.resolve('release', `GrafeioIlis-DEV-ubuntu-amd64-${version}.deb`);
fs.rmSync(out, { force: true });
execFileSync('dpkg-deb', ['--root-owner-group', '-Zxz', '-b', STAGE, out], { stdio: 'inherit' });
console.log('OK:', path.relative('.', out), (fs.statSync(out).size / 1048576).toFixed(1) + ' MB');
