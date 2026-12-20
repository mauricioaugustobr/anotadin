// ---------------------------------------------------------------------------
// Salvamento por partes
//
// O estado do app é imutável (immer): um bloco que não mudou continua sendo o
// mesmo objeto. Basta comparar referências com o último estado salvo para
// saber o que regravar — digitar num bloco grava só aquele bloco e a página.
//
// Imagens (data URL) saem dos registros e vão para a store `assets` como
// Blob, uma vez só; nos registros fica `anotadin-asset:<id>`. Em memória o
// app continua usando data URLs, como antes.
// ---------------------------------------------------------------------------

import { uid } from './id';
import { ASSETS, BLOCKS, KV, PAGES, VERSIONS, dbCommit, dbGet, dbReadAll, type DbWrite } from './db';
import type { Block, Page, PageCover, PageVersion, PersistedData } from '@/types';

export interface UiPrefs {
  theme: 'light' | 'dark';
  sidebarSort?: 'manual' | 'az' | 'recent';
  sidebarWidth?: number;
}

export interface AppSnapshot {
  data: PersistedData;
  ui: UiPrefs;
}

interface StoredMeta {
  v: 2;
  rootPageIds: string[];
  currentPageId: string | null;
  ui: UiPrefs;
}

/** Formato v1: tudo numa chave só. */
interface LegacySnapshot {
  v: number;
  data: PersistedData;
  ui?: UiPrefs;
}

const ASSET_REF = 'anotadin-asset:';

// ---------------------------------------------------------------------------
// Imagens
// ---------------------------------------------------------------------------

/** data URL → id do asset (strings iguais por valor dão o mesmo id). */
const assetIdByUrl = new Map<string, string>();
/** Assets que já estão no banco. */
const storedAssets = new Set<string>();

function dataUrlToBlob(url: string): Blob | null {
  const comma = url.indexOf(',');
  const header = url.slice(5, comma);
  if (comma < 0 || !header.endsWith(';base64')) return null;
  const bin = atob(url.slice(comma + 1));
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new Blob([bytes], { type: header.slice(0, -7) });
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result as string);
    r.onerror = () => reject(r.error);
    r.readAsDataURL(blob);
  });
}

type NewAssets = Map<string, Blob>;

function packSrc(src: string, out: NewAssets): string;
function packSrc(src: string | null | undefined, out: NewAssets): string | null | undefined;
function packSrc(src: string | null | undefined, out: NewAssets): string | null | undefined {
  if (!src || !src.startsWith('data:')) return src;
  let id = assetIdByUrl.get(src);
  if (!id) {
    const blob = dataUrlToBlob(src);
    if (!blob) return src; // data URL sem base64 (ex.: SVG em texto): fica inline
    id = uid();
    assetIdByUrl.set(src, id);
    out.set(id, blob);
  } else if (!storedAssets.has(id) && !out.has(id)) {
    const blob = dataUrlToBlob(src);
    if (blob) out.set(id, blob);
  }
  return ASSET_REF + id;
}

function unpackSrc(src: string, assets: Map<string, string>, used: Set<string>): string;
function unpackSrc(src: string | null | undefined, assets: Map<string, string>, used: Set<string>): string | null | undefined;
function unpackSrc(src: string | null | undefined, assets: Map<string, string>, used: Set<string>): string | null | undefined {
  if (!src || !src.startsWith(ASSET_REF)) return src;
  const id = src.slice(ASSET_REF.length);
  used.add(id);
  return assets.get(id) ?? '';
}

type SrcMap = (src: string | null | undefined) => string | null | undefined;

function mapBlock(b: Block, f: SrcMap): Block {
  if (!b.image?.src) return b;
  const src = f(b.image.src) ?? '';
  return src === b.image.src ? b : { ...b, image: { ...b.image, src } };
}

function mapCover(c: PageCover | null | undefined, f: SrcMap): PageCover | null | undefined {
  if (!c || c.type !== 'image') return c;
  const value = f(c.value) ?? '';
  return value === c.value ? c : { ...c, value };
}

function mapPage(p: Page, f: SrcMap): Page {
  const iconImage = f(p.iconImage);
  const cover = mapCover(p.cover, f);
  return iconImage === p.iconImage && cover === p.cover ? p : { ...p, iconImage, cover };
}

function mapVersions(list: PageVersion[], f: SrcMap): PageVersion[] {
  return list.map((v) => {
    const blocks: Record<string, Block> = {};
    for (const [id, b] of Object.entries(v.blocks)) blocks[id] = mapBlock(b, f);
    return { ...v, iconImage: f(v.iconImage) ?? null, cover: mapCover(v.cover, f) ?? null, blocks };
  });
}

// ---------------------------------------------------------------------------
// Diferença em relação ao último estado salvo
// ---------------------------------------------------------------------------

let saved: AppSnapshot | null = null;
/** Dados vieram do formato v1: apagar `kv/state` junto do primeiro salvamento. */
let dropLegacy = false;

