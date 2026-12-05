import { LabFlight, LabMorphLink, useLabMotion } from './LabMotion';
import { SegmentedTabs } from '../common/SegmentedTabs';
import { useEffect, useMemo, useState } from 'react';
import {
  Play,
  Pause,
  SkipBack,
  SkipForward,
  RotateCcw,
  AlertTriangle,
  CheckCircle2,
} from 'lucide-react';

type ListMode = 'singly' | 'josephus';
type SinglyAction =
  | 'idle'
  | 'insert-head-step1'
  | 'insert-head-done'
  | 'insert-after-step1'
  | 'insert-after-done'
  | 'insert-before-step1'
  | 'insert-before-done'
  | 'wrong-order'
  | 'delete-mid-step1'
  | 'delete-mid-done';

interface JosephusFrame {
  alive: number[];
  p: number;
  q: number;
  countNum: number;
  justRemoved?: number;
  outOrder: number[];
  note: string;
}

function buildJosephusFrames(n: number, startI: number, d: number): JosephusFrame[] {
  const frames: JosephusFrame[] = [];
  const ring = Array.from({ length: n }, (_, idx) => idx + 1);
  const startIdx = Math.min(Math.max(startI - 1, 0), ring.length - 1);
  let pIdx = startIdx;
  let qIdx = (pIdx - 1 + ring.length) % ring.length;
  const outOrder: number[] = [];

  frames.push({
    alive: [...ring],
    p: ring[pIdx],
    q: ring[qIdx],
    countNum: 0,
    outOrder: [],
    note: `初始成环（n=${n}, 起点=${startI}, 间隔 d=${d}）：p 指向 ${ring[pIdx]}，前驱影卫 q 指向 ${ring[qIdx]}。`,
  });

  while (ring.length > 1) {
    for (let k = 1; k <= d; k++) {
      if (k > 1) {
        qIdx = pIdx;
        pIdx = (pIdx + 1) % ring.length;
      }
      frames.push({
        alive: [...ring],
        p: ring[pIdx],
        q: ring[qIdx],
        countNum: k,
        outOrder: [...outOrder],
        note:
          k === d
            ? `节点 ${ring[pIdx]} 报数到 ${k}（命中 d=${d}）！准备执行 q->next = p->next 并 delete p。`
            : `节点 ${ring[pIdx]} 报数 ${k}，q 与 p 同步向前滑动一步。`,
      });
    }

    const removed = ring[pIdx];
    outOrder.push(removed);
    ring.splice(pIdx, 1);
    if (pIdx >= ring.length) pIdx = 0;
    qIdx = (pIdx - 1 + ring.length) % ring.length;

    frames.push({
      alive: [...ring],
      p: ring[pIdx],
      q: ring[qIdx],
      countNum: 0,
      justRemoved: removed,
      outOrder: [...outOrder],
      note: `节点 ${removed} 出列！q(${ring[qIdx]})->next 直连 p(${ring[pIdx]})，下一轮从 ${ring[pIdx]} 重新报 1。`,
    });
  }

  outOrder.push(ring[0]);
  frames.push({
    alive: [...ring],
    p: ring[0],
    q: ring[0],
    countNum: 1,
    justRemoved: ring[0],
    outOrder: [...outOrder],
    note: `环中仅剩最后 1 个节点 ${ring[0]}（p == p->next），跳出主循环输出并 delete！完整出列序列：${outOrder.join(' -> ')}`,
  });

  return frames;
}

const SINGLY_NOTES: Record<
  SinglyAction,
  { text: string; tone: 'neutral' | 'ok' | 'err' }
