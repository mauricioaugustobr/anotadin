// ---------------------------------------------------------------------------
// Destaque de sintaxe (highlight.js, só as linguagens do seletor)
// ---------------------------------------------------------------------------

import hljs from 'highlight.js/lib/core';
import bash from 'highlight.js/lib/languages/bash';
import c from 'highlight.js/lib/languages/c';
import cpp from 'highlight.js/lib/languages/cpp';
import csharp from 'highlight.js/lib/languages/csharp';
import css from 'highlight.js/lib/languages/css';
import go from 'highlight.js/lib/languages/go';
import java from 'highlight.js/lib/languages/java';
import javascript from 'highlight.js/lib/languages/javascript';
import json from 'highlight.js/lib/languages/json';
import markdown from 'highlight.js/lib/languages/markdown';
import php from 'highlight.js/lib/languages/php';
import python from 'highlight.js/lib/languages/python';
import rust from 'highlight.js/lib/languages/rust';
import sql from 'highlight.js/lib/languages/sql';
import typescript from 'highlight.js/lib/languages/typescript';
import xml from 'highlight.js/lib/languages/xml';
import yaml from 'highlight.js/lib/languages/yaml';

const LANGS = { bash, c, cpp, csharp, css, go, java, javascript, json, markdown, php, python, rust, sql, typescript, yaml, html: xml };
for (const [name, def] of Object.entries(LANGS)) hljs.registerLanguage(name, def);

export const CODE_LANGUAGES = ['texto simples', ...Object.keys(LANGS).sort()];

function escapeHtml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

/** HTML destacado; a quebra final garante a mesma altura do textarea. */
export function highlightCode(code: string, language: string | undefined): string {
  const lang = language && hljs.getLanguage(language) ? language : null;
  const html = lang ? hljs.highlight(code, { language: lang, ignoreIllegals: true }).value : escapeHtml(code);
  return html + '\n';
}
