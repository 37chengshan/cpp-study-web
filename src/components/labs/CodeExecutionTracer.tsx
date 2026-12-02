import { useEffect, useState } from 'react';
import { Play, Pause, SkipBack, SkipForward, RotateCcw, Terminal } from 'lucide-react';
import type { CodeTracerScene } from '../../types';

interface CodeExecutionTracerProps {
  scene: CodeTracerScene;
}

export function CodeExecutionTracer({ scene }: CodeExecutionTracerProps) {
  const [stepIdx, setStepIdx] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speedMs, setSpeedMs] = useState<number>(1100);

  const lines = scene.code.split('\n');
  const currentStep = scene.steps[Math.min(stepIdx, scene.steps.length - 1)];
  const accumulatedOutput = scene.steps
    .slice(0, stepIdx + 1)
    .map((s) => s.output ?? '')
    .join('');

  useEffect(() => {
    setStepIdx(0);
    setPlaying(false);
  }, [scene.id]);

  useEffect(() => {
    if (!playing) return;
    if (stepIdx >= scene.steps.length - 1) {
      setPlaying(false);
      return;
    }
    const timer = window.setTimeout(() => {
      setStepIdx((i) => Math.min(scene.steps.length - 1, i + 1));
    }, speedMs);
    return () => window.clearTimeout(timer);
  }, [playing, stepIdx, scene.steps.length, speedMs]);

  return (
    <div className="tracer-frame">
      <div className="lab-header" style={{ marginBottom: 10 }}>
        <div>
          <h4 className="lab-title" style={{ fontSize: 19 }}>{scene.title}</h4>
          <p className="lab-subtitle">{scene.subtitle}</p>
        </div>
        {scene.pptRef && <span className="tag-pill">{scene.pptRef}</span>}
      </div>

      <div className="lab-controls">
        <button
          type="button"
          className="lab-ctrl-btn is-accent"
          onClick={() => {
            if (stepIdx >= scene.steps.length - 1) setStepIdx(0);
            setPlaying((p) => !p);
          }}
        >
          {playing ? <Pause size={14} /> : <Play size={14} />}
          {playing ? '暂停' : stepIdx >= scene.steps.length - 1 ? '重播追踪' : '自动播放'}
        </button>
        <button
          type="button"
          className="lab-ctrl-btn"
          disabled={stepIdx === 0}
          onClick={() => {
            setPlaying(false);
            setStepIdx((i) => Math.max(0, i - 1));
          }}
        >
          <SkipBack size={14} /> 上一步
        </button>
        <button
          type="button"
          className="lab-ctrl-btn"
          disabled={stepIdx >= scene.steps.length - 1}
          onClick={() => {
            setPlaying(false);
            setStepIdx((i) => Math.min(scene.steps.length - 1, i + 1));
          }}
        >
          下一步 <SkipForward size={14} />
        </button>
        <button
          type="button"
          className="lab-ctrl-btn"
          onClick={() => {
            setPlaying(false);
            setStepIdx(0);
          }}
        >
          <RotateCcw size={14} /> 回到第 1 步
        </button>
        <div className="lab-param-group">
          <span>倍速</span>
          <select value={speedMs} onChange={(e) => setSpeedMs(Number(e.target.value))}>
            <option value={1500}>0.75x</option>
            <option value={1100}>1.0x</option>
            <option value={700}>1.5x</option>
          </select>
        </div>
      </div>

      <div className="tracer-grid">
        <div className="tracer-code-pane" role="region" aria-label="代码执行行高亮区">
          {lines.map((lineText, idx) => {
            const lineNo = idx + 1;
            const isActive = currentStep.line === lineNo;
            return (
              <div key={lineNo} className={`tracer-line ${isActive ? 'is-active' : ''}`}>
                <span className="tracer-lineno">{lineNo}</span>
                <span>{lineText || ' '}</span>
              </div>
            );
          })}
        </div>

        <div className="tracer-side-pane">
          <div className="tracer-step-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 6 }}>
              <span className="tag-pill is-accent">
                第 {stepIdx + 1} / {scene.steps.length} 步
              </span>
              {currentStep.highlightTag && (
                <span className="tag-pill">{currentStep.highlightTag}</span>
              )}
            </div>
            <p style={{ margin: 0, fontSize: 14.5, lineHeight: 1.65 }}>
              {currentStep.explanation}
            </p>
          </div>

          <div className="tracer-vars-card">
            <div style={{ fontSize: 12.5, fontWeight: 500, color: 'var(--muted)', marginBottom: 6 }}>
              变量 / 内存状态监视
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              {currentStep.variables.map((v) => (
                <div key={v.name} className={`tracer-var-row ${v.changed ? 'is-changed' : ''}`}>
                  <span>
                    {v.name}
                    {v.address ? <span style={{ color: 'var(--muted)', marginLeft: 6 }}>@{v.address}</span> : null}
                  </span>
                  <span style={{ fontWeight: v.changed ? 500 : 400 }}>{v.value}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="tracer-console">
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, color: 'var(--muted)', fontSize: 12, marginBottom: 4 }}>
              <Terminal size={13} /> 控制台输出
            </div>
            <div style={{ minHeight: 24, color: accumulatedOutput ? 'var(--ink)' : 'var(--muted)' }}>
              {accumulatedOutput || '(尚无 stdout 输出)'}
            </div>
          </div>
        </div>
      </div>

      <div className="step-dots" role="group" aria-label="追踪步骤快速跳转">
        {scene.steps.map((_, idx) => (
          <button
            key={idx}
            type="button"
            className={`step-dot-btn ${idx === stepIdx ? 'is-current' : ''}`}
            onClick={() => {
              setPlaying(false);
              setStepIdx(idx);
            }}
          >
            {idx + 1}
          </button>
        ))}
      </div>
    </div>
  );
}
