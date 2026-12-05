import {
  Suspense, lazy, useCallback, useEffect, useLayoutEffect, useRef, useState,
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
import { CloudSyncModal, SearchModal, TopNav, TweaksPanel } from './components/layout';
import { PixelPetStage } from './components/pets/PixelPetStage';
import { CHAPTERS } from './data/chapters';
import { LABS_META } from './data/labsMeta';
import { ALL_QUESTIONS } from './data/questions';
import { getMistakeQueue, searchAllContent } from './engine';
import { StudyStoreProvider, useStudyStore } from './store';
import { prefersReducedMotion, subscribeToMotionPreference } from './utils/motion';
import {
  getNavDirection, NavDirectionProvider, type NavDirectionState, type TopNavPath,
} from './utils/navDirection';
import { usePointerMicroEffects } from './utils/pointerEffects';

function createTabRoute(load: () => Promise<ComponentType>) {
  let resolved: ComponentType | undefined;
  let loading: Promise<ComponentType> | undefined;
  const preload = () => loading ??= load().then((Page) => {
    resolved = Page;
    return Page;
  }, (error: unknown) => {
    loading = undefined;
    throw error;
  });
  const LazyPage = lazy(() => preload().then((Page) => ({ default: Page })));
  // Keep the first direct render lazy, but let a preloaded tab commit in the snapshot.
  const Page = () => {
    const [LoadedPage] = useState(() => resolved ?? LazyPage);
    return <LoadedPage />;
  };
  return { Page, preload };
}

const TAB_ROUTES = {
  '/': createTabRoute(() => import('./pages/HomePage').then((m) => m.HomePage)),
  '/labs': createTabRoute(() => import('./pages/LabsHubPage').then((m) => m.LabsHubPage)),
  '/quiz': createTabRoute(() => import('./pages/QuizHubPage').then((m) => m.QuizHubPage)),
  '/mistakes': createTabRoute(() => import('./pages/MistakeBookPage').then((m) => m.MistakeBookPage)),
  '/mock': createTabRoute(() => import('./pages/MockExamPage').then((m) => m.MockExamPage)),
  '/roadmap': createTabRoute(() => import('./pages/RoadmapPage').then((m) => m.RoadmapPage)),
} satisfies Record<TopNavPath, ReturnType<typeof createTabRoute>>;

const SectionStudyPage = lazy(() =>
  import('./pages/SectionStudyPage').then((m) => ({ default: m.SectionStudyPage }))
);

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

  const [modal, setModal] = useState<'search' | 'sync' | null>(null);
  const closeModal = useCallback(() => setModal(null), []);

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

  useEffect(() => {
    const timer = window.setTimeout(() => {
      Object.values(TAB_ROUTES).forEach(({ preload }) => {
        void preload().catch(() => undefined);
      });
    }, 900);
    return () => window.clearTimeout(timer);
  }, []);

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
        setModal((current) => current === 'sync' ? current : current === 'search' ? null : 'search');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const handlePrefetchTab = useCallback((to: TopNavPath) => {
    void TAB_ROUTES[to].preload().catch(() => undefined);
  }, []);

  const handleNavigateTab = useCallback(
    async (to: TopNavPath, e: MouseEvent<HTMLAnchorElement>) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) {
        return;
      }
      cancelNavigation();
      const direction = getNavDirection(location.pathname, to);
      if (direction === 'initial' || prefersReducedMotion() || !document.startViewTransition) return;

      e.preventDefault();
      const request = navRequest.current;
      try {
        await TAB_ROUTES[to].preload();
      } catch {
        if (request === navRequest.current) navigate(to);
        return;
      }
      if (request !== navRequest.current) return;
      if (prefersReducedMotion()) {
        navigate(to);
        return;
      }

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

  const mistakeCount = getMistakeQueue(ALL_QUESTIONS, state.questionRecords).length;
  const routeStageKey = getRouteGroup(location.pathname);

  return (
    <NavDirectionProvider value={navState}>
      <div className="app-shell">
        <TopNav
          theme={state.theme}
          closedBookMode={state.closedBookMode}
          syncStatus={syncStatus}
          mistakeCount={mistakeCount}
          onToggleTheme={toggleTheme}
          onToggleClosedBook={toggleClosedBookMode}
          onOpenSearch={() => setModal('search')}
          onOpenSync={() => setModal('sync')}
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
            <Suspense
              fallback={
                <main className="page-measure" data-route-loading>
                  <p style={{ color: 'var(--muted)' }}>正在加载页面模块...</p>
                </main>
              }
            >
              <Routes>
                {Object.entries(TAB_ROUTES).map(([path, { Page }]) => (
                  <Route key={path} path={path} element={<Page />} />
                ))}
                <Route path="/study/:chapterId/:sectionId" element={<SectionStudyPage />} />
                <Route path="/study/:chapterId" element={<SectionStudyPage />} />
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </Suspense>
          </div>
        </div>

        <footer className="site-footer">
          <div className="site-footer-inner">
            <span>《测控软件设计基础（C++）》闭卷复习网页 · 本地优先存储</span>
            <span>按住 Ctrl + K 可随时全局检索知识点、PPT 原题与实验</span>
          </div>
        </footer>

        <SearchModal
          open={modal === 'search'}
          onClose={closeModal}
          onSearch={(query) =>
            searchAllContent(query, CHAPTERS, ALL_QUESTIONS, LABS_META)
          }
        />

        <CloudSyncModal
          open={modal === 'sync'}
          onClose={closeModal}
          syncStatus={syncStatus}
          passphraseSet={passphraseSet}
          onConnect={connectCloudSync}
          onDisconnect={disconnectCloudSync}
          onSyncNow={syncNow}
          onExportJson={exportBackupJson}
          onImportJson={importBackupJson}
          onResetProgress={resetProgress}
        />

        <TweaksPanel theme={state.theme} onSetTheme={setTheme} />
        <PixelPetStage routeKey={location.key} />
      </div>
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
