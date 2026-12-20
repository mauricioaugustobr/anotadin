import { useState, useEffect, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Boxes, ArchiveRestore, X } from 'lucide-react';
import { useAppStore as store } from '@/store/appStore';
import { downloadAll, readBackup, restoreTrash, addText } from '@/lib/workspace';
import { periodKey } from '@/lib/dates';
import { jump } from '@/lib/jump';
import { parsePageBundle } from '@/lib/transfer';
import Collections from './Collections';
export function Dialog({
  title,
  close,
  children,
  wide = false,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
  wide?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current!;
    el.showModal();
    return () => el.close();
  }, []);
  return createPortal(
    <dialog
      aria-label={title}
      className={'ws dialog' + (wide ? ' wide' : '')}
      ref={ref}
      onCancel={close}
      onKeyDown={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
    >
      <header>
        <h2>{title}</h2>
        <button aria-label="Fechar painel" onClick={close}>
          <X size={18} />
        </button>
      </header>
      <div className="ws-body">{children}</div>
    </dialog>,
    document.body
  );
}
export default function WorkspaceMenu() {
  const { models, trash } = store((s) => s.extras);
  const [mode, set] = useState(''),
    [preview, show] = useState<ReturnType<typeof readBackup>>(),
    [error, warn] = useState('');
  function close() {
    set('');
    show(undefined);
    warn('');
  }
  async function load(file?: File) {
    if (!file) return;
    warn('');
    show(undefined);
    try {
      const text = await file.text();
      if (/\.(md|markdown)$/i.test(file.name)) {
        const id = store.getState().createPage({ title: file.name.replace(/\.[^.]+$/, '') });
        addText(id, text, false);
        jump(id);
        close();
      } else show(readBackup(text));
    } catch {
      warn(
        'Não foi possível importar. Use Markdown ou um backup completo válido. Para uma página avulsa, use Importar página na lateral.'
      );
    }
  }
  return (
    <>
      <button className="today-btn" onClick={() => set('Coleções')}>
        <Boxes size={15} />
        Coleções
      </button>
      <button className="today-btn" onClick={() => set('Biblioteca')}>
        <ArchiveRestore size={15} />
        Biblioteca e backup
      </button>
      {mode && (
        <Dialog title={mode} close={close} wide={mode === 'Coleções'}>
          {mode === 'Coleções' ? (
            <Collections close={close} />
          ) : (
            <>
              <p>
                As notas ficam neste navegador. Guarde uma cópia antes de limpar os dados ou mudar de
                dispositivo.
              </p>
              <button className="primary" onClick={downloadAll}>
                Baixar tudo
              </button>
              <label className="file">
                Importar Markdown ou backup
                <input
                  type="file"
                  accept=".md,.markdown,.json"
                  onChange={(e) => {
                    void load(e.target.files?.[0]);
                    e.target.value = '';
                  }}
                />
              </label>
              {error && <p role="alert">{error}</p>}
              {preview && (
                <section>
                  <b>{preview.summary}</b>
                  <p>{preview.titles.join(' · ')}</p>
                  <button
                    className="primary"
                    onClick={() => {
                      preview.apply();
                      show(undefined);
                      warn('Cópias adicionadas à biblioteca.');
                    }}
                  >
                    Restaurar como cópias
                  </button>
                </section>
              )}
              <h3>Meus modelos</h3>
              {!models.length && <p>Abra Ferramentas da nota para guardar seu primeiro modelo.</p>}
              {models.length > 0 && (
                <p>
                  A repetição começa no próximo período, na primeira abertura do app ou enquanto estiver
                  aberto.
                </p>
              )}
              {models.map((m) => (
                <div className="line" key={m.id}>
                  <button
                    onClick={() => {
                      const id = store.getState().importPages(parsePageBundle(JSON.stringify(m.bundle)));
                      jump(id);
                      close();
                    }}
                  >
                    {m.bundle.pages[m.bundle.rootPageId].title || 'Sem título'} ＋
                  </button>
                  <select
                    aria-label="Recorrência"
                    value={m.repeat}
                    onChange={(e) =>
                      store.getState().change((s) => {
                        const t = s.extras.models.find((x) => x.id === m.id)!;
                        t.repeat = e.target.value;
                        t.last = t.repeat ? periodKey(t.repeat) : '';
                      })
                    }
                  >
                    <option value="">Sem repetição</option>
                    <option value="day">Diária</option>
                    <option value="week">Segunda-feira</option>
                    <option value="month">Mensal</option>
                  </select>
                </div>
              ))}
              <h3>Lixeira ({trash.length})</h3>
              {!trash.length && <p>Nenhuma página na lixeira.</p>}
              {trash.map(({ bundle: b, at }, i) => (
                <div className="line" key={b.rootPageId}>
                  <span>
                    {b.pages[b.rootPageId].title || 'Sem título'} · {Object.keys(b.pages).length} pág. ·{' '}
                    {new Date(at).toLocaleDateString()}
                  </span>
                  <button
                    onClick={() => {
                      restoreTrash(i);
                      jump(b.rootPageId);
                      close();
                    }}
                  >
                    Restaurar
                  </button>
                </div>
              ))}
            </>
          )}
        </Dialog>
      )}
    </>
  );
}
