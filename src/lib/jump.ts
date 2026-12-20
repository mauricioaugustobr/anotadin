import { useAppStore as store } from '@/store/appStore';
import { useUiStore as ui } from '@/store/uiStore';
import { norm } from './utils';
import { findBlockParent } from './blocks';
export function jump(pageId: string, blockId?: string, query?: string) {
  const s = store.getState();
  if (!Object.hasOwn(s.pages, pageId)) return;
  if (innerWidth <= 900) ui.getState().setSidebarOpen(false);
  s.setCurrentPage(pageId);
  if (!blockId || s.blocks[blockId]?.pageId !== pageId) return;
  let parent = findBlockParent(s.blocks, s.pages, blockId)?.parentId;
  while (parent) {
    if (s.blocks[parent]?.collapsed) s.toggleCollapsed(parent);
    parent = findBlockParent(s.blocks, s.pages, parent)?.parentId;
  }
  let tries = 20;
  function reveal() {
    const el = document.querySelector<HTMLElement>('[data-note-block="' + CSS.escape(blockId!) + '"]');
    if (!el) {
      if (tries-- > 0) requestAnimationFrame(reveal);
      return;
    }
    el.scrollIntoView({ block: 'center' });
    el.classList.add('note-hit');
    setTimeout(() => el.classList.remove('note-hit'), 2600);
    if (query && CSS.highlights && typeof Highlight !== 'undefined') {
      const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      for (let t = walker.nextNode(); t; t = walker.nextNode()) {
        const i = norm(t.textContent ?? '').indexOf(norm(query));
        if (i < 0) continue;
        const range = new Range();
        range.setStart(t, i);
        range.setEnd(t, Math.min(i + query.length, t.textContent?.length ?? 0));
        CSS.highlights.set('result', new Highlight(range));
        setTimeout(() => CSS.highlights.delete('result'), 3500);
        break;
      }
    }
  }
  requestAnimationFrame(reveal);
}
export const blockUrl = (p: string, b: string) => location.href.split('#')[0] + '#/page/' + p + '/block/' + b;
export function visitHash(hash: string) {
  if (hash === '#/hoje') {
    ui.getState().setShowToday(true);
    return;
  }
  const m = hash.match(/^#\/page\/([\w-]+)(?:\/block\/([\w-]+))?$/);
  if (m) jump(m[1], m[2]);
}
