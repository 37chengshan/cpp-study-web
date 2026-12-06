import {
  Suspense, useCallback, useEffect, useLayoutEffect, useRef, useState,
  type ComponentType, type MouseEvent,
} from 'react';
import {
  HashRouter,
  Navigate,
  Route,
  Routes,
  useLocation,
} from 'react-router-dom';
import { ChunkErrorBoundary } from './components/common/ChunkErrorBoundary';
import { BootSplash } from './components/layout/BootSplash';
import type { CloudSyncDraft } from './components/layout/CloudSyncModal';
import { TopNav } from './components/layout/TopNav';
import { TweaksPanel } from './components/layout/TweaksPanel';
import { PixelPetStage } from './components/pets/PixelPetStage';
import { countCurrentMistakes } from './data/questionCatalog';
import type { ActivePetKind } from './pets/sprites';
import { StudyStoreProvider, useFlushDraftOnNavigation, useStudyProgress, useStudyStoreControls } from './store';
import type { StudyProgressState } from './types';
import {
  BOOT_SPLASH_EXIT_EVENT, resolveOpeningPet, shouldShowBootSplash,
} from './utils/bootSplash';
import { createLoadableComponent } from './utils/loadableComponent';
import { prefersReducedMotion, subscribeToMotionPreference } from './utils/motion';
import {
  getNavDirection, NavDirectionProvider, type NavDirectionState, type TopNavPath,
} from './utils/navDirection';
import { usePointerMicroEffects } from './utils/pointerEffects';
import { playSound } from './utils/sound';
import { applyTweaks, loadTweaks, TWEAKS_EVENT, type TweaksState } from './utils/tweaks';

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
  });
}

function getRequestedLabsQuery(): { tracer?: string; lab?: string } {
  if (typeof window === 'undefined') return {};
  const hash = window.location.hash;
  const queryStart = hash.indexOf('?');
  if (queryStart < 0) return {};
  const routePath = (hash.slice(1, queryStart).replace(/\/+$/, '') || '/').toLowerCase();
  if (routePath !== '/labs') return {};
  const params = new URLSearchParams(hash.slice(queryStart + 1));
  return {
    tracer: params.get('tracer') ?? undefined,
    lab: params.get('lab') ?? undefined,
  };
}

function createLabsTabRoute() {
  const hub = createLoadableComponent(() =>
    import('./pages/LabsHubPage').then((m) => m.LabsHubPage),
  );
  const preloadRequestedTarget = () => {
    const { tracer, lab } = getRequestedLabsQuery();
    if (tracer) {
      return Promise.all([
        import('./data/tracerCatalog'),
        import('./components/labs/loadTracerPanels'),
      ]).then(([catalog, tracerModule]) =>
        catalog.TRACER_IDS.includes(tracer)
          ? tracerModule.preloadTracerHub?.()?.catch(() => undefined)
          : undefined,
      );
    }
    const labId = lab || 'pointer-memory';
    return Promise.all([
      import('./components/labs/LabStage'),
      labId === 'pointer-memory' ? import('./components/labs/PointerMemoryLab').catch(() => undefined) : undefined,
    ]).then(([stageModule]) =>
      stageModule.preloadLabById?.(labId)?.catch(() => undefined),
    );
  };
  const { Component: Page, preload, isReady } = createLoadableComponent(async () => {
    const [LabsHubPage] = await Promise.all([
      hub.preload(),
      preloadRequestedTarget().catch(() => undefined),
    ]);
    return LabsHubPage;
  });
  const prefetch = () => Promise.all([
    hub.preload().catch(() => undefined),
    preloadRequestedTarget().catch(() => undefined),
  ]);
  return { Page, preload, isReady, prefetch };
}

const TAB_ROUTES = {
  '/': createTabRoute(() => import('./pages/HomePage').then((m) => m.HomePage)),
  '/labs': createLabsTabRoute(),
  '/quiz': createQuestionTabRoute(() => import('./pages/QuizHubPage').then((m) => m.QuizHubPage)),
  '/mistakes': createQuestionTabRoute(() => import('./pages/MistakeBookPage').then((m) => m.MistakeBookPage)),
  '/mock': createQuestionTabRoute(() => import('./pages/MockExamPage').then((m) => m.MockExamPage)),
  '/roadmap': createTabRoute(() => import('./pages/RoadmapPage').then((m) => m.RoadmapPage)),
} satisfies Record<TopNavPath, ReturnType<typeof createTabRoute>>;

