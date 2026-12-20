// ---------------------------------------------------------------------------
// ANOTADIN — aplicação principal
// ---------------------------------------------------------------------------

import { visitHash } from '@/lib/jump';
import { downloadAll } from '@/lib/workspace';
import { Reminders } from '@/components/Reminders';
import '@/styles/workspace.css';
import { useEffect } from 'react';
import { FilePlus2, Plus } from 'lucide-react';
import { useAppStore, performRedo, performUndo, restoreSnapshot } from '@/store/appStore';
import { SIDEBAR_DEFAULT, clampSidebarWidth, useUiStore } from '@/store/uiStore';
import { loadSaved, markSaved, saveChanges, type AppSnapshot, type LoadResult } from '@/lib/persist';
import { seedData } from '@/lib/seed';
import { Topbar } from '@/components/Topbar';
import { Sidebar } from '@/components/Sidebar';
import { LogoLockup } from '@/components/Logo';
import { SearchModal } from '@/components/SearchModal';
import { TodayPage } from '@/components/TodayPage';
import { EditorPage } from '@/editor/EditorPage';

let saveTimer: ReturnType<typeof setTimeout> | null = null;
let savePending = false;
let saving: Promise<void> = Promise.resolve();

function buildSnapshot(): AppSnapshot {
  const state = useAppStore.getState();
  return {
    data: {
      extras: state.extras,
      pages: state.pages,
      blocks: state.blocks,
      rootPageIds: state.rootPageIds,
      currentPageId: state.currentPageId,
      versions: state.versions,
    },
    ui: {
      theme: useUiStore.getState().theme,
      sidebarSort: useUiStore.getState().sidebarSort,
      sidebarWidth: useUiStore.getState().sidebarWidth,
    },
  };
}

function flushSave(): Promise<void> {
  if (saveTimer) {
    clearTimeout(saveTimer);
    saveTimer = null;
  }
  if (!savePending) return saving;
  savePending = false;
  // Um salvamento por vez, sempre com o estado mais recente.
  saving = saving.then(async () => {
    try {
      await saveChanges(buildSnapshot());
      if (!savePending) useUiStore.getState().setSaveState('saved');
    } catch {
      savePending = true;
      useUiStore.getState().setSaveState('failed');
    }
  });
  return saving;
}

function scheduleSave(): void {
  savePending = true;
  if (useUiStore.getState().saveState !== 'failed') useUiStore.getState().setSaveState('saving');
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = setTimeout(() => void flushSave(), 600);
}

let loadPromise: Promise<void> | null = null;

async function doLoadApp(): Promise<void> {
  let result: LoadResult = { kind: 'empty' };
  try {
    result = await loadSaved();
  } catch {
    useUiStore.getState().setSaveState('failed');
    return;
  }
  if (result.kind === 'empty') {
    useAppStore.getState().hydrate(seedData());
    return;
  }
  useAppStore.getState().hydrate(result.snap.data);
  useUiStore.setState({
    theme: result.snap.ui?.theme ?? 'light',
    sidebarSort: result.snap.ui?.sidebarSort ?? 'manual',
    sidebarWidth: clampSidebarWidth(result.snap.ui?.sidebarWidth ?? SIDEBAR_DEFAULT),
  });
  if (result.kind === 'v2') {
    markSaved(buildSnapshot());
  } else {
    // Migração do formato antigo: grava tudo por partes e só então apaga a
    // chave antiga, na mesma transação.
    try {
      await saveChanges(buildSnapshot());
    } catch {
      savePending = true;
      useUiStore.getState().setSaveState('failed');
    }
  }
}

function loadApp(): Promise<void> {
  // Garante um único carregamento (importante sob StrictMode).
  if (!loadPromise) loadPromise = doLoadApp();
  return loadPromise;
}

