// ---------------------------------------------------------------------------
// Biblioteca completa de emojis (emoji-mart), carregada sob demanda
// ---------------------------------------------------------------------------

import Picker from '@emoji-mart/react';
import data from '@emoji-mart/data';
import i18n from '@emoji-mart/data/i18n/pt.json';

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