const { Component: SectionStudyPage, preload: preloadSectionStudy } = createLoadableComponent(() =>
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
const selectTheme = (state: StudyProgressState) => state.theme;
const selectClosedBook = (state: StudyProgressState) => state.closedBookMode;
const selectCompletedSections = (state: StudyProgressState) => state.completedSectionIds;
const selectLastVisitedPath = (state: StudyProgressState) => state.lastVisitedPath;
const selectMistakeCount = (state: StudyProgressState) => countCurrentMistakes(state.questionRecords);

function getRouteGroup(pathname: string): string {
  return pathname.startsWith('/study') ? '/study' : pathname;
}

function AppShell() {
  const {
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
  } = useStudyStoreControls();
  const theme = useStudyProgress(selectTheme);
  const closedBookMode = useStudyProgress(selectClosedBook);
  const completedSectionIds = useStudyProgress(selectCompletedSections);
  const lastVisitedPath = useStudyProgress(selectLastVisitedPath);
  const mistakeCount = useStudyProgress(selectMistakeCount);

  const [openingPet, setOpeningPet] = useState<ActivePetKind | null>(() =>
    shouldShowBootSplash() ? resolveOpeningPet(loadTweaks().pet) : null,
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
  const fullPath = `${location.pathname}${location.search}`;
  useFlushDraftOnNavigation(location.key);

  const [routeTransition, setRouteTransition] = useState<{
    path: string; navigation: NavDirectionState; animated: boolean;
  }>({
    path: location.pathname,
    navigation: { direction: 'initial', transitionId: 0 },
    animated: false,
  });

  if (routeTransition.path !== location.pathname) {
    const direction = getNavDirection(routeTransition.path, location.pathname);
    setRouteTransition({
      path: location.pathname,
      navigation: { direction, transitionId: routeTransition.navigation.transitionId + 1 },
      animated: direction !== 'initial' && !prefersReducedMotion(),
    });
  }
  const stopRouteAnimation = useCallback(() => {
    setRouteTransition((current) => current.animated ? { ...current, animated: false } : current);
  }, []);

  usePointerMicroEffects(location.pathname);

  useLayoutEffect(() => {
    closeModal();
  }, [location.key, location.pathname, closeModal]);

  useEffect(() => {
    return subscribeToMotionPreference(() => {
      if (prefersReducedMotion()) {
        stopRouteAnimation();
      }
    });
  }, [stopRouteAnimation]);

  useLayoutEffect(() => {
    window.scrollTo(0, 0);
  }, [location.pathname]);

  useEffect(() => {
    const isLearningPath = TRACKED_PREFIXES.some((prefix) =>
      location.pathname.startsWith(prefix)
    );
    if (isLearningPath && fullPath !== lastVisitedPath) {
      setLastVisitedPath(fullPath);
    }
  }, [location.pathname, fullPath, lastVisitedPath, setLastVisitedPath]);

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

  useEffect(() => {
    if (bootActive || import.meta.env.MODE === 'test') return;
    const conn = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
    if (conn?.saveData) return;
    const win = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    const warmUp = () => {
      void preloadSectionStudy().catch(() => undefined);
      void preloadSearch().catch(() => undefined);
      void import('./data/searchContent').catch(() => undefined);
      void TAB_ROUTES['/quiz'].prefetch().catch(() => undefined);
    };
    if (typeof win.requestIdleCallback === 'function') {
      const idleId = win.requestIdleCallback(warmUp, { timeout: 1800 });
      return () => win.cancelIdleCallback?.(idleId);
    }
    const timer = window.setTimeout(warmUp, 900);
    return () => window.clearTimeout(timer);
  }, [bootActive]);

  const [soundEnabled, setSoundEnabled] = useState(() => loadTweaks().sound === 'on');
  useEffect(() => {
    const onTweaksChange = (event: Event) => {
      const detail = (event as CustomEvent<TweaksState>).detail;
      if (detail) setSoundEnabled(detail.sound === 'on');
    };
    window.addEventListener(TWEAKS_EVENT, onTweaksChange);
    return () => window.removeEventListener(TWEAKS_EVENT, onTweaksChange);
  }, []);

  const handleToggleSound = useCallback(() => {
    const current = loadTweaks();
    const nextSound = current.sound === 'on' ? 'off' : 'on';
    applyTweaks({ ...current, sound: nextSound });
    if (nextSound === 'on') {
      playSound('enable', { force: true });
    }
  }, []);

  const handlePrefetchTab = useCallback((to: TopNavPath) => {
    void TAB_ROUTES[to].prefetch().catch(() => undefined);
  }, []);

  const handleNavigateTab = useCallback(
    (to: TopNavPath, e: MouseEvent<HTMLAnchorElement>) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) {
        return;
      }
      if (to !== location.pathname) {
        playSound('nav');
      }
      const target = TAB_ROUTES[to];
      if (!target.isReady()) {
        void target.preload().catch(() => undefined);
      }
    },
    [location.pathname]
  );

  const routeStageKey = getRouteGroup(location.pathname);

  return (
    <NavDirectionProvider value={routeTransition.navigation}>
      <div className="app-shell" ref={appShellRef} data-has-reading-bar={location.pathname.startsWith('/study') ? 'true' : undefined}>
        <TopNav
          theme={theme}
          closedBookMode={closedBookMode}
          soundEnabled={soundEnabled}
          syncStatus={syncStatus}
          mistakeCount={mistakeCount}
          onToggleTheme={toggleTheme}
          onToggleClosedBook={toggleClosedBookMode}
          onToggleSound={handleToggleSound}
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
            data-nav-dir={routeTransition.animated ? routeTransition.navigation.direction : undefined}
            onAnimationEnd={(event) => {
              if (event.target === event.currentTarget) stopRouteAnimation();
            }}
          >
            <ChunkErrorBoundary resetKey={fullPath} label="页面模块" className="page-measure">
              <Suspense fallback={
                <main className="page-measure" data-route-loading>
                  <div className="editorial-skeleton" aria-hidden="true">
                    <span className="skeleton-line is-kicker" />
                    <span className="skeleton-line is-heading" />
                    <span className="skeleton-line is-body" />
                    <span className="skeleton-line is-body is-short" />
                  </div>
                  <p role="status" aria-busy="true" className="sr-status-note">正在加载页面模块...</p>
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

        <TweaksPanel
          theme={theme}
          onSetTheme={setTheme}
          completedSectionIds={completedSectionIds}
        />
        <PixelPetStage
          routeKey={location.key}
          suspended={bootActive}
          completedSectionIds={completedSectionIds}
        />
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
