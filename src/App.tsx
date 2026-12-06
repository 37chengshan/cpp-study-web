import {
  Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState,
  type ComponentType, type MouseEvent,
} from 'react';
import { flushSync } from 'react-dom';
import {
  HashRouter,
  Navigate,
  Route,
  Routes,
  useLocation,
  useNavigate,
} from 'react-router-dom';
import { ChunkErrorBoundary } from './components/common/ChunkErrorBoundary';
import { BootSplash } from './components/layout/BootSplash';
import type { CloudSyncDraft } from './components/layout/CloudSyncModal';
import { TopNav } from './components/layout/TopNav';
import { TweaksPanel } from './components/layout/TweaksPanel';
import { PixelPetStage } from './components/pets/PixelPetStage';
import { countCurrentMistakes } from './data/questionCatalog';
import type { ActivePetKind } from './pets/sprites';
import { StudyStoreProvider, useStudyStore } from './store';
import {
  BOOT_SPLASH_EXIT_EVENT, getBootSplashStorage, markBootSplashPlayed, resolveOpeningPet, shouldShowBootSplash,
} from './utils/bootSplash';
import { createLoadableComponent } from './utils/loadableComponent';
import { prefersReducedMotion, subscribeToMotionPreference } from './utils/motion';
import {
  getNavDirection, NavDirectionProvider, type NavDirectionState, type TopNavPath,
} from './utils/navDirection';
import { usePointerMicroEffects } from './utils/pointerEffects';
import { applyTweaks, loadTweaks } from './utils/tweaks';

function createTabRoute(load: () => Promise<ComponentType>, prefetch?: () => Promise<unknown>) {
  const { Component: Page, preload, isReady } = createLoadableComponent(load);
  return { Page, preload, isReady, prefetch: prefetch ?? preload };
}

function createQuestionTabRoute(
  loadPage: () => Promise<ComponentType<{ bank: typeof import('./data/questions') }>>,
) {
  return createTabRoute(async () => {
    const [Page, bank] = await Promise.all([loadPage(), import('./data/questions')]);
    return () => <Page bank={bank} />;
  }, loadPage);
}

const TAB_ROUTES = {
  '/': createTabRoute(() => import('./pages/HomePage').then((m) => m.HomePage)),
  '/labs': createTabRoute(() => import('./pages/LabsHubPage').then((m) => m.LabsHubPage)),
  '/quiz': createQuestionTabRoute(() => import('./pages/QuizHubPage').then((m) => m.QuizHubPage)),
  '/mistakes': createQuestionTabRoute(() => import('./pages/MistakeBookPage').then((m) => m.MistakeBookPage)),
  '/mock': createQuestionTabRoute(() => import('./pages/MockExamPage').then((m) => m.MockExamPage)),
  '/roadmap': createTabRoute(() => import('./pages/RoadmapPage').then((m) => m.RoadmapPage)),
} satisfies Record<TopNavPath, ReturnType<typeof createTabRoute>>;

const { Component: SectionStudyPage } = createLoadableComponent(() =>
  import('./pages/SectionStudyPage').then((m) => m.SectionStudyPage),
);

const { Component: SearchModal, preload: preloadSearch } = createLoadableComponent(() =>
  import('./components/layout/SearchModal').then((m) => m.SearchModal),
);
const { Component: CloudSyncModal, preload: preloadSync } = createLoadableComponent(() =>
  import('./components/layout/CloudSyncModal').then((m) => m.CloudSyncModal),
);
type ModalKind = 'search' | 'sync';

function prefetchSearch() { void preloadSearch().catch(() => undefined); }
function prefetchSync() { void preloadSync().catch(() => undefined); }

const TRACKED_PREFIXES = ['/study', '/labs', '/quiz', '/mistakes', '/mock', '/roadmap'];

function getRouteGroup(pathname: string): string {
  return pathname.startsWith('/study') ? '/study' : pathname;
}

