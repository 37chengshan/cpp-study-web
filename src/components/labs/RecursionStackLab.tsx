import { SegmentedTabs } from '../common/SegmentedTabs';
import { LabFlight, useLabMotion } from './LabMotion';
import { useEffect, useMemo, useState } from 'react';
import { Play, Pause, SkipBack, SkipForward, RotateCcw } from 'lucide-react';

interface CallNode {
  id: string;
  label: string;
  n: number;
  x: number;
  y: number;
  parentId?: string;
}

interface TraceSnap {
  activeId: string;
  stack: { id: string; label: string; state: string }[];
  returnedIds: Record<string, number>;
  callCount: number;
  note: string;
  resultText?: string;
}

function buildFibSimulation(rootN: number): { nodes: CallNode[]; snaps: TraceSnap[] } {
  const nodes: CallNode[] = [];
  const snaps: TraceSnap[] = [];
  const stack: { id: string; label: string; state: string }[] = [];
  const returned: Record<string, number> = {};
  let seq = 0;
  let callCount = 0;

  // Deterministic clean binary layout
  const depthXWidth = rootN === 5 ? 360 : rootN === 4 ? 260 : 180;

  function run(n: number, depth: number, x: number, span: number, parentId?: string): number {
    const id = `fn-${++seq}`;
    const label = `Fib(${n})`;
    const y = 34 + depth * 52;
    nodes.push({ id, label, n, x, y, parentId });

    callCount++;
    stack.push({ id, label, state: n <= 2 ? '基准返回' : '等待 Fib(n-1)' });
    snaps.push({
      activeId: id,
      stack: stack.map((s) => ({ ...s })),
      returnedIds: { ...returned },
      callCount,
      note:
        n <= 2
          ? `压栈调用 ${label}：命中终止条件 (n <= 2)，立即返回 1。`
          : `压栈调用 ${label}：挂起当前栈帧，先向左侧递归求解 Fib(${n - 1})。`,
    });

    if (n <= 2) {
      returned[id] = 1;
      stack.pop();
      snaps.push({
        activeId: parentId || id,
        stack: stack.map((s) => ({ ...s })),
        returnedIds: { ...returned },
        callCount,
        note: `${label} 弹栈销毁，向调用方回传结果 1。`,
      });
      return 1;
    }

    const leftVal = run(n - 1, depth + 1, x - span / 2, span / 2, id);
    const frameIdx = stack.findIndex((s) => s.id === id);
    if (frameIdx >= 0) {
      stack[frameIdx].state = `左=${leftVal}, 求右 Fib(${n - 2})`;
    }
    snaps.push({
      activeId: id,
      stack: stack.map((s) => ({ ...s })),
      returnedIds: { ...returned },
      callCount,
      note: `回到 ${label}：左分支已得 ${leftVal}，继续右侧递归求解 Fib(${n - 2})。`,
    });

    const rightVal = run(n - 2, depth + 1, x + span / 2, span / 2, id);
    const total = leftVal + rightVal;
    returned[id] = total;
    stack.pop();
    snaps.push({
      activeId: parentId || id,
      stack: stack.map((s) => ({ ...s })),
      returnedIds: { ...returned },
      callCount,
      note: `${label} 汇总 ${leftVal} + ${rightVal} = ${total}，栈帧弹出返回！`,
    });
    return total;
  }

  run(rootN, 0, 320, depthXWidth);
  return { nodes, snaps };
}

type RecursionMode = 'fib' | 'factorial' | 'hanoi' | 'merge';

const modeLabels: Record<RecursionMode, string> = {
  fib: '斐波那契', factorial: '阶乘', hanoi: '汉诺塔', merge: '归并排序',
};

type ComparisonCall = {
  label: string;
  n: number;
  children: ComparisonCall[];
  resolve: (values: number[][]) => { value: number[]; note: string };
};

function factorialCall(n: number): ComparisonCall {
  return {
    label: `Fact(${n})`, n, children: n > 1 ? [factorialCall(n - 1)] : [],
    resolve: ([child]) => ({ value: [n * (child?.[0] ?? 1)], note: child ? `${n} × ${child[0]}` : '命中 n = 1 的基准条件' }),
  };
}

function hanoiCall(n: number, from = 'A', via = 'B', to = 'C'): ComparisonCall {
  return {
    label: `H(${n},${from}→${to})`, n,
    children: n > 1 ? [hanoiCall(n - 1, from, to, via), hanoiCall(n - 1, via, from, to)] : [],
    resolve: ([left, right]) => ({ value: [(left?.[0] ?? 0) + 1 + (right?.[0] ?? 0)], note: `圆盘 ${n} 从 ${from} 移到 ${to}，累计本子树移动次数` }),
  };
}

