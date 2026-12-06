import { useLabMotion } from './LabMotion';
import { SegmentedTabs } from '../common/SegmentedTabs';
import { useEffect, useState } from 'react';
import { Play, Pause, SkipBack, SkipForward, RotateCcw, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { playSound } from '../../utils/sound';

type CopyMode = 'shallow' | 'deep';

const STEP_COPY = {
  shallow: [
    'Step 1 · Name obj1("NoName"); 构造 obj1，在堆区 0x2010 开辟 7 字节写入 "NoName"。',
    'Step 2 · Name obj2 = obj1; 调用编译器默认浅拷贝：仅复制指针值，obj2.pname 也指向 0x2010！',
    'Step 3 · 双对象共指同一块堆内存 0x2010：一旦通过 obj1 改写字符，obj2 内容跟着被篡改。',
    'Step 4 · 离开 main() 栈逆序先执行 ~obj2()：delete[] 0x2010 成功，该内存块已还给操作系统。',
    'Step 5 · 紧接着执行 ~obj1()：对已释放的地址 0x2010 再次 delete[]！触发 Double Free 致命崩溃！',
  ],
  deep: [
    'Step 1 · Name obj1("NoName"); 构造 obj1，在堆区 0x2010 开辟 7 字节写入 "NoName"。',
    'Step 2 · Name obj2 = obj1; 进入自定义深拷贝构造函数：obj2 另开独立堆块 0x3080 并完整拷贝字符。',
    'Step 3 · 双对象物理隔离：修改 obj1 缓冲区只影响 0x2010，obj2 的 0x3080 纹丝不动。',
    'Step 4 · 离开 main() 先执行 ~obj2()：安全 delete[] 0x3080，obj1 的 0x2010 依然完好。',
    'Step 5 · 接着执行 ~obj1()：安全 delete[] 0x2010，两个堆块各释放一次，完美收尾！',
  ],
};

export function DeepShallowCopyLab() {
  const [mode, setMode] = useState<CopyMode>('shallow');
  const [step, setStep] = useState(0);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    if (!playing) return;
    if (step >= 4) {
      setPlaying(false);
      return;
    }
    const timer = window.setTimeout(() => setStep((s) => Math.min(4, s + 1)), 1350);
    return () => window.clearTimeout(timer);
  }, [playing, step]);

  const switchMode = (next: CopyMode) => {
    setPlaying(false);
    setMode(next);
    setStep(0);
  };

  const isShallow = mode === 'shallow';
  const obj2Alive = step >= 1 && step < 3;
  const obj2Freed = step >= 3;
  const obj1Crashed = isShallow && step === 4;
  const obj1SafeFreed = !isShallow && step === 4;

  useEffect(() => {
    if (obj1Crashed) playSound('crash');
  }, [obj1Crashed]);

  const motion = useLabMotion(`${mode}:${step}`, mode === 'shallow' && step === 4);

  return (
    <div className="lab-frame" ref={motion}>
      <div className="lab-header">
        <div>
          <h3 className="lab-title">浅拷贝双重释放崩溃 vs 深拷贝独立克隆（例 6-13 → 6-14）</h3>
          <p className="lab-subtitle">对比默认浅拷贝只复制指针值导致的 Double Free，与自定义拷贝构造独立分配堆内存</p>
        </div>
        <SegmentedTabs style={{ marginBottom: 0 }}>
          <button
            type="button"
            className={`lab-tab-btn ${isShallow ? 'is-active' : ''}`}
            onClick={() => switchMode('shallow')}
          >
            浅拷贝崩溃 (例 6-13)
          </button>
          <button
            type="button"
            className={`lab-tab-btn ${!isShallow ? 'is-active' : ''}`}
            onClick={() => switchMode('deep')}
          >
            深拷贝修复 (例 6-14)
          </button>
        </SegmentedTabs>
      </div>

      <div className="lab-controls">
        <button
          type="button"
          className="lab-ctrl-btn is-accent"
          onClick={() => {
            if (step >= 4) setStep(0);
            setPlaying((p) => !p);
          }}
        >
          {playing ? <Pause size={14} /> : <Play size={14} />}
          {playing ? '暂停' : step >= 4 ? '重播全过程' : '自动播放'}
        </button>
        <button type="button" className="lab-ctrl-btn" disabled={step === 0} onClick={() => { setPlaying(false); setStep((s) => Math.max(0, s - 1)); }}>
          <SkipBack size={14} /> 上一步
        </button>
        <button type="button" className="lab-ctrl-btn" disabled={step >= 4} onClick={() => { setPlaying(false); setStep((s) => Math.min(4, s + 1)); }}>
          下一步 <SkipForward size={14} />
        </button>
        <button type="button" className="lab-ctrl-btn" onClick={() => { setPlaying(false); setStep(0); }}>
          <RotateCcw size={14} /> 重置
        </button>
      </div>

      <div className="lab-canvas">
        <svg viewBox="0 0 640 240" className="lab-svg" role="img" aria-label="深浅拷贝堆内存释放对比图">
          <defs>
            <marker id="dc-arrow-accent" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
              <path d="M 0 1 L 8 5 L 0 9 z" fill="var(--accent)" />
            </marker>
            <marker id="dc-arrow-danger" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
              <path d="M 0 1 L 8 5 L 0 9 z" fill="var(--danger)" />
            </marker>
            <marker id="dc-arrow-ok" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
              <path d="M 0 1 L 8 5 L 0 9 z" fill="var(--success)" />
            </marker>
          </defs>

          <text x="26" y="28" fontSize="13" fontWeight="500" fill="var(--ink)">栈区对象</text>
          <text x="350" y="28" fontSize="13" fontWeight="500" fill="var(--ink)">堆区字符串缓冲区</text>

          {/* obj1 */}
          <rect
            x="26"
            y="44"
            width="196"
            height="76"
            rx="10"
            fill={obj1Crashed ? 'var(--danger-bg)' : 'var(--bg)'}
            stroke={obj1Crashed ? 'var(--danger)' : obj1SafeFreed ? 'var(--success)' : 'var(--line-strong)'}
            strokeWidth="1.6"
          />
          <text x="40" y="66" fontSize="12.5" fontFamily="var(--mono)" fill="var(--muted)">
            obj1 (Name) {step === 4 ? (obj1Crashed ? '· ~obj1 崩溃!' : '· 已安全析构') : ''}
          </text>
          <text x="40" y="96" fontSize="15" fontFamily="var(--mono)" fontWeight="500" fill="var(--ink)">
            pname = 0x2010
          </text>

          {/* obj2 */}
          <rect
            x="26"
            y="142"
            width="196"
            height="76"
            rx="10"
            opacity={step >= 1 ? 1 : 0.35}
            fill={obj2Freed ? 'var(--card)' : 'var(--bg)'}
            stroke={obj2Alive ? 'var(--accent)' : obj2Freed ? 'var(--muted)' : 'var(--line)'}
            strokeDasharray={obj2Freed ? '4 3' : undefined}
            strokeWidth="1.6"
          />
          <text x="40" y="164" fontSize="12.5" fontFamily="var(--mono)" fill="var(--muted)">
            obj2 (Name) {step === 0 ? '· 未创建' : obj2Freed ? '· 已析构' : ''}
          </text>
          <text x="40" y="194" fontSize="15" fontFamily="var(--mono)" fontWeight="500" fill={isShallow ? 'var(--danger)' : 'var(--success)'}>
            {step === 0 ? '—' : isShallow ? 'pname = 0x2010' : 'pname = 0x3080'}
          </text>

          {/* Heap 0x2010 */}
          <rect data-lab-object="heap-original"
            data-lab-warning x="350"
            y="44"
            width="258"
            height="76"
            rx="10"
            fill={
              obj1Crashed
                ? 'var(--danger-bg)'
                : isShallow && step >= 3
                  ? 'var(--danger-bg)'
                  : obj1SafeFreed
                    ? 'var(--success-bg)'
                    : 'var(--bg-elevated)'
            }
            stroke={isShallow && step >= 3 ? 'var(--danger)' : obj1SafeFreed ? 'var(--success)' : 'var(--line-strong)'}
            strokeDasharray={(isShallow && step >= 3) || obj1SafeFreed ? '5 4' : undefined}
            strokeWidth="1.7"
          />
          <text x="366" y="66" fontSize="12" fontFamily="var(--mono)" fill="var(--muted)">
            0x2010 · {isShallow && step === 3 ? '已被 ~obj2() 释放!' : obj1Crashed ? 'DOUBLE FREE 二次释放崩溃' : obj1SafeFreed ? '已安全 delete[]' : '7 Bytes (Heap)'}
          </text>
          <text x="366" y="96" fontSize="17" fontFamily="var(--mono)" fontWeight="500" fill="var(--ink)">
            {step === 2 && isShallow ? '"NoName*" (串改!)' : obj1Crashed ? 'CRASH!! 0x2010' : '"NoName\\0"'}
          </text>

          {/* Heap 0x3080 (Deep copy only) */}
          {!isShallow && step >= 1 && (
            <rect data-lab-object="heap-clone"
              x="350"
              y="142"
              width="258"
              height="76"
              rx="10"
              fill={step >= 3 ? 'var(--success-bg)' : 'var(--bg-elevated)'}
              stroke="var(--success)"
              strokeDasharray={step >= 3 ? '5 4' : undefined}
              strokeWidth="1.7"
            />
          )}
          {!isShallow && step >= 1 && (
            <>
              <text x="366" y="164" fontSize="12" fontFamily="var(--mono)" fill="var(--muted)">
                0x3080 · {step >= 3 ? '由 ~obj2() 独立释放完毕' : '独立克隆 7 Bytes'}
              </text>
              <text x="366" y="194" fontSize="17" fontFamily="var(--mono)" fontWeight="500" fill="var(--ink)">
                "NoName\0"
              </text>
            </>
          )}

          {obj1Crashed && <path d="M 541 51 l -10 14 13 10 -16 17 11 14" stroke="var(--danger)" strokeWidth="2" fill="none" data-lab-warning />}
          {/* Arrows */}
          <path data-lab-link
            d="M 222 82 L 344 82"
            fill="none"
            stroke={obj1Crashed ? 'var(--danger)' : 'var(--accent)'}
            strokeWidth="2.2"
            markerEnd={obj1Crashed ? 'url(#dc-arrow-danger)' : 'url(#dc-arrow-accent)'}
          />
          {step >= 1 && (
            <path data-lab-link
              d={isShallow ? 'M 222 180 C 280 180, 286 98, 344 98' : 'M 222 180 L 344 180'}
              fill="none"
              stroke={isShallow ? 'var(--danger)' : 'var(--success)'}
              strokeWidth="2.2"
              strokeDasharray={obj2Freed ? '4 4' : undefined}
              markerEnd={isShallow ? 'url(#dc-arrow-danger)' : 'url(#dc-arrow-ok)'}
            />
          )}
        </svg>
      </div>

      <div className={`lab-caption ${step === 4 ? (isShallow ? 'is-err' : 'is-ok') : ''}`}>
        {step === 4 && isShallow && <AlertTriangle size={15} style={{ verticalAlign: 'text-bottom', marginRight: 6 }} />}
        {step === 4 && !isShallow && <CheckCircle2 size={15} style={{ verticalAlign: 'text-bottom', marginRight: 6 }} />}
        {STEP_COPY[mode][step]}
      </div>
    </div>
  );
}
