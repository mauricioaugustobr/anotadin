// ---------------------------------------------------------------------------
// Destaque de sintaxe: o highlight.js só é baixado quando a página tem um
// bloco de código. Até lá o código aparece sem cores.
// ---------------------------------------------------------------------------

type Highlighter = (code: string, language: string) => string | null;

/** Mesma lista de `LANGS` em hljs.ts, já ordenada. */
export const CODE_LANGUAGES = [
  'texto simples',
  'bash',
  'c',
  'cpp',
  'csharp',
  'css',
  'go',
  'html',
  'java',
  'javascript',
  'json',
  'markdown',
  'php',
  'python',
  'rust',
  'sql',
  'typescript',
  'yaml',
];

let highlighter: Highlighter | null = null;
let loading: Promise<void> | null = null;

export function isHighlighterLoaded(): boolean {
  return highlighter !== null;
}

export function loadHighlighter(): Promise<void> {
  loading ??= import('./hljs').then((m) => {
    highlighter = m.highlight;
  });
  return loading;
}

function escapeHtml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

/** HTML destacado; a quebra final garante a mesma altura do textarea. */
export function highlightCode(code: string, language: string | undefined): string {
  const html = highlighter && language ? highlighter(code, language) : null;
  return (html ?? escapeHtml(code)) + '\n';
}
