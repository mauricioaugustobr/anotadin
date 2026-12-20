import assert from 'node:assert/strict';
import { createServer } from 'vite';

const server = await createServer({
  server: { middlewareMode: true, hmr: false, watch: null },
  appType: 'custom',
  optimizeDeps: { noDiscovery: true },
});
try {
  const load = (path) => server.ssrLoadModule('/src/' + path + '.ts');
  const { useAppStore: store } = await load('store/appStore');
  const { seedData } = await load('lib/seed');
  const { buildPageBundle } = await load('lib/transfer');
  const { readBackup, restoreTrash, markdown } = await load('lib/workspace');
  const { day, reminder, periodKey } = await load('lib/dates');
  const { addRows, newCollection, parseCSV, noFilter, matches, totals, formula } =
    await load('lib/collection');
  const state = store.getState;
  state().hydrate(seedData());
  const csv = parseCSV(
    'Tarefa;Horas;Valor;Prazo;Etapa;Prioridade\n"Plano; teste";1,5;4;' +
      day() +
      ';Concluído;Alta\n"Notas\nde reunião";2;4;;A fazer;Normal'
  );
  assert.equal(csv[2][0], 'Notas\nde reunião');
  assert.throws(() => parseCSV('x,x\na,b'));
  assert.throws(() => parseCSV('x,y\na,b,c'));
  const collection = newCollection('Prática');
  addRows(collection, csv[0], csv.slice(1), 0);
  const rows = Object.values(state().pages).filter((p) => p.record);
  assert.equal(rows[0].title, 'Plano; teste');
  assert.equal(totals(rows), '1/2 concluídas · 3,5 h');
  assert.equal(formula({ op: '×', left: 'Horas', right: 'Valor' }, rows[0]), '6');
  assert.equal(formula({ op: 'dias' }, rows[0]), 0);
  assert.equal(rows.filter((p) => matches(p, { ...noFilter, priority: 'Alta', period: 'Hoje' })).length, 1);
  assert.equal(periodKey('week', new Date(2026, 11, 20)), '2026-12-14');
  assert.equal(periodKey('week', new Date(2026, 11, 21)), '2026-12-21');
  assert.equal(periodKey('month', new Date(2027, 0, 1)), '2027-01');
  const md = markdown('# A\n- [x] B\n- [ ] C @amanhã 9h\n1. D\n```js\ncode\n```', 'example');
  assert.deepEqual(
    md.map((b) => b.type),
    ['heading_1', 'to_do', 'to_do', 'numbered_list', 'code']
  );
  assert(md[1].checked && md[2].reminder.at > Date.now());
  assert.equal(reminder('@32/02/2026 9h'), undefined);
  assert.equal(reminder('@amanhã 9h', md[2].reminder), md[2].reminder);
  const [a, b] = rows.map((p) => p.blockOrder[0]);
  state().change((s) => {
    s.blocks[a].syncId = s.blocks[b].syncId = 'local';
    s.pages[rows[0].id].record.related = [rows[1].id];
  });
  state().setBlockContent(a, [{ text: 'Olá', link: '#/page/p_ideas' }]);
  state().updatePage('p_ideas', { title: 'Ideias novas' });
  assert.equal(state().blocks[b].content[0].text, 'Ideias novas');
  state().snapshotPage('p_welcome');
  state().snapshotPage('p_sub');
  globalThis.window = { confirm: () => true };
  state().deletePage('p_sub');
  assert(!state().pages.p_sub);
  const original = state();
  const { pages, blocks, rootPageIds, extras, versions } = original;
  const bundle = buildPageBundle(pages, blocks, 'p_welcome');
  const json = JSON.stringify({
    format: 'anotadin-backup-1',
    pages,
    blocks,
    rootPageIds,
    extras: { ...extras, models: [{ bundle, repeat: 'week', last: '' }] },
    versions,
  });
  assert.throws(() => readBackup('{}'));
  const backup = readBackup(json);
  assert.equal(state(), original);
  backup.apply();
  assert.equal(Object.keys(state().pages).length, Object.keys(pages).length * 2);
  const [welcome, ideas, first, second] = state().rootPageIds.slice(rootPageIds.length);
  const [c, d] = [first, second].map((id) => state().blocks[state().pages[id].blockOrder[0]]);
  assert.equal(c.syncId, d.syncId);
  assert.notEqual(c.syncId, 'local');
  assert.equal(c.content[0].link, '#/page/' + ideas);
  assert.equal(state().versions[welcome].length, 1);
  assert.equal(state().pages[first].record.related[0], second);
  assert.equal(state().pages[first].record.collection, state().extras.collections[1].id);
  assert.equal(state().extras.models[0].repeat, 'week');
  const copyId = state().extras.trash[1].bundle.rootPageId;
  restoreTrash(1);
  assert.equal(state().versions[copyId].length, 1);
  assert(state().pages[welcome].children.includes(copyId));
  restoreTrash(0);
  assert(state().pages.p_welcome.children.includes('p_sub'));
  state().deletePage('p_welcome');
  assert(!state().pages.p_sub);
  restoreTrash(0);
  assert.equal(state().pages.p_sub.parentId, 'p_welcome');
  if (globalThis.indexedDB) {
    const db = await load('lib/persist');
    const save = async () => db.saveChanges({ data: state(), ui: { theme: 'dark' } });
    await save();
    state().deletePage('p_welcome');
    await save();
    const saved = await db.loadSaved();
    assert.equal(saved.kind, 'v2');
    assert(!saved.snap.data.pages.p_sub);
    assert(saved.snap.data.extras.trash[0].bundle.pages.p_sub);
    assert.equal(saved.snap.data.extras.models[0].repeat, 'week');
    console.log('OK IndexedDB');
  }
  console.log(
    'OK coleções, CSV, fórmulas, visões, Markdown, lembretes, vínculos, modelos, versões, backup e lixeira'
  );
} finally {
  await server.close();
}
