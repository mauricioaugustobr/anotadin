import { useState, useEffect } from 'react';
import { useAppStore as store } from '@/store/appStore';
import { periodKey } from '@/lib/dates';
import { parsePageBundle } from '@/lib/transfer';
import { jump } from '@/lib/jump';
import { textOf } from '@/lib/richText';
function useTime() {
  const [now, tick] = useState(Date.now);
  useEffect(() => {
    const refresh = () => tick(Date.now());
    const id = setInterval(refresh, 15000);
    window.addEventListener('focus', refresh);
    return () => {
      clearInterval(id);
      window.removeEventListener('focus', refresh);
    };
  }, []);
  return now;
}
function useAgenda() {
  const now = useTime(),
    blocks = store((s) => s.blocks);
  return Object.values(blocks)
    .filter((b) => b.reminder && !b.checked)
    .sort((a, b) => a.reminder!.at - b.reminder!.at)
    .map((b) => ({ b, at: b.reminder!.at, due: b.reminder!.at <= now }));
}
export function Agenda() {
  const list = useAgenda();
  if (!list.length) return null;
  return (
    <section className="ws">
      <h3>Lembretes</h3>
      {list.map(({ b, due, at }) => (
        <button key={b.id} onClick={() => jump(b.pageId, b.id)}>
          {due ? '● ' : ''}
          {new Date(at).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })} ·{' '}
          {textOf(b.content)}
        </button>
      ))}
    </section>
  );
}
export function Reminders() {
  const models = store((s) => s.extras.models),
    now = useTime();
  const [seen, set] = useState<string[]>([]);
  const next = useAgenda().find(({ due, b, at }) => due && !seen.includes(b.id + at));
  useEffect(() => {
    for (const m of models) {
      if (!m.repeat) continue;
      const key = periodKey(m.repeat);
      if (store.getState().extras.models.find((v) => v.id === m.id)?.last === key) continue;
      const pack = parsePageBundle(JSON.stringify(m.bundle));
      pack.pages[pack.rootPageId].title += ' · ' + key;
      store.getState().change((s) => {
        s.extras.models.find((x) => x.id === m.id)!.last = key;
        Object.assign(s.pages, pack.pages);
        Object.assign(s.blocks, pack.blocks);
        s.rootPageIds.push(pack.rootPageId);
      });
    }
  }, [models, now]);
  if (!next) return null;
  const { b, at } = next;
  return (
    <div className="ws-toast ws" role="status">
      <button onClick={() => jump(b.pageId, b.id)}>Lembrete · {textOf(b.content)}</button>
      <button onClick={() => set([...seen, b.id + at])}>Dispensar</button>
    </div>
  );
}