function mergeCall(input: number[]): ComparisonCall {
  const middle = Math.floor(input.length / 2);
  return {
    label: `Sort(${input.length})`, n: input.length,
    children: middle ? [mergeCall(input.slice(0, middle)), mergeCall(input.slice(middle))] : [],
    resolve: ([left, right]) => {
      if (!left || !right) return { value: input, note: '单元素区间已排序' };
      const value: number[] = [];
      let leftIdx = 0;
      let rightIdx = 0;
      while (leftIdx < left.length && rightIdx < right.length) {
        if (left[leftIdx] <= right[rightIdx]) value.push(left[leftIdx++]);
        else value.push(right[rightIdx++]);
      }
      value.push(...left.slice(leftIdx), ...right.slice(rightIdx));
      return { value, note: `按序合并 [${left.join(', ')}] 和 [${right.join(', ')}]` };
    },
  };
}

function buildComparison(mode: Exclude<RecursionMode, 'fib'>, n: number): { nodes: CallNode[]; snaps: TraceSnap[] } {
  const nodes: CallNode[] = [];
  const snaps: TraceSnap[] = [];
  const stack: TraceSnap['stack'] = [];
  const returnedIds: TraceSnap['returnedIds'] = {};
  let resultText = '';
  function snapshot(activeId: string, note: string) {
    snaps.push({ activeId, stack: stack.map((frame) => ({ ...frame })), returnedIds: { ...returnedIds }, callCount: nodes.length, note, resultText });
  }
  function walk(call: ComparisonCall, x: number, y: number, span: number, parentId?: string): number[] {
    const id = 'fn-' + (nodes.length + 1);
    nodes.push({ id, label: call.label, n: call.n, x, y, parentId });
    const frame = { id, label: call.label, state: call.children.length ? '等待子调用' : '基准返回' };
    stack.push(frame);
    snapshot(id, call.label + ' 压入调用栈：' + frame.state);
    const values = call.children.map((child, idx) => {
      frame.state = '等待 ' + child.label;
      if (idx) snapshot(id, call.label + (mode === 'hanoi' ? '：移动当前最大圆盘，再递归转移上方圆盘' : '：左半区间返回，继续右半区间'));
      return walk(child, call.children.length === 1 ? x : x + (idx ? span : -span), y + 48, span / 2, id);
    });
    const { value, note } = call.resolve(values);
    returnedIds[id] = mode === 'merge' ? value.length : value[0];
    if (!parentId) resultText = mode === 'merge' ? '[' + value.join(', ') + ']' : String(value[0]);
    stack.pop();
    snapshot(parentId ?? id, call.label + '：' + note + '，弹栈回传 ' + (mode === 'merge' ? '[' + value.join(', ') + ']' : value[0]) + '。');
    return value;
  }
  const root = mode === 'factorial' ? factorialCall(n) : mode === 'hanoi' ? hanoiCall(3) : mergeCall([8, 3, 5, 1, 4].slice(0, n));
  walk(root, 320, 35, 150);
  return { nodes, snaps };
}

