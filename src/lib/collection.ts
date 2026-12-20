import type { Page, Collection, Filter } from '@/types';
import { useAppStore as store } from '@/store/appStore';
import { uid } from './id';
import { day, monday } from './dates';
import { makeBlock } from './blocks';
export const stages = ['A fazer', 'Em andamento', 'Concluído'];
export const priorities = ['Normal', 'Alta', 'Baixa'];
export const noFilter: Filter = { name: '', priority: '', period: '', stage: '' };
export function blankRecord(collection: string): NonNullable<Page['record']> {
  return { collection, stage: stages[0], priority: priorities[0], fields: {}, due: '', related: [] };
}
export function newCollection(name: string) {
  const c: Collection = { name, id: uid(), columns: ['Horas', 'Valor'], views: [], formulas: [] };
  store.getState().change((s) => {
    s.extras.collections.push(c);
  });
  return c.id;
}
export function matches(p: Page, f: Filter) {
  const r = p.record;
  if (!r || (f.stage && r.stage !== f.stage) || (f.priority && r.priority !== f.priority)) return false;
  const start = monday(),
    end = monday();
  end.setDate(start.getDate() + 6);
  return (
    !f.period ||
    (!!r.due &&
      (f.period === 'Hoje'
        ? r.due === day()
        : f.period === 'Atrasadas'
          ? r.due < day() && r.stage !== stages[2]
          : r.due >= day(start) && r.due <= day(end)))
  );
}
export function parseCSV(input: string) {
  const text = input.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
  const first = text.split('\n')[0].replace(/"[^"]*"/g, '');
  const sep = first.includes(';') ? ';' : first.includes('\t') ? '\t' : ',';
  const rows: string[][] = [];
  let row: string[] = [],
    cell = '',
    quoted = false;
  for (let i = 0; i <= text.length; i++) {
    const c = text[i] ?? '\n';
    if (c === '"') {
      if (quoted && text[i + 1] === '"') {
        cell += '"';
        i++;
      } else quoted = !quoted;
    } else if (!quoted && (c === sep || c === '\n')) {
      row.push(cell.trim());
      cell = '';
      if (c === '\n') {
        if (row.some(Boolean)) rows.push(row);
        row = [];
      }
    } else cell += c;
  }
  if (
    quoted ||
    rows.length < 2 ||
    rows.some((r) => r.length !== rows[0].length) ||
    new Set(rows[0]).size !== rows[0].length ||
    rows[0].some((k) => !k || Object.hasOwn(Object.prototype, k))
  )
    throw Error('Confira os nomes das colunas e a quantidade de valores por linha.');
  return rows;
}
export function addRows(collection: string, header: string[], rows: string[][], title: number) {
  store.getState().change((s) => {
    const c = s.extras.collections.find((x) => x.id === collection)!;
    const assigned = (key: string) => ['Prazo', 'Prioridade', 'Etapa'].includes(key);
    for (const [i, k] of header.entries())
      if (i !== title && !c.columns.includes(k) && !assigned(k)) c.columns.push(k);
    for (const values of rows) {
      const id = uid(),
        b = makeBlock('paragraph', id),
        record = blankRecord(collection);
      header.forEach((k, i) => {
        if (i === title) return;
        const val = values[i];
        if (k === 'Prazo' && /^\d{4}-\d{2}-\d{2}$/.test(val)) record.due = val;
        else if (k === 'Etapa' && stages.includes(val)) record.stage = val;
        else if (k === 'Prioridade' && priorities.includes(val)) record.priority = val;
        else {
          const field = assigned(k) ? k + ' (original)' : k;
          if (!c.columns.includes(field)) c.columns.push(field);
          record.fields[field] = val;
        }
      });
      s.pages[id] = {
        id,
        title: values[title],
        parentId: null,
        icon: null,
        createdAt: Date.now(),
        updatedAt: Date.now(),
        children: [],
        blockOrder: [b.id],
        record,
      };
      s.blocks[b.id] = b;
      s.rootPageIds.push(id);
    }
  });
}
export function numberOf(v: string | undefined) {
  return Number((v ?? '').trim().replace(',', '.'));
}
export function formula(f: Collection['formulas'][number], p: Page) {
  const r = p.record!;
  if (f.op === 'dias') return r.due ? Math.round((Date.parse(r.due) - Date.parse(day())) / 86400000) : '—';
  const a = numberOf(r.fields[f.left]),
    b = numberOf(r.fields[f.right]);
  const result =
    f.op === '+' ? a + b : f.op === '-' ? a - b : f.op === '×' ? a * b : f.op === '÷' ? a / b : NaN;
  return Number.isFinite(result) ? result.toLocaleString('pt-BR', { maximumFractionDigits: 3 }) : '—';
}
export function totals(list: Page[]) {
  return (
    list.filter((p) => p.record?.stage === stages[2]).length +
    '/' +
    list.length +
    ' concluídas · ' +
    list.reduce((t, p) => t + (numberOf(p.record?.fields.Horas) || 0), 0).toLocaleString('pt-BR') +
    ' h'
  );
}