export default function App() {
  const failed = useUiStore((s) => s.saveState === 'failed');
  const loaded = useAppStore((s) => s.loaded);
  const currentPageId = useAppStore((s) => s.currentPageId);
  const pages = useAppStore((s) => s.pages);
  const theme = useUiStore((s) => s.theme);
  const searchOpen = useUiStore((s) => s.searchOpen);
  const sidebarOpen = useUiStore((s) => s.sidebarOpen);
  const showToday = useUiStore((s) => s.showToday);
  const focusMode = useUiStore((s) => s.focusMode);
  const setSidebarOpen = useUiStore((s) => s.setSidebarOpen);
  const setSearchOpen = useUiStore((s) => s.setSearchOpen);
  const createPage = useAppStore((s) => s.createPage);

  // Carrega os dados uma única vez.
  useEffect(() => {
    if (window.innerWidth < 900) setSidebarOpen(false);
    void loadApp();
  }, []);

  // Salva automaticamente a cada mudança.
  useEffect(() => {
    if (!loaded) return;
    const unsub = useAppStore.subscribe(() => scheduleSave());
    // Inclui a primeira biblioteca e notas recorrentes geradas durante a montagem.
    scheduleSave();
    // Preferências de interface também salvam sozinhas (tema, ordem, largura).
    const unsubUi = useUiStore.subscribe((s, prev) => {
      if (
        s.theme !== prev.theme ||
        s.sidebarSort !== prev.sidebarSort ||
        s.sidebarWidth !== prev.sidebarWidth
      ) {
        scheduleSave();
      }
    });
    return () => {
      unsub();
      unsubUi();
    };
  }, [loaded]);

  // Salva ao sair/ocultar a aba.
  useEffect(() => {
    const onHide = () => void flushSave();
    window.addEventListener('beforeunload', onHide);
    document.addEventListener('visibilitychange', onHide);
    return () => {
      window.removeEventListener('beforeunload', onHide);
      document.removeEventListener('visibilitychange', onHide);
    };
  }, []);

  // Aplica o tema no documento.
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  // Deep links: #/page/<id> sincroniza a URL com a página aberta.
  useEffect(() => {
    if (!loaded) return;
    const applyHash = () => {
      visitHash(location.hash);
    };
    applyHash();
    if (location.hash && !history.state?.anotadinInit)
      history.replaceState({ anotadinInit: true }, '', location.href);
    window.addEventListener('hashchange', applyHash);
    return () => window.removeEventListener('hashchange', applyHash);
  }, [loaded]);

  useEffect(() => {
    if (!loaded) return;
    if (
      showToday !== useUiStore.getState().showToday ||
      currentPageId !== useAppStore.getState().currentPageId
    )
      return;
    if (!showToday && location.hash.startsWith('#/page/' + currentPageId + '/block/')) return;
    const expected = showToday ? '#/hoje' : currentPageId ? `#/page/${currentPageId}` : '#/';
    if (window.location.hash !== expected) {
      if (!history.state?.anotadinInit) {
        // Primeira sincronização não cria entrada no histórico.
        history.replaceState({ anotadinInit: true }, '', expected);
      } else {
        // As demais criam, permitindo voltar entre páginas com o botão
        // voltar do navegador.
        history.pushState({ anotadinInit: true }, '', expected);
      }
    }
  }, [loaded, currentPageId, showToday]);

  // Atalhos globais.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const inField = target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement;
      const inEditable = !!target?.closest?.('[contenteditable="true"]');
      const mod = e.ctrlKey || e.metaKey;

      if (mod && e.key.toLowerCase() === 'p' && !e.shiftKey && !e.altKey) {
        e.preventDefault();
        setSearchOpen(true);
        return;
      }
      if (mod && e.key.toLowerCase() === 'k' && !inEditable) {
        e.preventDefault();
        setSearchOpen(true);
        return;
      }
      if (mod && e.shiftKey && e.key.toLowerCase() === 'l') {
        e.preventDefault();
        useUiStore.getState().toggleTheme();
        return;
      }
      if (mod && e.shiftKey && e.key.toLowerCase() === 'f') {
        e.preventDefault();
        useUiStore.getState().toggleFocusMode();
        return;
      }
      if (mod && e.shiftKey && e.key.toLowerCase() === 'n') {
        e.preventDefault();
        createPage({ parentId: null });
        return;
      }
      if (mod && !inField && (e.key.toLowerCase() === 'z' || e.key.toLowerCase() === 'y')) {
        e.preventDefault();
        const cur = useAppStore.getState();
        if (e.shiftKey || e.key.toLowerCase() === 'y') {
          const snap = performRedo(cur);
          if (snap) restoreSnapshot(snap);
        } else {
          const snap = performUndo(cur);
          if (snap) restoreSnapshot(snap);
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [createPage, setSearchOpen]);

  if (!loaded && failed)
    return (
      <div className="app-loading">
        <p>Não foi possível ler as notas neste navegador. Nenhuma alteração foi gravada.</p>
        <button onClick={() => location.reload()}>Tentar novamente</button>
      </div>
    );
  if (!loaded) {
    return (
      <div className="app-loading">
        <LogoLockup className="logo-lockup big" />
      </div>
    );
  }

  const pageExists = currentPageId !== null && !!pages[currentPageId];

  return (
    <div className={`app${focusMode ? ' is-focus-mode' : ''}`}>
      {!focusMode && <Topbar />}
      <Reminders />
      {failed && (
        <div role="alert" className="ws-error">
          Não foi possível salvar neste navegador.{' '}
          <button onClick={() => void flushSave()}>Tentar novamente</button>{' '}
          <button onClick={downloadAll}>Baixar cópia</button>
        </div>
      )}
      <div className="app-body">
        {!focusMode && <Sidebar />}
        <main
          className={'main' + (!showToday && pages[currentPageId ?? '']?.locked ? ' ws-locked' : '')}
          onClickCapture={(e) => {
            const a = (e.target as HTMLElement).closest('a');
            if (a?.hash.startsWith('#/page/') && a.origin === location.origin) {
              e.preventDefault();
              e.stopPropagation();
              visitHash(a.hash);
            }
          }}
        >
          {showToday ? (
            <TodayPage />
          ) : pageExists ? (
            <EditorPage key={currentPageId} pageId={currentPageId!} />
          ) : (
            <div className="empty-state">
              <FilePlus2 size={40} strokeWidth={1.5} />
              <h2>Nenhuma página aberta</h2>
              <p>Crie uma página para começar a escrever.</p>
              <button className="btn-primary" onClick={() => createPage({ parentId: null })}>
                <Plus size={15} strokeWidth={2.5} />
                <span>Nova página</span>
              </button>
            </div>
          )}
        </main>
      </div>

      {focusMode && (
        <button
          className="focus-exit"
          title="Sair do modo foco (Ctrl+Shift+F)"
          onClick={() => useUiStore.getState().toggleFocusMode()}
        >
          Sair do modo foco
        </button>
      )}
      {sidebarOpen && !focusMode && (
        <button
          className="sidebar-backdrop"
          aria-label="Fechar barra lateral"
          onClick={() => setSidebarOpen(false)}
        />
      )}
      {searchOpen && <SearchModal />}
    </div>
  );
}
