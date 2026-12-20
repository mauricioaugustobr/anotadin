import { useState } from 'react';
import { NoteDialog } from '@/components/NoteDialog';
import { useAppStore } from '@/store/appStore';
import { flattenPage } from '@/lib/flatten';
import { textOf } from '@/lib/richText';
import { BLOCK_LABELS, type Block, type Page } from '@/types';

const choices = ['to_do', 'bulleted_list', 'numbered_list', 'paragraph'] as const;
type Choice = (typeof choices)[number];

export function BatchEdit({ page, close }: { page: Page; close: () => void }) {
  const blocks = useAppStore((s) => s.blocks);
  const [selected, setSelected] = useState<string[]>([]);
  const [type, setType] = useState<Choice>('to_do');
  const rows = flattenPage(blocks, page.blockOrder).filter(({ id }) => {
    const block = blocks[id];
    return (
      !block.toc && !block.syncId && !block.children.length && choices.some((choice) => choice === block.type)
    );
  });
  const ids = rows.map((row) => row.id).filter((id) => selected.includes(id));
  const apply = () => {
    const state = useAppStore.getState();
    if (!ids.length || !state.pages[page.id] || state.pages[page.id].locked) return;
    const patch = (b: Block) => ({ type, checked: type === 'to_do' && !!b.checked });
    state.change((draft) => {
      for (const id of ids) Object.assign(draft.blocks[id], patch(draft.blocks[id]));
      draft.pages[page.id].updatedAt = Date.now();
    });
    close();
  };
  return (
    <NoteDialog title="Selecionar blocos" close={close}>
      <div className="note-dialog-body">
        {!rows.length ? (
          <p>Nenhum parágrafo ou item de lista simples para transformar.</p>
        ) : (
          <button
            className="batch-all"
            onClick={() => setSelected(ids.length === rows.length ? [] : rows.map((row) => row.id))}
          >
            {ids.length === rows.length ? 'Limpar seleção' : 'Selecionar todos'}
          </button>
        )}
        {rows.map(({ id }) => (
          <label key={id} className="batch-row">
            <input
              type="checkbox"
              checked={selected.includes(id)}
              onChange={(e) =>
                setSelected(e.target.checked ? [...selected, id] : selected.filter((x) => x !== id))
              }
            />
            <span>{textOf(blocks[id].content) || 'Linha em branco'}</span>
          </label>
        ))}
      </div>
      <div className="note-dialog-actions">
        <select aria-label="Transformar em" value={type} onChange={(e) => setType(e.target.value as Choice)}>
          {choices.map((k) => (
            <option key={k} value={k}>
              {BLOCK_LABELS[k]}
            </option>
          ))}
        </select>
        <button className="btn-primary" disabled={!ids.length || page.locked} onClick={apply}>
          Aplicar ({ids.length})
        </button>
      </div>
    </NoteDialog>
  );
}
