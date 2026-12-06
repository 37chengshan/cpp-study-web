import {
  useEffect, useMemo, useRef, useState,
  type KeyboardEvent, type MutableRefObject, type ReactNode,
} from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, CornerDownLeft, Search, X } from 'lucide-react';
import { searchTerms } from '../../engine/quiz';
import type { SearchHit } from '../../types';
import { useAnimatedModal } from './useAnimatedModal';

interface SearchModalProps {
  open: boolean;
  onClose: () => void;
  onExited: () => void;
  draft: MutableRefObject<string>;
}

const SUGGESTIONS = ['深拷贝', '约瑟夫环', '虚函数表', '线程池', '三次握手', 'SQL'];

const KIND_LABEL: Record<SearchHit['kind'], string> = {
  chapter: '章节',
  section: '小节',
  question: '题库',
  lab: '实验室',
};

type SearchContent = (query: string) => SearchHit[];
let cachedSearch: SearchContent | undefined;

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function highlightMatch(text: string, terms: readonly string[]): ReactNode {
  if (!text || terms.length === 0) return text;
  const valid = terms.filter((t) => t.length > 0).sort((a, b) => b.length - a.length);
  if (valid.length === 0) return text;
  const pattern = new RegExp(`(${valid.map(escapeRegExp).join('|')})`, 'gi');
  const parts = text.split(pattern);
  if (parts.length <= 1) return text;
  return parts.map((part, idx) =>
    idx % 2 === 1 ? (
      <mark key={idx} className="search-mark">
        {part}
      </mark>
    ) : (
      part
    ),
  );
}