> = {
  idle: {
    text: '初始单链表：head -> [10] -> [30] -> NULL。下方可按步切换演示头插、后插、前插、删除与写反顺序断链事故。',
    tone: 'neutral',
  },
  'insert-head-step1': {
    text: '头插第 1 步（s->next = head;）：让待插表头结点 s[05] 的 next 先抓住原头结点 [10]，防止后续链脱手！',
    tone: 'ok',
  },
  'insert-head-done': {
    text: '头插第 2 步（head = s;）：把头指针 head 移到新结点 [05]，链表完成成为 head -> [05] -> [10] -> [30] -> NULL。',
    tone: 'ok',
  },
  'insert-after-step1': {
    text: '后插第 1 步（s->next = p->next;）：p 指向 [10]，先让新结点 s[20] 抓住原后继 [30]，保住后续节点不断链！',
    tone: 'ok',
  },
  'insert-after-done': {
    text: '后插第 2 步（p->next = s;）：断开旧线改连 [20]，链表平稳升级为 [10] -> [20] -> [30] -> NULL。',
    tone: 'ok',
  },
  'insert-before-step1': {
    text: '前插第 1 步（s->next = p;）：要在目标 p[30] 之前插入 s[20] 且有前驱 q[10]，先让 s->next 指向目标结点 p[30]。',
    tone: 'ok',
  },
  'insert-before-done': {
    text: '前插第 2 步（q->next = s;）：改写前驱 q 的 next 指向新结点 [20]，连成 q[10] -> s[20] -> p[30] -> NULL。',
    tone: 'ok',
  },
  'wrong-order': {
    text: '致命反序（先写 p->next = s; 再写 s->next = p->next;）：p->next 已被改成 s，s->next 指向了自己形成死循环，原后继 [30] 永久失联泄漏！',
    tone: 'err',
  },
  'delete-mid-step1': {
    text: '删除结点第 1 步（q->next = p->next;）：先让前驱 q[10] 绕过待删结点 p[20] 直连 [30]，确保后继不失联再释放内存。',
    tone: 'ok',
  },
  'delete-mid-done': {
    text: '删除结点第 2 步（delete p;）：安全销毁已摘除的 p[20]，链条保持 [10] -> [30] -> NULL 完整连通，无悬垂泄漏。',
    tone: 'ok',
  },
};

