import { useState, type DragEvent } from 'react';
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react';
import type { Page, Collection, Filter } from '@/types';
import { useAppStore as store } from '@/store/appStore';
import { jump } from '@/lib/jump';
import { day } from '@/lib/dates';
import {
  stages,
  priorities,
  noFilter,
  addRows,
  formula,
  totals,
  matches,
  parseCSV,
  newCollection,
} from '@/lib/collection';
import Gallery from './Gallery';
type Row = NonNullable<Page['record']>;
function patch(p: Page, changes: Partial<Row>) {
  store.getState().updatePage(p.id, { record: { ...p.record!, ...changes } }, 'structural');
}
function change(id: string, fn: (c: Collection) => void) {
  store.getState().change((s) => {
    const c = s.extras.collections.find((v) => v.id === id);
    if (c) fn(c);
  });
}
function options(list: string[]) {
  return list.map((v) => <option key={v}>{v}</option>);
}
function Graph({ list }: { list: Page[] }) {
  return (
    <div className="ws-graph">
      {stages.map((stage) => {
        const n = list.filter((p) => p.record?.stage === stage).length;
        return (
          <div key={stage}>
            <span>{stage}</span>
            <progress aria-label={stage} value={n} max={list.length || 1} />
            <strong>{n}</strong>
          </div>
        );
      })}
    </div>
  );
}
export function Charts() {
  const all = store((s) => s.pages),
    collections = store((s) => s.extras.collections);
  const list = Object.values(all).filter(
    (p) => p.record && collections.some((c) => c.id === p.record!.collection)
  );
  return list.length ? (
    <section className="ws">
      <h3>Projetos por etapa</h3>
      <Graph list={list} />
    </section>
  ) : null;
}
function Board({ list, open, calendar }: { list: Page[]; open: (id: string) => void; calendar: boolean }) {
  const [month, set] = useState(() => new Date());
  const y = month.getFullYear(),
    m = month.getMonth();
  const days = Array.from({ length: new Date(y, m + 1, 0).getDate() }, (_, i) => day(new Date(y, m, i + 1)));
  function drop(e: DragEvent, key: string) {
    e.preventDefault();
    const p = list.find((v) => v.id === e.dataTransfer.getData('text/plain'));
    if (p) patch(p, calendar ? { due: key } : { stage: key });
  }
  const group = (key: string) => (
    <div key={key} className="ws-group" onDragOver={(e) => e.preventDefault()} onDrop={(e) => drop(e, key)}>
      <b>{calendar ? (key ? Number(key.slice(-2)) : 'Sem prazo') : key}</b>
      {list
        .filter((p) => (calendar ? p.record!.due : p.record!.stage) === key)
        .map((p) => (
          <article key={p.id} draggable onDragStart={(e) => e.dataTransfer.setData('text/plain', p.id)}>
            <button onClick={() => open(p.id)}>{p.title || 'Sem título'}</button>
            {calendar ? (
              <input
                aria-label="Reagendar"
                type="date"
                value={key}
                onChange={(e) => patch(p, { due: e.target.value })}
              />
            ) : (
              <select
                aria-label="Mover cartão"
                value={key}
                onChange={(e) => patch(p, { stage: e.target.value })}
              >
                {options(stages)}
              </select>
            )}
          </article>
        ))}
    </div>
  );
  if (!calendar) return <div className="ws-board">{stages.map(group)}</div>;
  return (
    <>
      <div className="line">
        <button aria-label="Mês anterior" onClick={() => set(new Date(y, m - 1, 1))}>
          <ChevronLeft size={16} />
        </button>
        <strong>{month.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' })}</strong>
        <button aria-label="Próximo mês" onClick={() => set(new Date(y, m + 1, 1))}>
          <ChevronRight size={16} />
        </button>
      </div>
      <div className="ws-scroll">
        <div className="ws-month">
          {['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'].map((d) => (
            <small key={d}>{d}</small>
          ))}
          {Array.from({ length: new Date(y, m, 1).getDay() }, (_, i) => (
            <div key={i} />
          ))}
          {days.map(group)}
        </div>
      </div>
      {group('')}
    </>
  );
}
function Relations({ p, all, open }: { p: Page; all: Page[]; open: (id: string) => void }) {
  const linked = all.filter((x) => p.record!.related.includes(x.id) || x.record?.related.includes(p.id));
  return (
    <div className="ws-links">
      <select
        aria-label="Vincular página"
        value=""
        onChange={(e) => {
          const id = e.target.value;
          if (id) patch(p, { related: [...p.record!.related, id] });
        }}
      >
        <option value="">＋ Vincular</option>
        {all
          .filter(
            (x) => x.record?.collection && x.record.collection !== p.record!.collection && !linked.includes(x)
          )
          .map((x) => (
            <option key={x.id} value={x.id}>
              {x.title || 'Sem título'}
            </option>
          ))}
      </select>
      {linked.map((x) => (
        <div key={x.id}>
          <button onClick={() => open(x.id)}>{x.title || 'Sem título'}</button>
          <button
            title="Desvincular"
            onClick={() =>
              store.getState().change((s) => {
                for (const [from, to] of [
                  [x.id, p.id],
                  [p.id, x.id],
                ]) {
                  const r = s.pages[from].record;
                  if (r) r.related = r.related.filter((id) => id !== to);
                }
              })
            }
          >
            ×
          </button>
        </div>
      ))}
      {linked.length > 0 && <small>{totals(linked)}</small>}
    </div>
  );
}
function Grid({ c, list, open }: { c: Collection; list: Page[]; open: (id: string) => void }) {
  const all = Object.values(store((s) => s.pages));
  return (
    <div className="ws-scroll">
      <table>
        <thead>
          <tr>
            {[
              'Nota',
              'Etapa',
              'Prioridade',
              'Prazo',
              ...c.columns,
              ...c.formulas.map((f) => f.name),
              'Relações e totais',
            ].map((v, i) => (
              <th key={i}>{v}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {list.map((p) => {
            const r = p.record!;
            return (
              <tr key={p.id}>
                <td>
                  <button className="soft" onClick={() => open(p.id)}>
                    {p.title || 'Sem título'}
                  </button>
                </td>
                <td>
                  <select
                    aria-label="Etapa"
                    value={r.stage}
                    onChange={(e) => patch(p, { stage: e.target.value })}
                  >
                    {options(stages)}
                  </select>
                </td>
                <td>
                  <select
                    aria-label="Prioridade"
                    value={r.priority}
                    onChange={(e) => patch(p, { priority: e.target.value })}
                  >
                    {options(priorities)}
                  </select>
                </td>
                <td>
                  <input
                    type="date"
                    aria-label="Prazo"
                    value={r.due}
                    onChange={(e) => patch(p, { due: e.target.value })}
                  />
                </td>
                {c.columns.map((k) => (
                  <td key={k}>
                    <input
                      aria-label={k}
                      value={r.fields[k] ?? ''}
                      onChange={(e) => patch(p, { fields: { ...r.fields, [k]: e.target.value } })}
                    />
                  </td>
                ))}
                {c.formulas.map((f, i) => (
                  <td key={i}>{formula(f, p)}</td>
                ))}
                <td>
                  <Relations p={p} all={all} open={open} />
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
function Add({
  c,
  mode,
  close,
  filter,
}: {
  c?: Collection;
  mode: string;
  close: () => void;
  filter: Filter;
}) {
  const [name, set] = useState(''),
    [err, warn] = useState(''),
    [csv, rows] = useState<string[][]>([]),
    [index, col] = useState(0);
  const [op, calc] = useState('dias'),
    [left, a] = useState(c?.columns[0] ?? ''),
    [right, b] = useState(c?.columns[1] ?? '');
  if (!c) return null;
  const id = c.id;
  function add() {
    const key = name.trim();
    if (!key && mode !== 'CSV') return;
    if (mode === 'Nova nota') addRows(id, ['Nota'], [[key]], 0);
    if (mode === 'Campo') {
      if (Object.hasOwn(Object.prototype, key) || c!.columns.includes(key)) {
        warn('Escolha outro nome.');
        return;
      }
      change(id, (t) => t.columns.push(key));
    }
    if (mode === 'Fórmula') change(id, (t) => t.formulas.push({ name: key, op, left, right }));
    if (mode === 'Salvar visão') change(id, (t) => t.views.push({ ...filter, name: key }));
    if (mode === 'CSV' && csv.length) addRows(id, csv[0], csv.slice(1), index);
    close();
  }
  return (
    <form
      className="ws-add"
      onSubmit={(e) => {
        e.preventDefault();
        add();
      }}
    >
      <strong>{mode}</strong>
      {mode === 'CSV' ? (
        <>
          <input
            type="file"
            accept=".csv"
            onChange={async (e) => {
              const file = e.target.files?.[0];
              warn('');
              rows([]);
              col(0);
              try {
                if (file) rows(parseCSV(await file.text()));
              } catch (error) {
                warn(String(error));
              }
            }}
          />
          {csv.length > 0 && (
            <label>
              {csv.length - 1} notas · Coluna do título
              <select value={index} onChange={(e) => col(+e.target.value)}>
                {csv[0].map((h, i) => (
                  <option value={i} key={i}>
                    {h}
                  </option>
                ))}
              </select>
            </label>
          )}
        </>
      ) : (
        <input required autoFocus placeholder="Nome" value={name} onChange={(e) => set(e.target.value)} />
      )}
      {mode === 'Fórmula' && (
        <>
          {op !== 'dias' && (
            <select aria-label="Primeiro campo" value={left} onChange={(e) => a(e.target.value)}>
              {options(c.columns)}
            </select>
          )}
          <select aria-label="Operação" value={op} onChange={(e) => calc(e.target.value)}>
            <option value="dias">Dias até o prazo</option>
            {options(['+', '-', '×', '÷'])}
          </select>
          {op !== 'dias' && (
            <select aria-label="Segundo campo" value={right} onChange={(e) => b(e.target.value)}>
              {options(c.columns)}
            </select>
          )}
        </>
      )}
      <button className="primary" disabled={mode === 'CSV' && !csv.length}>
        Confirmar
      </button>
      <button type="button" onClick={close}>
        Cancelar
      </button>
      {err && <span role="alert">{err}</span>}
    </form>
  );
}
export default function Collections({ close }: { close: () => void }) {
  const {
    pages,
    extras: { collections },
  } = store();
  const [id, choose] = useState(''),
    [mode, set] = useState(''),
    [tab, view] = useState('Tabela'),
    [name, type] = useState(''),
    [filter, apply] = useState(noFilter);
  const c = collections.find((v) => v.id === id) ?? collections[0];
  const list = Object.values(pages).filter((p) => c && p.record?.collection === c.id && matches(p, filter));
  function select(key: string) {
    choose(key);
    apply(noFilter);
    set('');
    view('Tabela');
  }
  const open = (id: string) => {
    close();
    jump(id);
  };
  return (
    <>
      <div className="line">
        {c && (
          <select aria-label="Coleção" value={c.id} onChange={(e) => select(e.target.value)}>
            {collections.map((v) => (
              <option value={v.id} key={v.id}>
                {v.name}
              </option>
            ))}
          </select>
        )}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (name.trim()) {
              select(newCollection(name.trim()));
              type('');
            }
          }}
        >
          <input placeholder="Nome da coleção" value={name} onChange={(e) => type(e.target.value)} />
          <button className="primary">
            <Plus size={15} />
            Criar coleção
          </button>
        </form>
      </div>
      {!c ? (
        <p>
          Crie uma coleção para organizar notas por prazo, prioridade e etapa. Cada linha abre uma nota
          completa.
        </p>
      ) : (
        <>
          <div className="ws-tabs">
            {['Tabela', 'Quadro', 'Calendário', 'Galeria', 'Gráfico'].map((v) => (
              <button key={v} aria-pressed={tab === v} onClick={() => view(v)}>
                {v}
              </button>
            ))}
          </div>
          <div className="ws-flex">
            <select
              aria-label="Filtrar etapa"
              value={filter.stage}
              onChange={(e) => apply({ ...filter, stage: e.target.value })}
            >
              <option value="">Todas as etapas</option>
              {options(stages)}
            </select>
            <select
              aria-label="Filtrar prioridade"
              value={filter.priority}
              onChange={(e) => apply({ ...filter, priority: e.target.value })}
            >
              <option value="">Toda prioridade</option>
              {options(priorities)}
            </select>
            <select
              aria-label="Filtrar prazo"
              value={filter.period}
              onChange={(e) => apply({ ...filter, period: e.target.value })}
            >
              <option value="">Qualquer prazo</option>
              {options(['Hoje', 'Atrasadas', 'Esta semana'])}
            </select>
            <select
              aria-label="Visões salvas"
              value=""
              onChange={(e) => apply(e.target.value ? (c.views[+e.target.value] ?? noFilter) : noFilter)}
            >
              <option value="">Visões salvas</option>
              {c.views.map((v, i) => (
                <option value={i} key={i}>
                  {v.name}
                </option>
              ))}
            </select>
            <button onClick={() => apply(noFilter)}>Limpar filtros</button>
          </div>
          <div className="ws-flex">
            {['Nova nota', 'Campo', 'Fórmula', 'CSV', 'Salvar visão'].map((v) => (
              <button className={v === 'Nova nota' ? 'primary' : 'soft'} key={v} onClick={() => set(v)}>
                {v}
              </button>
            ))}
          </div>
          {mode && <Add key={mode} mode={mode} c={c} close={() => set('')} filter={filter} />}
          {!list.length && (
            <p>Nenhuma nota nesta seleção. Crie uma nota ou adicione uma página existente em Ferramentas.</p>
          )}
          {tab === 'Tabela' ? (
            <Grid c={c} list={list} open={open} />
          ) : tab === 'Galeria' ? (
            <Gallery pages={list} open={open} />
          ) : tab === 'Gráfico' ? (
            <Graph list={list} />
          ) : (
            <Board calendar={tab === 'Calendário'} list={list} open={open} />
          )}
        </>
      )}
    </>
  );
}
