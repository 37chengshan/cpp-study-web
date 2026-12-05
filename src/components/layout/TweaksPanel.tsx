import { useCallback, useEffect, useRef, useState } from 'react';
import { SlidersHorizontal, X } from 'lucide-react';
import type { ThemeMode } from '../../types';
import {
  applyTweaks,
  loadTweaks,
  type AccentId,
  type ParticleDensity,
  type TweaksState,
} from '../../utils/tweaks';

interface TweaksPanelProps {
  theme: ThemeMode;
  onSetTheme: (theme: ThemeMode) => void;
}

const ACCENT_OPTIONS: Array<{ id: AccentId; label: string; className: string }> = [
  { id: 'vermilion', label: '朱红', className: 'is-vermilion' },
  { id: 'indigo', label: '靛青', className: 'is-indigo' },
  { id: 'pine', label: '松绿', className: 'is-pine' },
  { id: 'amber', label: '琥珀', className: 'is-amber' },
];

export function TweaksPanel({ theme, onSetTheme }: TweaksPanelProps) {
  const [open, setOpen] = useState(false);
  const [tweaks, setTweaks] = useState<TweaksState>(() => {
    const initial = loadTweaks();
    applyTweaks(initial, false);
    return initial;
  });
  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  const closePanel = useCallback((restoreFocus: boolean) => {
    if (restoreFocus) {
      triggerRef.current?.focus();
    }
    setOpen(false);
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        closePanel(true);
      }
    };
    const onPointerDown = (e: PointerEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        closePanel(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('pointerdown', onPointerDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('pointerdown', onPointerDown);
    };
  }, [open, closePanel]);

  const updateTweaks = (patch: Partial<TweaksState>) => {
    const next = applyTweaks({ ...tweaks, ...patch });
    setTweaks(next);
  };

  return (
    <div className="tweaks-dock" ref={containerRef}>
      <button
        ref={triggerRef}
        type="button"
        className={`tweaks-trigger ${open ? 'is-active' : ''}`}
        aria-expanded={open}
        aria-controls="tweaks-drawer"
        onClick={() => (open ? closePanel(true) : setOpen(true))}
      >
        <SlidersHorizontal size={14} />
        <span className="mono-num">Tweaks</span>
      </button>

      <div
        id="tweaks-drawer"
        className={`tweaks-drawer ${open ? 'is-open' : ''}`}
        role="region"
        aria-label="外观与动效实时调节"
        aria-hidden={!open}
        hidden={!open}
      >
        <div className="tweaks-head">
          <span className="mono-num">TWEAKS · 实时</span>
          <button
            type="button"
            className="tweaks-close-btn"
            aria-label="关闭外观面板"
            onClick={() => closePanel(true)}
          >
            <X size={14} />
          </button>
        </div>

        <div className="tweaks-row">
          <span className="tweaks-label">主色</span>
          <div className="tweaks-swatches" role="group" aria-label="主色调切换">
            {ACCENT_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                className={`tweaks-swatch ${opt.className}`}
                title={opt.label}
                aria-label={`主色：${opt.label}`}
                aria-pressed={tweaks.accent === opt.id}
                onClick={() => updateTweaks({ accent: opt.id })}
              />
            ))}
          </div>
        </div>

        <div className="tweaks-row">
          <span className="tweaks-label">主题</span>
          <div className="tweaks-seg" role="group" aria-label="浅色深色切换">
            <button
              type="button"
              className="tweaks-seg-btn"
              aria-pressed={theme === 'light'}
              onClick={() => onSetTheme('light')}
            >
              浅
            </button>
            <button
              type="button"
              className="tweaks-seg-btn"
              aria-pressed={theme === 'dark'}
              onClick={() => onSetTheme('dark')}
            >
              深
            </button>
          </div>
        </div>

        <div className="tweaks-row">
          <span className="tweaks-label">动效</span>
          <div className="tweaks-seg" role="group" aria-label="全局动效开关">
            <button
              type="button"
              className="tweaks-seg-btn"
              aria-pressed={tweaks.motion === 'on'}
              onClick={() => updateTweaks({ motion: 'on' })}
            >
              开
            </button>
            <button
              type="button"
              className="tweaks-seg-btn"
              aria-pressed={tweaks.motion === 'off'}
              onClick={() => updateTweaks({ motion: 'off' })}
            >
              关
            </button>
          </div>
        </div>

        <div className="tweaks-row">
          <span className="tweaks-label">粒子</span>
          <div className="tweaks-seg" role="group" aria-label="首页粒子密度">
            {(
              [
                [0.7, '疏'],
                [1, '中'],
                [1.4, '密'],
              ] as Array<[ParticleDensity, string]>
            ).map(([val, label]) => (
              <button
                key={label}
                type="button"
                className="tweaks-seg-btn"
                aria-pressed={tweaks.density === val}
                onClick={() => updateTweaks({ density: val })}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
