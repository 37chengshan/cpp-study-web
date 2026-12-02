import { CheckSquare, ClipboardCheck, Square } from 'lucide-react';
import type { SelfCheckItem } from '../../types';

interface SelfChecklistCardProps {
  chapterTitle: string;
  items: SelfCheckItem[];
  doneIds: string[];
  onToggleItem: (itemId: string) => void;
}

export function SelfChecklistCard({
  chapterTitle,
  items,
  doneIds,
  onToggleItem,
}: SelfChecklistCardProps) {
  const doneSet = new Set(doneIds);
  const doneCount = items.filter((item) => doneSet.has(item.id)).length;
  const allDone = items.length > 0 && doneCount === items.length;

  return (
    <section className="checklist-card" aria-label={`${chapterTitle}闭卷自检清单`}>
      <div className="checklist-head">
        <div>
          <h3
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 8,
              fontSize: 19,
            }}
          >
            <ClipboardCheck size={18} style={{ color: 'var(--accent)' }} />
            <span>1 分钟闭卷自检清单</span>
          </h3>
          <p style={{ margin: '4px 0 0', fontSize: 13.5, color: 'var(--muted)' }}>
            学完「{chapterTitle}」后合上笔记默念下方每条，能张口写出核心代码再打勾。
          </p>
        </div>

        <span className={`tag-pill ${allDone ? 'is-success' : 'is-accent'}`}>
          {doneCount}/{items.length}
        </span>
      </div>

      <div className="checklist-items">
        {items.map((item) => {
          const checked = doneSet.has(item.id);
          return (
            <button
              key={item.id}
              type="button"
              className={`checklist-item ${checked ? 'is-checked' : ''}`}
              aria-pressed={checked}
              onClick={() => onToggleItem(item.id)}
            >
              {checked ? (
                <CheckSquare
                  size={18}
                  style={{ color: 'var(--success)', flexShrink: 0, marginTop: 2 }}
                />
              ) : (
                <Square
                  size={18}
                  style={{ color: 'var(--muted)', flexShrink: 0, marginTop: 2 }}
                />
              )}
              <div>
                <div style={{ fontSize: 15, color: 'var(--ink)', lineHeight: 1.55 }}>
                  {item.statement}
                </div>
                <span className="checklist-tip">闭卷要点：{item.examTip}</span>
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
}
