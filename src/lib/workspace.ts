import type { Block, BlockType, Collection, Page, Bundle } from '@/types';
import { useAppStore as store } from '@/store/appStore';
import { useUiStore } from '@/store/uiStore';
import { reminder } from './dates';
import { uid } from './id';
import { makeBlock } from './blocks';
import { parsePageBundle, remapLinks, buildPageBundle } from './transfer';

export function downloadAll() {
  const { pages, blocks, rootPageIds, extras, versions } = store.getState();
  const a = document.createElement('a');
  a.href = URL.createObjectURL(
    new Blob(
      [JSON.stringify({ format: 'anotadin-backup-1', rootPageIds, pages, blocks, extras, versions })],
      { type: 'application/json' }
    )
  );
  a.download = 'anotadin-' + new Date().toISOString().slice(0, 10) + '.json';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}
export function restoreTrash(i: number) {
  const item = store.getState().extras.trash[i];
  if (!item) return;
  const {
    bundle: { rootPageId: id, pages, blocks },
    versions,
    index,
  } = item;
  store.getState().change((s) => {
    const parent = s.pages[pages[id].parentId ?? ''];
    Object.assign(s.pages, pages);
    Object.assign(s.blocks, blocks);
    Object.assign(s.versions, versions);
    if (!parent) s.pages[id] = { ...pages[id], parentId: null };
    (parent?.children ?? s.rootPageIds).splice(Math.max(index, 0), 0, id);
    s.extras.trash.splice(i, 1);
    s.currentPageId = id;
  });
  useUiStore.getState().setShowToday(false);
}
function cleanBundle(bundle: Bundle) {
  const data = parsePageBundle(JSON.stringify(bundle));
  return buildPageBundle(data.pages, data.blocks, data.rootPageId)!;
}
function cleanCollection(c: Collection): Collection {
  const str = (x: unknown) => (typeof x === 'string' ? x : '');
  return {
    id: uid(),
    name: str(c.name),
    columns: c.columns.filter((k) => str(k) && !Object.hasOwn(Object.prototype, k)),
    views: c.views.map((v) => ({
      name: str(v.name),
      period: str(v.period),
      stage: str(v.stage),
      priority: str(v.priority),
    })),
    formulas: c.formulas.map((f) => ({
      name: str(f.name),
      op: str(f.op),
      left: str(f.left),
      right: str(f.right),
    })),
  };
}
// Restaurar como novas páginas. Os IDs do arquivo nunca substituem os locais.
export function readBackup(text: string) {
  const data = JSON.parse(text);
  if (data.format !== 'anotadin-backup-1' || !Array.isArray(data.rootPageIds)) throw Error('Backup inválido');
  const maps = { pages: new Map<string, string>(), blocks: new Map<string, string>() };
  const pages: Record<string, Page> = {},
    blocks: Record<string, Block> = {};
  const roots: string[] = data.rootPageIds.map((rootPageId: string) => {
    const pack = parsePageBundle(JSON.stringify(buildPageBundle(data.pages, data.blocks, rootPageId)), maps);
    Object.assign(pages, pack.pages);
    Object.assign(blocks, pack.blocks);
    return pack.rootPageId;
  });
  if (
    Object.keys(pages).length !== Object.keys(data.pages).length ||
    Object.keys(blocks).length !== Object.keys(data.blocks).length
  )
    throw Error('Dados incompletos');
  const activeIds = new Map(maps.pages);
  const deleted = data.extras.trash.map(
    (t: { bundle: Bundle; at: number; index: number; versions: Record<string, unknown[]> }) => {
      const local = { pages: new Map<string, string>(), blocks: new Map<string, string>() };
      const bundle = parsePageBundle(JSON.stringify(t.bundle), local);
      for (const [k, v] of local.pages) {
        if (maps.pages.has(k)) throw Error('ID de página duplicado');
        maps.pages.set(k, v);
      }
      for (const [k, v] of local.blocks) {
        if (maps.blocks.has(k)) throw Error('ID de bloco duplicado');
        maps.blocks.set(k, v);
      }
      return { t, bundle, local };
    }
  );
  const content = { ...blocks };
  for (const { bundle } of deleted) Object.assign(content, bundle.blocks);
  remapLinks(content, maps.pages, maps.blocks);
  const ids = new Map<string, string>();
  const collections: Collection[] = data.extras.collections.map((c: Collection) => {
    const clean = cleanCollection(c);
    ids.set(c.id, clean.id);
    return clean;
  });
  const fix = (p: Page) => {
    if (!p.record) return;
    p.record.collection = ids.get(p.record.collection) ?? '';
    p.record.related = p.record.related.flatMap((k) => maps.pages.get(k) ?? []);
  };
  Object.values(pages).forEach(fix);
  const models = data.extras.models.map((m: { bundle: Bundle; repeat: string; last: string }) => {
    const bundle = cleanBundle(m.bundle);
    Object.values(bundle.pages).forEach(fix);
    return {
      id: uid(),
      bundle,
      repeat: ['day', 'week', 'month'].includes(m.repeat) ? m.repeat : '',
      last: String(m.last),
    };
  });
  function copyVersions(source: Record<string, unknown[]> | undefined, keys: Map<string, string>) {
    const versions: ReturnType<typeof store.getState>['versions'] = {};
    for (const [oldId, id] of keys) {
      versions[id] = (source?.[oldId] ?? []).slice(0, 20).map((item) => {
        const v = item as Record<string, unknown>;
        const pack = parsePageBundle(
          JSON.stringify({
            format: 'anotadin-page',
            version: 1,
            rootPageId: id,
            pages: { [id]: { ...v, children: [] } },
            blocks: v.blocks,
          })
        );
        const p = pack.pages[pack.rootPageId];
        for (const b of Object.values(pack.blocks)) b.pageId = id;
        remapLinks(pack.blocks, maps.pages, maps.blocks);
        return {
          id: uid(),
          at: Number(v.at),
          title: p.title,
          icon: p.icon,
          iconImage: p.iconImage ?? null,
          cover: p.cover ?? null,
          tags: p.tags ?? [],
          blockOrder: p.blockOrder,
          blocks: pack.blocks,
        };
      });
    }
    return versions;
  }
  const versions = copyVersions(data.versions, activeIds);
  const trash = deleted.map(
    ({
      t,
      bundle,
      local,
    }: {
      t: { bundle: Bundle; at: number; index: number; versions: Record<string, unknown[]> };
      bundle: ReturnType<typeof parsePageBundle>;
      local: typeof maps;
    }) => {
      Object.values(bundle.pages).forEach(fix);
      const parent = t.bundle.pages[t.bundle.rootPageId].parentId;
      bundle.pages[bundle.rootPageId].parentId = maps.pages.get(parent ?? '') ?? null;
      return {
        bundle: buildPageBundle(bundle.pages, bundle.blocks, bundle.rootPageId)!,
        index: Number(t.index) || 0,
        at: Number(t.at),
        versions: copyVersions(t.versions, local.pages),
      };
    }
  );
  return {
    summary:
      Object.keys(pages).length +
      ' páginas · ' +
      collections.length +
      ' coleções · ' +
      models.length +
      ' modelos · ' +
      trash.length +
      ' na lixeira',
    titles: roots.map((id) => pages[id].title || 'Sem título'),
    apply() {
      store.getState().change((s) => {
        Object.assign(s.pages, pages);
        Object.assign(s.blocks, blocks);
        Object.assign(s.versions, versions);
        s.rootPageIds.push(...roots);
        s.extras.collections.push(...collections);
        s.extras.models.push(...models);
        s.extras.trash.push(...trash);
      });
    },
  };
}
export function markdown(text: string, pageId: string) {
  const out: Block[] = [];
  let code: Block | undefined;
  for (const line of text.replace(/^\uFEFF/, '').split(/\r?\n/)) {
    if (/^ *\x60\x60\x60/.test(line)) {
      if (code) {
        code.content[0].text = code.content[0].text.replace(/\n$/, '');
        code = undefined;
      } else {
        code = makeBlock('code', pageId, [{ text: '' }]);
        code.language = line.trim().slice(3) || 'texto simples';
        out.push(code);
      }
      continue;
    }
    if (code) {
      code.content[0].text += line + '\n';
      continue;
    }
    const hit = line.match(/^\s*(#{1,3}|[-*+] \[[ xX]\]|[-*+]|\d+\.|>)\s+(.*)$/);
    const mark = hit?.[1] ?? '';
    const type: BlockType = mark.includes('[')
      ? 'to_do'
      : mark.startsWith('#')
        ? (('heading_' + mark.length) as BlockType)
        : mark === '>'
          ? 'quote'
          : mark.endsWith('.')
            ? 'numbered_list'
            : mark
              ? 'bulleted_list'
              : 'paragraph';
    const b = makeBlock(type, pageId, [{ text: hit?.[2] ?? line }]);
    if (type === 'paragraph' || type === 'to_do') b.reminder = reminder(b.content[0].text);
    b.checked = /\[x\]/i.test(mark);
    out.push(b);
  }
  return out;
}
export function addText(pageId: string, text: string, append = true) {
  const blocks = markdown(text, pageId);
  store.getState().change((s) => {
    const p = s.pages[pageId];
    if (!p || p.locked) return;
    if (!append && p.blockOrder.length === 1 && !s.blocks[p.blockOrder[0]].content.some((x) => x.text))
      delete s.blocks[p.blockOrder.pop()!];
    for (const b of blocks) {
      p.blockOrder.push(b.id);
      s.blocks[b.id] = b;
    }
    p.updatedAt = Date.now();
  });
}
