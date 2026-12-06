import { useEffect, useLayoutEffect, useRef, useState, type MouseEvent } from 'react';
import { useSegmentIndicator } from '../common/SegmentedTabs';
import { NavLink } from 'react-router-dom';
import {
  Bell,
  BellOff,
  BookOpen,
  Cloud,
  CloudOff,
  Eye,
  EyeOff,
  Moon,
  Search,
  Sun,
} from 'lucide-react';
import type { CloudSyncStatus, ThemeMode } from '../../types';
import type { TopNavPath } from '../../utils/navDirection';

interface TopNavProps {
  theme: ThemeMode;
  closedBookMode: boolean;
  soundEnabled?: boolean;
  syncStatus: CloudSyncStatus;
  mistakeCount: number;
  onToggleTheme: () => void;
  onToggleClosedBook: () => void;
  onToggleSound?: () => void;
  onOpenSearch: () => void;
  onOpenSync: () => void;
  onPrefetchSearch?: () => void;
  onPrefetchSync?: () => void;
  onNavigateTab?: (to: TopNavPath, e: MouseEvent<HTMLAnchorElement>) => void;
  onPrefetchTab?: (to: TopNavPath) => void;
}

export function TopNav({
  theme,
  closedBookMode,
  soundEnabled = true,
  syncStatus,
  mistakeCount,
  onToggleTheme,
  onToggleClosedBook,
  onToggleSound,
  onOpenSearch,
  onOpenSync,
  onPrefetchSearch,
  onPrefetchSync,
  onNavigateTab,
  onPrefetchTab,
}: TopNavProps) {
  const topbarRef = useRef<HTMLElement>(null);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    let previous: boolean | undefined;
    const syncScroll = () => {
      const next = window.scrollY > 4;
      if (next !== previous) setScrolled(next);
      previous = next;
    };
    syncScroll();
    window.addEventListener('scroll', syncScroll, { passive: true });
    return () => window.removeEventListener('scroll', syncScroll);
  }, []);
  useLayoutEffect(() => {
    const header = topbarRef.current;
    if (!header) return;
    const root = document.documentElement;
    let measuredHeight = -1;
    const measure = () => {
      const { height } = header.getBoundingClientRect();
      if (height !== measuredHeight) root.style.setProperty('--topbar-height', `${height}px`);
      measuredHeight = height;
    };
    const observer = new ResizeObserver(measure);
    observer.observe(header);
    measure();
    return () => {
      observer.disconnect();
      root.style.removeProperty('--topbar-height');
    };
  }, []);
  const navRef = useRef<HTMLElement>(null);
  useSegmentIndicator(navRef);
  const navClass = ({ isActive }: { isActive: boolean }) =>
    `nav-link ${isActive ? 'is-active' : ''}`;

  const syncLabel =
    syncStatus.state === 'syncing'
      ? '同步中'
      : syncStatus.connected
        ? '已同步'
        : syncStatus.configured
          ? '云同步'
          : '备份/同步';

  const tabBind = (to: TopNavPath) => ({
    onClick: (e: MouseEvent<HTMLAnchorElement>) => onNavigateTab?.(to, e),
    onMouseEnter: () => onPrefetchTab?.(to),
    onFocus: () => onPrefetchTab?.(to),
    onPointerDown: () => onPrefetchTab?.(to),
  });

  return (
    <header className={`topbar ${scrolled ? 'is-scrolled' : ''}`} ref={topbarRef}>
      <div className="topbar-inner">
        <NavLink to="/" className="brand-link" end {...tabBind('/')}>
          <BookOpen size={18} style={{ color: 'var(--accent)', flexShrink: 0 }} />
          <span>C++复习（测控技术与仪器）</span>
        </NavLink>

        <nav className="nav-links segmented-track" aria-label="主导航" ref={navRef}>
          <span className="segment-indicator" aria-hidden="true" />
          <NavLink to="/" end className={navClass} {...tabBind('/')}>
            课程总览
          </NavLink>
          <NavLink to="/labs" className={navClass} {...tabBind('/labs')}>
            交互实验室
          </NavLink>
          <NavLink to="/quiz" className={navClass} {...tabBind('/quiz')}>
            刷题自测
          </NavLink>
          <NavLink to="/mistakes" className={navClass} {...tabBind('/mistakes')}>
            <span>错题本</span>
            {mistakeCount > 0 && (
              <span className="tag-pill is-accent mono-num" style={{ padding: '0 7px' }}>
                {mistakeCount}
              </span>
            )}
          </NavLink>
          <NavLink to="/mock" className={navClass} {...tabBind('/mock')}>
            模拟卷
          </NavLink>
          <NavLink to="/roadmap" className={navClass} {...tabBind('/roadmap')}>
            20 天路线
          </NavLink>
        </nav>

        <div className="topbar-actions">
          <button
            type="button"
            className="icon-pill-btn"
            onClick={onOpenSearch}
            onMouseEnter={onPrefetchSearch}
            onFocus={onPrefetchSearch}
            onPointerDown={onPrefetchSearch}
            aria-label="全局搜索"
            title="全局搜索（Ctrl + K）"
          >
            <Search size={14} />
            <span className="topbar-nav-hide-md">搜索</span>
            <kbd className="kbd-hint topbar-nav-hide-md">Ctrl K</kbd>
          </button>

          <button
            type="button"
            className={`icon-pill-btn ${closedBookMode ? 'is-active' : ''}`}
            onClick={onToggleClosedBook}
            aria-pressed={closedBookMode}
            aria-label="闭卷模式"
            title="开启闭卷模式：先隐藏历史作答、代码模板与解析，先自己写完再揭晓"
          >
            {closedBookMode ? <EyeOff size={14} /> : <Eye size={14} />}
            <span className="topbar-nav-hide-sm">闭卷模式</span>
          </button>

          <button
            type="button"
            className={`icon-pill-btn ${syncStatus.connected ? 'is-active' : ''}`}
            onClick={onOpenSync}
            onMouseEnter={onPrefetchSync}
            onFocus={onPrefetchSync}
            onPointerDown={onPrefetchSync}
            aria-label={syncLabel}
            title="云同步口令与本地 JSON 备份"
          >
            {syncStatus.configured || syncStatus.connected ? (
              <Cloud size={14} />
            ) : (
              <CloudOff size={14} />
            )}
            <span className="topbar-nav-hide-md">{syncLabel}</span>
          </button>

          <button
            type="button"
            className={`icon-pill-btn icon-circle-btn ${!soundEnabled ? 'is-active' : ''}`}
            onClick={onToggleSound}
            aria-pressed={!soundEnabled}
            aria-label={!soundEnabled ? '取消静音（开启微音效）' : '静音微音效'}
            title={!soundEnabled ? '当前已静音，点击恢复微音效' : '点击静音微音效'}
          >
            {!soundEnabled ? <BellOff size={15} /> : <Bell size={15} />}
          </button>

          <button
            type="button"
            className="icon-pill-btn icon-circle-btn theme-toggle-btn"
            onClick={onToggleTheme}
            aria-label={theme === 'dark' ? '切换浅色纸感模式' : '切换夜间护眼模式'}
            title={theme === 'dark' ? '切换浅色模式' : '切换深色模式'}
          >
            {theme === 'dark' ? <Sun size={15} /> : <Moon size={15} />}
          </button>
        </div>
      </div>
    </header>
  );
}
