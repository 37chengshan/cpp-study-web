import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Search, X } from 'lucide-react';
import type { SearchHit } from '../../types';

interface SearchModalProps {
  open: boolean;
  onClose: () => void;
  onSearch: (query: string) => SearchHit[];
}

const SUGGESTIONS = ['深拷贝', '约瑟夫环', '虚函数表', '线程池', '三次握手', 'SQL'];

const KIND_LABEL: Record<SearchHit['kind'], string> = {
  chapter: '章节',
  section: '小节',
  question: '题库',
  lab: '实验室',
};

export function SearchModal({ open, onClose, onSearch }: SearchModalProps) {
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);
  const navigate = useNavigate();

  useEffect(() => {
    if (!open) return;
    const timer = window.setTimeout(() => {
      inputRef.current?.focus();
    }, 20);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, onClose]);

  const hits = useMemo(() => {
    const q = query.trim();
    if (!q) return [];
    return onSearch(q).slice(0, 24);
  }, [query, onSearch]);

  if (!open) return null;

  const handleSelectHit = (path: string) => {
    navigate(path);
    onClose();
  };

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="全局知识点与题库搜索"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-panel">
        <div className="modal-header">
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
            <Search size={18} style={{ color: 'var(--accent)' }} />
            <h2 style={{ fontSize: 20 }}>检索知识点、原题与实验室</h2>
          </div>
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

        <input
          ref={inputRef}
          type="search"
          className="text-input"
          style={{ width: '100%' }}
          value={query}
          placeholder="输入关键词：如 const 指针、约瑟夫环、虚析构、Sensor、三次握手..."
          onChange={(e) => setQuery(e.target.value)}
        />

        <div className="search-chips">
          <span style={{ fontSize: 12.5, color: 'var(--muted)', alignSelf: 'center' }}>
            高频考点：
          </span>
          {SUGGESTIONS.map((term) => (
            <button
              key={term}
              type="button"
              className="search-chip-btn"
              onClick={() => setQuery(term)}
            >
              {term}
            </button>
          ))}
        </div>

        <div className="search-results-list">
          {!query.trim() && (
            <p style={{ color: 'var(--muted)', fontSize: 14, margin: '8px 0 0' }}>
              可搜 12 章核心讲义、PPT 原题、模拟题、7 个交互实验室与逐行追踪器。
            </p>
          )}

          {query.trim() && hits.length === 0 && (
            <p style={{ color: 'var(--muted)', fontSize: 14, margin: '8px 0 0' }}>
              没有找到与“{query.trim()}”相关的条目，试着换一个简称（如 `vptr`、`new`、`lock_guard`）。
            </p>
          )}

          {hits.map((hit) => (
            <button
              key={`${hit.kind}-${hit.id}`}
              type="button"
              className="search-hit-item"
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
                    {hit.title}
                  </span>
                  {hit.pptRef && <span className="tag-pill">{hit.pptRef}</span>}
                </div>
                <ArrowRight size={14} style={{ color: 'var(--muted)', flexShrink: 0 }} />
              </div>

              <div style={{ fontSize: 12.5, color: 'var(--muted)' }}>
                {hit.subtitle}
              </div>
              {hit.snippet && (
                <div style={{ fontSize: 13.5, color: 'var(--ink)', opacity: 0.85, lineHeight: 1.55 }}>
                  {hit.snippet}
                </div>
              )}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
