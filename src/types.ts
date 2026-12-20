// ---------------------------------------------------------------------------
// ANOTADIN — tipos centrais do modelo de dados
// ---------------------------------------------------------------------------

export type Theme = 'light' | 'dark';

/** Um segmento de texto rico dentro de um bloco. */
export interface RichSegment {
  text: string;
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  strikethrough?: boolean;
  code?: boolean;
  link?: string;
  /** Cor do texto (nome da paleta). */
  color?: string;
  /** Cor de destaque do fundo (nome da paleta). */
  bg?: string;
}

/** Conteúdo rico de um bloco: lista de segmentos com estilos próprios. */
export type RichText = RichSegment[];

export type BlockType =
  | 'paragraph'
  | 'heading_1'
  | 'heading_2'
  | 'heading_3'
  | 'toggle_heading_1'
  | 'toggle_heading_2'
  | 'toggle_heading_3'
  | 'bulleted_list'
  | 'numbered_list'
  | 'to_do'
  | 'toggle'
  | 'quote'
  | 'code'
  | 'divider'
  | 'callout'
  | 'image'
  | 'table'
  | 'columns'
  | 'equation'
  | 'mermaid'
  | 'embed';

/** Coluna de texto lado a lado. */
export interface ColumnData {
  id: string;
  text: RichText;
}

export interface TableData {
  /** Células em texto simples: cells[linha][coluna]. */
  cells: string[][];
}

export interface ImageData {
  alt?: string;
  pdf?: string;
  filename?: string;
  /** Data URL da imagem. */
  src: string;
  caption: string;
}

export interface Block {
  tutorialExample?: string;
  syncId?: string;
  toc?: boolean;
  reminder?: { at: number; token: string };

  id: string;
  type: BlockType;
  content: RichText;
  checked?: boolean;
  collapsed?: boolean;
  language?: string;
  /** Blocos filhos (listas aninhadas, conteúdo de alternadores etc.). */
  children: string[];
  /** Página à qual o bloco pertence (para busca). */
  pageId: string;
  /** Emoji do bloco de chamada. */
  calloutIcon?: string;
  /** Dados de tabela. */
  table?: TableData;
  /** Colunas de texto. */
  columns?: ColumnData[];
  /** Imagem do bloco. */
  image?: ImageData;
  /** Link incorporado (YouTube, Spotify, Maps…). */
  embedUrl?: string;
}

export interface PageCover {
  type: 'gradient' | 'image';
  /** Nome/id do gradiente, data URL da imagem ou endereço https (Openverse). */
  value: string;
  /** Crédito da foto (autor e licença), quando vem do Openverse. */
  credit?: string;
  /** Página original da foto. */
  link?: string;
}

export type PageFont = 'sans' | 'serif' | 'mono';

export interface Page {
  locked?: boolean;
  record?: {
    collection: string;
    stage: string;
    priority: string;
    due: string;
    fields: Record<string, string>;
    related: string[];
  };
  actions?: { name: string; lines: string }[];

  id: string;
  title: string;
  /** Emoji exibido como ícone da página. */
  icon: string | null;
  /** Data URL quando o ícone é uma imagem enviada. */
  iconImage?: string | null;
  /** Capa da página. */
  cover?: PageCover | null;
  /** Etiquetas da página. */
  tags?: string[];
  /** Fonte do texto da página. */
  font?: PageFont;
  /** Usa toda a largura da tela. */
  fullWidth?: boolean;
  /** Página favorita (fixada na barra lateral). */
  favorite?: boolean;
  /** null = página na raiz. */
  parentId: string | null;
  /** IDs das subpáginas, na ordem. */
  children: string[];
  /** IDs dos blocos de nível raiz, na ordem. */
  blockOrder: string[];
  createdAt: number;
  updatedAt: number;
}

/** Versão salva de uma página (histórico). */
export interface PageVersion {
  id: string;
  at: number;
  title: string;
  icon: string | null;
  iconImage: string | null;
  cover: PageCover | null;
  tags: string[];
  blockOrder: string[];
  blocks: Record<string, Block>;
}

/** Estado persistido do aplicativo. */
export type Bundle = import('./lib/transfer').PageBundle;
export type Filter = { name: string; stage: string; priority: string; period: string };
export type Collection = {
  id: string;
  name: string;
  columns: string[];
  views: Filter[];
  formulas: { name: string; left: string; op: string; right: string }[];
};
export type Extras = {
  trash: { bundle: Bundle; versions: Record<string, PageVersion[]>; index: number; at: number }[];
  models: { id: string; bundle: Bundle; repeat: string; last: string }[];
  collections: Collection[];
};
export const emptyExtras = (): Extras => ({ trash: [], models: [], collections: [] });
export interface PersistedData {
  extras?: Extras;
  pages: Record<string, Page>;
  blocks: Record<string, Block>;
  rootPageIds: string[];
  currentPageId: string | null;
  versions?: Record<string, PageVersion[]>;
}

export const BLOCK_LABELS: Record<BlockType, string> = {
  paragraph: 'Texto',
  heading_1: 'Título 1',
  heading_2: 'Título 2',
  heading_3: 'Título 3',
  toggle_heading_1: 'Título recolhível 1',
  toggle_heading_2: 'Título recolhível 2',
  toggle_heading_3: 'Título recolhível 3',
  bulleted_list: 'Lista com marcadores',
  numbered_list: 'Lista numerada',
  to_do: 'Lista de tarefas',
  toggle: 'Alternador',
  quote: 'Citação',
  code: 'Código',
  divider: 'Divisor',
  callout: 'Chamada',
  image: 'Imagem',
  table: 'Tabela',
  columns: 'Colunas',
  equation: 'Fórmula (LaTeX)',
  mermaid: 'Diagrama (Mermaid)',
  embed: 'Incorporar link',
};

/** Tipos de bloco que aceitam blocos filhos (indentação). */
export function canHaveChildren(type: BlockType): boolean {
  return (
    type === 'bulleted_list' ||
    type === 'numbered_list' ||
    type === 'to_do' ||
    type === 'toggle' ||
    type === 'toggle_heading_1' ||
    type === 'toggle_heading_2' ||
    type === 'toggle_heading_3' ||
    type === 'quote' ||
    type === 'callout'
  );
}

/** Blocos editados como texto puro num textarea (código, fórmula, diagrama). */
export function isCodeLike(type: BlockType): boolean {
  return type === 'code' || type === 'equation' || type === 'mermaid';
}

export function isListType(type: BlockType): boolean {
  return type === 'bulleted_list' || type === 'numbered_list' || type === 'to_do';
}

export function isHeadingType(type: BlockType): boolean {
  return (
    type === 'heading_1' ||
    type === 'heading_2' ||
    type === 'heading_3' ||
    type === 'toggle_heading_1' ||
    type === 'toggle_heading_2' ||
    type === 'toggle_heading_3'
  );
}

export function isToggleHeading(type: BlockType): boolean {
  return type === 'toggle_heading_1' || type === 'toggle_heading_2' || type === 'toggle_heading_3';
}

/** Tons da paleta de cores (texto e destaque). */
export const TEXT_COLORS = [
  'gray',
  'brown',
  'orange',
  'yellow',
  'green',
  'blue',
  'purple',
  'pink',
  'red',
] as const;

export type TextColor = (typeof TEXT_COLORS)[number];
