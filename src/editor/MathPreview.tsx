// ---------------------------------------------------------------------------
// Prévia de fórmula LaTeX (KaTeX)
// ---------------------------------------------------------------------------

import { useMemo } from 'react';
import katex from 'katex';
import 'katex/dist/katex.min.css';

export function MathPreview({ tex }: { tex: string }) {
  const html = useMemo(
    () => (tex.trim() ? katex.renderToString(tex, { displayMode: true, throwOnError: false }) : ''),
    [tex]
  );
  if (!html) return <div className="math-preview is-empty">Escreva uma fórmula LaTeX, ex.: E = mc^2</div>;
  return <div className="math-preview" dangerouslySetInnerHTML={{ __html: html }} />;
}
export default MathPreview;
