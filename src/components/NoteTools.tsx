import { useState, useLayoutEffect } from 'react';
import { Lock, LockOpen, List, Settings2 } from 'lucide-react';
import { useAppStore as store } from '@/store/appStore';
import { isHeadingType, type Page } from '@/types';
import { textOf } from '@/lib/richText';
import { buildPageBundle } from '@/lib/transfer';
import { jump } from '@/lib/jump';
import { uid } from '@/lib/id';
import { addText } from '@/lib/workspace';
import { Dialog } from './WorkspaceMenu';
import { blankRecord } from '@/lib/collection';

export function Outline({ pageId }: { pageId: string }) {
  const page = store((s) => s.pages[pageId]),
    blocks = store((s) => s.blocks);
  const list: string[] = [];
  function walk(id: string) {
    const b = blocks[id];
    if (!b) return;
    if (isHeadingType(b.type)) list.push(id);
    b.children.forEach(walk);
  }
  page?.blockOrder.forEach(walk);
  return (
    <nav className="ws ws-outline" aria-label="Sumário">
      {!list.length && <small>Inclua títulos para preencher o sumário.</small>}
      {list.map((id) => (
        <button
          key={id}
          style={{ paddingLeft: 12 * Number(blocks[id].type.slice(-1)) }}
          onClick={() => jump(pageId, id)}
        >
          {textOf(blocks[id].content) || 'Sem título'}
        </button>
      ))}
    </nav>
  );
}
function Move({ page, close }: { page: Page; close: () => void }) {
  const pages = store((s) => s.pages),
    [q, search] = useState('');
  const exclude = new Set<string>();
  const visit = (id: string) => {
    exclude.add(id);
    pages[id].children.forEach(visit);
  };
  visit(page.id);
  function move(id: string | null) {
    store.getState().movePage(page.id, id, Number.MAX_SAFE_INTEGER);
    close();
  }
  return (
    <>
      <input
        autoFocus
        placeholder="Buscar página de destino"
        value={q}
        onChange={(e) => search(e.target.value)}
      />
      <button onClick={() => move(null)}>Raiz da biblioteca</button>
      {Object.values(pages)
        .filter((p) => !exclude.has(p.id) && p.title.toLowerCase().includes(q.toLowerCase()))
        .map((p) => (
          <button className="row" key={p.id} onClick={() => move(p.id)}>
            {p.parentId ? pages[p.parentId]?.title + ' › ' : ''}
            {p.title || 'Sem título'}
          </button>
        ))}
    </>
  );
}
export default function NoteTools({ pageId }: { pageId: string }) {
  const { pages, blocks, change, updatePage, extras } = store();
  const p = pages[pageId],
    locked = p?.locked;
  const [mode, set] = useState(''),
    [name, label] = useState('Nova reunião'),
    [lines, write] = useState('## Pauta\n## Decisões\n- [ ] Próximos passos');
  const close = () => set('');
  useLayoutEffect(() => {
    if (!locked) return;
    const root = document.querySelector('.page-content');
    if (!root) return;
    const list = root.querySelectorAll<HTMLElement>('.page-header,.blocks,.page-bottom-spacer');
    const old = new Map<HTMLElement, string | null>();
    function protect() {
      list.forEach((el) =>
        el
          .querySelectorAll<HTMLElement>('[contenteditable=true],input,textarea,select,button')
          .forEach((e) => {
            if (e.closest('.ws-outline') || e.matches('.toggle-tri')) return;
            if (e.hasAttribute('contenteditable')) {
              old.set(e, 'true');
              e.contentEditable = 'false';
            } else if (!e.hasAttribute('disabled')) {
              old.set(e, null);
              e.setAttribute('disabled', '');
            }
          })
      );
    }
    protect();
    const observer = new MutationObserver(protect);
    observer.observe(root, { childList: true, subtree: true });
    return () => {
      observer.disconnect();
      old.forEach((v, e) => {
        if (v) e.contentEditable = v;
        else e.removeAttribute('disabled');
      });
    };
  }, [locked, pageId]);
  if (!p) return null;
  const links = Object.values(blocks).filter(
    (b) => b.pageId !== pageId && b.content.some((t) => t.link?.split('/block/')[0] === '#/page/' + pageId)
  );
  const cited = new Map(links.map((b) => [b.pageId, b.id]));
  function saveModel() {
    const bundle = buildPageBundle(pages, blocks, pageId)!;
    change((s) => {
      s.extras.models.push({ id: uid(), bundle, repeat: '', last: '' });
    });
    set('Modelo salvo');
  }
  return (
    <div className="ws ws-tools">
      <button onClick={() => set('Ferramentas da nota')}>
        <Settings2 size={15} /> Ferramentas
      </button>
      <button onClick={() => set(mode === 'Nesta página' ? '' : 'Nesta página')}>
        <List size={15} />
        Nesta página
      </button>
      <button
        title={locked ? 'Desbloquear edição' : 'Bloquear edição'}
        onClick={() => updatePage(pageId, { locked: !locked }, 'structural')}
      >
        {locked ? (
          <>
            <Lock size={15} /> Desbloquear
          </>
        ) : (
          <LockOpen size={15} />
        )}
      </button>
      {cited.size > 0 && <button onClick={() => set('Referências')}>Citada em {cited.size}</button>}
      {mode === 'Nesta página' && <Outline pageId={pageId} />}
      {p.actions?.map((a, i) => (
        <button className="soft" disabled={locked} key={i} onClick={() => addText(pageId, a.lines)}>
          ＋ {a.name}
        </button>
      ))}
      {mode && mode !== 'Nesta página' && (
        <Dialog title={mode} close={close}>
          {mode === 'Ferramentas da nota' && (
            <>
              <button className="row" onClick={() => set('Mover para…')}>
                Mover para…
              </button>
              <button className="row" onClick={saveModel}>
                Salvar como modelo
              </button>
              <button className="row" disabled={locked} onClick={() => set('Criar botão')}>
                Criar botão de ação
              </button>
              <label>
                Coleção
                <select
                  value={p.record?.collection ?? ''}
                  onChange={(e) =>
                    updatePage(
                      p.id,
                      { record: { ...(p.record ?? blankRecord('')), collection: e.target.value } },
                      'structural'
                    )
                  }
                >
                  <option value="">Sem coleção</option>
                  {extras.collections.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </label>
              <p>
                Crie coleções na barra lateral. No texto, use <b>[[</b> para citar uma página, <b>/sumário</b>{' '}
                para inserir o índice ou <b>@amanhã 9h</b> para lembrar.
              </p>
            </>
          )}
          {mode === 'Mover para…' && <Move page={p} close={close} />}
          {mode === 'Modelo salvo' && <p>Use o modelo ou configure a repetição em Biblioteca e backup.</p>}
          {mode === 'Referências' &&
            Array.from(cited).map(([id, b]) => (
              <button
                className="row"
                key={id}
                onClick={() => {
                  close();
                  jump(id, b);
                }}
              >
                {pages[id]?.title || 'Sem título'}
              </button>
            ))}
          {mode === 'Criar botão' && (
            <>
              <label>
                Nome
                <input value={name} onChange={(e) => label(e.target.value)} />
              </label>
              <label>
                Texto a inserir ao final da nota
                <textarea rows={5} value={lines} onChange={(e) => write(e.target.value)} />
              </label>
              <button
                className="primary"
                disabled={!name.trim() || !lines.trim()}
                onClick={() => {
                  updatePage(p.id, { actions: [...(p.actions ?? []), { name, lines }] }, 'structural');
                  close();
                }}
              >
                Criar botão
              </button>
            </>
          )}
        </Dialog>
      )}
    </div>
  );
}