function AppShell() {
  const {
    state,
    syncStatus,
    passphraseSet,
    setTheme,
    toggleTheme,
    toggleClosedBookMode,
    setLastVisitedPath,
    exportBackupJson,
    importBackupJson,
    resetProgress,
    connectCloudSync,
    disconnectCloudSync,
    syncNow,
  } = useStudyStore();

  const [openingPet, setOpeningPet] = useState<ActivePetKind | null>(() =>
    shouldShowBootSplash(getBootSplashStorage()) ? resolveOpeningPet(loadTweaks().pet) : null,
  );
  const [bootExiting, setBootExiting] = useState(false);
  const [bootLanded, setBootLanded] = useState(false);
  const appShellRef = useRef<HTMLDivElement>(null);
  const bootPlaying = openingPet !== null;
  const bootOpaque = bootPlaying && !bootExiting;
  const bootOpaqueRef = useRef(bootOpaque);
  bootOpaqueRef.current = bootOpaque;
  const bootActive = bootPlaying && !bootLanded;

  useLayoutEffect(() => {
    if (!bootPlaying) return;
    document.documentElement.dataset.bootSplash = bootExiting ? 'exiting' : 'active';
    markBootSplashPlayed(getBootSplashStorage());
    if (bootExiting) {
      window.dispatchEvent(new Event(BOOT_SPLASH_EXIT_EVENT));
    }
  }, [bootPlaying, bootExiting]);

  useLayoutEffect(() => {
    if (!bootPlaying) return;
    return () => {
      delete document.documentElement.dataset.bootSplash;
      window.dispatchEvent(new Event(BOOT_SPLASH_EXIT_EVENT));
    };
  }, [bootPlaying]);

  useLayoutEffect(() => {
    const shell = appShellRef.current as (HTMLDivElement & { inert?: boolean }) | null;
    if (!shell) return;
    shell.inert = bootOpaque;
    if (bootOpaque && document.activeElement instanceof HTMLElement && shell.contains(document.activeElement)) {
      document.activeElement.blur();
    }
    return () => {
      shell.inert = false;
    };
  }, [bootOpaque]);

  const startBootExit = useCallback(() => setBootExiting(true), []);
  const finishBoot = useCallback(() => {
    setBootExiting(false);
    setOpeningPet(null);
  }, []);
  const landBoot = useCallback(() => {
    const tweaks = loadTweaks();
    if (tweaks.pet === 'off') applyTweaks({ ...tweaks, pet: 'crab' });
    setBootLanded(true);
  }, []);

  const [modal, setModal] = useState<{ kind: ModalKind; open: boolean } | null>(null);
  const searchDraft = useRef('');
  const cloudDraft = useRef<CloudSyncDraft>({ importText: '', showPasteBox: false });
  const [cloudPassphrase, setCloudPassphrase] = useState('');
  const cloudPassphraseVersion = useRef(0);
  const updateCloudPassphrase = useCallback((value: string) => {
    cloudPassphraseVersion.current++;
    setCloudPassphrase(value);
  }, []);
  const handleConnectCloudSync = useCallback(async (submitted: string) => {
    const submitVersion = cloudPassphraseVersion.current;
    const result = await connectCloudSync(submitted);
    if (result.ok && cloudPassphraseVersion.current === submitVersion) {
      updateCloudPassphrase('');
    }
    return result;
  }, [connectCloudSync, updateCloudPassphrase]);
  const closeModal = useCallback(() => {
    setModal((current) => current?.open ? { ...current, open: false } : current);
  }, []);
  const removeClosedModal = useCallback(() => {
    setModal((current) => current?.open ? current : null);
  }, []);
  const openSearch = useCallback(() => setModal({ kind: 'search', open: true }), []);
  const openSync = useCallback(() => setModal({ kind: 'sync', open: true }), []);

  const location = useLocation();
  const navigate = useNavigate();
  const fullPath = `${location.pathname}${location.search}`;

  const [previousPath, setPreviousPath] = useState(location.pathname);
  const [navState, setNavState] = useState<NavDirectionState>({
    direction: 'initial',
    transitionId: 0,
    isViewTransition: false,
  });
  const [animateRouteStage, setAnimateRouteStage] = useState(false);
  const snapshotPath = useRef<string | null>(null);
  const navRequest = useRef(0);
  const activeTransition = useRef<ReturnType<Document['startViewTransition']> | null>(null);

  if (previousPath !== location.pathname) {
    const direction = getNavDirection(previousPath, location.pathname);
    const isViewTransition = snapshotPath.current === location.pathname;
    setPreviousPath(location.pathname);
    setNavState({
      direction,
      transitionId: navState.transitionId + 1,
      isViewTransition,
    });
    setAnimateRouteStage(direction !== 'initial' && !isViewTransition && !prefersReducedMotion());
  }

  usePointerMicroEffects(location.pathname);

  const skipTransition = useCallback(() => {
    activeTransition.current?.skipTransition();
    activeTransition.current = null;
    delete document.documentElement.dataset.vtDir;
  }, []);

  const cancelNavigation = useCallback(() => {
    navRequest.current++;
    skipTransition();
  }, [skipTransition]);

  useLayoutEffect(() => {
    if (snapshotPath.current !== location.pathname) cancelNavigation();
    closeModal();
  }, [location.key, location.pathname, cancelNavigation, closeModal]);

  useEffect(() => {
    const unsubscribe = subscribeToMotionPreference(() => {
      if (prefersReducedMotion()) {
        skipTransition();
        setAnimateRouteStage(false);
      }
    });
    window.addEventListener('popstate', cancelNavigation);
    return () => {
      unsubscribe();
      window.removeEventListener('popstate', cancelNavigation);
      cancelNavigation();
    };
  }, [cancelNavigation, skipTransition]);

  useLayoutEffect(() => {
    window.scrollTo(0, 0);
  }, [location.pathname]);

  useEffect(() => {
    const isLearningPath = TRACKED_PREFIXES.some((prefix) =>
      location.pathname.startsWith(prefix)
    );
    if (isLearningPath && fullPath !== state.lastVisitedPath) {
      setLastVisitedPath(fullPath);
    }
  }, [location.pathname, fullPath, state.lastVisitedPath, setLastVisitedPath]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        if (bootOpaqueRef.current) return;
        setModal((current) => {
          if (current?.open) return current.kind === 'sync' ? current : { ...current, open: false };
          return { kind: 'search', open: true };
        });
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const handlePrefetchTab = useCallback((to: TopNavPath) => {
    void TAB_ROUTES[to].prefetch().catch(() => undefined);
  }, []);

  const handleNavigateTab = useCallback(
    (to: TopNavPath, e: MouseEvent<HTMLAnchorElement>) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) {
        return;
      }
      cancelNavigation();
      const direction = getNavDirection(location.pathname, to);
      const target = TAB_ROUTES[to];
      if (!target.isReady()) {
        e.preventDefault();
        navigate(to);
        void target.preload().catch(() => undefined);
        return;
      }
      if (direction === 'initial' || prefersReducedMotion() || !document.startViewTransition) return;

      e.preventDefault();
      const request = navRequest.current;

      document.documentElement.dataset.vtDir = direction;
      try {
        const transition = document.startViewTransition(() => {
          if (request !== navRequest.current) return;
          const animate = activeTransition.current === transition && !prefersReducedMotion();
          snapshotPath.current = animate ? to : null;
          try {
            flushSync(() => navigate(to));
          } finally {
            snapshotPath.current = null;
          }
        });
        activeTransition.current = transition;
        const clear = () => {
          if (activeTransition.current !== transition) return;
          activeTransition.current = null;
          delete document.documentElement.dataset.vtDir;
        };
        void transition.ready.catch(() => undefined);
        void transition.updateCallbackDone.catch(() => undefined);
        void transition.finished.then(clear, clear);
      } catch {
        skipTransition();
        navigate(to);
      }
    },
    [cancelNavigation, location.pathname, navigate, skipTransition]
  );

  const mistakeCount = useMemo(() => countCurrentMistakes(state.questionRecords), [state.questionRecords]);
  const routeStageKey = getRouteGroup(location.pathname);

  return (
    <NavDirectionProvider value={navState}>
      <div className="app-shell" ref={appShellRef}>
        <TopNav
          theme={state.theme}
          closedBookMode={state.closedBookMode}
          syncStatus={syncStatus}
          mistakeCount={mistakeCount}
          onToggleTheme={toggleTheme}
          onToggleClosedBook={toggleClosedBookMode}
          onOpenSearch={openSearch}
          onOpenSync={openSync}
          onPrefetchSearch={prefetchSearch}
          onPrefetchSync={prefetchSync}
          onNavigateTab={handleNavigateTab}
          onPrefetchTab={handlePrefetchTab}
        />

        <div className="route-stage-viewport">
          <div
            key={routeStageKey}
            className="route-stage"
            data-nav-dir={animateRouteStage ? navState.direction : undefined}
            onAnimationEnd={(event) => {
              if (event.target === event.currentTarget) setAnimateRouteStage(false);
            }}
          >
            <ChunkErrorBoundary resetKey={fullPath} label="页面模块" className="page-measure">
              <Suspense fallback={
                <main className="page-measure" data-route-loading>
                  <p role="status" aria-busy="true" style={{ color: 'var(--muted)' }}>正在加载页面模块...</p>
                </main>
              }>
                <Routes>
                  {Object.entries(TAB_ROUTES).map(([path, { Page }]) => (
                    <Route key={path} path={path} element={<Page />} />
                  ))}
                  <Route path="/study/:chapterId/:sectionId" element={<SectionStudyPage />} />
                  <Route path="/study/:chapterId" element={<SectionStudyPage />} />
                  <Route path="*" element={<Navigate to="/" replace />} />
                </Routes>
              </Suspense>
            </ChunkErrorBoundary>
          </div>
        </div>

        <footer className="site-footer">
          <div className="site-footer-inner">
            <span>《测控软件设计基础（C++）》闭卷复习网页 · 本地优先存储</span>
            <span>按住 Ctrl + K 可随时全局检索知识点、PPT 原题与实验</span>
          </div>
        </footer>

        {modal && (
          <ChunkErrorBoundary
            resetKey={`${modal.kind}:${modal.open}`}
            label={modal.kind === 'search' ? '全局搜索' : '云同步与备份'}
            dialog={{ open: modal.open, onDismiss: () => setModal(null) }}
          >
            <Suspense fallback={null}>
              {modal.kind === 'search' ? (
                <SearchModal
                  open={modal.open}
                  onClose={closeModal}
                  onExited={removeClosedModal}
                  draft={searchDraft}
                />
              ) : (
                <CloudSyncModal
                  open={modal.open}
                  onClose={closeModal}
                  onExited={removeClosedModal}
                  draft={cloudDraft}
                  syncStatus={syncStatus}
                  passphraseSet={passphraseSet}
                  passphrase={cloudPassphrase}
                  onPassphraseChange={updateCloudPassphrase}
                  onConnect={handleConnectCloudSync}
                  onDisconnect={disconnectCloudSync}
                  onSyncNow={syncNow}
                  onExportJson={exportBackupJson}
                  onImportJson={importBackupJson}
                  onResetProgress={resetProgress}
                />
              )}
            </Suspense>
          </ChunkErrorBoundary>
        )}

        <TweaksPanel theme={state.theme} onSetTheme={setTheme} />
        <PixelPetStage routeKey={location.key} suspended={bootActive} />
      </div>
      {openingPet && (
        <BootSplash
          isHome={location.pathname === '/'}
          openingPet={openingPet}
          onExiting={startBootExit}
          onLanded={landBoot}
          onComplete={finishBoot}
        />
      )}
    </NavDirectionProvider>
  );
}

export function App() {
  return (
    <HashRouter>
      <StudyStoreProvider>
        <AppShell />
      </StudyStoreProvider>
    </HashRouter>
  );
}

export default App;