export function RecursionStackLab() {
  const [mode, setMode] = useState<RecursionMode>('fib');
  const [n, setN] = useState<3 | 4 | 5>(4);
  const [stepIdx, setStepIdx] = useState(0);
  const [playing, setPlaying] = useState(false);

  const { nodes, snaps } = useMemo(() => mode === 'fib' ? buildFibSimulation(n) : buildComparison(mode, n), [mode, n]);
  const snap = snaps[Math.min(stepIdx, snaps.length - 1)];

  useEffect(() => {
    if (!playing) return;
    if (stepIdx >= snaps.length - 1) {
      setPlaying(false);
      return;
    }
    const timer = window.setTimeout(() => setStepIdx((i) => Math.min(snaps.length - 1, i + 1)), 900);
    return () => window.clearTimeout(timer);
  }, [playing, stepIdx, snaps.length]);

  const handleNChange = (nextN: 3 | 4 | 5) => {
    setPlaying(false);
    setN(nextN);
    setStepIdx(0);
  };

  const priorReturn = snaps[Math.max(0, stepIdx - 1)].returnedIds;
  const returning = nodes.find((node) => snap.returnedIds[node.id] !== undefined && priorReturn[node.id] === undefined);
  const receiver = nodes.find((node) => node.id === returning?.parentId);
  const motion = useLabMotion(`${mode}:${n}:${stepIdx}`);

  return (
    <div className="lab-frame" ref={motion}>
      <div className="lab-header">
        <div>
          <h3 className="lab-title">递归调用树与 FILO 调用栈帧</h3>
          <p className="lab-subtitle">观察{modeLabels[mode]}的压栈、基准返回与弹栈回传</p>
        </div>
        {mode !== 'hanoi' && <div className="lab-param-group">
          <span>输入阶数 n =</span>
          <select value={n} onChange={(e) => handleNChange(Number(e.target.value) as 3 | 4 | 5)}>
            <option value={3}>3{mode === 'fib' ? ' (共 3 次调用)' : ''}</option>
            <option value={4}>4{mode === 'fib' ? ' (共 5 次调用)' : ''}</option>
            <option value={5}>5{mode === 'fib' ? ' (共 9 次调用)' : ''}</option>
          </select>
        </div>}
      </div>

      <SegmentedTabs aria-label="递归算法">
        {(Object.keys(modeLabels) as RecursionMode[]).map((item) => (
          <button type="button" key={item} className={`lab-tab-btn ${mode === item ? 'is-active' : ''}`}
            aria-pressed={mode === item} onClick={() => { setMode(item); setPlaying(false); setStepIdx(0); }}>
            {modeLabels[item]}
          </button>
        ))}
      </SegmentedTabs>

      <div className="lab-controls">
        <button
          type="button"
          className="lab-ctrl-btn is-accent"
          onClick={() => {
            if (stepIdx >= snaps.length - 1) setStepIdx(0);
            setPlaying((p) => !p);
          }}
        >
          {playing ? <Pause size={14} /> : <Play size={14} />}
          {playing ? '暂停' : stepIdx >= snaps.length - 1 ? '重播' : '自动播放'}
        </button>
        <button type="button" className="lab-ctrl-btn" disabled={stepIdx === 0} onClick={() => { setPlaying(false); setStepIdx((i) => Math.max(0, i - 1)); }}>
          <SkipBack size={14} /> 上一步
        </button>
        <button type="button" className="lab-ctrl-btn" disabled={stepIdx >= snaps.length - 1} onClick={() => { setPlaying(false); setStepIdx((i) => Math.min(snaps.length - 1, i + 1)); }}>
          下一步 <SkipForward size={14} />
        </button>
        <button type="button" className="lab-ctrl-btn" onClick={() => { setPlaying(false); setStepIdx(0); }}>
          <RotateCcw size={14} /> 重置
        </button>
        <span className="tag-pill mono-num">步 {stepIdx + 1}/{snaps.length} · 累计调用 {snap.callCount} 次</span>
      </div>

      <div className="lab-split-grid">
        <div className="lab-canvas">
          <svg viewBox="0 0 640 270" className="lab-svg" style={{ minWidth: 360 }} role="img" aria-label="递归调用树">
            {nodes.map((node) => {
              if (!node.parentId) return null;
              const parent = nodes.find((p) => p.id === node.parentId);
              if (!parent) return null;
              return (
                <line
                  key={`edge-${node.id}`}
                  x1={parent.x}
                  y1={parent.y + 16}
                  x2={node.x}
                  y2={node.y - 16}
                  stroke="var(--line-strong)"
                  strokeWidth="1.5"
                />
              );
            })}
            {nodes.map((node) => {
              const isActive = snap.activeId === node.id;
              const retVal = snap.returnedIds[node.id];
              const inStack = snap.stack.some((s) => s.id === node.id);
              const visited = retVal !== undefined || inStack || isActive;
              return (
                <g key={node.id} data-lab-object={node.id} opacity={visited ? 1 : 0.32}>
                  <rect
                    x={node.x - 39}
                    y={node.y - 16}
                    width="78"
                    height="32"
                    rx="8"
                    fill={
                      isActive
                        ? 'var(--accent)'
                        : retVal !== undefined
                          ? 'var(--success-bg)'
                          : 'var(--bg)'
                    }
                    stroke={isActive ? 'var(--accent)' : retVal !== undefined ? 'var(--success)' : 'var(--line-strong)'}
                    strokeWidth="1.5"
                  />
                  <text
                    x={node.x}
                    y={node.y + 4}
                    textAnchor="middle"
                    fontSize="11"
                    fontFamily="var(--mono)"
                    fontWeight="500"
                    fill={isActive ? 'var(--bg)' : 'var(--ink)'}
                  >
                    {retVal !== undefined && mode !== 'merge' && mode !== 'hanoi' ? `${node.label}=${retVal}` : node.label}
                  </text>
                </g>
              );
            })}
            {returning && receiver && (
              <LabFlight route={`M ${returning.x} ${returning.y - 12} Q ${returning.x + 30} ${receiver.y + 18} ${receiver.x} ${receiver.y - 15}`} animationKey={stepIdx}>
                <rect x="-15" y="-10" width="30" height="20" rx="9" fill="var(--success)" />
                <text textAnchor="middle" y="4" fontSize="11" fill="var(--semantic-ink)">{mode === 'merge' ? snap.returnedIds[returning.id] + ' 项' : snap.returnedIds[returning.id]}</text>
              </LabFlight>
            )}
          </svg>
        </div>

        <div>
          <div style={{ fontSize: 13.5, fontWeight: 500, marginBottom: 8, color: 'var(--muted)' }}>
            运行期调用栈（FILO 先进后出，栈顶在最上方）
          </div>
          <div className="stack-frames-box">
            {snap.stack.length === 0 ? (
              <div style={{ color: 'var(--success)', fontSize: 13.5, textAlign: 'center', margin: 'auto 0' }}>
                全部栈帧弹出完毕，最终结果：{snap.resultText ?? snap.returnedIds['fn-1'] ?? 1}
              </div>
            ) : (
              snap.stack.map((frame, idx) => (
                <div
                  key={frame.id} data-lab-object={`stack-${frame.id}`}
                  className={`stack-frame-item ${idx === snap.stack.length - 1 ? 'is-top' : ''}`}
                >
                  <span>{frame.label}</span>
                  <span style={{ color: 'var(--muted)' }}>{frame.state}</span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      <div className="lab-caption">{snap.note}</div>
    </div>
  );
}
