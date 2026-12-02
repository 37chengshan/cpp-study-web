import { useState } from 'react';
import { SegmentedTabs } from '../common/SegmentedTabs';
import { LabFlight, useLabMotion } from './LabMotion';

const descriptions = {
  bare: ['初值为 0，两线程各执行一次 counter++。', 'A、B 同时读到 0，在各自寄存器算出 1。', 'A 写回 1，B 的寄存器仍保存 1。', 'B 再写回 1，覆盖 A 的更新，本应得到 2。'],
  locked: ['初值为 0，每次读、改、写由同一把锁保护。', 'A 获锁并读到 0，B 停在临界区门外。', 'A 写回 1 并释放锁，B 获锁读到 1。', 'B 写回 2 并释放锁，两次更新都保留。'],
};

export function CounterRace() {
  const [kind, setKind] = useState<'bare' | 'locked'>('bare');
  const [step, setStep] = useState(0);
  const locked = kind === 'locked';
  const lost = !locked && step === 3;
  const counter = step < 2 ? 0 : locked && step === 3 ? 2 : 1;
  const motion = useLabMotion(kind + step, lost);
  return (
    <div ref={motion}>
      <SegmentedTabs role="group" aria-label="计数器保护模式">
        {(['bare', 'locked'] as const).map((value) => (
          <button key={value} type="button" className={`lab-tab-btn ${kind === value ? 'is-active' : ''}`} aria-pressed={kind === value} onClick={() => { setKind(value); setStep(0); }}>{value === 'bare' ? '无锁竞态' : '互斥保护'}</button>
        ))}
      </SegmentedTabs>
      <div className="lab-controls">
        <button type="button" className="lab-ctrl-btn" disabled={!step} onClick={() => setStep(step - 1)}>上一步</button>
        <button type="button" className="lab-ctrl-btn" disabled={step === 3} onClick={() => setStep(step + 1)}>下一步</button>
        <button type="button" className="lab-ctrl-btn" onClick={() => setStep(0)}>重置</button>
      </div>
      <div className="lab-canvas">
        <svg viewBox="0 0 640 160" className="lab-svg" role="img" aria-label="计数器竞态与加锁写回对照">
          <rect x="24" y="24" width="144" height="42" rx="8" fill="var(--surface-elevated)" stroke="var(--line-strong)" />
          <rect x="24" y="93" width="144" height="42" rx="8" fill="var(--surface-elevated)" stroke="var(--line-strong)" />
          <text x="96" y="50" textAnchor="middle" fontSize="14" fill="var(--ink)">线程 A</text>
          <text x="96" y="119" textAnchor="middle" fontSize="14" fill="var(--ink)">线程 B</text>
          <path d="M 170 45 Q 290 45 422 74 M 170 114 Q 290 114 422 86" fill="none" stroke="var(--line-strong)" strokeWidth="2" />
          {locked && (() => {
            const gateAngle = step > 0 && step < 3 ? 0 : -90;
            return <g transform={`rotate(${gateAngle} 338 81)`}><path data-lab-object="mutex-gate" data-lab-rotation={gateAngle} d="M 338 48 L 338 114" stroke="var(--warn)" strokeWidth="5" strokeLinecap="round" /></g>;
          })()}
          <rect data-lab-warning x="430" y="37" width="183" height="86" rx="10" fill={lost ? 'var(--danger-bg)' : 'var(--surface-elevated)'} stroke={lost ? 'var(--danger)' : 'var(--success)'} />
          <text x="521" y="64" textAnchor="middle" fontSize="13" fill="var(--muted)">共享计数器</text>
          <text x="521" y="99" textAnchor="middle" fontSize="25" fill={lost ? 'var(--danger)' : 'var(--ink)'} data-lab-object="counter">{counter}</text>
          {lost && <path data-lab-object="race-spark" d="M 413 73 L 424 78 L 416 85 L 428 89 L 421 96" fill="none" stroke="var(--danger)" strokeWidth="2.5" strokeLinecap="round" />}
          {step > 0 && (!locked || step < 3) && <LabFlight route="M 170 45 Q 290 45 422 74" animationKey={kind + step}><circle r="6" fill="var(--accent)" /></LabFlight>}
          {step > 0 && (!locked || step !== 2) && <LabFlight route={locked && step === 1 ? 'M 170 114 Q 240 114 327 102' : 'M 170 114 Q 290 114 422 86'} animationKey={kind + step}><circle r="6" fill="var(--warn)" /></LabFlight>}
        </svg>
      </div>
      <p className={`lab-caption ${lost ? 'is-err' : locked && step === 3 ? 'is-ok' : ''}`}>{descriptions[kind][step]}</p>
    </div>
  );
}