function diffRecord<T>(
  store: string,
  prev: Record<string, T> | undefined,
  next: Record<string, T>,
  pack: (v: T) => unknown,
  out: DbWrite[]
): void {
  for (const id in next) {
    if (!prev || prev[id] !== next[id]) out.push({ store, key: id, value: pack(next[id]) });
  }
  if (prev) {
    for (const id in prev) if (!(id in next)) out.push({ store, key: id, value: undefined });
  }
}

function sameMeta(a: AppSnapshot, b: AppSnapshot): boolean {
  return (
    a.data.rootPageIds === b.data.rootPageIds &&
    a.data.currentPageId === b.data.currentPageId &&
    a.ui.theme === b.ui.theme &&
    a.ui.sidebarSort === b.ui.sidebarSort &&
    a.ui.sidebarWidth === b.ui.sidebarWidth
  );
}

/** Grava só o que mudou desde o último salvamento (numa transação). */
export async function saveChanges(snap: AppSnapshot): Promise<void> {
  const prev = saved;
  const writes: DbWrite[] = [];
  const assets: NewAssets = new Map();
  const pack = (src: string | null | undefined) => packSrc(src, assets);

  diffRecord(PAGES, prev?.data.pages, snap.data.pages, (p) => mapPage(p, pack), writes);
  diffRecord(BLOCKS, prev?.data.blocks, snap.data.blocks, (b) => mapBlock(b, pack), writes);
  diffRecord(VERSIONS, prev?.data.versions, snap.data.versions ?? {}, (l) => mapVersions(l, pack), writes);

  if(prev?.data.extras!==snap.data.extras) writes.push({store:KV,key:'extras',value:snap.data.extras});
  if (!prev || !sameMeta(prev, snap)) {
    const meta: StoredMeta = {
      v: 2,
      rootPageIds: snap.data.rootPageIds,
      currentPageId: snap.data.currentPageId,
      ui: snap.ui,
    };
    writes.push({ store: KV, key: 'meta', value: meta });
  }
  for (const [id, blob] of assets) writes.push({ store: ASSETS, key: id, value: blob });
  const droppingLegacy = dropLegacy;
  if (droppingLegacy) writes.push({ store: KV, key: 'state', value: undefined });

  await dbCommit(writes);
  for (const id of assets.keys()) storedAssets.add(id);
  if (droppingLegacy) dropLegacy = false;
  saved = snap;
}

// ---------------------------------------------------------------------------
// Carregamento
// ---------------------------------------------------------------------------

export type LoadResult =
  | { kind: 'v2'; snap: AppSnapshot }
  | { kind: 'legacy'; snap: AppSnapshot }
  | { kind: 'empty' };

export async function loadSaved(): Promise<LoadResult> {
  const meta = await dbGet<StoredMeta>('meta');
  if (meta?.v === 2) {
    const [pages, blocks, versions, blobs] = await Promise.all([
      dbReadAll<Page>(PAGES),
      dbReadAll<Block>(BLOCKS),
      dbReadAll<PageVersion[]>(VERSIONS),
      dbReadAll<Blob>(ASSETS),
    ]);
    const extras=await dbGet<PersistedData['extras']>('extras');
    if (pages.size === 0 && !extras) return { kind: 'empty' };

    const assets = new Map<string, string>();
    await Promise.all(
      [...blobs].map(async ([id, blob]) => assets.set(id, await blobToDataUrl(blob)))
    );
    const used = new Set<string>();
    const unpack = (src: string | null | undefined) => unpackSrc(src, assets, used);

    const data: PersistedData = {
      pages: {},
      blocks: {},
      versions: {},
      extras,rootPageIds: meta.rootPageIds,
      currentPageId: meta.currentPageId,
    };
    for (const [id, p] of pages) data.pages[id] = mapPage(p, unpack);
    for (const [id, b] of blocks) data.blocks[id] = mapBlock(b, unpack);
    for (const [id, l] of versions) data.versions![id] = mapVersions(l, unpack);

    for (const id of used) {
      const url = assets.get(id);
      if (url === undefined) continue;
      assetIdByUrl.set(url, id);
      storedAssets.add(id);
    }
    // Imagens que nenhuma página, bloco ou versão usa mais.
    const orphans = [...blobs.keys()].filter((id) => !used.has(id));
    if (orphans.length > 0) {
      void dbCommit(orphans.map((key) => ({ store: ASSETS, key, value: undefined }))).catch(() => {});
    }
    return { kind: 'v2', snap: { data, ui: meta.ui } };
  }

  const legacy = await dbGet<LegacySnapshot>('state');
  if (legacy && legacy.v === 1 && legacy.data?.pages && Object.keys(legacy.data.pages).length > 0) {
    dropLegacy = true;
    return { kind: 'legacy', snap: { data: legacy.data, ui: legacy.ui ?? { theme: 'light' } } };
  }
  return { kind: 'empty' };
}

/** Marca o estado recém-carregado como já salvo (base da próxima diferença). */
export function markSaved(snap: AppSnapshot): void {
  saved = snap;
}