export function LinkedListJosephusLab() {
  const [mode, setMode] = useState<ListMode>('singly');
  const [singlyAction, setSinglyAction] = useState<SinglyAction>('idle');

  const [n, setN] = useState(8);
  const [startI, setStartI] = useState(1);
  const [d, setD] = useState(3);
  const [jStep, setJStep] = useState(0);
  const [playing, setPlaying] = useState(false);

  const jFrames = useMemo(
    () => buildJosephusFrames(n, startI, d),
    [n, startI, d]
  );
  const currentJ = jFrames[Math.min(jStep, jFrames.length - 1)];

  useEffect(() => {
    if (mode !== 'josephus' || !playing) return;
    if (jStep >= jFrames.length - 1) {
      setPlaying(false);
      return;
    }
    const timer = window.setTimeout(
      () => setJStep((s) => Math.min(jFrames.length - 1, s + 1)),
      650
    );
    return () => window.clearTimeout(timer);
  }, [mode, playing, jStep, jFrames.length]);

  const isHeadMode = singlyAction.startsWith('insert-head');
  const isBeforeMode = singlyAction.startsWith('insert-before');
  const isDeleteMode = singlyAction.startsWith('delete');
  const midInsertedInRow =
    singlyAction === 'insert-after-done' ||
    singlyAction === 'insert-before-done' ||
    isDeleteMode;

  const motion = useLabMotion(`${mode}:${singlyAction}:${n}:${jStep}`, mode === 'singly' && singlyAction === 'wrong-order');

  return (
    <div className="lab-frame" ref={motion}>
      <div className="lab-header">
        <div>
          <h3 className="lab-title">单链表指针重连 & 约瑟夫环循环链表实验室</h3>
          <p className="lab-subtitle">
            覆盖第 4 章大题：头插/后插/前插/删除四类重连顺序，以及 Jonse 环报数出列全过程
          </p>
        </div>
        <SegmentedTabs style={{ marginBottom: 0 }}>
          <button
            type="button"
            className={`lab-tab-btn ${mode === 'singly' ? 'is-active' : ''}`}
            onClick={() => {
              setPlaying(false);
              setMode('singly');
            }}
          >
            1. 单链表增删重连
          </button>
          <button
            type="button"
            className={`lab-tab-btn ${mode === 'josephus' ? 'is-active' : ''}`}
            onClick={() => setMode('josephus')}
          >
            2. 约瑟夫环 (Jonse)
          </button>
        </SegmentedTabs>
      </div>

      {mode === 'singly' ? (
        <>
          <div className="lab-controls">
            <button
              type="button"
              className={`lab-ctrl-btn ${singlyAction === 'insert-head-step1' ? 'is-accent' : singlyAction === 'insert-head-done' ? 'is-completed' : ''}`}
              aria-pressed={singlyAction === 'insert-head-step1'}
              onClick={() => setSinglyAction('insert-head-step1')}
            >
              头插① s-&gt;next = head
            </button>
            <button
              type="button"
              className={`lab-ctrl-btn ${singlyAction === 'insert-head-done' ? 'is-accent' : ''}`}
              aria-pressed={singlyAction === 'insert-head-done'}
              onClick={() => setSinglyAction('insert-head-done')}
            >
              头插② head = s
            </button>
            <button
              type="button"
              className={`lab-ctrl-btn ${singlyAction === 'insert-after-step1' ? 'is-accent' : singlyAction === 'insert-after-done' ? 'is-completed' : ''}`}
              aria-pressed={singlyAction === 'insert-after-step1'}
              onClick={() => setSinglyAction('insert-after-step1')}
            >
              后插① s-&gt;next = p-&gt;next
            </button>
            <button
              type="button"
              className={`lab-ctrl-btn ${singlyAction === 'insert-after-done' ? 'is-accent' : ''}`}
              aria-pressed={singlyAction === 'insert-after-done'}
              onClick={() => setSinglyAction('insert-after-done')}
            >
              后插② p-&gt;next = s
            </button>
            <button
              type="button"
              className={`lab-ctrl-btn ${singlyAction === 'insert-before-step1' ? 'is-accent' : singlyAction === 'insert-before-done' ? 'is-completed' : ''}`}
              aria-pressed={singlyAction === 'insert-before-step1'}
              onClick={() => setSinglyAction('insert-before-step1')}
            >
              前插① s-&gt;next = p
            </button>
            <button
              type="button"
              className={`lab-ctrl-btn ${singlyAction === 'insert-before-done' ? 'is-accent' : ''}`}
              aria-pressed={singlyAction === 'insert-before-done'}
              onClick={() => setSinglyAction('insert-before-done')}
            >
              前插② q-&gt;next = s
            </button>
            <button
              type="button"
              className={`lab-ctrl-btn ${singlyAction === 'delete-mid-step1' ? 'is-accent' : singlyAction === 'delete-mid-done' ? 'is-completed' : ''}`}
              aria-pressed={singlyAction === 'delete-mid-step1'}
              onClick={() => setSinglyAction('delete-mid-step1')}
            >
              删除① q-&gt;next = p-&gt;next
            </button>
            <button
              type="button"
              className={`lab-ctrl-btn ${singlyAction === 'delete-mid-done' ? 'is-accent' : ''}`}
              aria-pressed={singlyAction === 'delete-mid-done'}
              onClick={() => setSinglyAction('delete-mid-done')}
            >
              删除② delete p
            </button>
            <button
              type="button"
              className={`lab-ctrl-btn ${singlyAction === 'wrong-order' ? 'is-accent' : ''}`}
              aria-pressed={singlyAction === 'wrong-order'}
              onClick={() => setSinglyAction('wrong-order')}
            >
              写反顺序灾难
            </button>
            <button
              type="button"
              className={`lab-ctrl-btn ${singlyAction === 'idle' ? 'is-accent' : ''}`}
              aria-pressed={singlyAction === 'idle'}
              onClick={() => setSinglyAction('idle')}
            >
              <RotateCcw size={14} /> 重置
            </button>
          </div>

          <div className="lab-canvas">
            <svg
              viewBox="0 0 640 230"
              className="lab-svg"
              role="img"
              aria-label="单链表头插、后插、前插、删除重连示意图"
            >
              <defs>
                <marker
                  id="ll-arrow-ink"
                  viewBox="0 0 10 10"
                  refX="8"
                  refY="5"
                  markerWidth="6"
                  markerHeight="6"
                  orient="auto-start-reverse"
                >
                  <path d="M 0 1 L 8 5 L 0 9 z" fill="var(--ink)" />
                </marker>
                <marker
                  id="ll-arrow-accent"
                  viewBox="0 0 10 10"
                  refX="8"
                  refY="5"
                  markerWidth="6"
                  markerHeight="6"
                  orient="auto-start-reverse"
                >
                  <path d="M 0 1 L 8 5 L 0 9 z" fill="var(--accent)" />
                </marker>
                <marker
                  id="ll-arrow-danger"
                  viewBox="0 0 10 10"
                  refX="8"
                  refY="5"
                  markerWidth="6"
                  markerHeight="6"
                  orient="auto-start-reverse"
                >
                  <path d="M 0 1 L 8 5 L 0 9 z" fill="var(--danger)" />
                </marker>
              </defs>

              {isHeadMode ? (
                <>
                  {/* New head node [05] */}
                  <g data-lab-object="list-new" data-lab-arc="">
                  <rect
                    x="34"
                    y={singlyAction === 'insert-head-done' ? 42 : 142}
                    width="126"
                    height="58"
                    rx="8"
                    fill="var(--accent-tint)"
                    stroke="var(--accent)"
                    strokeWidth="1.8"
                  />
                  <line
                    x1="110"
                    y1={singlyAction === 'insert-head-done' ? 42 : 142}
                    x2="110"
                    y2={singlyAction === 'insert-head-done' ? 100 : 200}
                    stroke="var(--line-strong)"
                  />
                  <text
                    x="72"
                    y={singlyAction === 'insert-head-done' ? 76 : 176}
                    textAnchor="middle"
                    fontSize="18"
                    fontFamily="var(--mono)"
                    fontWeight="500"
                    fill="var(--ink)"
                  >
                    05
                  </text>
                  <text
                    x="135"
                    y={singlyAction === 'insert-head-done' ? 76 : 176}
                    textAnchor="middle"
                    fontSize="11.5"
                    fontFamily="var(--mono)"
                    fill="var(--muted)"
                  >
                    next
                  </text>
                  <text
                    x="97"
                    y={singlyAction === 'insert-head-done' ? 28 : 216}
                    textAnchor="middle"
                    fontSize="12"
                    fontFamily="var(--mono)"
                    fill="var(--accent)"
                  >
                    {singlyAction === 'insert-head-done'
                      ? 'head (新表头 s)'
                      : 's (待插表头)'}
                  </text>

                  </g>

                  {/* Node [10] */}
                  <rect
                    x="248"
                    y="42"
                    width="126"
                    height="58"
                    rx="8"
                    fill="var(--bg)"
                    stroke="var(--ink)"
                    strokeWidth="1.6"
                  />
                  <line x1="324" y1="42" x2="324" y2="100" stroke="var(--line-strong)" />
                  <text x="286" y="76" textAnchor="middle" fontSize="18" fontFamily="var(--mono)" fontWeight="500" fill="var(--ink)">
                    10
                  </text>
                  <text x="349" y="76" textAnchor="middle" fontSize="11.5" fontFamily="var(--mono)" fill="var(--muted)">
                    next
                  </text>
                  <text x="311" y="28" textAnchor="middle" fontSize="12" fontFamily="var(--mono)" fill="var(--ink)">
                    {singlyAction === 'insert-head-step1' ? 'head (原表头)' : '原 [10]'}
                  </text>

                  {/* Node [30] */}
                  <rect
                    x="462"
                    y="42"
                    width="136"
                    height="58"
                    rx="8"
                    fill="var(--bg)"
                    stroke="var(--ink)"
                    strokeWidth="1.6"
                  />
                  <line x1="538" y1="42" x2="538" y2="100" stroke="var(--line-strong)" />
                  <text x="500" y="76" textAnchor="middle" fontSize="18" fontFamily="var(--mono)" fontWeight="500" fill="var(--ink)">
                    30
                  </text>
                  <text x="568" y="76" textAnchor="middle" fontSize="11.5" fontFamily="var(--mono)" fill="var(--muted)">
                    NULL
                  </text>

                  {/* Links */}
                  <path data-lab-link d="M 374 71 L 456 71" fill="none" stroke="var(--ink)" strokeWidth="2" markerEnd="url(#ll-arrow-ink)" />
                  <LabMorphLink d={singlyAction === 'insert-head-step1' ? 'M 160 171 C 210 171, 200 78, 242 78' : 'M 160 71 C 188 71, 214 71, 242 71'} fill="none" stroke="var(--accent)" strokeWidth="2.2" markerEnd="url(#ll-arrow-accent)" />
                  <LabFlight route={singlyAction === 'insert-head-step1' ? 'M 160 171 C 210 171, 200 78, 242 78' : 'M 160 71 C 188 71, 214 71, 242 71'} animationKey={singlyAction}><circle r="3.5" fill="var(--accent)" /></LabFlight>
                </>
              ) : (
                <>
                  {/* Node [10] */}
                  <rect x="34" y="42" width="126" height="58" rx="8" fill="var(--bg)" stroke="var(--ink)" strokeWidth="1.6" />
                  <line x1="110" y1="42" x2="110" y2="100" stroke="var(--line-strong)" />
                  <text x="72" y="76" textAnchor="middle" fontSize="18" fontFamily="var(--mono)" fontWeight="500" fill="var(--ink)">
                    10
                  </text>
                  <text x="135" y="76" textAnchor="middle" fontSize="11.5" fontFamily="var(--mono)" fill="var(--muted)">
                    next
                  </text>
                  <text x="97" y="28" textAnchor="middle" fontSize="12" fontFamily="var(--mono)" fill="var(--accent)">
                    {isDeleteMode || isBeforeMode ? 'q (前驱)' : 'head / p'}
                  </text>

                  {/* Node [20] */}
                  {singlyAction !== 'delete-mid-done' && (
                    <g data-lab-object="list-middle" data-lab-arc="">
                      <rect
                        x="248"
                        y={midInsertedInRow ? 42 : 140}
                        width="126"
                        height="58"
                        rx="8"
                        fill={
                          singlyAction === 'wrong-order'
                            ? 'var(--danger-bg)'
                            : 'var(--accent-tint)'
                        }
                        stroke={
                          singlyAction === 'wrong-order'
                            ? 'var(--danger)'
                            : 'var(--accent)'
                        }
                        strokeWidth="1.8"
                      />
                      <line
                        x1="324"
                        y1={midInsertedInRow ? 42 : 140}
                        x2="324"
                        y2={midInsertedInRow ? 100 : 198}
                        stroke="var(--line-strong)"
                      />
                      <text
                        x="286"
                        y={midInsertedInRow ? 76 : 174}
                        textAnchor="middle"
                        fontSize="18"
                        fontFamily="var(--mono)"
                        fontWeight="500"
                        fill="var(--ink)"
                      >
                        20
                      </text>
                      <text
                        x="349"
                        y={midInsertedInRow ? 76 : 174}
                        textAnchor="middle"
                        fontSize="11.5"
                        fontFamily="var(--mono)"
                        fill="var(--muted)"
                      >
                        next
                      </text>
                      <text
                        x="311"
                        y={midInsertedInRow ? 28 : 216}
                        textAnchor="middle"
                        fontSize="12"
                        fontFamily="var(--mono)"
                        fill="var(--accent)"
                      >
                        {isDeleteMode ? 'p (待删结点)' : 's (新结点)'}
                      </text>
                    </g>
                  )}

                  {/* Node [30] */}
                  <g data-lab-detached={singlyAction === 'wrong-order' ? '' : undefined}>
                  <rect
                    x="462"
                    y="42"
                    width="136"
                    height="58"
                    rx="8"
                    fill={singlyAction === 'wrong-order' ? 'var(--danger-bg)' : 'var(--bg)'}
                    stroke={singlyAction === 'wrong-order' ? 'var(--danger)' : 'var(--ink)'}
                    strokeDasharray={singlyAction === 'wrong-order' ? '5 4' : undefined}
                    strokeWidth="1.6"
                  />
                  <line x1="538" y1="42" x2="538" y2="100" stroke="var(--line-strong)" />
                  <text x="500" y="76" textAnchor="middle" fontSize="18" fontFamily="var(--mono)" fontWeight="500" fill="var(--ink)">
                    30
                  </text>
                  <text x="568" y="76" textAnchor="middle" fontSize="11.5" fontFamily="var(--mono)" fill="var(--muted)">
                    NULL
                  </text>
                  {isBeforeMode && (
                    <text x="530" y="28" textAnchor="middle" fontSize="12" fontFamily="var(--mono)" fill="var(--accent)">
                      p (目标结点)
                    </text>
                  )}
                  {singlyAction === 'wrong-order' && (
                    <text x="530" y="28" textAnchor="middle" fontSize="12" fontWeight="500" fill="var(--danger)">
                      失联泄漏!
                    </text>
                  )}
                  </g>

                  {/* Links by action */}
                  {(singlyAction === 'idle' ||
                    singlyAction === 'insert-after-step1' ||
                    singlyAction === 'insert-before-step1') && (
                    <path data-lab-link d="M 160 71 L 456 71" fill="none" stroke="var(--ink)" strokeWidth="2" markerEnd="url(#ll-arrow-ink)" />
                  )}
                  {(singlyAction === 'insert-after-step1' ||
                    singlyAction === 'insert-before-step1') && (
                    <path data-lab-link d="M 374 169 C 425 169, 420 84, 456 84" fill="none" stroke="var(--accent)" strokeWidth="2.2" markerEnd="url(#ll-arrow-accent)" />
                  )}
                  {(singlyAction === 'insert-after-done' ||
                    singlyAction === 'insert-before-done') && (
                    <>
                      <path data-lab-link d="M 160 71 L 242 71" fill="none" stroke="var(--accent)" strokeWidth="2.2" markerEnd="url(#ll-arrow-accent)" />
                      <path data-lab-link d="M 374 71 L 456 71" fill="none" stroke="var(--accent)" strokeWidth="2.2" markerEnd="url(#ll-arrow-accent)" />
                    </>
                  )}
                  {singlyAction === 'wrong-order' && (
                    <>
                      <path data-lab-link d="M 160 71 C 210 71, 200 169, 242 169" fill="none" stroke="var(--danger)" strokeWidth="2.2" markerEnd="url(#ll-arrow-danger)" />
                      <path data-lab-link d="M 374 169 C 415 169, 415 120, 311 136" fill="none" stroke="var(--danger)" strokeWidth="2.2" markerEnd="url(#ll-arrow-danger)" />
                    </>
                  )}
                  {(singlyAction === 'delete-mid-step1' ||
                    singlyAction === 'delete-mid-done') && (
                    <path data-lab-link d="M 160 71 C 235 16, 385 16, 456 71" fill="none" stroke="var(--accent)" strokeWidth="2.2" markerEnd="url(#ll-arrow-accent)" />
                  )}
                </>
              )}
            </svg>
          </div>

          <div
            className={`lab-caption ${
              SINGLY_NOTES[singlyAction].tone === 'ok'
                ? 'is-ok'
                : SINGLY_NOTES[singlyAction].tone === 'err'
                  ? 'is-err'
                  : ''
            }`}
          >
            {SINGLY_NOTES[singlyAction].tone === 'err' && (
              <AlertTriangle size={15} style={{ verticalAlign: 'text-bottom', marginRight: 6 }} />
            )}
            {SINGLY_NOTES[singlyAction].tone === 'ok' && (
              <CheckCircle2 size={15} style={{ verticalAlign: 'text-bottom', marginRight: 6 }} />
            )}
            {SINGLY_NOTES[singlyAction].text}
          </div>
        </>
      ) : (
        <>
          <div className="lab-controls">
            <div className="lab-param-group">
              <span>人数 n:</span>
              <select
                value={n}
                onChange={(e) => {
                  setPlaying(false);
                  setN(Number(e.target.value));
                  setJStep(0);
                }}
              >
                {[5, 6, 7, 8, 9, 10].map((v) => (
                  <option key={v} value={v}>
                    {v}
                  </option>
                ))}
              </select>
            </div>
            <div className="lab-param-group">
              <span>起点 i:</span>
              <select
                value={startI}
                onChange={(e) => {
                  setPlaying(false);
                  setStartI(Number(e.target.value));
                  setJStep(0);
                }}
              >
                {Array.from({ length: n }, (_, k) => k + 1).map((v) => (
                  <option key={v} value={v}>
                    {v}
                  </option>
                ))}
              </select>
            </div>
            <div className="lab-param-group">
              <span>间隔 d:</span>
              <select
                value={d}
                onChange={(e) => {
                  setPlaying(false);
                  setD(Number(e.target.value));
                  setJStep(0);
                }}
              >
                {[2, 3, 4, 5].map((v) => (
                  <option key={v} value={v}>
                    {v}
                  </option>
                ))}
              </select>
            </div>
            <button
              type="button"
              className="lab-ctrl-btn is-accent"
              onClick={() => {
                if (jStep >= jFrames.length - 1) setJStep(0);
                setPlaying((p) => !p);
              }}
            >
              {playing ? <Pause size={14} /> : <Play size={14} />}
              {playing ? '暂停' : jStep >= jFrames.length - 1 ? '重播' : '自动报数'}
            </button>
            <button
              type="button"
              className="lab-ctrl-btn"
              aria-label="上一帧"
              title="上一帧"
              disabled={jStep === 0}
              onClick={() => {
                setPlaying(false);
                setJStep((s) => Math.max(0, s - 1));
              }}
            >
              <SkipBack size={14} />
            </button>
            <button
              type="button"
              className="lab-ctrl-btn"
              aria-label="下一帧"
              title="下一帧"
              disabled={jStep >= jFrames.length - 1}
              onClick={() => {
                setPlaying(false);
                setJStep((s) => Math.min(jFrames.length - 1, s + 1));
              }}
            >
              <SkipForward size={14} />
            </button>
            <button
              type="button"
              className="lab-ctrl-btn"
              aria-label="重置约瑟夫环"
              title="重置约瑟夫环"
              onClick={() => {
                setPlaying(false);
                setJStep(0);
              }}
            >
              <RotateCcw size={14} />
            </button>
          </div>

          <div className="lab-canvas">
            <svg viewBox="0 0 640 270" className="lab-svg" role="img" aria-label="约瑟夫环循环链表">
              <circle
                cx="230"
                cy="135"
                r="96"
                fill="none"
                stroke="var(--line)"
                strokeWidth="2"
                strokeDasharray="5 5"
              />
              {Array.from({ length: n }, (_, idx) => idx + 1).map((code) => {
                const angle = ((code - 1) / n) * Math.PI * 2 - Math.PI / 2;
                const cx = 230 + Math.cos(angle) * 96;
                const cy = 135 + Math.sin(angle) * 96;
                const isAlive = currentJ.alive.includes(code);
                const isP = currentJ.p === code;
                const isQ = currentJ.q === code && currentJ.p !== code;
                return (
                  <g key={code} data-lab-object={`ring-${code}`} opacity={isAlive ? 1 : 0.22}>
                    <circle
                      cx={cx}
                      cy={cy}
                      r={20}
                      fill={isP ? 'var(--accent)' : isQ ? 'var(--warn-bg)' : 'var(--bg)'}
                      stroke={isP ? 'var(--accent)' : isQ ? 'var(--warn)' : 'var(--ink)'}
                      strokeWidth={isP || isQ ? '2.2' : '1.4'}
                    />
                    <text
                      x={cx}
                      y={cy + 5}
                      textAnchor="middle"
                      fontSize="14"
                      fontFamily="var(--mono)"
                      fontWeight="500"
                      fill={isP ? 'var(--bg)' : 'var(--ink)'}
                    >
                      {code}
                    </text>
                  </g>
                );
              })}

              {(['p', 'q'] as const).map((pointer) => {
                const code = currentJ[pointer];
                if (!code || (pointer === 'q' && code === currentJ.p)) return null;
                const coords = (node: number) => {
                  const angle = ((node - 1) / n) * Math.PI * 2 - Math.PI / 2;
                  return [230 + Math.cos(angle) * 124, 135 + Math.sin(angle) * 116] as const;
                };
                const [x, y] = coords(code);
                const previous = jFrames[Math.max(jStep - 1, 0)][pointer];
                const [fromX, fromY] = coords(previous || code);
                const delta = (code - (previous || code) + n) % n;
                const route = `M ${fromX} ${fromY} A 124 116 0 ${delta > n / 2 ? 1 : 0} 1 ${x} ${y}`;
                return (
                  <g key={pointer}>
                    <text x={x} y={y + 4} textAnchor="middle" fontSize="11" fontFamily="var(--mono)" fill={pointer === 'p' ? 'var(--accent)' : 'var(--warn)'}>
                      {pointer === 'p' && currentJ.countNum > 0 ? `p(${currentJ.countNum})` : pointer}
                    </text>
                    {previous !== code && <LabFlight route={route} animationKey={jStep} duration={0.42}><circle r="9" fill={pointer === 'p' ? 'var(--accent)' : 'var(--warn)'} /><text y="3" textAnchor="middle" fontSize="10" fontFamily="var(--mono)" fill="var(--bg)">{pointer}</text></LabFlight>}
                  </g>
                );
              })}
              <rect x="380" y="34" width="234" height="202" rx="10" fill="var(--bg)" stroke="var(--line)" />
              <text x="398" y="60" fontSize="13" fontWeight="500" fill="var(--ink)">
                已出列序列 (delete p)
              </text>
              <text x="398" y="92" fontSize="14" fontFamily="var(--mono)" fill="var(--accent)">
                {currentJ.outOrder.length > 0
                  ? currentJ.outOrder.slice(0, 6).join(' → ')
                  : '(尚未出列)'}
              </text>
              {currentJ.outOrder.length > 6 && (
                <text x="398" y="118" fontSize="14" fontFamily="var(--mono)" fill="var(--accent)">
                  → {currentJ.outOrder.slice(6).join(' → ')}
                </text>
              )}
              <text x="398" y="164" fontSize="12.5" fill="var(--muted)">
                剩余节点数: {currentJ.alive.length}
              </text>
              <text x="398" y="188" fontSize="12.5" fontFamily="var(--mono)" fill="var(--muted)">
                while (p != p-&gt;next)
              </text>
              <text x="398" y="212" fontSize="12.5" fill="var(--muted)">
                循环条件: {currentJ.alive.length > 1 ? 'true (继续报数)' : 'false (结束退出)'}
              </text>
              {currentJ.outOrder.length > jFrames[Math.max(jStep - 1, 0)].outOrder.length && (() => {
                const code = currentJ.outOrder.at(-1)!;
                const angle = ((code - 1) / n) * Math.PI * 2 - Math.PI / 2;
                const x = 230 + Math.cos(angle) * 96;
                const y = 135 + Math.sin(angle) * 96;
                const index = currentJ.outOrder.length - 1;
                const endX = 405 + (index % 6) * 35;
                const endY = index < 6 ? 87 : 113;
                return <LabFlight route={`M ${x} ${y} C ${x + 60} 248 365 244 ${endX} ${endY}`} animationKey={jStep}>
                  <circle r="12" fill="var(--accent)" /><text textAnchor="middle" y="4" fontSize="11" fill="var(--bg)">{code}</text>
                </LabFlight>;
              })()}
            </svg>
          </div>

          <div className={`lab-caption ${jStep === jFrames.length - 1 ? 'is-ok' : ''}`}>
            {currentJ.note}
          </div>
        </>
      )}
    </div>
  );
}
