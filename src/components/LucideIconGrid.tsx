// ---------------------------------------------------------------------------
// Ícones do Lucide como ícone de página (viram SVG em data URL)
// ---------------------------------------------------------------------------

import { createElement, useMemo, useState } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { icons } from 'lucide-react';
import { norm } from '@/lib/utils';

const ICON_COLORS = [
  { hex: '#37352f', name: 'Preto' },
  { hex: '#9b9a97', name: 'Cinza' },
  { hex: '#d9730d', name: 'Laranja' },
  { hex: '#dfab01', name: 'Amarelo' },
  { hex: '#0f7b6c', name: 'Verde' },
  { hex: '#0b6e99', name: 'Azul' },
  { hex: '#6940a5', name: 'Roxo' },
  { hex: '#ad1a72', name: 'Rosa' },
  { hex: '#e03e3e', name: 'Vermelho' },
];
const NAMES = Object.keys(icons) as Array<keyof typeof icons>;
const MAX = 240;

function toDataUrl(name: keyof typeof icons, color: string): string {
  const svg = renderToStaticMarkup(
    createElement(icons[name], { size: 64, color, strokeWidth: 2, xmlns: 'http://www.w3.org/2000/svg' })
  );
  return `data:image/svg+xml;base64,${btoa(svg)}`;
}

export default function LucideIconGrid({ onSelect }: { onSelect: (dataUrl: string) => void }) {
  const [query, setQuery] = useState('');
  const [color, setColor] = useState(ICON_COLORS[0].hex);

  const results = useMemo(() => {
    const q = norm(query.trim()).replace(/\s+/g, '');
    const list = q ? NAMES.filter((n) => norm(n).includes(q)) : NAMES;
    return list.slice(0, MAX);
  }, [query]);

  return (
    <div className="icon-grid-wrap">
      <input
        className="icon-search"
        placeholder="Buscar ícone (em inglês: home, star, book…)"
        value={query}
        autoFocus
        onChange={(e) => setQuery(e.target.value)}
      />
      <div className="icon-colors">
        {ICON_COLORS.map((c) => (
          <button
            key={c.hex}
            className={`icon-color${c.hex === color ? ' is-active' : ''}`}
            style={{ background: c.hex }}
            title={c.name}
            aria-label={`Cor do ícone: ${c.name}`}
            aria-pressed={c.hex === color}
            onClick={() => setColor(c.hex)}
          />
        ))}
      </div>
      <div className="emoji-grid icon-grid">
        {results.map((name) => (
          <button key={name} className="emoji-cell" title={name} onClick={() => onSelect(toDataUrl(name, color))}>
            {createElement(icons[name], { size: 20, color })}
          </button>
        ))}
        {results.length === 0 && <div className="emoji-loading">Nenhum ícone encontrado</div>}
      </div>
    </div>
  );
}
