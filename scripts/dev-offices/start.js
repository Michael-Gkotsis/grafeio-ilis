/*
 * The page of the start window of the development build: the list of offices and the form «Νέο γραφείο».
 * Rows are kept and updated in place (never redrawn), so the refresh every 2 seconds does not take the focus away.
 * Plain script: the page has no build step of its own. Rules are in offices.ts.
 */
const api = window.devOffices;
const $ = (id) => document.getElementById(id);
const rows = new Map();
let state = { offices: [], tiers: [] };

const el = (tag, cls, text) => {
  const node = document.createElement(tag);
  node.className = cls;
  if (text) node.textContent = text;
  return node;
};

function makeRow(folder) {
  const li = el('li', 'office');
  const name = el('span', 'office__name');
  const word = el('span', 'office__word');
  const mark = el('span', 'office__state');
  const open = el('button', 'btn office__open');
  const more = el('button', 'btn btn--more', '⋯');
  open.type = more.type = 'button';
  open.addEventListener('click', () => api.open(folder));
  more.addEventListener('click', () => api.menu(folder));
  // the mark keeps its place when hidden, so the button does not move
  li.append(name, word, mark, open, more);
  return { li, name, word, mark, open, more };
}

/** Parents first, each followed by the offices under it. */
function tree(offices, parent = null, depth = 0) {
  return offices
    .filter((o) => o.parent === parent)
    .flatMap((o) => [{ ...o, depth }, ...tree(offices, o.folder, depth + 1)]);
}

function drawList() {
  const list = $('offices');
  const shown = tree(state.offices);
  shown.forEach((office, i) => {
    const row = rows.get(office.folder) ?? makeRow(office.folder);
    rows.set(office.folder, row);
    row.li.style.setProperty('--depth', office.depth);
    row.name.textContent = office.name;
    row.word.textContent = office.word;
    row.mark.textContent = office.busy ? 'Φτιάχνεται…' : 'Ανοιχτό';
    row.mark.style.visibility = office.open || office.busy ? 'visible' : 'hidden';
    row.open.disabled = office.busy;
    row.open.textContent = office.open ? 'Δείξε το' : 'Άνοιξε';
    row.open.setAttribute('aria-label', `${row.open.textContent}: ${office.name}`);
    row.more.setAttribute('aria-label', `Άλλα για: ${office.name}`);
    // moving a node drops its focus, so only a node out of place moves
    if (list.children[i] !== row.li) list.insertBefore(row.li, list.children[i] ?? null);
  });
  const known = new Set(shown.map((o) => o.folder));
  for (const [folder, row] of rows) {
    if (known.has(folder)) continue;
    row.li.remove();
    rows.delete(folder);
  }
}

/** «Βάλε δείγμα»: only when some office can take it. */
function drawFill() {
  const n = state.offices.filter((o) => o.empty).length;
  $('fill').hidden = !n;
  if (n) $('fill-btn').textContent = n === 1 ? 'Βάλε δείγμα στο άδειο' : `Βάλε δείγμα στα άδεια (${n})`;
}

/** Sets the options of a select only when they changed, and keeps the choice. */
function setOptions(select, options, fallback) {
  const key = JSON.stringify(options);
  if (select.dataset.key === key) return;
  const before = select.value || fallback;
  select.dataset.key = key;
  select.replaceChildren(...options.map(([value, text]) => new Option(text, value)));
  select.value = options.some(([value]) => value === before) ? before : options[0][0];
}

function drawForm() {
  setOptions(
    $('tier'),
    state.tiers.map((t) => [String(t.tier), t.title]),
    '30',
  );
  const tier = Number($('tier').value);
  const above = state.offices.filter((o) => o.tier > tier);
  setOptions($('parent'), [['', 'Κανένα, δικά του δεδομένα'], ...above.map((o) => [o.folder, o.name])], '');
  const parent = above.find((o) => o.folder === $('parent').value);
  $('shared').hidden = !parent;
  if (!parent) return;
  const folder = parent.shared ? parent.shared.split('/').pop() : `Κοινός φάκελος ${parent.folder}`;
  $('shared').textContent = folder;
}

async function refresh() {
  state = await api.state();
  drawList();
  drawFill();
  drawForm();
}

function showError(text) {
  $('error').textContent = text;
  $('error').hidden = !text;
}

$('new').addEventListener('submit', async (event) => {
  event.preventDefault();
  const done = await api.create({ name: $('name').value, tier: Number($('tier').value), parent: $('parent').value });
  showError(done.ok ? '' : done.error);
  if (!done.ok) return;
  $('name').value = '';
  await refresh();
});
$('fill-btn').addEventListener('click', async () => {
  await api.sample();
  await refresh();
});
$('new').addEventListener('input', () => showError(''));
$('tier').addEventListener('change', drawForm);
$('parent').addEventListener('change', drawForm);
window.addEventListener('focus', refresh);
setInterval(refresh, 2000);
refresh();
