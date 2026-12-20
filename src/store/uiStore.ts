// ---------------------------------------------------------------------------
// Store de interface: tema, painéis, estado de salvamento e preferências
// ---------------------------------------------------------------------------

import { create } from 'zustand';
import type { Theme } from '@/types';
import type { SidebarSort } from '@/lib/tags';

/** Limites da largura da barra lateral (px). */
export const SIDEBAR_MIN = 200;
export const SIDEBAR_MAX = 480;
export const SIDEBAR_DEFAULT = 264;

export function clampSidebarWidth(w: number): number {
  return Math.round(Math.min(SIDEBAR_MAX, Math.max(SIDEBAR_MIN, w)));
}

interface UiState {
  theme: Theme;
  sidebarOpen: boolean;
  /** Largura da barra lateral no desktop (px), ajustável arrastando a borda. */
  sidebarWidth: number;
  searchOpen: boolean;
  saveState: 'idle' | 'saving' | 'saved' | 'failed';

  /** Página virtual "Hoje" em exibição. */
  showToday: boolean;
  /** Modo de ordenação da barra lateral. */
  sidebarSort: SidebarSort;
  /** Filtro por etiqueta na barra lateral (null = todas). */
  tagFilter: string | null;
  /** Modo foco: esconde a barra lateral e a barra superior. */
  focusMode: boolean;

  setTheme: (theme: Theme) => void;
  toggleTheme: () => void;
  setSidebarOpen: (open: boolean) => void;
  setSidebarWidth: (width: number) => void;
  setSearchOpen: (open: boolean) => void;
  setSaveState: (state: 'idle' | 'saving' | 'saved' | 'failed') => void;
  setShowToday: (show: boolean) => void;
  setSidebarSort: (sort: SidebarSort) => void;
  setTagFilter: (tag: string | null) => void;
  toggleFocusMode: () => void;
}

export const useUiStore = create<UiState>()((set) => ({
  theme: 'light',
  sidebarOpen: true,
  sidebarWidth: SIDEBAR_DEFAULT,
  searchOpen: false,
  saveState: 'idle',
  showToday: false,
  sidebarSort: 'manual',
  tagFilter: null,
  focusMode: false,

  setTheme: (theme) => set({ theme }),
  toggleTheme: () => set((s) => ({ theme: s.theme === 'light' ? 'dark' : 'light' })),
  setSidebarOpen: (open) => set({ sidebarOpen: open }),
  setSidebarWidth: (width) => set({ sidebarWidth: clampSidebarWidth(width) }),
  setSearchOpen: (open) => set({ searchOpen: open }),
  setSaveState: (saveState) => set({ saveState }),
  setShowToday: (show) => set({ showToday: show }),
  setSidebarSort: (sort) => set({ sidebarSort: sort }),
  setTagFilter: (tag) => set({ tagFilter: tag }),
  toggleFocusMode: () => set((s) => ({ focusMode: !s.focusMode })),
}));