export function SearchModal({ open, onClose, onExited, draft }: SearchModalProps) {
  const [query, setQuery] = useState(draft.current);
  const [search, setSearch] = useState(() => cachedSearch);
  const [loadFailed, setLoadFailed] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const listRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();
  const { rendered, dialogProps, panelRef } = useAnimatedModal(open, onClose);

  useEffect(() => {
    if (!rendered) onExited();
  }, [rendered, onExited]);

  useEffect(() => {
    if (!open || search) return;
    let active = true;
    void import('../../data/searchContent').then(({ searchCourseContent }) => {
      cachedSearch = searchCourseContent;
      if (active) setSearch(() => searchCourseContent);
    }, () => {
      if (active) setLoadFailed(true);
    });
    return () => { active = false; };
  }, [open, search]);

  const updateQuery = (value: string) => {
    draft.current = value;
    setQuery(value);
    setActiveIndex(0);
  };

  const term = query.trim();
  const terms = useMemo(() => searchTerms(term), [term]);
  const allHits = useMemo(() => (term && search ? search(term) : []), [term, search]);
  const hits = useMemo(() => allHits.slice(0, 24), [allHits]);
  const safeActiveIndex = hits.length > 0 ? Math.min(activeIndex, hits.length - 1) : -1;

  useEffect(() => {
    if (safeActiveIndex < 0) return;
    const item = listRef.current?.querySelector<HTMLElement>(`[data-hit-idx="${safeActiveIndex}"]`);
    item?.scrollIntoView?.({ block: 'nearest' });
  }, [safeActiveIndex]);

  if (!rendered) return null;

  const handleSelectHit = (path: string) => {
    navigate(path);
    onClose();
  };

  const handleInputKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (hits.length === 0) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((prev) => (prev + 1) % hits.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((prev) => (prev - 1 + hits.length) % hits.length);
    } else if (e.key === 'Enter' && safeActiveIndex >= 0) {
      e.preventDefault();
      handleSelectHit(hits[safeActiveIndex].path);
    }
  };

  return (
    <dialog
      className="modal-backdrop"
      aria-label="全局知识点与题库搜索"
      {...dialogProps}
    >
      <div ref={panelRef} className="modal-panel">
        <div className="modal-header">
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
            <Search size={18} style={{ color: 'var(--accent)' }} />
            <h2 style={{ fontSize: 20 }}>检索知识点、原题与实验室</h2>
          </div>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
            <kbd className="kbd-hint" aria-hidden="true">Esc</kbd>
            <button
              type="button"
              className="btn-ghost"
              style={{ minHeight: 32, padding: '4px 10px' }}
              onClick={onClose}
              aria-label="关闭搜索"
            >
              <X size={16} />
            </button>
          </div>
        </div>

        <input
          data-modal-initial-focus
          aria-label="搜索关键词"
          type="search"
          className="text-input"
          style={{ width: '100%' }}
          value={query}
          placeholder="输入关键词：如 const 指针、约瑟夫环、虚析构、Sensor、三次握手..."
          onChange={(e) => updateQuery(e.target.value)}
          onKeyDown={handleInputKeyDown}
        />

        <div className="search-chips">
          <span style={{ fontSize: 12.5, color: 'var(--muted)', alignSelf: 'center' }}>
            高频考点：
          </span>
          {SUGGESTIONS.map((chip) => (
            <button
              key={chip}
              type="button"
              className={`search-chip-btn ${term === chip ? 'is-active' : ''}`}
              onClick={() => updateQuery(chip)}
            >
              {chip}
            </button>
          ))}
        </div>

        {term && search && hits.length > 0 && (
          <div className="search-meta-bar mono-num">
            <span>
              命中 <strong>{allHits.length}</strong> 条{allHits.length > hits.length ? `（展示前 ${hits.length} 条）` : ''}
            </span>
            <span className="search-kbd-guide">
              <kbd className="kbd-hint">↑↓</kbd> 切换
              <kbd className="kbd-hint"><CornerDownLeft size={10} /></kbd> 直达
            </span>
          </div>
        )}

        <div className="search-results-list" ref={listRef} role="listbox" aria-label="搜索结果">
          {!term && (
            <p style={{ color: 'var(--muted)', fontSize: 14, margin: '8px 0 0' }}>
              可搜 12 章核心讲义、PPT 原题、模拟题、7 个交互实验室与逐行追踪器。
            </p>
          )}

          {term && !search && (
            <p role="status" style={{ color: 'var(--muted)', fontSize: 14, margin: '8px 0 0' }}>
              {loadFailed ? '搜索内容加载失败，请关闭后重试。' : '正在加载搜索内容...'}
            </p>
          )}

          {term && search && hits.length === 0 && (
            <p style={{ color: 'var(--muted)', fontSize: 14, margin: '8px 0 0' }}>
              没有找到与“{term}”相关的条目，试着换一个简称（如 `vptr`、`new`、`lock_guard`）。
            </p>
          )}

          {hits.map((hit, idx) => {
            const isHighlighted = idx === safeActiveIndex;
            return (
              <button
                key={`${hit.kind}-${hit.id}`}
                type="button"
                role="option"
                aria-selected={isHighlighted}
                data-hit-idx={idx}
                className={`search-hit-item ${isHighlighted ? 'is-highlighted' : ''}`}
                onMouseEnter={() => setActiveIndex(idx)}
                onClick={() => handleSelectHit(hit.path)}
              >
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 8,
                    width: '100%',
                  }}
                >
                  <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    <span
                      className={`tag-pill ${hit.kind === 'lab' ? 'is-accent' : ''}`}
                    >
                      {KIND_LABEL[hit.kind]}
                    </span>
                    <span style={{ fontWeight: 500, fontSize: 15, color: 'var(--ink)' }}>
                      {highlightMatch(hit.title, terms)}
                    </span>
                    {hit.pptRef && <span className="tag-pill">{hit.pptRef}</span>}
                  </div>
                  <ArrowRight size={14} className="search-hit-arrow" style={{ flexShrink: 0 }} />
                </div>

                <div style={{ fontSize: 12.5, color: 'var(--muted)' }}>
                  {hit.subtitle}
                </div>
                {hit.snippet && (
                  <div style={{ fontSize: 13.5, color: 'var(--ink)', opacity: 0.85, lineHeight: 1.55 }}>
                    {highlightMatch(hit.snippet, terms)}
                  </div>
                )}
              </button>
            );
          })}
        </div>
      </div>
    </dialog>
  );
}
