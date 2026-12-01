// ---------------------------------------------------------------------------
// Seletor de ícone: emojis (emoji-mart), ícones (Lucide) ou imagem enviada
// ---------------------------------------------------------------------------

import { lazy, Suspense, useRef, useState } from 'react';
import { Dices, ImagePlus, X } from 'lucide-react';
import { readFileAsDataURL } from '@/lib/files';

const EmojiMartPicker = lazy(() => import('./EmojiMartPicker'));
const LucideIconGrid = lazy(() => import('./LucideIconGrid'));

export const EMOJIS = [
  '📝', '📌', '📚', '📅', '📊', '📈', '📋', '🗂️', '📁', '📄', '📃', '✏️', '🖊️', '🗒️',
  '💡', '💭', '🧠', '⚡', '✨', '🔥', '⭐', '🌟', '💎', '🎯', '🎨', '🎵', '🎮', '🧩',
  '🚀', '🌱', '🍀', '🌈', '🌍', '🌙', '☀️', '☕', '🍕', '💼', '🏠', '💰', '🛒', '✅',
  '❗', '❓', '🔍', '🔒', '🔓', '🔖', '🏷️', '🧷', '📍', '🚩', '🎁', '🏆', '🥇', '❤️',
  '👍', '👏', '🙌', '💪', '🎉', '🐣', '🦄', '🐙', '🦋', '🌊', '🧭', '🔧', '🛠️', '🗓️',
];

interface EmojiPickerProps {
  onSelect: (emoji: string) => void;
  onRemove?: () => void;
  onUploadImage?: (dataUrl: string) => void;
  onRandom?: () => void;
}

type Tab = 'emoji' | 'icon';

export function EmojiPicker({ onSelect, onRemove, onUploadImage, onRandom }: EmojiPickerProps) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [tab, setTab] = useState<Tab>('emoji');

  return (
    <div
      className="emoji-picker"
      onMouseDown={(e) => {
        // Mantém o foco do editor, mas deixa os campos de busca receberem foco.
        const t = e.target as HTMLElement;
        if (t.closest('input, em-emoji-picker')) return;
        e.preventDefault();
      }}
    >
      <div className="emoji-picker-head">
        <div className="emoji-tabs" role="tablist">
          <button role="tab" aria-selected={tab === 'emoji'} className={tab === 'emoji' ? 'is-active' : ''} onClick={() => setTab('emoji')}>
            Emojis
          </button>
          {onUploadImage && (
            <button role="tab" aria-selected={tab === 'icon'} className={tab === 'icon' ? 'is-active' : ''} onClick={() => setTab('icon')}>
              Ícones
            </button>
          )}
        </div>
        <div className="emoji-picker-tools">
          {onRandom && (
            <button
              className="emoji-random"
              title="Ícone aleatório"
              onClick={(e) => {
                e.stopPropagation();
                onRandom();
              }}
            >
              <Dices size={14} /> Aleatório
            </button>
          )}
          {onUploadImage && (
            <button
              className="emoji-random"
              title="Enviar uma imagem como ícone"
              onClick={(e) => {
                e.stopPropagation();
                fileRef.current?.click();
              }}
            >
              <ImagePlus size={14} /> Imagem
            </button>
          )}
        </div>
      </div>
      <Suspense fallback={<div className="emoji-loading">Carregando…</div>}>
        {tab === 'emoji' || !onUploadImage ? (
          <EmojiMartPicker onSelect={onSelect} />
        ) : (
          <LucideIconGrid onSelect={onUploadImage} />
        )}
      </Suspense>
      {onRemove && (
        <button className="emoji-remove" onClick={onRemove}>
          <X size={13} /> Remover ícone
        </button>
      )}
      {onUploadImage && (
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          className="hidden-file"
          onChange={async (e) => {
            const file = e.target.files?.[0];
            if (file) {
              const url = await readFileAsDataURL(file);
              onUploadImage(url);
            }
            e.target.value = '';
          }}
        />
      )}
    </div>
  );
}
