import { useMemo } from 'react';
import katex from 'katex';
import 'katex/dist/katex.min.css';

export default function InlineEquation({ tex }: { tex: string }) {
  const html = useMemo(() => {
    try {
      return katex.renderToString(tex, {
        displayMode: false,
        trust: false,
        throwOnError: true,
        maxSize: 10,
        maxExpand: 500,
      });
    } catch {
      return '';
    }
  }, [tex]);
  return html ? (
    <span className="inline-equation" dangerouslySetInnerHTML={{ __html: html }} />
  ) : (
    <span title="Confira a fórmula" className="equation-error">
      {'$$' + tex + '$$'}
    </span>
  );
}
