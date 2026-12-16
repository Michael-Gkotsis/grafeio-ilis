/*
 * Builds the design system's components/bundle.js from scripts/ds/bundle-entry.tsx.
 *
 * Purpose: one classic script that sets `window.GrafeioLochia` = the real shared/ui components. React and ReactDOM
 *   are NOT bundled: the design system page loads React 18 itself (`libraries` of its index) and the bundle reads
 *   `window.React` / `window.ReactDOM`, as the page asks.
 * Does NOT: build CSS (the export copies the renderer's built CSS) or write anything but the returned text.
 * Owner: architecture (build tooling). Covering test: none (npm run ds:export runs it).
 */
import { build } from 'esbuild';
import path from 'node:path';

const NAMESPACE = 'GrafeioLochia';

// why: every import of react, react/jsx-runtime and react-dom* becomes the global the page already loaded
const globalsPlugin = {
  name: 'react-globals',
  setup(b) {
    b.onResolve({ filter: /^react(-dom)?(\/.*)?$/ }, (args) => ({ path: args.path, namespace: 'react-global' }));
    b.onLoad({ filter: /.*/, namespace: 'react-global' }, (args) => {
      if (args.path === 'react/jsx-runtime' || args.path === 'react/jsx-dev-runtime') {
        // why: jsxs gets its static children as an array; passing them as arguments (not one array) is what React
        // expects of static children, so it asks for no keys there, as in the app's own build
        return {
          contents: `const R = window.React;
const make = (many) => (t, p, k) => {
  const { children, ...rest } = p;
  if (k !== undefined) rest.key = k;
  if (children === undefined) return R.createElement(t, rest);
  return many && Array.isArray(children) ? R.createElement(t, rest, ...children) : R.createElement(t, rest, children);
};
export const jsx = make(false), jsxs = make(true), jsxDEV = make(false), Fragment = R.Fragment;`,
          loader: 'js',
        };
      }
      return {
        contents: `module.exports = window.${args.path.startsWith('react-dom') ? 'ReactDOM' : 'React'};`,
        loader: 'js',
      };
    });
  },
};

/**
 * @param {string} repo root of the repository (or worktree)
 * @returns {Promise<{text: string, names: string[]}>} the bundle (header line first) and the component names in it
 */
export async function buildBundle(repo) {
  const result = await build({
    entryPoints: [path.join(repo, 'scripts/ds/bundle-entry.tsx')],
    bundle: true,
    write: false,
    format: 'iife',
    globalName: NAMESPACE,
    platform: 'browser',
    target: 'chrome108',
    jsx: 'automatic',
    minify: true,
    loader: { '.css': 'empty' },
    plugins: [globalsPlugin],
    logLevel: 'warning',
  });
  const body = result.outputFiles[0].text;
  // why: the page inlines the bundle in a <script>; these strings would end or escape it
  if (/<\/script|<!--/i.test(body)) throw new Error('bundle.js holds </script or <!--');
  const names = [
    'Button',
    'Input',
    'Fields',
    'Select',
    'Combo',
    'ChoiceField',
    'Switch',
    'Card',
    'Dialog',
    'Toast',
    'Tabs',
    'Badge',
    'Alert',
    'NextStep',
    'DateBar',
    'PaperDock',
    'MoreMenu',
    'SettingRow',
    'PageHeader',
    'MonthGrid',
    'KpiStrip',
    'Sheet',
    'ActiveFilter',
    'Icon',
    'Logo',
    'LegendDialog',
    'VirtualList',
    'Caps',
    'StatTile',
    'ChartFrame',
    'BarList',
    'ColumnChart',
    'LineChart',
    'MonthMap',
    'BarTable',
    'SmallMultiples',
    'PieChart',
    'DotPlot',
  ];
  const header = `/* @ds-bundle: ${JSON.stringify({ format: 4, namespace: NAMESPACE, components: names.map((name) => ({ name })) })} */`;
  return { text: `${header}\n${body}window.${NAMESPACE} = ${NAMESPACE};\n`, names };
}
