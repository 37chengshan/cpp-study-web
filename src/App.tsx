import { Suspense, lazy, useEffect, useState } from 'react';
import {
  HashRouter,
  Navigate,
  Route,
  Routes,
  useLocation,
} from 'react-router-dom';
import { CloudSyncModal, SearchModal, TopNav, TweaksPanel } from './components/layout';
import { CHAPTERS } from './data/chapters';
import { LABS_META } from './data/labsMeta';
import { ALL_QUESTIONS } from './data/questions';
import { getMistakeQueue, searchAllContent } from './engine';
import { StudyStoreProvider, useStudyStore } from './store';

const HomePage = lazy(() =>
  import('./pages/HomePage').then((m) => ({ default: m.HomePage }))
);
const SectionStudyPage = lazy(() =>
  import('./pages/SectionStudyPage').then((m) => ({ default: m.SectionStudyPage }))
);
const LabsHubPage = lazy(() =>
  import('./pages/LabsHubPage').then((m) => ({ default: m.LabsHubPage }))
);
const QuizHubPage = lazy(() =>
  import('./pages/QuizHubPage').then((m) => ({ default: m.QuizHubPage }))
);
const MistakeBookPage = lazy(() =>
  import('./pages/MistakeBookPage').then((m) => ({ default: m.MistakeBookPage }))
);
const MockExamPage = lazy(() =>
  import('./pages/MockExamPage').then((m) => ({ default: m.MockExamPage }))
);
const RoadmapPage = lazy(() =>
  import('./pages/RoadmapPage').then((m) => ({ default: m.RoadmapPage }))
);

const TRACKED_PREFIXES = ['/study', '/labs', '/quiz', '/mistakes', '/mock', '/roadmap'];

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

  const [searchOpen, setSearchOpen] = useState(false);
  const [syncOpen, setSyncOpen] = useState(false);

  const location = useLocation();
  const fullPath = `${location.pathname}${location.search}`;

  useEffect(() => {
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
        setSearchOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const mistakeCount = getMistakeQueue(ALL_QUESTIONS, state.questionRecords).length;

  return (
    <div className="app-shell">
      <TopNav
        theme={state.theme}
        closedBookMode={state.closedBookMode}
        syncStatus={syncStatus}
        mistakeCount={mistakeCount}
        onToggleTheme={toggleTheme}
        onToggleClosedBook={toggleClosedBookMode}
        onOpenSearch={() => setSearchOpen(true)}
        onOpenSync={() => setSyncOpen(true)}
      />

      <Suspense
        fallback={
          <main className="page-measure">
            <p style={{ color: 'var(--muted)' }}>正在加载页面模块...</p>
          </main>
        }
      >
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/study/:chapterId/:sectionId" element={<SectionStudyPage />} />
          <Route path="/study/:chapterId" element={<SectionStudyPage />} />
          <Route path="/labs" element={<LabsHubPage />} />
          <Route path="/quiz" element={<QuizHubPage />} />
          <Route path="/mistakes" element={<MistakeBookPage />} />
          <Route path="/mock" element={<MockExamPage />} />
          <Route path="/roadmap" element={<RoadmapPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>

      <footer className="site-footer">
        <div className="site-footer-inner">
          <span>《测控软件设计基础（C++）》闭卷复习网页 · 本地优先存储</span>
          <span>按住 Ctrl + K 可随时全局检索知识点、PPT 原题与实验</span>
        </div>
      </footer>

      <SearchModal
        open={searchOpen}
        onClose={() => setSearchOpen(false)}
        onSearch={(query) =>
          searchAllContent(query, CHAPTERS, ALL_QUESTIONS, LABS_META)
        }
      />

      <CloudSyncModal
        open={syncOpen}
        onClose={() => setSyncOpen(false)}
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
    </div>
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
