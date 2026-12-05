import { LabFlight, LabMorphLink, useLabMotion } from './LabMotion';
import { SegmentedTabs } from '../common/SegmentedTabs';
import { useState } from 'react';
import { RotateCcw, ArrowRight, ShieldAlert, CheckCircle2, Trash2 } from 'lucide-react';

type PointerMode = 'basic' | 'const' | 'heap';
type ConstKind = 'ptr-to-const' | 'const-ptr' | 'const-ptr-to-const';

export function PointerMemoryLab() {
  const [mode, setMode] = useState<PointerMode>('basic');

  // Mode 1: Basic & double pointer state
  const [aVal, setAVal] = useState(8);
  const [bVal, setBVal] = useState(24);
  const [pTarget, setPTarget] = useState<'a' | 'b'>('a');
  const [basicMsg, setBasicMsg] = useState<{ text: string; tone: 'neutral' | 'ok' | 'err' }>({
    text: '初始状态：int a = 8, b = 24; int* p = &a; int** q = &p; 箭头实时表示内存地址指向关系。',
    tone: 'neutral',
  });

  // Mode 2: const permission state
  const [constKind, setConstKind] = useState<ConstKind>('ptr-to-const');
  const [constTarget, setConstTarget] = useState<'c' | 'b'>('c');
  const [cVal, setCVal] = useState(13);
  const [constBVal] = useState(25);
  const [constMsg, setConstMsg] = useState<{ text: string; tone: 'neutral' | 'ok' | 'err' }>({
    text: '切换下方指针类型并尝试执行写入或重指操作，即时验证编译期权限拦截规则（PPT 例 1-13）。',
    tone: 'neutral',
  });

  // Mode 3: Heap new[] / delete[] state
  const [heapStep, setHeapStep] = useState(0);
  const [heapVariant, setHeapVariant] = useState<'safe' | 'leak'>('safe');

  const resetAll = () => {
    setAVal(8);
    setBVal(24);
    setPTarget('a');
    setBasicMsg({
      text: '已重置：p 指回 &a (0x66FDF4)，q 始终指向 &p (0x66FDE8)。',
      tone: 'neutral',
    });
    setConstTarget('c');
    setCVal(13);
    setConstMsg({
      text: '已重置变量 c = 13，const int B = 25。尝试点击测试语句检验合法性。',
      tone: 'neutral',
    });
    setHeapStep(0);
  };

  const selectPointerTarget = (target: typeof pTarget) => {
    if (target === pTarget) return;
    setPTarget(target);
    setBasicMsg({
      text: `p = &${target}; p 现在指向 ${target}（${target === 'a' ? '0x66FDF4' : '0x66FDF0'}）。q 仍指向 p，所以 **q 也读写 ${target}。`,
      tone: 'ok',
    });
  };

  const handleConstTest = (action: 'write-deref' | 'rebind' | 'write-c') => {
    if (action === 'write-c') {
      setCVal(99);
      setConstMsg({
        text: 'c = 99; 合法！变量 c 本身不是 const，直接写 c 生效；即使 p 是 const int*，读 *p 也会随之看到 99。',
        tone: 'ok',
      });
      return;
    }

    if (action === 'write-deref') {
      if (constKind === 'const-ptr') {
        if (constTarget === 'c') {
          setCVal(99);
          setConstMsg({
            text: '*p = 99; 合法！int* const p 只锁定了 p 本身的地址不可改，间址写入目标内存完全允许。',
            tone: 'ok',
          });
        }
      } else {
        setConstMsg({
          text: '编译报错：read-only location (*p)！const 在 * 左侧，禁止通过 *p 修改所指目标的值。',
          tone: 'err',
        });
      }
      return;
    }

    if (action === 'rebind') {
      if (constKind === 'ptr-to-const') {
        const next = constTarget === 'c' ? 'b' : 'c';
        setConstTarget(next);
        setConstMsg({
          text: `p = &${next === 'b' ? 'B' : 'c'}; 合法！const int* p 允许更改指针自身的指向。`,
          tone: 'ok',
        });
      } else {
        setConstMsg({
          text: '编译报错：assignment of read-only variable p！const 在 * 右侧，指针自身死锁在原地址。',
          tone: 'err',
        });
      }
    }
  };

  const heapLabels =
    heapVariant === 'safe'
      ? [
          '初始状态：int* p = nullptr; 堆区尚未申请任何动态数组。',
          'Step 1：p = new int[4]{100, 101, 102, 103}; 堆区分配 16 字节，首地址 0x2000 交给 p 保管。',
          'Step 2：另立游标 int* t = p; 向后遍历 t++，p 始终钉在堆块首地址 0x2000 不动。',
          'Step 3：delete[] p; 按首地址 0x2000 完整归还堆块，随后 p = nullptr; 杜绝野指针。',
        ]
      : [
          '初始状态：int* p = nullptr; 堆区尚未申请任何动态数组。',
          'Step 1：p = new int[4]{100, 101, 102, 103}; p 保管堆区首地址 0x2000。',
          'Step 2（陷阱）：直接在循环写 p++ 遍历！结束循环后 p 滑到了越界尾地址 0x2010！',
          'Step 3（崩溃/泄漏）：对移位后的 p 执行 delete[] p; 堆管理器找不到 0x2000 记录头直接崩溃，整块 16B 永久泄漏！',
        ];

  const pAddrTarget = pTarget === 'a' ? '0x66FDF4' : '0x66FDF0';
  const pTargetX = 450;
  const pTargetY = pTarget === 'a' ? 76 : 168;

  const constAddrLabel = constTarget === 'c' ? '0x66FD10' : '0x66FD08';
  const constTargetY = constTarget === 'c' ? 76 : 168;

  const motion = useLabMotion(`${mode}:${pTarget}:${aVal}:${bVal}:${basicMsg.text}:${constTarget}:${constKind}:${cVal}:${constMsg.text}:${heapStep}:${heapVariant}`, mode === 'basic' ? basicMsg.tone === 'err' : mode === 'const' ? constMsg.tone === 'err' : heapVariant === 'leak' && heapStep === 3);

  return (
    <div className="lab-frame" ref={motion}>
      <div className="lab-header">
        <div>
          <h3 className="lab-title">指针内存布局、const 权限与堆管理实验室</h3>
          <p className="lab-subtitle">覆盖第 1、3 章地址访问、二级指针、例 1-13 与动态数组销毁陷阱</p>
        </div>
        <button type="button" className="lab-ctrl-btn" onClick={resetAll}>
          <RotateCcw size={14} strokeWidth={1.6} />
          重置全部状态
        </button>
      </div>

      <SegmentedTabs role="tablist" aria-label="指针实验模式切换">
        <button
          type="button"
          role="tab"
          aria-selected={mode === 'basic'}
          className={`lab-tab-btn ${mode === 'basic' ? 'is-active' : ''}`}
          onClick={() => setMode('basic')}
        >
          1. 指针与二级指针 (**q)
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mode === 'const'}
          className={`lab-tab-btn ${mode === 'const' ? 'is-active' : ''}`}
          onClick={() => setMode('const')}
        >
          2. const 权限防线（例 1-13）
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mode === 'heap'}
          className={`lab-tab-btn ${mode === 'heap' ? 'is-active' : ''}`}
          onClick={() => setMode('heap')}
        >
          3. new[] / delete[] 堆区泄漏对比
        </button>
      </SegmentedTabs>

      {mode === 'basic' && (
        <>
          <div className="lab-controls pointer-basic-controls">
            <div className="pointer-target-control">
              <span>p 的指向</span>
              <SegmentedTabs className="lab-tabs pointer-target-tabs" role="group" aria-label="p 的指向">
                {(['a', 'b'] as const).map((target) => (
                  <button
                    key={target}
                    type="button"
                    className={`lab-tab-btn mono-num ${pTarget === target ? 'is-active' : ''}`}
                    aria-pressed={pTarget === target}
                    onClick={() => selectPointerTarget(target)}
                  >
                    &amp;{target}
                  </button>
                ))}
              </SegmentedTabs>
            </div>
            <div className="pointer-action-buttons" role="group" aria-label="执行内存操作">
              <button
                type="button"
                className="lab-ctrl-btn"
                onClick={() => {
                  if (pTarget === 'a') {
                    setAVal((v) => v + 10);
                    setBasicMsg({ text: `*p += 10; 经 p 间接写入 0x66FDF4，a 变为 ${aVal + 10}（b 不变）。`, tone: 'ok' });
                  } else {
                    setBVal((v) => v + 10);
                    setBasicMsg({ text: `*p += 10; 经 p 间接写入 0x66FDF0，b 变为 ${bVal + 10}（a 不变）。`, tone: 'ok' });
                  }
                }}
              >
                执行 *p += 10
              </button>
              <button
                type="button"
                className="lab-ctrl-btn"
                onClick={() => {
                  if (pTarget === 'a') {
                    setAVal((v) => v * 2);
                    setBasicMsg({ text: `**q *= 2; q->p->a 两次解引用把 a 翻倍成 ${aVal * 2}。`, tone: 'ok' });
                  } else {
                    setBVal((v) => v * 2);
                    setBasicMsg({ text: `**q *= 2; q->p->b 两次解引用把 b 翻倍成 ${bVal * 2}。`, tone: 'ok' });
                  }
                }}
              >
                执行 **q *= 2
              </button>
            </div>
          </div>

          <div className="lab-canvas">
            <svg viewBox="0 0 640 230" className="lab-svg" role="img" aria-label="一级指针与二级指针内存指向图">
              <defs>
                <marker id="pm-arrow-accent" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                  <path d="M 0 1 L 8 5 L 0 9 z" fill="var(--accent)" />
                </marker>
                <marker id="pm-arrow-ink" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                  <path d="M 0 1 L 8 5 L 0 9 z" fill="var(--ink)" />
                </marker>
              </defs>

              {/* q box */}
              <rect x="26" y="84" width="164" height="72" rx="10" fill="var(--bg)" stroke="var(--line-strong)" strokeWidth="1.5" />
              <text x="40" y="106" fontSize="12" fontFamily="var(--mono)" fill="var(--muted)">0x66FDE0 · int** q</text>
              <text x="40" y="136" fontSize="16" fontFamily="var(--mono)" fontWeight="500" fill="var(--ink)">0x66FDE8</text>

              {/* p box */}
              <rect x="236" y="84" width="144" height="72" rx="10" fill="var(--bg)" stroke="var(--accent)" strokeWidth="1.8" />
              <text x="250" y="106" fontSize="12" fontFamily="var(--mono)" fill="var(--muted)">0x66FDE8 · int* p</text>
              <text x="250" y="136" fontSize="16" fontFamily="var(--mono)" fontWeight="500" fill="var(--accent)">{pAddrTarget}</text>

              {/* a box */}
              <rect
                x={pTargetX}
                y="40"
                width="160"
                height="72"
                rx="10"
                fill={pTarget === 'a' ? 'var(--accent-tint)' : 'var(--bg)'}
                stroke={pTarget === 'a' ? 'var(--accent)' : 'var(--line-strong)'}
                strokeWidth={pTarget === 'a' ? '1.8' : '1.4'}
              />
              <text x={pTargetX + 14} y="62" fontSize="12" fontFamily="var(--mono)" fill="var(--muted)">0x66FDF4 · int a</text>
              <text data-lab-object="pointer-a" x={pTargetX + 14} y="94" fontSize="22" fontFamily="var(--mono)" fontWeight="500" fill="var(--ink)">{aVal}</text>

              {/* b box */}
              <rect
                x={pTargetX}
                y="132"
                width="160"
                height="72"
                rx="10"
                fill={pTarget === 'b' ? 'var(--accent-tint)' : 'var(--bg)'}
                stroke={pTarget === 'b' ? 'var(--accent)' : 'var(--line-strong)'}
                strokeWidth={pTarget === 'b' ? '1.8' : '1.4'}
              />
              <text x={pTargetX + 14} y="154" fontSize="12" fontFamily="var(--mono)" fill="var(--muted)">0x66FDF0 · int b</text>
              <text data-lab-object="pointer-b" x={pTargetX + 14} y="186" fontSize="22" fontFamily="var(--mono)" fontWeight="500" fill="var(--ink)">{bVal}</text>

              {/* q -> p arrow */}
              <path data-lab-link d="M 190 120 C 204 120, 215 120, 232 120" fill="none" stroke="var(--ink)" strokeWidth="2" markerEnd="url(#pm-arrow-ink)" />
              <text x="201" y="110" fontSize="11.5" fontFamily="var(--mono)" fill="var(--muted)">*q</text>

              {/* p -> a or b arrow */}
              <LabMorphLink
                d={`M 380 120 C 412 120, 415 ${pTargetY}, 445 ${pTargetY}`}
                fill="none"
                stroke="var(--accent)"
                strokeWidth="2.2"
                markerEnd="url(#pm-arrow-accent)"
              />
              <LabFlight route={`M 380 120 C 412 120, 415 ${pTargetY}, 445 ${pTargetY}`} animationKey={pTarget}>
                <circle r="4" fill="var(--accent)" />
              </LabFlight>
              <text x="394" y={pTarget === 'a' ? 88 : 162} fontSize="11.5" fontFamily="var(--mono)" fill="var(--accent)">*p</text>
            </svg>
          </div>

          <div role="status" className={`lab-caption ${basicMsg.tone === 'ok' ? 'is-ok' : basicMsg.tone === 'err' ? 'is-err' : ''}`}>
            {basicMsg.text}
          </div>
        </>
      )}

      {mode === 'const' && (
        <>
          <div className="lab-controls">
            <div className="lab-param-group">
              <span>声明形式：</span>
              <select
                value={constKind}
                onChange={(e) => {
                  const nextKind = e.target.value as ConstKind;
                  setConstKind(nextKind);
                  setConstTarget('c');
                  setConstMsg({ text: `已切换指针声明，请点击右侧按钮测试读写与改指权限。`, tone: 'neutral' });
                }}
              >
                <option value="ptr-to-const">const int* p = &amp;c; (值只读)</option>
                <option value="const-ptr">int* const p = &amp;c; (指向只读)</option>
                <option value="const-ptr-to-const">const int* const p = &amp;c; (双锁)</option>
              </select>
            </div>
            <button type="button" className="lab-ctrl-btn is-accent" onClick={() => handleConstTest('write-deref')}>
              测试 *p = 99
            </button>
            <button type="button" className="lab-ctrl-btn" onClick={() => handleConstTest('rebind')}>
              测试 p = &amp;{constTarget === 'c' ? 'B' : 'c'}
            </button>
            <button type="button" className="lab-ctrl-btn" onClick={() => handleConstTest('write-c')}>
              测试直接写 c = 99
            </button>
          </div>

          <div className="lab-canvas">
            <svg viewBox="0 0 640 220" className="lab-svg" role="img" aria-label="const 指针权限封条示意图">
              <defs>
                <marker id="cm-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                  <path d="M 0 1 L 8 5 L 0 9 z" fill="var(--accent)" />
                </marker>
              </defs>

              {/* p card */}
              <rect
                x="32"
                y="76"
                width="210"
                height="84"
                rx="10"
                fill="var(--bg)"
                stroke={constKind !== 'ptr-to-const' ? 'var(--danger)' : 'var(--line-strong)'}
                strokeWidth="1.6"
              />
              <text x="46" y="100" fontSize="12" fontFamily="var(--mono)" fill="var(--muted)">
                {constKind === 'ptr-to-const' && 'const int* p'}
                {constKind === 'const-ptr' && 'int* const p [指向锁死]'}
                {constKind === 'const-ptr-to-const' && 'const int* const p [锁死]'}
              </text>
              <text x="46" y="136" fontSize="17" fontFamily="var(--mono)" fontWeight="500" fill="var(--accent)">
                {constAddrLabel}
              </text>

              {/* target c */}
              <rect
                x="410"
                y="34"
                width="196"
                height="74"
                rx="10"
                fill={constTarget === 'c' ? 'var(--accent-tint)' : 'var(--bg)'}
                stroke={constKind !== 'const-ptr' && constTarget === 'c' ? 'var(--danger)' : 'var(--line-strong)'}
                strokeWidth="1.6"
              />
              <text x="424" y="56" fontSize="12" fontFamily="var(--mono)" fill="var(--muted)">0x66FD10 · int c (变量)</text>
              <text data-lab-object="pointer-c" x="424" y="90" fontSize="22" fontFamily="var(--mono)" fontWeight="500" fill="var(--ink)">{cVal}</text>

              {/* target B */}
              <rect
                x="410"
                y="126"
                width="196"
                height="74"
                rx="10"
                fill={constTarget === 'b' ? 'var(--accent-tint)' : 'var(--bg)'}
                stroke="var(--danger)"
                strokeWidth="1.5"
              />
              <text x="424" y="148" fontSize="12" fontFamily="var(--mono)" fill="var(--muted)">0x66FD08 · const int B</text>
              <text x="424" y="182" fontSize="22" fontFamily="var(--mono)" fontWeight="500" fill="var(--ink)">{constBVal}</text>

              <path data-lab-link
                d={`M 242 118 C 310 118, 340 ${constTargetY}, 405 ${constTargetY}`}
                fill="none"
                stroke="var(--accent)"
                strokeWidth="2.2"
                strokeDasharray={constKind !== 'const-ptr' ? '6 4' : undefined}
                markerEnd="url(#cm-arrow)"
              />
              <text x="275" y={constTarget === 'c' ? 88 : 154} fontSize="11.5" fontFamily="var(--mono)" fill="var(--accent)">
                {constKind !== 'const-ptr' ? '*p 只读封条' : '*p 可读写'}
              </text>
            </svg>
          </div>

          <div className={`lab-caption ${constMsg.tone === 'ok' ? 'is-ok' : constMsg.tone === 'err' ? 'is-err' : ''}`}>
            {constMsg.tone === 'ok' && <CheckCircle2 size={15} style={{ verticalAlign: 'text-bottom', marginRight: 6 }} />}
            {constMsg.tone === 'err' && <ShieldAlert size={15} style={{ verticalAlign: 'text-bottom', marginRight: 6 }} />}
            {constMsg.text}
          </div>
        </>
      )}

      {mode === 'heap' && (
        <>
          <div className="lab-controls">
            <div className="lab-param-group">
              <span>演练分支：</span>
              <select
                value={heapVariant}
                onChange={(e) => {
                  setHeapVariant(e.target.value as 'safe' | 'leak');
                  setHeapStep(0);
                }}
              >
                <option value="safe">安全写法：用游标 t 遍历，delete[] 原 p</option>
                <option value="leak">危险陷阱：直接 p++ 遍历后 delete[] p</option>
              </select>
            </div>
            <button type="button" className="lab-ctrl-btn" disabled={heapStep === 0} onClick={() => setHeapStep((s) => Math.max(0, s - 1))}>
              上一步
            </button>
            <button type="button" className="lab-ctrl-btn is-accent" disabled={heapStep >= 3} onClick={() => setHeapStep((s) => Math.min(3, s + 1))}>
              下一步 <ArrowRight size={14} />
            </button>
            <button type="button" className="lab-ctrl-btn" onClick={() => setHeapStep(0)}>
              归零
            </button>
          </div>

          <div className="lab-canvas">
            <svg viewBox="0 0 640 210" className="lab-svg" role="img" aria-label="堆内存分配与释放状态图">
              <defs>
                <marker id="hp-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                  <path d="M 0 1 L 8 5 L 0 9 z" fill="var(--accent)" />
                </marker>
              </defs>

              <text x="24" y="34" fontSize="13" fontWeight="500" fill="var(--ink)">栈区指针</text>
              <text x="270" y="34" fontSize="13" fontWeight="500" fill="var(--ink)">堆区动态数组 (new int[4])</text>

              {/* Stack pointer p */}
              <rect x="24" y="54" width="166" height="62" rx="10" fill="var(--bg)" stroke="var(--line-strong)" strokeWidth="1.5" />
              <text x="36" y="76" fontSize="12" fontFamily="var(--mono)" fill="var(--muted)">int* p</text>
              <text x="36" y="102" fontSize="15" fontFamily="var(--mono)" fill="var(--accent)">
                {heapStep === 0 ? 'nullptr' : heapVariant === 'safe' ? (heapStep === 3 ? 'nullptr' : '0x2000') : heapStep >= 2 ? '0x2010 (越界)' : '0x2000'}
              </text>

              {/* Stack cursor t in safe mode */}
              {heapVariant === 'safe' && heapStep >= 2 && (
                <>
                  <rect x="24" y="132" width="166" height="58" rx="10" fill="var(--bg)" stroke="var(--success)" strokeWidth="1.5" />
                  <text x="36" y="154" fontSize="12" fontFamily="var(--mono)" fill="var(--muted)">游标 int* t</text>
                  <text x="36" y="178" fontSize="15" fontFamily="var(--mono)" fill="var(--success)">
                    {heapStep === 2 ? '0x200C' : '已结束循环'}
                  </text>
                </>
              )}

              {/* 4 Heap cells */}
              {[0, 1, 2, 3].map((idx) => {
                const x = 270 + idx * 82;
                const freedSafely = heapVariant === 'safe' && heapStep === 3;
                const leaked = heapVariant === 'leak' && heapStep === 3;
                return (
                  <g key={idx} data-lab-object={`heap-${idx}`}>
                    <rect
                      x={x}
                      y="54"
                      width="76"
                      height="68"
                      rx="8"
                      fill={
                        heapStep === 0
                          ? 'var(--bg)'
                          : freedSafely
                            ? 'var(--success-bg)'
                            : leaked
                              ? 'var(--danger-bg)'
                              : 'var(--bg-elevated)'
                      }
                      stroke={freedSafely ? 'var(--success)' : leaked ? 'var(--danger)' : 'var(--line-strong)'}
                      strokeDasharray={heapStep === 0 || freedSafely ? '4 3' : undefined}
                      strokeWidth="1.5"
                    />
                    <text x={x + 10} y="76" fontSize="11" fontFamily="var(--mono)" fill="var(--muted)">
                      0x{(0x2000 + idx * 4).toString(16).toUpperCase()}
                    </text>
                    <text x={x + 16} y="106" fontSize="16" fontFamily="var(--mono)" fontWeight="500" fill="var(--ink)">
                      {heapStep === 0 ? '—' : freedSafely ? '已还' : 100 + idx}
                    </text>
                  </g>
                );
              })}

              {/* End marker cell */}
              <rect x="260" y="138" width="356" height="48" rx="8" fill="var(--bg)" stroke="var(--line)" strokeDasharray="3 3" />
              <text x="274" y="157" fontSize="11.5" fontFamily="var(--mono)" fill="var(--muted)">
                {heapVariant === 'leak' && heapStep >= 2 ? (
                  <>
                    <tspan x="274">0x2010: p 已移至数组尾外！</tspan>
                    <tspan x="274" dy="17">delete[] p 丢失首地址 0x2000（内存泄漏）</tspan>
                  </>
                ) : heapStep === 3 ? (
                  <>
                    <tspan x="274">0x2000 整段 16 字节堆内存已安全归还</tspan>
                    <tspan x="274" dy="17">首地址未被改写，零内存泄漏</tspan>
                  </>
                ) : (
                  <>
                    <tspan x="274">保持首地址 p == 0x2000 不动</tspan>
                    <tspan x="274" dy="17">这是 delete[] p 唯一安全释放准则</tspan>
                  </>
                )}
              </text>

              {heapStep >= 1 && (heapVariant === 'leak' || heapStep < 3) && (
                <path
                  d={
                    heapVariant === 'leak' && heapStep >= 2
                      ? 'M 190 85 C 230 85, 225 162, 266 162'
                      : 'M 190 85 L 264 85'
                  }
                  fill="none"
                  stroke={heapVariant === 'leak' && heapStep >= 2 ? 'var(--danger)' : 'var(--accent)'}
                  strokeWidth="2.2"
                  markerEnd="url(#hp-arrow)"
                />
              )}
            </svg>
          </div>

          <div
            className={`lab-caption ${
              heapStep === 3 ? (heapVariant === 'safe' ? 'is-ok' : 'is-err') : ''
            }`}
          >
            {heapStep === 3 && heapVariant === 'leak' && <Trash2 size={15} style={{ verticalAlign: 'text-bottom', marginRight: 6 }} />}
            {heapLabels[heapStep]}
          </div>
        </>
      )}
    </div>
  );
}
