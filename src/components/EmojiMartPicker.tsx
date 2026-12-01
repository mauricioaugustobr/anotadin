// ---------------------------------------------------------------------------
// Biblioteca completa de emojis (emoji-mart), carregada sob demanda
//
// O emoji-mart só busca pelos nomes em inglês. Somamos às palavras-chave de
// cada emoji o nome e as etiquetas em português do Emojibase (CLDR), com e sem
// acento, para que "foguete" ou "coracao" encontrem 🚀 e ❤️.
// ---------------------------------------------------------------------------

import Picker from '@emoji-mart/react';
import data from '@emoji-mart/data';
import i18n from '@emoji-mart/data/i18n/pt.json';
import ptEmojis from 'emojibase-data/pt/compact.json';

interface MartEmoji {
  keywords: string[];
  skins: { unified: string }[];
}

const stripAccents = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '');

function addPortugueseKeywords() {
  const byHex = new Map<string, string[]>();
  for (const e of ptEmojis) {
    const words = [e.label, ...(e.tags ?? [])].flatMap((w) => w.toLowerCase().split(/[\s:,]+/));
    byHex.set(e.hexcode.toLowerCase(), words);
  }
  const emojis = (data as { emojis: Record<string, MartEmoji> }).emojis;
  for (const emoji of Object.values(emojis)) {
    const hex = emoji.skins[0]?.unified;
    const words = byHex.get(hex) ?? byHex.get(hex?.replace(/-fe0f/g, ''));
    if (!words) continue;
    const extra = new Set<string>();
    for (const w of words) {
      if (!w) continue;
      extra.add(w);
      extra.add(stripAccents(w));
    }
    emoji.keywords = [...emoji.keywords, ...extra];
  }
}
addPortugueseKeywords();

export default function EmojiMartPicker({ onSelect }: { onSelect: (emoji: string) => void }) {
  const theme = document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light';
  return (
    <div className="emoji-mart-host">
      <Picker
        data={data}
        i18n={i18n}
        locale="pt"
        theme={theme}
        set="native"
        previewPosition="none"
        skinTonePosition="search"
        navPosition="top"
        perLine={9}
        emojiSize={22}
        autoFocus
        onEmojiSelect={(e: { native: string }) => onSelect(e.native)}
      />
    </div>
  );
}
