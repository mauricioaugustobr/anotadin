// ---------------------------------------------------------------------------
// Prévia de diagrama Mermaid (carregado sob demanda)
// ---------------------------------------------------------------------------

import { useEffect, useRef, useState } from 'react';
import { uid } from '@/lib/id';

let mermaidPromise: Promise<typeof import('mermaid').default> | null = null;
function loadMermaid() {
  mermaidPromise ??= import('mermaid').then((m) => m.default);
  return mermaidPromise;
}

export function MermaidPreview({ source }: { source: string }) {
  const [svg, setSvg] = useState('');
  const [error, setError] = useState('');
  const idRef = useRef(`mmd-${uid()}`);

  useEffect(() => {
    if (!source.trim()) {
      setSvg('');
      setError('');
      return;
    }
    let alive = true;
    const t = setTimeout(async () => {
      const mermaid = await loadMermaid();
      const dark = document.documentElement.dataset.theme === 'dark';
      mermaid.initialize({ startOnLoad: false, securityLevel: 'strict', theme: dark ? 'dark' : 'default' });
      try {
        const { svg } = await mermaid.render(idRef.current, source);
        if (alive) {
          setSvg(svg);
          setError('');
        }
      } catch (e) {
        document.getElementById(`d${idRef.current}`)?.remove();
        if (alive) setError(e instanceof Error ? e.message.split('\n')[0] : 'Diagrama inválido');
      }
    }, 300);
    return () => {
      alive = false;
      clearTimeout(t);
    };
  }, [source]);

  if (!source.trim()) return <div className="math-preview is-empty">Ex.: graph TD; A[Ideia] --&gt; B[Projeto]</div>;
  return (
    <div className="mermaid-preview">
      {svg && <div dangerouslySetInnerHTML={{ __html: svg }} />}
      {error && <div className="mermaid-error">{error}</div>}
    </div>
  );
}
