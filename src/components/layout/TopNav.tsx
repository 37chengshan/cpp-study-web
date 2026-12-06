import { useEffect, useLayoutEffect, useRef, useState, type MouseEvent } from 'react';
import { useSegmentIndicator } from '../common/SegmentedTabs';
import { NavLink } from 'react-router-dom';
import {
  Bell,
  BellOff,
  BookOpen,
  CalendarRange,
  ClipboardCheck,
  Cloud,
  CloudOff,
  Eye,
  EyeOff,
  FileSpreadsheet,
  FlaskConical,
  ListChecks,
  Menu,
  Moon,
  Search,
  Sun,
  X,
  type LucideIcon,
} from 'lucide-react';
import type { CloudSyncStatus, ThemeMode } from '../../types';
import type { TopNavPath } from '../../utils/navDirection';

const NAV_ITEMS: Array<{ to: TopNavPath; label: string; icon: LucideIcon }> = [
  { to: '/', label: '课程总览', icon: BookOpen },
  { to: '/labs', label: '交互实验室', icon: FlaskConical },
  { to: '/quiz', label: '刷题自测', icon: ListChecks },
  { to: '/mistakes', label: '错题本', icon: ClipboardCheck },
  { to: '/mock', label: '模拟卷', icon: FileSpreadsheet },
  { to: '/roadmap', label: '20 天路线', icon: CalendarRange },
];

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
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const menuCloseRef = useRef<HTMLButtonElement>(null);
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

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

  useEffect(() => {
    if (!menuOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    menuCloseRef.current?.focus({ preventScroll: true });
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMenuOpen(false);
        return;
      }
      if (event.key !== 'Tab') return;
      const sheet = document.getElementById('mobile-nav-sheet');
      const focusables = sheet
        ? [...sheet.querySelectorAll<HTMLElement>('a[href], button:not([disabled])')].filter(
            (element) => element.offsetParent !== null,
          )
        : [];
      if (focusables.length === 0) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    const onViewportChange = () => {
      if (window.innerWidth > 720) setMenuOpen(false);
    };
    document.addEventListener('keydown', onKeyDown);
    window.addEventListener('resize', onViewportChange, { passive: true });
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('resize', onViewportChange);
      menuButtonRef.current?.focus({ preventScroll: true });
    };
  }, [menuOpen]);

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
    <>
    <header className={`topbar ${scrolled ? 'is-scrolled' : ''}`} ref={topbarRef}>
      <div className="topbar-inner">
        <NavLink to="/" className="brand-link" end {...tabBind('/')}>
          <BookOpen size={18} style={{ color: 'var(--accent)', flexShrink: 0 }} />
          <span className="brand-title">C++复习</span>
          <span className="brand-sub">（测控技术与仪器）</span>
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
            className={`icon-pill-btn topbar-secondary-action ${closedBookMode ? 'is-active' : ''}`}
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
            className={`icon-pill-btn topbar-secondary-action ${syncStatus.connected ? 'is-active' : ''}`}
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
            className={`icon-pill-btn icon-circle-btn topbar-secondary-action ${!soundEnabled ? 'is-active' : ''}`}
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

          <button
            ref={menuButtonRef}
            type="button"
            className="icon-pill-btn icon-circle-btn mobile-nav-trigger"
            onClick={() => setMenuOpen((open) => !open)}
            aria-label={menuOpen ? '关闭导航菜单' : '打开导航菜单'}
            aria-expanded={menuOpen}
            aria-controls="mobile-nav-sheet"
          >
            {menuOpen ? <X size={16} /> : <Menu size={16} />}
          </button>
        </div>
      </div>
      <span className="topbar-scroll-rail" aria-hidden="true" />
    </header>

    <div
      className={`mobile-nav-scrim ${menuOpen ? 'is-open' : ''}`}
      onClick={() => setMenuOpen(false)}
      aria-hidden="true"
      hidden={!menuOpen}
    />
    <div
      id="mobile-nav-sheet"
      className={`mobile-nav-sheet ${menuOpen ? 'is-open' : ''}`}
      role="dialog"
      aria-modal="true"
      aria-label="站点导航与偏好设置"
      hidden={!menuOpen}
    >
      <div className="mobile-nav-head">
        <span className="mono-num">NAV · 导航</span>
        <button
          ref={menuCloseRef}
          type="button"
          className="mobile-nav-close"
          onClick={() => setMenuOpen(false)}
          aria-label="关闭导航菜单"
        >
          <X size={18} />
        </button>
      </div>

      <nav className="mobile-nav-links" aria-label="移动端主导航">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              className={({ isActive }) => `mobile-nav-link ${isActive ? 'is-active' : ''}`}
              onClick={(e) => {
                setMenuOpen(false);
                onNavigateTab?.(item.to, e);
              }}
              onPointerDown={() => onPrefetchTab?.(item.to)}
            >
              <Icon size={17} aria-hidden="true" />
              <span>{item.label}</span>
              {item.to === '/mistakes' && mistakeCount > 0 && (
                <span className="tag-pill is-accent mono-num">{mistakeCount}</span>
              )}
            </NavLink>
          );
        })}
      </nav>

      <div className="mobile-nav-secondary">
        <button
          type="button"
          onClick={() => {
            onToggleClosedBook();
            setMenuOpen(false);
          }}
          aria-pressed={closedBookMode}
        >
          {closedBookMode ? <EyeOff size={16} /> : <Eye size={16} />}
          <span>闭卷模式</span>
          <span className="mono-num">{closedBookMode ? '已开启' : '已关闭'}</span>
        </button>
        <button
          type="button"
          onClick={() => {
            onOpenSync();
            setMenuOpen(false);
          }}
        >
          {syncStatus.configured || syncStatus.connected ? <Cloud size={16} /> : <CloudOff size={16} />}
          <span>备份 / 云同步</span>
          <span className="mono-num">{syncStatus.connected ? '已连接' : '未连接'}</span>
        </button>
        <button
          type="button"
          onClick={() => {
            onToggleSound?.();
            setMenuOpen(false);
          }}
          aria-pressed={!soundEnabled}
        >
          {soundEnabled ? <Bell size={16} /> : <BellOff size={16} />}
          <span>微音效</span>
          <span className="mono-num">{soundEnabled ? '已开启' : '已静音'}</span>
        </button>
      </div>
    </div>
  </>
  );
}
