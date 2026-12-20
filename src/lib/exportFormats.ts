// ---------------------------------------------------------------------------
// Exportar página como Markdown, HTML ou PDF (impressão do navegador)
// ---------------------------------------------------------------------------

import katex from 'katex';
import { useAppStore } from '@/store/appStore';
import { coverStyle } from '@/components/CoverPicker';
import type { Block, Page, RichText } from '@/types';
import { bundleFileName } from './transfer';
import { textOf } from './richText';

type Ctx = { pages: Record<string, Page>; blocks: Record<string, Block> };

// ---------------------------------------------------------------------------
// Markdown
// ---------------------------------------------------------------------------

function mdInline(rt: RichText): string {
  return rt
    .map((s) => {
      if (!s.text) return '';
      let t = s.code ? '`' + s.text + '`' : s.text.replace(/([*_~`[\]\\])/g, '\\$1');
      if (s.bold) t = `**${t}**`;
      if (s.italic) t = `_${t}_`;
      if (s.strikethrough) t = `~~${t}~~`;
      if (s.link) t = `[${t}](${s.link})`;
      return t;
    })
    .join('');
}

function mdTable(cells: string[][]): string {
  if (!cells.length) return '';
  const esc = (c: string) => c.replace(/\|/g, '\\|').replace(/\n/g, ' ');
  const [head, ...rows] = cells;
  return [
    `| ${head.map(esc).join(' | ')} |`,
    `| ${head.map(() => '---').join(' | ')} |`,
    ...rows.map((r) => `| ${r.map(esc).join(' | ')} |`),
  ].join('\n');
}

function mdBlocks(ids: string[], ctx: Ctx, depth: number): string[] {
  const out: string[] = [];
  const pad = '  '.repeat(depth);
  let n = 0;
  for (const id of ids) {
    const b = ctx.blocks[id];
    if (!b) continue;
    n = b.type === 'numbered_list' ? n + 1 : 0;
    const text = mdInline(b.content);
    const kids = () => mdBlocks(b.children, ctx, depth + 1);
    switch (b.type) {
      case 'heading_1':
      case 'toggle_heading_1':
        out.push(`# ${text}`, ...mdBlocks(b.children, ctx, depth));
        break;
      case 'heading_2':
      case 'toggle_heading_2':
        out.push(`## ${text}`, ...mdBlocks(b.children, ctx, depth));
        break;
      case 'heading_3':
      case 'toggle_heading_3':
        out.push(`### ${text}`, ...mdBlocks(b.children, ctx, depth));
        break;
      case 'bulleted_list':
      case 'toggle':
        out.push(`${pad}- ${text}`, ...kids());
        break;
      case 'numbered_list':
        out.push(`${pad}${n}. ${text}`, ...kids());
        break;
      case 'to_do':
        out.push(`${pad}- [${b.checked ? 'x' : ' '}] ${text}`, ...kids());
        break;
      case 'quote':
        out.push(`> ${text}`, ...kids().map((l) => `> ${l.trim()}`));
        break;
      case 'callout':
        out.push(`> ${b.calloutIcon ?? '💡'} ${text}`, ...kids().map((l) => `> ${l.trim()}`));
        break;
      case 'code':
        out.push(['```' + (b.language && b.language !== 'texto simples' ? b.language : ''), textOf(b.content), '```'].join('\n'));
        break;
      case 'mermaid':
        out.push(['```mermaid', textOf(b.content), '```'].join('\n'));
        break;
      case 'equation':
        out.push(['$$', textOf(b.content), '$$'].join('\n'));
        break;
      case 'divider':
        out.push('---');
        break;
      case 'image':
        if (b.image?.pdf?.startsWith('data:application/pdf;base64,')) out.push('[Documento PDF](' + b.image.pdf + ')');
        else if (b.image?.src) out.push(`![${b.image.alt ?? b.image.caption}](${b.image.src})`);
        break;
      case 'table':
        if (b.table) out.push(mdTable(b.table.cells));
        break;
      case 'columns':
        for (const c of b.columns ?? []) out.push(mdInline(c.text));
        break;
      case 'embed':
        if (b.embedUrl) out.push(`[${b.embedUrl}](${b.embedUrl})`);
        break;
      default:
        out.push(pad + text, ...kids());
    }
  }
  return out;
}

export function pageToMarkdown(pageId: string, ctx: Ctx = useAppStore.getState()): string {
  const page = ctx.pages[pageId];
  if (!page) return '';
  const title = `# ${page.icon ? page.icon + ' ' : ''}${page.title || 'Sem título'}`;
  const lines = mdBlocks(page.blockOrder, ctx, 0);
  const subs = page.children.map((id) => ctx.pages[id]).filter(Boolean);
  // Blocos de lista seguidos ficam juntos; os demais separados por linha em branco.
  const body: string[] = [];
  for (const l of lines) {
    const prev = body[body.length - 1];
    const listish = (s?: string) => !!s && /^\s*(- |\d+\. |> |\|)/.test(s);
    if (prev !== undefined && !(listish(prev) && listish(l))) body.push('');
    body.push(l);
  }
  const subList = subs.length ? ['', '## Subpáginas', ...subs.map((p) => `- ${p.icon ?? '📄'} ${p.title || 'Sem título'}`)] : [];
  return [title, '', ...body, ...subList].join('\n') + '\n';
}

// ---------------------------------------------------------------------------
// HTML
// ---------------------------------------------------------------------------

const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function htmlInline(rt: RichText): string {
  return rt
    .map((s) => {
      let t = esc(s.text);
      if (s.code) t = `<code>${t}</code>`;
      if (s.bold) t = `<strong>${t}</strong>`;
      if (s.italic) t = `<em>${t}</em>`;
      if (s.underline) t = `<u>${t}</u>`;
      if (s.strikethrough) t = `<s>${t}</s>`;
      if (s.link && /^(https?:|mailto:|tel:|#)/i.test(s.link)) t = `<a href="${esc(s.link)}">${t}</a>`;
      return t;
    })
    .join('');
}

function htmlBlocks(ids: string[], ctx: Ctx): string {
  let html = '';
  let list: 'ul' | 'ol' | null = null;
  const close = () => {
    if (list) html += `</${list}>`;
    list = null;
  };
  for (const id of ids) {
    const b = ctx.blocks[id];
    if (!b) continue;
    const kids = b.children.length ? htmlBlocks(b.children, ctx) : '';
    const want = b.type === 'bulleted_list' || b.type === 'to_do' ? 'ul' : b.type === 'numbered_list' ? 'ol' : null;
    if (want !== list) {
      close();
      if (want) {
        html += `<${want}${b.type === 'to_do' ? ' class="todo"' : ''}>`;
        list = want;
      }
    }
    const text = htmlInline(b.content);
    switch (b.type) {
      case 'heading_1':
      case 'toggle_heading_1':
        html += `<h1>${text}</h1>${kids}`;
        break;
      case 'heading_2':
      case 'toggle_heading_2':
        html += `<h2>${text}</h2>${kids}`;
        break;
      case 'heading_3':
      case 'toggle_heading_3':
        html += `<h3>${text}</h3>${kids}`;
        break;
      case 'bulleted_list':
      case 'numbered_list':
        html += `<li>${text}${kids}</li>`;
        break;
      case 'to_do':
        html += `<li><input type="checkbox" disabled${b.checked ? ' checked' : ''}> ${text}${kids}</li>`;
        break;
      case 'toggle':
        html += `<details open><summary>${text}</summary>${kids}</details>`;
        break;
      case 'quote':
        html += `<blockquote>${text}${kids}</blockquote>`;
        break;
      case 'callout':
        html += `<div class="callout"><span>${b.calloutIcon ?? '💡'}</span><div>${text}${kids}</div></div>`;
        break;
      case 'code':
        html += `<pre><code>${esc(textOf(b.content))}</code></pre>`;
        break;
      case 'mermaid':
        html += `<pre class="mermaid">${esc(textOf(b.content))}</pre>`;
        break;
      case 'equation':
        html += `<div class="math">${katex.renderToString(textOf(b.content), { displayMode: true, throwOnError: false })}</div>`;
        break;
      case 'divider':
        html += '<hr>';
        break;
      case 'image':
        if (b.image?.pdf?.startsWith('data:application/pdf;base64,')) html += `<a download="documento.pdf" href="${esc(b.image.pdf)}">${esc(b.image.filename || 'Documento PDF')}</a>`;
        else if (b.image?.src) html += `<figure><img src="${esc(b.image.src)}" alt="${esc(b.image.alt ?? b.image.caption)}"><figcaption>${esc(b.image.caption)}</figcaption></figure>`;
        break;
      case 'table':
        if (b.table) html += `<table>${b.table.cells.map((r, i) => `<tr>${r.map((c) => (i ? `<td>${esc(c)}</td>` : `<th>${esc(c)}</th>`)).join('')}</tr>`).join('')}</table>`;
        break;
      case 'columns':
        html += `<div class="cols">${(b.columns ?? []).map((c) => `<div>${htmlInline(c.text)}</div>`).join('')}</div>`;
        break;
      case 'embed':
        if (b.embedUrl) html += `<p><a href="${esc(b.embedUrl)}">${esc(b.embedUrl)}</a></p>`;
        break;
      default:
        html += `<p>${text || '&nbsp;'}</p>${kids}`;
    }
  }
  close();
  return html;
}

const PAGE_CSS = `
body{font-family:ui-sans-serif,-apple-system,'Segoe UI',Roboto,sans-serif;color:#37352f;max-width:760px;margin:0 auto;padding:40px 24px;line-height:1.6}
body.serif{font-family:Lyon-Text,Georgia,'Times New Roman',serif}body.mono{font-family:ui-monospace,'SFMono-Regular',Menlo,monospace}
.cover{height:200px;border-radius:8px;margin-bottom:24px}h1.title{font-size:2.4em;margin:.2em 0 .6em}h1.title img{width:1em;height:1em;vertical-align:-.1em;margin-right:.25em}pre.mermaid{text-align:center}
pre{background:#f7f6f3;padding:14px 16px;border-radius:6px;overflow-x:auto;font-size:13.5px}code{background:#f1f0ed;padding:1px 4px;border-radius:4px;font-size:.9em}pre code{background:none;padding:0}
blockquote{border-left:3px solid currentColor;margin:0;padding-left:14px}.callout{display:flex;gap:10px;background:#f7f6f3;padding:14px;border-radius:6px;margin:8px 0}
table{border-collapse:collapse;width:100%}td,th{border:1px solid #e3e2e0;padding:6px 8px;text-align:left}th{background:#f7f6f3}
img{max-width:100%;border-radius:6px}figcaption{font-size:13px;color:#787774}ul.todo{list-style:none;padding-left:4px}.cols{display:flex;gap:24px}.cols>div{flex:1}
@media print{body{padding:0}a{color:inherit}}`;

export function pageToHtml(pageId: string, ctx: Ctx = useAppStore.getState()): string {
  const page = ctx.pages[pageId];
  if (!page) return '';
  const cover = page.cover ? coverStyle(page.cover) : null;
  const coverCss = cover ? (cover.background as string | undefined) ?? `${cover.backgroundImage} center/cover` : '';
  const pageBlocks = Object.values(ctx.blocks).filter((b) => b.pageId === pageId);
  const hasMermaid = pageBlocks.some((b) => b.type === 'mermaid');
  // O CSS do KaTeX vem da CDN: as fontes dele não cabem num arquivo HTML avulso.
  const hasMath = pageBlocks.some((b) => b.type === 'equation');
  return `<!doctype html>
<html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(page.title || 'Sem título')}</title>
${hasMath ? `<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/katex@${katex.version}/dist/katex.min.css">` : ''}
<style>${PAGE_CSS}</style></head>
<body class="${page.font ?? ''}">
${coverCss ? `<div class="cover" style="background:${esc(coverCss)}"></div>` : ''}
<h1 class="title">${page.iconImage ? `<img src="${esc(page.iconImage)}" alt="">` : page.icon ? esc(page.icon) + ' ' : ''}${esc(page.title || 'Sem título')}</h1>
${htmlBlocks(page.blockOrder, ctx)}
${hasMermaid ? '<script type="module">import m from "https://cdn.jsdelivr.net/npm/mermaid@11/dist/mermaid.esm.min.mjs";m.initialize({startOnLoad:true});</script>' : ''}
</body></html>`;
}

// ---------------------------------------------------------------------------
// Downloads e impressão
// ---------------------------------------------------------------------------

function download(content: string, name: string, type: string) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const baseName = (pageId: string) =>
  bundleFileName(useAppStore.getState().pages[pageId]?.title ?? '').replace(/\.anotadin\.json$/, '');

export function exportMarkdown(pageId: string): void {
  download(pageToMarkdown(pageId), `${baseName(pageId)}.md`, 'text/markdown;charset=utf-8');
}

export function exportHtml(pageId: string): void {
  download(pageToHtml(pageId), `${baseName(pageId)}.html`, 'text/html;charset=utf-8');
}

/** Abre a caixa de impressão do navegador com a página limpa (dá pra salvar em PDF). */
export function printPage(pageId: string): void {
  const frame = document.createElement('iframe');
  frame.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0';
  document.body.appendChild(frame);
  const doc = frame.contentDocument;
  if (!doc) return;
  doc.open();
  doc.write(pageToHtml(pageId));
  doc.close();
  const go = () => {
    frame.contentWindow?.focus();
    frame.contentWindow?.print();
    setTimeout(() => frame.remove(), 1000);
  };
  // Espera imagens e o CSS das fórmulas carregarem (e os diagramas desenharem).
  const extra = doc.querySelector('pre.mermaid') ? 1500 : 200;
  const started = Date.now();
  const wait = () => {
    if (doc.readyState === 'complete' || Date.now() - started > 5000) setTimeout(go, extra);
    else setTimeout(wait, 100);
  };
  wait();
}
