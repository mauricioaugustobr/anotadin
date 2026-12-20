import { useState } from 'react';
import { ArrowUpRight, FileText } from 'lucide-react';
import type { Block, Page } from '@/types';
import { useAppStore } from '@/store/appStore';
import { textOf } from '@/lib/richText';
import { flattenPage } from '@/lib/flatten';
import { coverStyle } from './CoverPicker';
import { NoteDialog } from './NoteDialog';

function cover(page: Page, items: Block[]) {
  if (page.cover) return <span className="gallery-cover" style={coverStyle(page.cover)} />;
  const image = items.find((b) => b.image?.src)?.image;
  if (image)
    return <img className="gallery-cover" alt={image.alt ?? image.caption} loading="lazy" src={image.src} />;
  return (
    <span className="gallery-cover no-image" aria-hidden="true">
      {page.iconImage ? (
        <img width={40} height={40} alt="" src={page.iconImage} />
      ) : (
        page.icon || <FileText size={28} />
      )}
    </span>
  );
}

function excerpt(block: Block) {
  const text = textOf(block.content);
  if (block.type === 'to_do') return (block.checked ? '☑ ' : '☐ ') + text;
  if (block.table) return block.table.cells.map((row) => row.join(' · ')).join('\n');
  if (block.columns) return block.columns.map((col) => textOf(col.text)).join(' | ');
  return text || block.image?.caption || block.image?.filename || block.embedUrl;
}

export default function Gallery({ pages, open }: { pages: Page[]; open: (id: string) => void }) {
  const blocks = useAppStore((s) => s.blocks);
  const [active, setActive] = useState<string>();
  const preview = pages.find((p) => p.id === active);
  const items = (page: Page) => flattenPage(blocks, page.blockOrder).map((row) => blocks[row.id]);
  if (!pages.length) return <p>Nenhuma página para exibir nesta galeria.</p>;
  return (
    <div className="note-gallery">
      {pages.map((page) => {
        const content = items(page);
        const snippet = content.map(excerpt).find(Boolean);
        return (
          <button
            key={page.id}
            className="note-gallery-card"
            type="button"
            aria-haspopup="dialog"
            onClick={() => setActive(page.id)}
          >
            {cover(page, content)}
            <strong>{page.title || 'Sem título'}</strong>
            <span>{snippet || 'Página em branco'}</span>
            {page.record && (
              <small>
                {[page.record.stage, page.record.priority, page.record.due?.split('-').reverse().join('/')]
                  .filter(Boolean)
                  .join(' · ')}
              </small>
            )}
          </button>
        );
      })}
      {preview && (
        <NoteDialog side title="Prévia da página" close={() => setActive(undefined)}>
          <div className="note-dialog-body">
            {preview.cover && cover(preview, [])}
            <h2>{preview.title || 'Sem título'}</h2>
            {preview.record && (
              <p>
                {[
                  preview.record.stage,
                  preview.record.priority,
                  preview.record.due?.split('-').reverse().join('/'),
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </p>
            )}
            {items(preview).map((b) => (
              <div className="gallery-excerpt" key={b.id}>
                {b.image?.src && (
                  <img alt={b.image.alt ?? b.image.caption} loading="lazy" src={b.image.src} />
                )}
                {b.type.includes('heading') ? <h3>{excerpt(b)}</h3> : excerpt(b)}
              </div>
            ))}
            {!items(preview).some((b) => excerpt(b) || b.image?.src) && <p>Página em branco</p>}
          </div>
          <div className="note-dialog-actions">
            <button
              className="btn-primary"
              onClick={() => {
                setActive(undefined);
                open(preview.id);
              }}
            >
              Abrir página <ArrowUpRight size={15} />
            </button>
          </div>
        </NoteDialog>
      )}
    </div>
  );
}
