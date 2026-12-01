// ---------------------------------------------------------------------------
// Ícones do Lucide como ícone de página (viram SVG em data URL)
// ---------------------------------------------------------------------------

import { createElement, useMemo, useState } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { icons } from 'lucide-react';
import { norm } from '@/lib/utils';

const ICON_COLORS = ['#37352f', '#9b9a97', '#d9730d', '#dfab01', '#0f7b6c', '#0b6e99', '#6940a5', '#ad1a72', '#e03e3e'];
const NAMES = Object.keys(icons) as Array<keyof typeof icons>;
const MAX = 240;

function toDataUrl(name: keyof typeof icons, color: string): string {
  const svg = renderToStaticMarkup(
    createElement(icons[name], { size: 64, color, strokeWidth: 2, xmlns: 'http://www.w3.org/2000/svg' })
  );
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

export default function LucideIconGrid({ onSelect }: { onSelect: (dataUrl: string) => void }) {
  const [query, setQuery] = useState('');
  const [color, setColor] = useState(ICON_COLORS[0]);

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
            key={c}
            className={`icon-color${c === color ? ' is-active' : ''}`}
            style={{ background: c }}
            title="Cor do ícone"
            onClick={() => setColor(c)}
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
